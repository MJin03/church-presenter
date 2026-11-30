import { app, nativeImage, net, protocol } from 'electron'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ImportResult, LibraryCategory, LibraryEntry } from '../shared/types'

// execFile을 await로 쓸 수 있게 바꾸기
const execFileAsync = promisify(execFile)

// 자료실 위치: C:\Users\이름\AppData\Roaming\(프로그램)\library
const libraryDir = (): string => join(app.getPath('userData'), 'library')
const indexFile = (): string => join(libraryDir(), 'library.json')
const scriptPath = (): string => join(app.getAppPath(), 'resources', 'scripts', 'ppt-to-png.ps1')

// 자료실 목록 (프로그램 켜질 때 library.json에서 불러옴)
let entries: LibraryEntry[] = []

// ---------- 목록 불러오기 · 저장 ----------

export function loadLibrary(): void {
  mkdirSync(libraryDir(), { recursive: true })
  const saved: LibraryEntry[] = existsSync(indexFile()) ? JSON.parse(readFileSync(indexFile(), 'utf-8')) : []

  // 찬송가는 켤 때마다 slides.json으로 절을 다시 계산
  // (절 찾는 규칙을 고쳐도 PPT를 다시 올릴 필요 없게)
  entries = saved.map((e) => {
    if (e.category !== 'hymn') return e
    const pages = readSlideTexts(join(libraryDir(), e.id), e.pageCount)
    return pages.length > 0 ? { ...e, verses: detectVerses(pages) } : e
  })
}

function saveIndex(): void {
  writeFileSync(indexFile(), JSON.stringify(entries, null, 2))
}

export function listLibrary(): LibraryEntry[] {
  return entries
}

// 자료실에서 지우기 (이미지 폴더와 목록 둘 다)
export function removeEntry(id: string): void {
  const entry = entries.find((e) => e.id === id)
  if (!entry) return
  rmSync(join(libraryDir(), entry.id), { recursive: true, force: true })
  entries = entries.filter((e) => e !== entry)
  saveIndex()
}

// ---------- 이미지 주소 (library://) ----------

export function registerLibraryProtocol(): void {
  protocol.handle('library', (request) => {
    const { hostname, pathname } = new URL(request.url)
    const [id, page] = pathname.split('/').filter(Boolean)

    const valid = hostname === 'page' && entries.some((e) => e.id === id) && /^\d+$/.test(page ?? '')
    if (!valid) return new Response('not found', { status: 404 })

    return net.fetch(pathToFileURL(join(libraryDir(), id, `${page}.png`)).toString())
  })
}

// ---------- 슬라이드 글자 읽기 · 절 찾기 ----------

// ① 제목 끝 숫자: '온유한 주님의 음성 1' (글자 + 띄어쓰기 + 숫자로 끝남)
//    '찬송가529장'처럼 '장'으로 끝나면 해당 없음
const TITLE_VERSE = /[가-힣a-zA-Z)]\s+(\d{1,2})$/

// ② 숫자만 있는 글상자: '1', '2절', '3.'
const LONE_VERSE = /^(\d{1,2})\s*(절|\.)?$/

const isVerseNumber = (n: number): boolean => n >= 1 && n <= 20

// slides.json 읽기: 장마다 글자 목록 (없거나 망가졌으면 빈 배열)
function readSlideTexts(outDir: string, pageCount: number): string[][] {
  const file = join(outDir, 'slides.json')
  if (!existsSync(file)) return []
  try {
    const raw = JSON.parse(readFileSync(file, 'utf-8').replace(/^\uFEFF/, ''))
    const list: { page: number; texts?: string[] }[] = Array.isArray(raw) ? raw : [raw]
    const pages: string[][] = Array.from({ length: pageCount }, () => [])
    for (const s of list) {
      if (s.page >= 1 && s.page <= pageCount) {
        pages[s.page - 1] = (s.texts ?? [])
          .map((t) => String(t).replace(/[\r\n\v]+/g, ' ').trim())
          .filter(Boolean)
      }
    }
    return pages
  } catch {
    return []
  }
}

// 한 장에서 절 번호 찾기 (못 찾으면 null)
function verseOfPage(texts: string[]): number | null {
  // ① 제목 끝 숫자가 있으면 그게 절
  for (const t of texts) {
    const match = TITLE_VERSE.exec(t)
    if (match && isVerseNumber(Number(match[1]))) return Number(match[1])
  }

  // ② 숫자만 있는 글상자는 '딱 하나'일 때만 인정
  //    (1·2·3·4 이동 버튼처럼 여러 개면 절 표시가 아님)
  const lone = texts
    .map((t) => LONE_VERSE.exec(t))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => Number(m[1]))
    .filter(isVerseNumber)
  return lone.length === 1 ? lone[0] : null
}

// 장마다 몇 절인지: 절 번호를 만나면 그 절, 못 찾으면 앞 장을 이어감
export function detectVerses(pages: string[][]): (number | null)[] {
  let current: number | null = null
  return pages.map((texts) => {
    const verse = verseOfPage(texts)
    if (verse !== null) current = verse
    return current
  })
}

// ---------- 파일 가져오기 (PPT · 사진) ----------

const IMAGE_EXT = ['.png', '.jpg', '.jpeg']
const isImage = (file: string): boolean => IMAGE_EXT.includes(extname(file).toLowerCase())

// 같은 분류에 같은 제목이 있으면 옛것을 지우기 (교체용)
function removeSameTitle(category: LibraryCategory, title: string): void {
  const old = entries.find((e) => e.category === category && e.title === title)
  if (old) {
    rmSync(join(libraryDir(), old.id), { recursive: true, force: true })
    entries = entries.filter((e) => e !== old)
  }
}

const newEntryId = (category: LibraryCategory): string =>
  `${category}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

// PPT 하나 → 자료 하나 (PowerShell로 변환)
async function importPpt(file: string, category: LibraryCategory): Promise<LibraryEntry> {
  const title = basename(file, extname(file))
  const id = newEntryId(category)
  const outDir = join(libraryDir(), id)

  try {
    const { stdout } = await execFileAsync(
      'powershell',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath(), '-InputPath', file, '-OutputDir', outDir],
      { windowsHide: true }
    )
    const pageCount = parseInt(stdout.trim(), 10)
    if (!pageCount) throw new Error('슬라이드를 찾지 못했어요')

    removeSameTitle(category, title)
    const pages = category === 'hymn' ? readSlideTexts(outDir, pageCount) : []
    return {
      id,
      category,
      title,
      pageCount,
      verses: pages.length > 0 ? detectVerses(pages) : undefined
    }
  } catch (e) {
    rmSync(outDir, { recursive: true, force: true }) // 반쯤 만들어진 폴더 정리
    throw e
  }
}

// 사진 여러 장 → 자료 하나 (파일 이름 순서대로 1장, 2장…)
function importImages(files: string[], category: LibraryCategory): LibraryEntry {
  const sorted = [...files].sort((a, b) => basename(a).localeCompare(basename(b), 'ko', { numeric: true }))
  const firstName = basename(sorted[0], extname(sorted[0]))
  const title = firstName.replace(/[\s_-]*\d+$/, '').trim() || firstName // '사도신경1' → '사도신경'
  const id = newEntryId(category)
  const outDir = join(libraryDir(), id)

  try {
    mkdirSync(outDir, { recursive: true })
    sorted.forEach((file, i) => {
      const image = nativeImage.createFromPath(file) // 사진 열기
      if (image.isEmpty()) throw new Error(`사진을 열 수 없어요: ${basename(file)}`)
      writeFileSync(join(outDir, `${i + 1}.png`), image.toPNG()) // PNG로 저장
    })

    removeSameTitle(category, title)
    return { id, category, title, pageCount: sorted.length }
  } catch (e) {
    rmSync(outDir, { recursive: true, force: true })
    throw e
  }
}

export async function importFiles(
  files: string[],
  category: LibraryCategory,
  onProgress: (done: number, total: number, title: string) => void
): Promise<ImportResult> {
  const result: ImportResult = { imported: [], failed: [] }
  const ppts = files.filter((f) => !isImage(f))
  const images = files.filter(isImage)
  const total = ppts.length + (images.length > 0 ? 1 : 0) // 사진 묶음은 1개로 셈

  // PPT: 하나씩 차례로
  for (let i = 0; i < ppts.length; i++) {
    const file = ppts[i]
    onProgress(i + 1, total, basename(file, extname(file)))
    try {
      const entry = await importPpt(file, category)
      entries.push(entry)
      saveIndex() // 하나 끝날 때마다 저장
      result.imported.push(entry)
    } catch (e) {
      result.failed.push({ file: basename(file), error: String(e) })
    }
  }

  // 사진: 한 번에 고른 것들을 자료 하나로
  if (images.length > 0) {
    onProgress(total, total, `사진 ${images.length}장`)
    try {
      const entry = importImages(images, category)
      entries.push(entry)
      saveIndex()
      result.imported.push(entry)
    } catch (e) {
      result.failed.push({ file: `사진 ${images.length}장`, error: String(e) })
    }
  }

  return result
}
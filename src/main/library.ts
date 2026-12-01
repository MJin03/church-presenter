import { app, dialog, nativeImage, net, protocol } from 'electron'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { HymnSource, ImportResult, LibraryCategory, LibraryEntry } from '../shared/types'

// 자료실 위치: C:\Users\이름\AppData\Roaming\(프로그램)\library
const libraryDir = (): string => join(app.getPath('userData'), 'library')
const indexFile = (): string => join(libraryDir(), 'library.json')
const backgroundsDir = (): string => join(app.getPath('userData'), 'backgrounds')
// 설치본에선 압축(app.asar) 밖에 풀린 파일을 써야 PowerShell이 읽을 수 있어요
const scriptPath = (): string =>
  join(app.getAppPath(), 'resources', 'scripts', 'ppt-to-png.ps1').replace('app.asar', 'app.asar.unpacked')

let entries: LibraryEntry[] = []

// ---------- 목록 불러오기 · 저장 ----------

export function loadLibrary(): void {
  mkdirSync(libraryDir(), { recursive: true })
  const saved: LibraryEntry[] = existsSync(indexFile()) ? JSON.parse(readFileSync(indexFile(), 'utf-8')) : []

  let migrated = false // 옛 자료를 고쳤는지
  entries = saved.map((e) => {
    let entry = e

    // 예전에 올린 찬송가(출처 표시 없음) = 성경책 찬송가 645곡 → 출처·번호 붙이기 (한 번만)
    if (entry.category === 'hymn' && entry.source === undefined) {
      entry = { ...entry, source: 'book', number: numberOf(entry.title) }
      migrated = true
    }

    // 찬송가는 켤 때마다 slides.json으로 절을 다시 계산
    if (entry.category === 'hymn') {
      const pages = readSlideTexts(join(libraryDir(), entry.id), entry.pageCount)
      if (pages.length > 0) entry = { ...entry, verses: detectVerses(pages) }
    }
    return entry
  })

  if (migrated) saveIndex() // 고친 내용을 저장해서 다음부턴 다시 안 고치게
}

function saveIndex(): void {
  writeFileSync(indexFile(), JSON.stringify(entries, null, 2))
}

export function listLibrary(): LibraryEntry[] {
  return entries
}

export function removeEntry(id: string): void {
  const entry = entries.find((e) => e.id === id)
  if (!entry) return
  rmSync(join(libraryDir(), entry.id), { recursive: true, force: true })
  entries = entries.filter((e) => e !== entry)
  saveIndex()
}

// ---------- 이미지 주소 (library://) ----------

// library://page/아이디/번호 → 자료실 이미지, library://bg/아이디 → 배경 이미지
export function registerLibraryProtocol(): void {
  protocol.handle('library', (request) => {
    const { hostname, pathname } = new URL(request.url)
    const [first, page] = pathname.split('/').filter(Boolean)

    // 배경 이미지: 영문 소문자·숫자·하이픈 이름만 허락 (다른 폴더 엿보기 방지)
    if (hostname === 'bg') {
      const file = join(backgroundsDir(), `${first}.jpg`)
      if (!/^[a-z0-9-]+$/.test(first ?? '') || !existsSync(file)) return new Response('not found', { status: 404 })
      return net.fetch(pathToFileURL(file).toString())
    }

    // 자료실 이미지
    const valid = hostname === 'page' && entries.some((e) => e.id === first) && /^\d+$/.test(page ?? '')
    if (!valid) return new Response('not found', { status: 404 })

    const jpg = join(libraryDir(), first, `${page}.jpg`)
    const file = existsSync(jpg) ? jpg : join(libraryDir(), first, `${page}.png`)
    return net.fetch(pathToFileURL(file).toString())
  })
}

// 배경 이미지 고르기 → 데이터 폴더에 JPG로 복사 → 주소 돌려주기 (취소하면 null)
export async function pickBackground(): Promise<string | null> {
  const pick = await dialog.showOpenDialog({
    title: '배경 이미지 선택',
    properties: ['openFile'],
    filters: [{ name: '이미지', extensions: ['png', 'jpg', 'jpeg'] }]
  })
  if (pick.canceled || !pick.filePaths[0]) return null

  let image = nativeImage.createFromPath(pick.filePaths[0])
  if (image.isEmpty()) throw new Error('이미지를 열 수 없어요')
  if (image.getSize().width > 1920) image = image.resize({ width: 1920 }) // 너무 큰 사진은 TV 크기로 줄이기

  mkdirSync(backgroundsDir(), { recursive: true })
  const id = `bg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  writeFileSync(join(backgroundsDir(), `${id}.jpg`), image.toJPEG(90))
  return `library://bg/${id}`
}

// ---------- 슬라이드 글자 읽기 · 절 찾기 ----------

// ① 제목 끝 숫자: '온유한 주님의 음성 1'
const TITLE_VERSE = /[가-힣a-zA-Z)]\s+(\d{1,2})$/
// ② 숫자만 있는 글상자: '1', '2절', '3.'
const LONE_VERSE = /^(\d{1,2})\s*(절|\.)?$/
const isVerseNumber = (n: number): boolean => n >= 1 && n <= 20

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

function verseOfPage(texts: string[]): number | null {
  for (const t of texts) {
    const match = TITLE_VERSE.exec(t)
    if (match && isVerseNumber(Number(match[1]))) return Number(match[1])
  }
  const lone = texts
    .map((t) => LONE_VERSE.exec(t))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => Number(m[1]))
    .filter(isVerseNumber)
  return lone.length === 1 ? lone[0] : null
}

export function detectVerses(pages: string[][]): (number | null)[] {
  let current: number | null = null
  return pages.map((texts) => {
    const verse = verseOfPage(texts)
    if (verse !== null) current = verse
    return current
  })
}

// ---------- 자료 만들기 공통 ----------

const IMAGE_EXT = ['.png', '.jpg', '.jpeg']
const isImage = (file: string): boolean => IMAGE_EXT.includes(extname(file).toLowerCase())

const newEntryId = (category: LibraryCategory): string =>
  `${category}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

// 파일 이름에서 번호 찾기: '새찬송가 529장' → 529, '23' → 23
function numberOf(title: string): number | undefined {
  const match = /(?<!\d)(\d{1,3})(?!\d)/.exec(title)
  return match ? Number(match[1]) : undefined
}

function makeEntry(
  id: string,
  category: LibraryCategory,
  source: HymnSource,
  title: string,
  pageCount: number
): LibraryEntry {
  const isHymn = category === 'hymn'
  const pages = isHymn ? readSlideTexts(join(libraryDir(), id), pageCount) : []
  const hasNumber = (isHymn && source === 'book') || category === 'reading'
  return {
    id,
    category,
    title,
    pageCount,
    source: isHymn ? source : undefined,
    number: hasNumber ? numberOf(title) : undefined,
    verses: pages.length > 0 ? detectVerses(pages) : undefined
  }
}

// 목록에 넣기 (같은 분류·출처·제목이 있으면 옛것을 지우고 교체)
function addEntry(entry: LibraryEntry): void {
  const sameSource = (e: LibraryEntry): boolean => (e.source ?? 'custom') === (entry.source ?? 'custom')
  const old = entries.find((e) => e.category === entry.category && sameSource(e) && e.title === entry.title)
  if (old) {
    rmSync(join(libraryDir(), old.id), { recursive: true, force: true })
    entries = entries.filter((e) => e !== old)
  }
  entries.push(entry)
  saveIndex()
}

// ---------- PPT 여러 개: PowerPoint 한 번만 켜서 연달아 변환 ----------

type Job = { input: string; output: string }

function runPptBatch(jobs: Job[], onLine: (line: string) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const jobFile = join(app.getPath('temp'), `ppt-jobs-${Date.now()}.json`)
    writeFileSync(jobFile, JSON.stringify(jobs), 'utf-8')

    const child = spawn(
      'powershell',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath(), '-JobFile', jobFile],
      { windowsHide: true }
    )

    createInterface({ input: child.stdout }).on('line', onLine)

    let errorText = ''
    child.stderr.on('data', (chunk) => (errorText += String(chunk)))

    child.on('error', reject)
    child.on('close', (code) => {
      rmSync(jobFile, { force: true })
      if (code === 0) {
        resolve()
      } else {
        // 터미널에 자세히 남기기 (원인 찾기용)
        console.error(`[자료실] PowerShell 종료 코드 ${code}\n${errorText}`)
        reject(new Error(errorText.trim() || `PowerShell이 비정상 종료됐어요 (코드 ${code})`))
      }
    })
  })
}

async function importPpts(
  files: string[],
  category: LibraryCategory,
  source: HymnSource,
  total: number,
  result: ImportResult,
  onProgress: (done: number, total: number, title: string) => void
): Promise<void> {
  if (files.length === 0) return

  const jobs: Job[] = files.map((input) => ({ input, output: join(libraryDir(), newEntryId(category)) }))
  const finished = new Set<number>()
  const titleOf = (i: number): string => basename(files[i], extname(files[i]))

  const handleLine = (rawLine: string): void => {
    const line = rawLine.replace(/^\uFEFF/, '') // 맨 앞 숨은 표시(BOM) 제거
    const [kind, indexText, extra] = line.split('\t')
    const i = Number(indexText)
    const job = jobs[i]
    if (!job) return

    try {
      if (kind === 'START') {
        onProgress(i + 1, total, titleOf(i))
      } else if (kind === 'OK') {
        finished.add(i)
        const pageCount = parseInt(extra, 10)
        if (!pageCount) throw new Error('슬라이드를 찾지 못했어요')
        const entry = makeEntry(basename(job.output), category, source, titleOf(i), pageCount)
        addEntry(entry)
        result.imported.push(entry)
      } else if (kind === 'FAIL') {
        finished.add(i)
        throw new Error(extra || '변환 실패')
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      console.error(`[자료실] ${basename(files[i])} 실패: ${message}`)
      rmSync(job.output, { recursive: true, force: true })
      result.failed.push({ file: basename(files[i]), error: message })
    }
  }

  let stopReason = ''
  try {
    await runPptBatch(jobs, handleLine)
  } catch (e) {
    stopReason = e instanceof Error ? e.message : String(e)
  }

  // 결과를 못 받은 파일 = 중간에 멈춘 것
  jobs.forEach((job, i) => {
    if (finished.has(i)) return
    rmSync(job.output, { recursive: true, force: true })
    result.failed.push({ file: basename(files[i]), error: stopReason || '변환이 중단됐어요' })
  })
}

// ---------- 사진 여러 장 → 자료 하나 ----------

function importImages(files: string[], category: LibraryCategory, source: HymnSource): LibraryEntry {
  const sorted = [...files].sort((a, b) => basename(a).localeCompare(basename(b), 'ko', { numeric: true }))
  const firstName = basename(sorted[0], extname(sorted[0]))
  const title = firstName.replace(/[\s_-]*\d+$/, '').trim() || firstName
  const id = newEntryId(category)
  const outDir = join(libraryDir(), id)

  try {
    mkdirSync(outDir, { recursive: true })
    sorted.forEach((file, i) => {
      const image = nativeImage.createFromPath(file)
      if (image.isEmpty()) throw new Error(`사진을 열 수 없어요: ${basename(file)}`)
      writeFileSync(join(outDir, `${i + 1}.jpg`), image.toJPEG(90))
    })
    const entry = makeEntry(id, category, source, title, sorted.length)
    addEntry(entry)
    return entry
  } catch (e) {
    rmSync(outDir, { recursive: true, force: true })
    throw e
  }
}

// ---------- 가져오기 (PPT · 사진) ----------

export async function importFiles(
  files: string[],
  category: LibraryCategory,
  source: HymnSource,
  onProgress: (done: number, total: number, title: string) => void
): Promise<ImportResult> {
  const result: ImportResult = { imported: [], failed: [] }
  const ppts = files.filter((f) => !isImage(f))
  const images = files.filter(isImage)
  const total = ppts.length + (images.length > 0 ? 1 : 0)

  await importPpts(ppts, category, source, total, result, onProgress)

  if (images.length > 0) {
    onProgress(total, total, `사진 ${images.length}장`)
    try {
      result.imported.push(importImages(images, category, source))
    } catch (e) {
      result.failed.push({ file: `사진 ${images.length}장`, error: e instanceof Error ? e.message : String(e) })
    }
  }

  return result
}
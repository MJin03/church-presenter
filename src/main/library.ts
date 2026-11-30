import { app, net, protocol } from 'electron'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ImportResult, LibraryCategory, LibraryEntry } from '../shared/types'

const execFileAsync = promisify(execFile)

const libraryDir = (): string => join(app.getPath('userData'), 'library')
const indexFile = (): string => join(libraryDir(), 'library.json')
const scriptPath = (): string => join(app.getAppPath(), 'resources', 'scripts', 'ppt-to-png.ps1')

let entries: LibraryEntry[] = []

export function loadLibrary(): void {
  mkdirSync(libraryDir(), { recursive: true })
  entries = existsSync(indexFile()) ? JSON.parse(readFileSync(indexFile(), 'utf-8')) : []
}

function saveIndex(): void {
  writeFileSync(indexFile(), JSON.stringify(entries, null, 2))
}

export function listLibrary(): LibraryEntry[] {
  return entries
}

// library://page/아이디/번호 → 자료실 폴더의 이미지 파일을 돌려주기
export function registerLibraryProtocol(): void {
  protocol.handle('library', (request) => {
    const { hostname, pathname } = new URL(request.url)
    const [id, page] = pathname.split('/').filter(Boolean) // '/hymn-1/2' → ['hymn-1', '2']

    // 안전 검사: 자료실에 실제로 있는 항목 + 숫자 번호만 허락
    const valid = hostname === 'page' && entries.some((e) => e.id === id) && /^\d+$/.test(page ?? '')
    if (!valid) return new Response('not found', { status: 404 })

    return net.fetch(pathToFileURL(join(libraryDir(), id, `${page}.png`)).toString())
  })
}

export async function importFiles(
  files: string[],
  category: LibraryCategory,
  onProgress: (done: number, total: number, title: string) => void
): Promise<ImportResult> {
  const result: ImportResult = { imported: [], failed: [] }

  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const title = basename(file, extname(file))
    const id = `${category}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const outDir = join(libraryDir(), id)

    onProgress(i + 1, files.length, title)

    try {
      const { stdout } = await execFileAsync(
        'powershell',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath(), '-InputPath', file, '-OutputDir', outDir],
        { windowsHide: true }
      )

      const pageCount = parseInt(stdout.trim(), 10)
      if (!pageCount) throw new Error('슬라이드를 찾지 못했어요')

      const old = entries.find((e) => e.category === category && e.title === title)
      if (old) {
        rmSync(join(libraryDir(), old.id), { recursive: true, force: true })
        entries = entries.filter((e) => e !== old)
      }

      const entry: LibraryEntry = { id, category, title, pageCount }
      entries.push(entry)
      saveIndex()
      result.imported.push(entry)
    } catch (e) {
      rmSync(outDir, { recursive: true, force: true })
      result.failed.push({ file: basename(file), error: String(e) })
    }
  }

  return result
}
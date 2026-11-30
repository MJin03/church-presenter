import { app } from 'electron'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import type { ImportResult, LibraryCategory, LibraryEntry } from '../shared/types'

// execFile을 await로 쓸 수 있게 바꾸기
const execFileAsync = promisify(execFile)

// 자료실 위치: C:\User\ko\AppData\Roaming\(프로그램)\library
const libraryDir = (): string => join(app.getPath('userData'), 'library')
const indexFile = (): string => join(libraryDir(), 'library.json')
const scriptPath = (): string => join(app.getAppPath(), 'resources', 'scripts', 'ppt-to-png.ps1')

// 자료실 목록 (프로그램이 켜질 때 library.json에서 불러옴)
let entries: LibraryEntry[] = []

export function loadLibrary(): void {
    mkdirSync(libraryDir(), { recursive: true })
    entries = existsSync(indexFile()) ? JSON.parse(readFileSync(indexFile(), 'utf-8')) : []
}

function saveIndex(): void {
    // null, 2 = 사람이 읽기 좋게 들여쓰기해서 저장
    writeFileSync(indexFile(), JSON.stringify(entries, null, 2))
}

export function listLibrary(): LibraryEntry[] {
    return entries
}

// PPT 파일들을 하나씩 이미지로 변환해서 자료실에 넣기
export async function importFiles(
    files: string[],
    category: LibraryCategory,
    onProgress: (done: number, total: number, title: string) => void
): Promise<ImportResult> {
    const result: ImportResult = { imported: [], failed: [] }

    for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const title = basename(file, extname(file)) // 'C:\...\304장.ppt' → '304장'
        const id = `${category}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`
        const outDir = join(libraryDir(), id)

        // "1/3 변환 중: 304장"
        onProgress(i + 1, files.length, title)

        try {
            const { stdout } = await execFileAsync(
                'powershell',
                ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath(), '-InputPath', file, '-OutputDir', outDir ],
                { windowsHide: true } // 검은 PowerShell 창 안 띄움
            )

            const pageCount = parseInt(stdout.trim(), 10) // 스크립트가 출력한 슬라이드 수
            if (!pageCount) throw new Error ('슬라이드를 찾지 못했습니다.')
            
            // 같은 분류에 같은 제목이 있으면 기존것 삭제 후 새걸로 교체
            const old = entries.find((e) => e.category === category && e.title === title)
            if (old) {
                rmSync(join(libraryDir(), old.id), { recursive: true, force: true})
                entries = entries.filter((e) => e !== old)
            }

            const entry: LibraryEntry = { id, category, title, pageCount }
            entries.push(entry)
            // 하나 끝날 때마다 저장 (중간에 꺼져도 앞의 내용은 남음)
            saveIndex()
            result.imported.push(entry)
        } catch (e) {
            // 반쯤 만들어진 폴더 정리
            rmSync(outDir, { recursive: true, force: true })
            result.failed.push({ file: basename(file), error: String(e) })
        }
    }

    return result
} 
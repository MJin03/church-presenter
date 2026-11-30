import { app, dialog } from 'electron'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { dirname, join } from 'node:path'
import { toDotted } from '../shared/dates'
import type { ServiceFile, ServiceYear } from '../shared/types'

const servicesDir = (): string => join(app.getPath('userData'), 'services')
const autosaveFile = (): string => join(servicesDir(), 'autosave.json')

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export function initServices(): void {
  mkdirSync(servicesDir(), { recursive: true })
}

// '2026-11-30' → services\2026\11\2026.11.30.json
function serviceFilePath(date: string): string | null {
  const match = ISO_DATE.exec(date)
  if (!match) return null
  const [, yyyy, mm, dd] = match
  return join(servicesDir(), yyyy, mm, `${yyyy}.${mm}.${dd}.json`)
}

// 안전한 저장: 임시 파일에 다 쓴 뒤 이름 바꾸기
function writeSafely(file: string, data: string): void {
  const temp = `${file}.tmp`
  writeFileSync(temp, data)
  renameSync(temp, file)
}

// 읽은 데이터가 진짜 예배 순서 파일인지 검사 (타입 가드)
function isServiceFile(data: unknown): data is ServiceFile {
  const d = data as ServiceFile
  return (
    !!d &&
    d.version === 1 &&
    typeof d.name === 'string' &&
    typeof d.date === 'string' &&
    ISO_DATE.test(d.date) &&
    Array.isArray(d.items)
  )
}

const isDir = (path: string): boolean => statSync(path).isDirectory()

// ---------- 자동 저장 ----------

export function autosave(data: ServiceFile): void {
  writeSafely(autosaveFile(), JSON.stringify(data))
}

export function loadAutosave(): ServiceFile | null {
  try {
    if (!existsSync(autosaveFile())) return null
    const data = JSON.parse(readFileSync(autosaveFile(), 'utf-8'))
    return isServiceFile(data) ? data : null
  } catch {
    return null // 망가졌으면 빈 상태로 시작
  }
}

// ---------- 날짜별 저장 ----------

export async function saveService(data: ServiceFile): Promise<string | null> {
  const file = serviceFilePath(data.date)
  if (!file) throw new Error('날짜 형식이 올바르지 않아요')

  // 같은 날짜 파일이 있으면 물어보기
  if (existsSync(file)) {
    const { response } = await dialog.showMessageBox({
      type: 'question',
      title: '예배 순서 저장',
      message: `${toDotted(data.date)} 예배가 이미 있어요. 덮어쓸까요?`,
      buttons: ['덮어쓰기', '취소'],
      defaultId: 0,
      cancelId: 1
    })
    if (response !== 0) return null
  }

  mkdirSync(dirname(file), { recursive: true }) // 연도·월 폴더가 없으면 만들기
  writeSafely(file, JSON.stringify({ ...data, savedAt: new Date().toISOString() }, null, 2))
  return file
}

// ---------- 불러오기 목록 ----------
// 연도: 최신이 위 / 월: 1월→12월 / 날짜: 빠른 날이 위

export function listServices(): ServiceYear[] {
  const root = servicesDir()

  const years = readdirSync(root)
    .filter((name) => /^\d{4}$/.test(name) && isDir(join(root, name)))
    .sort((a, b) => b.localeCompare(a)) // 내림차순: 2026, 2025, …

  return years
    .map((year) => {
      const months = readdirSync(join(root, year))
        .filter((name) => /^\d{2}$/.test(name) && isDir(join(root, year, name)))
        .sort() // 오름차순: 01, 02, … 12

      return {
        year,
        months: months
          .map((month) => {
            const files = readdirSync(join(root, year, month))
              .filter((name) => /^\d{4}\.\d{2}\.\d{2}\.json$/.test(name))
              .sort() // 오름차순: 빠른 날짜가 위

            // 파일마다 요약만 꺼내기 (망가진 파일은 건너뛰기)
            const services = files.flatMap((name) => {
              try {
                const data = JSON.parse(readFileSync(join(root, year, month, name), 'utf-8'))
                if (!isServiceFile(data)) return []
                return [{ date: data.date, name: data.name, count: data.items.length }]
              } catch {
                return []
              }
            })
            return { month, services }
          })
          .filter((m) => m.services.length > 0) // 빈 달은 빼기
      }
    })
    .filter((y) => y.months.length > 0) // 빈 해는 빼기
}

export function loadService(date: string): ServiceFile {
  const file = serviceFilePath(date)
  if (!file || !existsSync(file)) throw new Error('예배 순서를 찾지 못했어요')
  const data = JSON.parse(readFileSync(file, 'utf-8'))
  if (!isServiceFile(data)) throw new Error('예배 순서 파일이 아니에요')
  return data
}

// 저장된 예배 순서 지우기 (+ 비어버린 월·연도 폴더 정리)
export function deleteService(date: string): void {
  const file = serviceFilePath(date)
  if (!file || !existsSync(file)) return

  unlinkSync(file) // 파일 지우기

  const monthDir = dirname(file) // ...\2026\11
  const yearDir = dirname(monthDir) // ...\2026
  for (const dir of [monthDir, yearDir]) {
    if (readdirSync(dir).length === 0) rmdirSync(dir) // 비었으면 폴더도 지우기
  }
}
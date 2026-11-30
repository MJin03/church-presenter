import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import { parseReference } from '../shared/reference'
import type { BibleBookInfo, TextSlide, VerseResult } from '../shared/types'

type BibleData = {
  version: string
  books: { id: number; name: string; abbr: string; chapters: string[][] }[]
}

// 불러온 성경 데이터 (프로그램 켜질 때 한 번 채움)
let bible: BibleData | null = null

// 프로그램 시작 시 성경 파일을 메모리에 올리기
export function loadBible(): void {
  const file = join(app.getAppPath(), 'resources', 'bible', 'krv.json')
  bible = JSON.parse(readFileSync(file, 'utf-8'))
}

// "창 1:1-5" → 슬라이드 목록
export function getVerses(query: string): VerseResult {
  if (!bible) return { ok: false, error: '성경 데이터를 불러오지 못했어요' }

  const ref = parseReference(query)
  if (!ref) return { ok: false, error: '형식을 확인해주세요 (예: 창 1:1-5)' }

  const book = bible.books[ref.bookId - 1]
  const chapter = book.chapters[ref.chapter - 1]
  if (!chapter) return { ok: false, error: `${book.name}은(는) ${book.chapters.length}장까지 있어요` }

  // 절 범위: 절이 없으면 장 전체, 끝 절이 없으면 시작 절 하나만
  const start = ref.start ?? 1
  const end = ref.end ?? ref.start ?? chapter.length

  if (start < 1 || end > chapter.length || start > end) {
    return { ok: false, error: `${book.name} ${ref.chapter}장은 ${chapter.length}절까지 있어요` }
  }

  const slides: TextSlide[] = []
  for (let v = start; v <= end; v++) {
    slides.push({ kind: 'text', ref: `${book.abbr} ${ref.chapter}:${v}`, text: chapter[v - 1] })
  }
  return { ok: true, slides }
}

// 성경 구조: 책마다 장 수, 장마다 절 수 (빠른 성경 버튼용)
export function getBibleStructure(): BibleBookInfo[] {
  if (!bible) return []
  return bible.books.map((b) => ({
    id: b.id,
    name: b.name,
    abbr: b.abbr,
    verseCounts: b.chapters.map((verses) => verses.length)
  }))
}
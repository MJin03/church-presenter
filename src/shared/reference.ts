import { BOOKS } from './books'

// "창 1:1-5" 같은 입력을 해석한 결과
export type Reference = {
  bookId: number // 1~66
  chapter: number
  start?: number // 시작 절 (없으면 장 전체)
  end?: number // 끝 절 (없으면 시작 절 하나만)
}

// 지원 형식: 창 1 / 창 1:1 / 창 1:1-5 / 창세기 1:1~5 / 창1:1-5 (띄어쓰기 자유)
const PATTERN = /^([가-힣]+)(\d+)(?::(\d+)(?:[-~](\d+))?)?$/

export function parseReference(input: string): Reference | null {
  const compact = input.replace(/\s+/g, '') // 띄어쓰기 전부 제거
  const match = compact.match(PATTERN)
  if (!match) return null

  const [, bookText, chapter, start, end] = match
  const book = BOOKS.find((b) => b.abbr === bookText || b.name === bookText)
  if (!book) return null

  return {
    bookId: book.id,
    chapter: Number(chapter),
    start: start ? Number(start) : undefined,
    end: end ? Number(end) : undefined
  }
}
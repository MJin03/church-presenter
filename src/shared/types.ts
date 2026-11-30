// 글자 슬라이드 (성경 구절)
export type TextSlide = {
  kind: 'text'
  ref: string // 장절 (예: '창 1:1')
  text: string // 본문
}

// 이미지 슬라이드 (자료실 PPT 한 장)
export type ImageSlide = {
  kind: 'image'
  ref: string // 표시용 이름 (예: '304장 · 2')
  src: string // 이미지 주소 (library://page/아이디/번호)
}

// 화면에 띄울 슬라이드 = 둘 중 하나
export type Slide = TextSlide | ImageSlide

// 구절 불러오기 결과
export type VerseResult = { ok: true; slides: TextSlide[] } | { ok: false; error: string }

// 자료실 분류: 찬송 / 교독문
export type LibraryCategory = 'hymn' | 'reading'

// 예배 순서의 항목 하나
export type ServiceItem = {
  id: string
  kind: 'bible' | LibraryCategory // 성경 / 찬송 / 교독문
  title: string
  slides: Slide[]
}

// 자료실 항목 하나 (PPT 하나)
export type LibraryEntry = {
  id: string
  category: LibraryCategory
  title: string
  pageCount: number
}

// 가져오기 결과
export type ImportResult = {
  imported: LibraryEntry[]
  failed: { file: string; error: string }[]
}

// 가져오기 진행 상황
export type ImportProgress = { done: number; total: number; title: string }

// 예배 순서 파일 (저장/불러오기 형식)
export type ServiceFile = {
    version: 1 // 파일 형식 버전
    name: string // 예배 이름 (Ex. 주일 예배)
    date: string // 예배 날짜 'YYYY-MM-DD'
    items: ServiceItem[]
    savedAt?: string // 저장한 시각
}

// 불러오기 목록용 요약
export type ServiceSummary = { date: string; name: string; count: number }
// month: '01' ~ '12'
export type ServiceMonth = { month: string; services: ServiceSummary[] }
// year: '2026'
export type ServiceYear = { year: string; months: ServiceMonth[] }
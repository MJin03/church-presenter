// ---------- 슬라이드 ----------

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
  label?: string // 작은 표시 (예: '1절') — 없을 수도 있음
}

export type Slide = TextSlide | ImageSlide

// 구절 불러오기 결과
export type VerseResult = { ok: true; slides: TextSlide[] } | { ok: false; error: string }

// ---------- 자료실 ----------

// 자료실 분류: 찬송가 / 교독문 / 사도신경 / 주기도문 / 기타
export type LibraryCategory = 'hymn' | 'reading' | 'creed' | 'lords' | 'etc'

// 자료실 항목 하나 (PPT 하나)
export type LibraryEntry = {
  id: string
  category: LibraryCategory
  title: string
  pageCount: number
  verses?: (number | null)[] // 장마다 몇 절인지 (찬송가만, 모르면 null)
}

// 가져오기 결과
export type ImportResult = {
  imported: LibraryEntry[]
  failed: { file: string; error: string }[]
}

// 가져오기 진행 상황
export type ImportProgress = { done: number; total: number; title: string }

// ---------- 예배 순서 ----------

// 예배 순서의 항목 하나
export type ServiceItem = {
  id: string
  kind: 'bible' | LibraryCategory // 성경 / 찬송가 / 교독문 / …
  title: string
  slides: Slide[]
}

// 예배 순서 파일 (저장·불러오기 형식)
export type ServiceFile = {
  version: 1
  name: string // 예배 이름
  date: string // 예배 날짜 'YYYY-MM-DD'
  items: ServiceItem[]
  savedAt?: string
}

// 불러오기 목록용 요약
export type ServiceSummary = { date: string; name: string; count: number }
export type ServiceMonth = { month: string; services: ServiceSummary[] }
export type ServiceYear = { year: string; months: ServiceMonth[] }
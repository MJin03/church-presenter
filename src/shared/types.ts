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
  label?: string // 작은 표시 (예: '1절')
}

// 분할 슬라이드 (구절 두 개를 좌우로)
export type SplitSlide = {
  kind: 'split'
  ref: string // 표시용 이름 (예: '창 19:24 / 마 10:15')
  left: TextSlide
  right: TextSlide
}

export type Slide = TextSlide | ImageSlide | SplitSlide

// 구절 불러오기 결과
export type VerseResult = { ok: true; slides: TextSlide[] } | { ok: false; error: string }

// ---------- 빠른 성경 ----------

export type BibleBookInfo = {
  id: number // 1~66
  name: string // '창세기'
  abbr: string // '창'
  verseCounts: number[] // verseCounts[장-1] = 그 장의 절 수
}

// ---------- 자료실 ----------

// 자료실 분류: 찬송가 / 교독문 / 특송 / 기도 / 광고 / 기타
export type LibraryCategory = 'hymn' | 'reading' | 'special' | 'prayer' | 'notice' | 'etc'

// 찬송가 출처: 성경책 찬송가 / 따로 올린 찬송
export type HymnSource = 'book' | 'custom'

export type LibraryEntry = {
  id: string
  category: LibraryCategory
  title: string
  pageCount: number
  verses?: (number | null)[] // 장마다 몇 절인지 (찬송가만)
  source?: HymnSource // 찬송가만: 성경책 / 따로 올린
  number?: number // 성경책 찬송가·교독문 번호
}

export type ImportResult = {
  imported: LibraryEntry[]
  failed: { file: string; error: string }[]
}

export type ImportProgress = { done: number; total: number; title: string }

// ---------- 예배 순서 ----------

export type ServiceItem = {
  id: string
  kind: 'bible' | LibraryCategory
  title: string
  slides: Slide[]
}

export type ServiceFile = {
  version: 1
  name: string // 예배 이름
  date: string // 'YYYY-MM-DD'
  items: ServiceItem[]
  savedAt?: string
}

export type ServiceSummary = { date: string; name: string; count: number }
export type ServiceMonth = { month: string; services: ServiceSummary[] }
export type ServiceYear = { year: string; months: ServiceMonth[] }

// ---------- 화면 설정 ----------

export type DisplaySettings = {
  background: string // 배경색 '#000000'
  textColor: string // 'auto'(자동) 또는 '#ffffff' 같은 색
  fontScale: number // 글자 크기 배율 (1 = 기본, 0.6 ~ 1.6)
}

// ---------- TV 연결 상태 ----------

export type TvStatus = {
  connected: boolean // TV(외부 모니터)가 연결돼 있는지
  width: number // TV 해상도 (실제 픽셀)
  height: number
  outputOpen: boolean // 송출 창이 열려 있는지
}
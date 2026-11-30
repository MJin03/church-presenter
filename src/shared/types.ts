// 화면에 띄울 슬라이드 하나
export type Slide = {
  ref: string // 장절 (예: '창 1:1')
  text: string // 본문
}

// 구절 불러오기 결과: 성공하면 슬라이드 목록, 실패하면 이유
export type VerseResult = { ok: true; slides: Slide[] } | { ok: false; error: string }

// 예배 순서의 항목 하나
export type ServiceItem = {
  id: string // 항목마다 고유한 이름표
  kind: 'bible' // 종류 (나중에 'images' = 찬송·교독문 추가 예정)
  title: string // 목록에 보일 제목 (예: '창 1:1-5')
  slides: Slide[] // 이 항목의 화면들
}

// 자료실 분류: 찬송 / 교독문
export type LibraryCategory = 'hymn' | 'reading'

// 자료실 항목 하나 (PPT 하나)
export type LibraryEntry = {
    id: string // 고유 번호 (= 이미지 폴더 이름)
    category: LibraryCategory
    title: string // 제목 (= PPT 파일명)
    pageCount: number // 슬라이드 수
}

// 가져오기 결과
export type ImportResult = {
    imported: LibraryEntry[] // 성공한 것
    failed: { file: string; error: string }[] // 실패한 것과 이유
}

// 가져오기 진행 상황
export type ImportProgress = { done: number; totla: number; title: string }
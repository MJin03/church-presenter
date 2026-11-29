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
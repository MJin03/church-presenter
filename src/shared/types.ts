// 화면에 띄울 슬라이드 하나
export type Slide = {
  ref: string // 장절 (예: '창 1:1')
  text: string // 본문
}

// 구절 불러오기 결과: 성공하면 슬라이드 목록, 실패하면 이유
export type VerseResult = { ok: true; slides: Slide[] } | { ok: false; error: string }
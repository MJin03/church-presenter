import type { Slide, SplitSlide, TextSlide } from '../../shared/types'

// 구절 목록으로 제목 만들기: '창 1:1' 또는 '창 1:1-5'
export function verseTitle(slides: TextSlide[]): string {
  const first = slides[0].ref
  if (slides.length === 1) return first
  const lastVerse = slides[slides.length - 1].ref.split(':')[1]
  return `${first}-${lastVerse}`
}

// 두 구절 목록을 짝지어 분할 화면 목록 만들기
// 길이가 다르면 짧은 쪽은 마지막 절을 계속 보여줌
export function pairSplit(left: TextSlide[], right: TextSlide[]): SplitSlide[] {
  const count = Math.max(left.length, right.length)
  return Array.from({ length: count }, (_, i) => {
    const l = left[Math.min(i, left.length - 1)]
    const r = right[Math.min(i, right.length - 1)]
    return { kind: 'split', ref: `${l.ref} / ${r.ref}`, left: l, right: r }
  })
}

// 슬라이드가 전부 '글자'인지 (= 분할에 쓸 수 있는 성경 본문인지)
export function isTextOnly(slides: Slide[]): slides is TextSlide[] {
  return slides.every((s) => s.kind === 'text')
}
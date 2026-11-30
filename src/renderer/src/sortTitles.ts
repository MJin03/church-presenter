// 첫 글자로 조 나누기: 한글 0 → 영어 1 → 숫자 2 → 그 외 3
function group(title: string): number {
  const first = title.trim().charAt(0)
  if (/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(first)) return 0
  if (/[a-zA-Z]/.test(first)) return 1
  if (/[0-9]/.test(first)) return 2
  return 3
}

// 정렬 비교 함수: ㄱ → a → 1 순, 같은 조 안에선 자연스러운 숫자 순
export function compareTitle(a: string, b: string): number {
  return group(a) - group(b) || a.localeCompare(b, 'ko', { numeric: true })
}
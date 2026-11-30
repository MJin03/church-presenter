// 오늘 날짜를 'YYYY-MM-DD'로 (내 컴퓨터 시간 기준)
// ⚠️ toISOString()은 UTC 기준이라 한국 새벽엔 어제 날짜가 나와서 쓰지 않음
export function todayISO(): string {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

// '2026-11-30' → '2026.11.30'
export function toDotted(iso: string): string {
  return iso.replaceAll('-', '.')
}

// 'YYYY-MM-DD' → 요일 번호 (0=일요일 … 6=토요일)
// ⚠️ new Date('2026-11-30')은 UTC로 해석되니까, 숫자로 쪼개서 내 시간 기준으로 만들기
export function weekdayOf(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

// 요일 한 글자 (예: '일')
export function weekdayLabel(iso: string): string {
  return '일월화수목금토'[weekdayOf(iso)]
}

// 요일별 기본 예배 이름
const NAMES: Record<number, string> = {
  0: '주일 예배',
  3: '수요 예배',
  5: '금요 예배'
}

export function defaultServiceName(iso: string): string {
  return NAMES[weekdayOf(iso)] ?? '예배' // 목록에 없는 요일은 그냥 '예배'
}
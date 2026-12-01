import type { DisplaySettings } from './types'

// 기본 설정: 검은 배경 + 자동 글자색 + 기본 크기
export const DEFAULT_DISPLAY: DisplaySettings = {
  background: '#000000',
  textColor: 'auto',
  fontScale: 1.2 // 기본 120%
}

// 팔레트 (피그마 디자인 그대로)
export const PALETTE_DARK = ['#1B2A4A', '#13203A', '#1E3B2F', '#3B1F2B', '#2D2A26', '#4A3F6B']
export const PALETTE_LIGHT = ['#F4EEE2', '#E8F1FB', '#EAF4EA', '#FBEDEE', '#FFF6DB', '#EFEAF8']

// '#1B2A4A' → 밝기 0~1 (WCAG 상대 휘도 공식)
function luminance(hex: string): number {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return 0
  const n = parseInt(match[1], 16) // 16진수 글자 → 숫자
  const channel = (v: number): number => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const r = (n >> 16) & 255 // 빨강
  const g = (n >> 8) & 255 // 초록
  const b = n & 255 // 파랑
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

// 밝은 배경인지 (0.179 = 흰 글씨와 검은 글씨의 대비가 같아지는 지점)
export const isLight = (hex: string): boolean => luminance(hex) > 0.179

// 배경에 맞는 글자색
export const autoTextColor = (background: string): string => (isLight(background) ? '#111318' : '#ffffff')

// 설정 → 실제로 쓸 색들
export function displayColors(s: DisplaySettings): { background: string; text: string; ref: string; line: string } {
  const light = isLight(s.background)
  return {
    background: s.background,
    text: s.textColor === 'auto' ? autoTextColor(s.background) : s.textColor,
    ref: light ? '#6b4f1d' : '#f2e6cc', // 장절: 밝은 배경엔 진한 갈색, 어두운 배경엔 크림색
    line: light ? '#8a6d3b' : '#b8a06a' // 장절 밑줄
  }
}

// CSS 변수 묶음 (React의 style={…}에 바로 넣기)
export function displayVars(s: DisplaySettings): Record<string, string> {
  const c = displayColors(s)
  return {
    '--out-bg': c.background,
    '--out-text': c.text,
    '--out-ref': c.ref,
    '--out-line': c.line,
    '--out-scale': String(s.fontScale)
  }
}
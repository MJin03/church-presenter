// 프로그램에 넣은 글꼴 (오프라인에서도 보이게 파일째 포함)
// TV는 멀리서 보니까 획이 또렷한 글꼴만 골랐어요
import '@fontsource/noto-serif-kr/400.css'
import '@fontsource/noto-serif-kr/700.css'
import '@fontsource/black-han-sans/400.css'
import type { FontKey } from '../../shared/types'

export const FONTS: { key: FontKey; label: string; family: string }[] = [
  { key: 'pretendard', label: '프리텐다드 (고딕 · 기본)', family: "'Pretendard Variable', Pretendard, sans-serif" },
  { key: 'serif', label: '노토 세리프 (명조 · 가사·말씀)', family: "'Noto Serif KR', serif" },
  { key: 'title', label: '블랙한산스 (굵은 제목)', family: "'Black Han Sans', sans-serif" }
]

// 글꼴 종류 → CSS font-family (목록에 없으면 기본 글꼴)
export const fontFamily = (key: FontKey): string => FONTS.find((f) => f.key === key)?.family ?? FONTS[0].family
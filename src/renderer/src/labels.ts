import type { LibraryCategory, ServiceItem } from '../../shared/types'

// 예배 순서 종류별 한글 이름
export const KIND_LABEL: Record<ServiceItem['kind'], string> = {
  bible: '성경',
  hymn: '찬송가',
  reading: '교독문',
  creed: '사도신경',
  lords: '주기도문',
  etc: '기타'
}

// 자료실 분류 (화면에 보일 순서대로)
export const LIBRARY_CATEGORIES: LibraryCategory[] = ['hymn', 'reading', 'creed', 'lords', 'etc']
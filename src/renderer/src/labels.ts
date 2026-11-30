import type { ServiceItem } from '../../shared/types'

// 예배 순서 종류별 한글 이름
export const KIND_LABEL: Record<ServiceItem['kind'], string> = {
    bible: '성경',
    hymn: '찬송',
    reading: '교독문'
}
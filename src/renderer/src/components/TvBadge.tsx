import type { TvStatus } from '../../../shared/types'

type Props = {
  status: TvStatus | null // 아직 모르면 null
  onRefresh: () => void // 눌렀을 때 (TV 다시 찾기 / 송출 창 다시 열기)
}

function TvBadge({ status, onRefresh }: Props): React.JSX.Element {
  let className = 'tv-badge'
  let text = 'TV 확인 중…'

  if (status) {
    if (!status.outputOpen) {
      className += ' warn'
      text = '⚠ 송출 창 닫힘 · 눌러서 다시 열기'
    } else if (status.connected) {
      className += ' ok'
      text = `● TV 연결됨 · ${status.width}×${status.height}`
    } else {
      className += ' off'
      text = '○ TV 없음 · 노트북 창에 표시 중'
    }
  }

  return (
    <button className={className} onClick={onRefresh} title="눌러서 TV 다시 찾기">
      {text}
    </button>
  )
}

export default TvBadge
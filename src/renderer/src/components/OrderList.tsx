import type { ServiceItem } from '../../../shared/types'

// 부모(App)에게서 받을 값들 = props
type Props = {
  items: ServiceItem[] // 순서 목록
  activeId: string | null // 지금 선택한 항목
  liveItemId: string | null // 지금 TV에 나가는 항목
  onSelect: (id: string) => void // 항목 클릭 시
  onRemove: (id: string) => void // 삭제 버튼 클릭 시
  onMove: (id: string, dir: -1 | 1) => void // 위/아래 버튼 클릭 시
}

function OrderList({ items, activeId, liveItemId, onSelect, onRemove, onMove }: Props): React.JSX.Element {
  if (items.length === 0) {
    return <p className="order-empty">아직 순서가 없어요. 위에서 본문을 추가하세요.</p>
  }

  return (
    <ol className="order-list">
      {items.map((item, i) => {
        let className = 'order-item'
        if (item.id === activeId) className += ' active'
        if (item.id === liveItemId) className += ' live'

        return (
          <li key={item.id} className={className} onClick={() => onSelect(item.id)}>
            <span className="order-num">{i + 1}</span>

            <div className="order-body">
              <div className="order-title">
                <span className="order-tag">성경</span>
                <strong>{item.title}</strong>
              </div>
              <small>{item.slides.length}절</small>
            </div>

            {item.id === liveItemId && <span className="order-live">송출</span>}

            {/* 버튼 클릭이 항목 클릭으로 번지지 않게 stopPropagation */}
            <div className="order-actions">
              <button title="위로" onClick={(e) => { e.stopPropagation(); onMove(item.id, -1) }}>▲</button>
              <button title="아래로" onClick={(e) => { e.stopPropagation(); onMove(item.id, 1) }}>▼</button>
              <button title="삭제" onClick={(e) => { e.stopPropagation(); onRemove(item.id) }}>✕</button>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default OrderList
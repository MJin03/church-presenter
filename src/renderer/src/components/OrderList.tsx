import type { ServiceItem } from '../../../shared/types'
import { KIND_LABEL } from '../labels'


type Props = {
  items: ServiceItem[]
  activeId: string | null
  liveItemId: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onMove: (id: string, dir: -1 | 1) => void
}

function OrderList({ items, activeId, liveItemId, onSelect, onRemove, onMove }: Props): React.JSX.Element {
  if (items.length === 0) {
    return <p className="order-empty">아직 순서가 없어요. 본문을 추가하거나 자료실에서 고르세요.</p>
  }

  return (
    <ol className="order-list">
      {items.map((item, i) => {
        let className = 'order-item'
        if (item.id === activeId) className += ' active'
        if (item.id === liveItemId) className += ' live'
        const unit = item.kind === 'bible' ? '절' : '장'

        return (
          <li key={item.id} className={className} onClick={() => onSelect(item.id)}>
            <span className="order-num">{i + 1}</span>

            <div className="order-body">
              <div className="order-title">
                <span className={`order-tag ${item.kind}`}>{KIND_LABEL[item.kind]}</span>
                <strong>{item.title}</strong>
              </div>
              <small>
                {item.slides.length}
                {unit}
              </small>
            </div>

            {item.id === liveItemId && <span className="order-live">송출</span>}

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
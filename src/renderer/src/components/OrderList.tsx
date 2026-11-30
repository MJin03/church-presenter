import { useState } from 'react'
import type { ServiceItem } from '../../../shared/types'
import { KIND_LABEL } from '../labels'

type Props = {
  items: ServiceItem[]
  activeId: string | null
  liveItemId: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onReorder: (id: string, toIndex: number) => void // 끌어서 놓은 자리로 옮기기
}

function OrderList({ items, activeId, liveItemId, onSelect, onRemove, onReorder }: Props): React.JSX.Element {
  const [dragId, setDragId] = useState<string | null>(null) // 끌고 있는 항목
  const [dropIndex, setDropIndex] = useState<number | null>(null) // 놓일 자리 (0 ~ items.length)

  const resetDrag = (): void => {
    setDragId(null)
    setDropIndex(null)
  }

  if (items.length === 0) {
    return <p className="order-empty">아직 순서가 없어요. 본문을 추가하거나 자료실에서 고르세요.</p>
  }

  return (
    <ol className="order-list">
      {items.map((item, i) => {
        let className = 'order-item'
        if (item.id === activeId) className += ' active'
        if (item.id === liveItemId) className += ' live'
        if (item.id === dragId) className += ' dragging'
        if (dropIndex === i) className += ' drop-before'
        if (dropIndex === items.length && i === items.length - 1) className += ' drop-after'
        const unit = item.kind === 'bible' ? '절' : '장'

        return (
          <li
            key={item.id}
            className={className}
            draggable
            onClick={() => onSelect(item.id)}
            onDragStart={(e) => {
              setDragId(item.id)
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', item.id)
            }}
            onDragOver={(e) => {
              e.preventDefault() // 이게 있어야 '여기 놓을 수 있다'로 인정돼요
              const rect = e.currentTarget.getBoundingClientRect()
              const after = e.clientY > rect.top + rect.height / 2
              setDropIndex(after ? i + 1 : i)
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (dragId !== null && dropIndex !== null) onReorder(dragId, dropIndex)
              resetDrag()
            }}
            onDragEnd={resetDrag}
          >
            <span className="order-handle" title="끌어서 순서 바꾸기">
              ⋮⋮
            </span>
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
              <button
                title="삭제"
                onClick={(e) => {
                  e.stopPropagation()
                  onRemove(item.id)
                }}
              >
                ✕
              </button>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default OrderList
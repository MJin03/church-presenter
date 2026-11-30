import { useEffect, useRef } from 'react'
import type { ServiceItem } from '../../../shared/types'
import { KIND_LABEL } from '../labels'

type Props = {
  item: ServiceItem // 지금 선택한 순서 항목
  index: number // 그 안에서 지금 위치
  started: boolean // 송출을 시작했는지
  onSelect: (i: number) => void // 썸네일 클릭 시 (바로 송출)
}

function PageStrip({ item, index, started, onSelect }: Props): React.JSX.Element {
  const listRef = useRef<HTMLDivElement>(null)

  // 위치가 바뀌면 그 썸네일이 보이도록 가로 스크롤 자동 이동
  useEffect(() => {
    listRef.current
      ?.querySelector('.thumb.focus')
      ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [index, item.id])

  const unit = item.kind === 'bible' ? '절' : '장'

  return (
    <div className="page-strip">
      <div className="strip-header">
        <span className={`order-tag ${item.kind}`}>{KIND_LABEL[item.kind]}</span>
        <strong>{item.title}</strong>
        <span className="strip-count">
          {item.slides.length}
          {unit}
        </span>
        <span className="strip-hint">← → 이동 · 숫자 누르면 바로 이동</span>
      </div>

      <div className="strip-list" ref={listRef}>
        {item.slides.map((s, i) => {
          const isCurrent = started && i === index // 지금 TV에 나가는 장
          const isNext = started ? i === index + 1 : i === index // 다음에 나갈 장
          let className = 'thumb'
          if (isCurrent) className += ' current'
          if (isNext) className += ' next'
          if (i === index) className += ' focus'

          return (
            <button key={s.ref} className={className} onClick={() => onSelect(i)}>
              <div className="thumb-media">
                {s.kind === 'image' ? (
                  <img src={s.src} alt="" loading="lazy" />
                ) : (
                  <div className="thumb-text">
                    <strong>{s.ref}</strong>
                    <span>{s.text}</span>
                  </div>
                )}
              </div>
              <div className="thumb-foot">
                <span>{i + 1}</span>
                {s.kind === 'image' && s.label && <span className="thumb-verse">{s.label}</span>}
                {isCurrent && <span className="thumb-state live">송출</span>}
                {isNext && <span className="thumb-state">다음</span>}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default PageStrip
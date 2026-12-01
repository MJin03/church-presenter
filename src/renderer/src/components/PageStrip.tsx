import { useEffect, useRef } from 'react'
import type { ServiceItem, Slide } from '../../../shared/types'
import { KIND_LABEL } from '../labels'
import CustomSlideView from './CustomSlideView'

type Props = {
  item: ServiceItem
  index: number
  started: boolean
  onSelect: (i: number) => void
}

// 썸네일 안쪽: 종류마다 다르게
function ThumbMedia({ slide }: { slide: Slide }): React.JSX.Element {
  if (slide.kind === 'image') return <img src={slide.src} alt="" loading="lazy" />
  if (slide.kind === 'custom') return <CustomSlideView slide={slide} />
  if (slide.kind === 'split') {
    return (
      <div className="thumb-text thumb-split">
        <strong>{slide.left.ref}</strong>
        <strong>{slide.right.ref}</strong>
        <span>분할 화면</span>
      </div>
    )
  }
  return (
    <div className="thumb-text">
      <strong>{slide.ref}</strong>
      <span>{slide.text}</span>
    </div>
  )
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
          const isCurrent = started && i === index
          const isNext = started ? i === index + 1 : i === index
          let className = 'thumb'
          if (isCurrent) className += ' current'
          if (isNext) className += ' next'
          if (i === index) className += ' focus'

          return (
            <button key={i} className={className} onClick={() => onSelect(i)}>
              <div className="thumb-media">
                <ThumbMedia slide={s} />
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
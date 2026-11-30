import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Slide, TextSlide } from '../../shared/types'

// 본문 글자 크기 범위 (화면 높이 대비 비율)
const MAX_RATIO = 0.065 // 일반 화면 최대
const MAX_RATIO_SPLIT = 0.055 // 분할 화면 최대 (칸이 좁아서 조금 작게)
const MIN_RATIO = 0.03 // 최소 (이보다 작으면 뒤에서 안 보임)

// 구절 한 칸 (장절 + 본문)
function TextColumn({ slide }: { slide: TextSlide }): React.JSX.Element {
  return (
    <div className="output-col">
      <div className="output-ref">{slide.ref}</div>
      <p className="output-text">{slide.text}</p>
    </div>
  )
}

function OutputScreen(): React.JSX.Element {
  const [slide, setSlide] = useState<Slide | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    return window.api.onSlide((s) => setSlide(s))
  }, [])

  // 화면에 들어가는 가장 큰 글자 크기 찾기 (분할이면 두 칸을 같은 크기로)
  useLayoutEffect(() => {
    const fit = (): void => {
      const container = containerRef.current
      if (!container) return
      const texts = Array.from(container.querySelectorAll<HTMLElement>('.output-text'))
      if (texts.length === 0) return

      const height = window.innerHeight
      let low = height * MIN_RATIO
      let high = height * (texts.length > 1 ? MAX_RATIO_SPLIT : MAX_RATIO)

      // 이진 탐색: 두 칸 모두 같은 크기로 넣어보고, 하나라도 넘치면 더 작게
      for (let step = 0; step < 12; step++) {
        const mid = (low + high) / 2
        texts.forEach((t) => (t.style.fontSize = `${mid}px`))
        if (container.scrollHeight > container.clientHeight) high = mid
        else low = mid
      }
      texts.forEach((t) => (t.style.fontSize = `${low}px`))
    }

    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [slide])

  if (!slide) return <div className="output" />

  if (slide.kind === 'image') {
    return (
      <div className="output output-image">
        <img src={slide.src} alt="" />
      </div>
    )
  }

  if (slide.kind === 'split') {
    return (
      <div className="output output-split" ref={containerRef}>
        <TextColumn slide={slide.left} />
        <div className="output-divider" />
        <TextColumn slide={slide.right} />
      </div>
    )
  }

  return (
    <div className="output" ref={containerRef}>
      <TextColumn slide={slide} />
    </div>
  )
}

export default OutputScreen
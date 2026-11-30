import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Slide } from '../../shared/types'

const MAX_RATIO = 0.065
const MIN_RATIO = 0.03

function OutputScreen(): React.JSX.Element {
  const [slide, setSlide] = useState<Slide | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    const unsubscribe = window.api.onSlide((s) => setSlide(s))
    return unsubscribe
  }, [])

  // 글자 크기 자동 맞춤 (이미지 슬라이드일 땐 textRef가 없어서 그냥 넘어감)
  useLayoutEffect(() => {
    const fit = (): void => {
      const container = containerRef.current
      const text = textRef.current
      if (!container || !text) return

      const height = window.innerHeight
      let low = height * MIN_RATIO
      let high = height * MAX_RATIO
      for (let step = 0; step < 12; step++) {
        const mid = (low + high) / 2
        text.style.fontSize = `${mid}px`
        if (container.scrollHeight > container.clientHeight) high = mid
        else low = mid
      }
      text.style.fontSize = `${low}px`
    }

    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [slide])

  if (!slide) return <div className="output" />

  // PPT 이미지: 비율 유지하며 화면에 꽉 맞추기 (4:3이면 양옆 검게)
  if (slide.kind === 'image') {
    return (
      <div className="output output-image">
        <img src={slide.src} alt="" />
      </div>
    )
  }

  return (
    <div className="output" ref={containerRef}>
      <div className="output-ref">{slide.ref}</div>
      <p className="output-text" ref={textRef}>
        {slide.text}
      </p>
    </div>
  )
}

export default OutputScreen
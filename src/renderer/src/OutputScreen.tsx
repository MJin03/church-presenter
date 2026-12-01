import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { DisplaySettings, Slide, TextSlide } from '../../shared/types'
import { DEFAULT_DISPLAY, displayVars } from '../../shared/display'
import CustomSlideView from './components/CustomSlideView'

// 본문 글자 크기 범위 (화면 높이 대비 비율)
const MAX_RATIO = 0.065 // 일반 화면 최대
const MAX_RATIO_SPLIT = 0.055 // 분할 화면 최대
const MIN_RATIO = 0.03 // 최소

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
  const [display, setDisplay] = useState<DisplaySettings>(DEFAULT_DISPLAY)
  const containerRef = useRef<HTMLDivElement>(null)

  // 구절 받기: 켜질 때 마지막 화면을 물어보고, 이후엔 새 화면이 오면 받기
  useEffect(() => {
    window.api.getCurrentSlide().then(setSlide)
    return window.api.onSlide((s) => setSlide(s))
  }, [])

  // 화면 설정: 처음에 받아오고, 바뀌면 메인이 알려줌
  useEffect(() => {
    window.api.getDisplay().then(setDisplay)
    return window.api.onDisplay(setDisplay)
  }, [])

  // 글자 크기 자동 맞춤 (설정의 배율만큼 기준을 키우거나 줄임, 분할이면 두 칸 같은 크기로)
  useLayoutEffect(() => {
    const fit = (): void => {
      const container = containerRef.current
      if (!container) return
      const texts = Array.from(container.querySelectorAll<HTMLElement>('.output-text'))
      if (texts.length === 0) return

      const height = window.innerHeight
      const scale = display.fontScale
      let low = height * MIN_RATIO * Math.min(1, scale)
      let high = height * (texts.length > 1 ? MAX_RATIO_SPLIT : MAX_RATIO) * scale

      // 이진 탐색: 들어가는 가장 큰 크기 찾기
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
  }, [slide, display])

  // 블랙(null)은 설정과 상관없이 항상 검정
  if (!slide) return <div className="output" />

  const style = displayVars(display) as React.CSSProperties

  if (slide.kind === 'image') {
    return (
      <div className="output output-image" style={style}>
        <img src={slide.src} alt="" />
      </div>
    )
  }

  // 직접 만든 슬라이드: 16:9 무대에 그대로 (화면 설정 색은 안 씀)
  if (slide.kind === 'custom') {
    return (
      <div className="output output-custom">
        <CustomSlideView slide={slide} />
      </div>
    )
  }

  if (slide.kind === 'split') {
    return (
      <div className="output output-split" style={style} ref={containerRef}>
        <TextColumn slide={slide.left} />
        <div className="output-divider" />
        <TextColumn slide={slide.right} />
      </div>
    )
  }

  return (
    <div className="output" style={style} ref={containerRef}>
      <TextColumn slide={slide} />
    </div>
  )
}

export default OutputScreen
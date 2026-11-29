import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Slide } from '../../shared/types'

// 본문 글자 크기 범위 (화면 높이 대비 비율)
const MAX_RATIO = 0.065 // 최대: 화면 높이의 6.5% (짧은 절)
const MIN_RATIO = 0.03 // 최소: 화면 높이의 3% (이보다 작으면 뒤에서 안 보임)

function OutputScreen(): React.JSX.Element {
  const [slide, setSlide] = useState<Slide | null>(null)

  // 실제 화면 요소를 가리키는 '손잡이' (크기를 재려고)
  const containerRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLParagraphElement>(null)

  // 구절 받기 (이전과 같음)
  useEffect(() => {
    const unsubscribe = window.api.onSlide((s) => setSlide(s))
    return unsubscribe
  }, [])

  // 구절이 바뀔 때마다: 화면에 들어가는 가장 큰 글자 크기 찾기
  useLayoutEffect(() => {
    const fit = (): void => {
      const container = containerRef.current
      const text = textRef.current
      if (!container || !text) return

      const height = window.innerHeight
      let low = height * MIN_RATIO // 여기까진 들어간다고 가정
      let high = height * MAX_RATIO // 여기서부턴 넘칠 수 있음

      // 이진 탐색: 범위를 절반씩 줄여가며 딱 맞는 크기 찾기
      for (let step = 0; step < 12; step++) {
        const mid = (low + high) / 2
        text.style.fontSize = `${mid}px`
        const overflows = container.scrollHeight > container.clientHeight
        if (overflows) high = mid // 넘침 → 더 작게
        else low = mid // 들어감 → 더 크게 시도
      }
      text.style.fontSize = `${low}px` // 들어가는 것 중 가장 큰 크기로 확정
    }

    fit()
    window.addEventListener('resize', fit) // 창 크기가 바뀌면 다시 맞추기
    return () => window.removeEventListener('resize', fit)
  }, [slide])

  if (!slide) return <div className="output" />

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
import type { Slide, TextSlide } from '../../../shared/types'

type Props = {
  slide: Slide | null | undefined // 보여줄 화면 (없으면 검은 화면)
  overlay?: string // 위에 덮어 쓸 안내 글자 (예: '블랙 화면 중')
}

// 구절 한 칸 (장절 + 본문)
function CanvasColumn({ slide }: { slide: TextSlide }): React.JSX.Element {
  return (
    <div className="canvas-col">
      <div className="canvas-ref">{slide.ref}</div>
      <p className="canvas-body">{slide.text}</p>
    </div>
  )
}

// TV 화면을 16:9 비율로 축소해서 그대로 보여주기
function SlideCanvas({ slide, overlay }: Props): React.JSX.Element {
  return (
    <div className="canvas">
      {slide?.kind === 'image' && <img src={slide.src} alt="" />}

      {slide?.kind === 'text' && (
        <div className="canvas-text">
          <CanvasColumn slide={slide} />
        </div>
      )}

      {slide?.kind === 'split' && (
        <div className="canvas-text canvas-split">
          <CanvasColumn slide={slide.left} />
          <div className="canvas-divider" />
          <CanvasColumn slide={slide.right} />
        </div>
      )}

      {overlay && <div className="canvas-overlay">{overlay}</div>}
    </div>
  )
}

export default SlideCanvas
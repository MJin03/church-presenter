import type { DisplaySettings, Slide, TextSlide } from '../../../shared/types'
import { displayVars } from '../../../shared/display'
import CustomSlideView from './CustomSlideView'

type Props = {
  slide: Slide | null | undefined
  overlay?: string
  display?: DisplaySettings
}

function CanvasColumn({ slide }: { slide: TextSlide }): React.JSX.Element {
  return (
    <div className="canvas-col">
      <div className="canvas-ref">{slide.ref}</div>
      <p className="canvas-body">{slide.text}</p>
    </div>
  )
}

// TV 화면을 16:9 비율로 축소해서 그대로 보여주기
function SlideCanvas({ slide, overlay, display }: Props): React.JSX.Element {
  const style = slide && display ? (displayVars(display) as React.CSSProperties) : undefined

  return (
    <div className="canvas" style={style}>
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

      {slide?.kind === 'custom' && <CustomSlideView slide={slide} />}

      {overlay && <div className="canvas-overlay">{overlay}</div>}
    </div>
  )
}

export default SlideCanvas
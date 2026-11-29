import { useEffect, useState } from 'react'
import type { Slide } from './types'
import { unsubscribe } from 'diagnostics_channel'

function OutputScreen(): React.JSX.Element {
    // 지금 띄울 구절 (처음엔 없음 → 검은 화면)
    const [slide, setSlide] = useState<Slide | null>(null)

    // 화면에 처음 나타날 때 한 번: "구절 오면 알려줘" 등록
    useEffect(() => {
        const unsubscribe = window.api.onSlide((s) => setSlide(s))
        // 화면이 사라질 대: 등록 해제 (귀 떼기)
        return unsubscribe
    }, [])

    // 아직 받은 구절이 없으면 빈 검은 화면
    if (!slide) return <div className="output" />

    return (
        <div className = "output">
            <div className = "output-ref">{slide.ref}</div>
            <p className = "output-text">{slide.text}</p>
        </div>
    )
}

export default OutputScreen
import type { Slide } from '../../../shared/types'

// 슬라이드 하나를 조작 창 카드 안에 보여주기
function SlideView({ slide }: { slide: Slide }): React.JSX.Element {
    if (slide.kind === 'image') {
        // 여기선 TypeScript가 slide.src가 있다는 걸 앎
        return <img className="preview-img" src={slide.src} alt={slide.ref} />
    }
    // 여기선 slide.text가 있는 걸 앎
    return (
        <>
        <strong>{slide.ref}</strong>
        <p>{slide.text}</p>
        </>
    )
}

export default SlideView
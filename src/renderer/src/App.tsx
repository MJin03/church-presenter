import { useEffect, useState } from 'react'
import type { Slide } from '../../shared/types'

function App(): React.JSX.Element {
  const [query, setQuery] = useState('창 1:1-5') // 입력창 글자
  const [slides, setSlides] = useState<Slide[]>([]) // 불러온 구절 목록
  const [index, setIndex] = useState(0) // 목록에서 지금 위치
  const [started, setStarted] = useState(false) // 이 목록을 TV에 띄우기 시작했는지
  const [error, setError] = useState('') // 오류 메시지
  const [live, setLive] = useState<Slide | null>(null) // 지금 TV에 나가는 구절

  // 불러오기: 목록만 준비하고 TV는 건드리지 않음 (대기 상태)
  const load = async (): Promise<void> => {
    try {
      const result = await window.api.getVerses(query)
      if (result.ok) {
        setSlides(result.slides)
        setIndex(0)
        setStarted(false)
        setError('')
        ;(document.activeElement as HTMLElement | null)?.blur()
      } else {
        setError(`${result.error} (기존 목록은 그대로예요)`)
      }
    } catch (e) {
      setError(`불러오기 실패: ${String(e)}`)
    }
  }

  // i번째 절을 TV에 바로 송출
  const show = (i: number): void => {
    const slide = slides[i]
    if (!slide) return
    setIndex(i)
    setStarted(true)
    setLive(slide)
    window.api.showSlide(slide)
  }

  // 아직 시작 전이면 지금 절(1절)부터, 시작했으면 다음/이전 절로
  const next = (): void => show(started ? Math.min(index + 1, slides.length - 1) : index)
  const prev = (): void => show(started ? Math.max(index - 1, 0) : index)

  // 키보드 단축키
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return // 입력 중엔 무시
      if (slides.length === 0) return

      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault()
        next()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        prev()
      } else if (e.key === 'Enter') {
        e.preventDefault()
        show(index)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [slides, index, next, prev, show])

  const current = started ? slides[index] : undefined // 지금 TV에 나가는 절
  const upcoming = started ? slides[index + 1] : undefined // 다음에 나갈 절

  return (
    <main className="app">
      <h1>Church Presenter</h1>

      <div className="search-row">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') load()
            if (e.key === 'Escape') e.currentTarget.blur()
          }}
          placeholder="예: 창 1:1-5"
        />
        <button onClick={load}>불러오기</button>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="verse-list">
        {slides.map((s, i) => {
          let className = 'verse'
          if (i === index) className += started ? ' live' : ' active' // 송출 중=빨강, 대기=파랑
          return (
            <button key={s.ref} className={className} onClick={() => show(i)}>
              {s.ref}
            </button>
          )
        })}
      </div>

      {/* 시작 전: 대기 안내 */}
      {slides.length > 0 && !started && (
        <div className="preview waiting">
          대기 중 · Space 또는 Enter를 누르면 <strong>{slides[index].ref}</strong>부터 시작해요
        </div>
      )}

      {/* 시작 후: 지금 TV 화면 */}
      {current && (
        <div className="preview live-card">
          <div className="preview-label live">송출 중</div>
          <strong>{current.ref}</strong>
          <p>{current.text}</p>
        </div>
      )}

      {/* 시작 후: 다음에 나올 절 */}
      {upcoming && (
        <div className="preview next-card">
          <div className="preview-label">다음 절</div>
          <strong>{upcoming.ref}</strong>
          <p>{upcoming.text}</p>
        </div>
      )}

      <p className="live-info">TV 화면: {live ? live.ref : '없음'}</p>
      <p className="shortcuts">Space / → 다음 절 · ← 이전 절 · Enter 지금 절 송출 · Esc 입력창 나가기</p>
    </main>
  )
}

export default App
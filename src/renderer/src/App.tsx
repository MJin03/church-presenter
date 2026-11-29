import { useState } from 'react'
import type { Slide } from '../../shared/types'

function App(): React.JSX.Element {
  const [query, setQuery] = useState('창 1:1-5') // 입력창 글자
  const [slides, setSlides] = useState<Slide[]>([]) // 불러온 구절 목록
  const [index, setIndex] = useState(0) // 지금 고른 구절 번호
  const [error, setError] = useState('') // 오류 메시지
  const [live, setLive] = useState<Slide | null>(null) // TV에 나가는 구절

  // 불러오기: 메인에게 묻고, 답이 올 때까지 기다림(await)
  const load = async (): Promise<void> => {
    try {
      const result = await window.api.getVerses(query)
      if (result.ok) {
        setSlides(result.slides)
        setIndex(0)
        setError('')
      } else {
        setError(`${result.error} (기존 목록은 그대로예요)`)
      }
    } catch (e) {
      // 통신 자체가 실패한 경우 (다리 누락, 메인 오류 등)
      setError(`불러오기 실패: ${String(e)}`)
    }
  }

  const selected = slides[index] // 고른 구절 (없으면 undefined)

  const send = (): void => {
    if (!selected) return
    window.api.showSlide(selected)
    setLive(selected)
  }

  return (
    <main className="app">
      <h1>Church Presenter</h1>

      {/* 입력창: Enter 또는 버튼으로 불러오기 */}
      <div className="search-row">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') load()
          }}
          placeholder="예: 창 1:1-5"
        />
        <button onClick={load}>불러오기</button>
      </div>

      {/* 오류가 있을 때만 보여주기 */}
      {error && <p className="error">{error}</p>}

      <div className="verse-list">
        {slides.map((s, i) => (
          <button
            key={s.ref}
            className={i === index ? 'verse active' : 'verse'}
            onClick={() => setIndex(i)}
          >
            {s.ref}
          </button>
        ))}
      </div>

      {/* 고른 구절이 있을 때만 미리보기 */}
      {selected && (
        <div className="preview">
          <div className="preview-label">미리보기</div>
          <strong>{selected.ref}</strong>
          <p>{selected.text}</p>
        </div>
      )}

      <button className="send" onClick={send} disabled={!selected}>
        송출 ▶
      </button>
      <p className="live-info">송출 중: {live ? live.ref : '없음'}</p>
    </main>
  )
}

export default App
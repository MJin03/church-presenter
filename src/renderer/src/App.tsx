import { useEffect, useState } from 'react'
import type { ServiceItem, Slide } from '../../shared/types'
import OrderList from './components/OrderList'
import LibraryPanel from './components/LibraryPanel'

// 구절 목록으로 순서 제목 만들기: '창 1:1' 또는 '창 1:1-5'
function makeTitle(slides: Slide[]): string {
  const first = slides[0].ref
  if (slides.length === 1) return first
  const lastVerse = slides[slides.length - 1].ref.split(':')[1] // '창 1:5' → '5'
  return `${first}-${lastVerse}`
}

function App(): React.JSX.Element {
  const [query, setQuery] = useState('') // 입력창 글자
  const [items, setItems] = useState<ServiceItem[]>([]) // 예배 순서 목록
  const [activeId, setActiveId] = useState<string | null>(null) // 선택한 순서 항목
  const [index, setIndex] = useState(0) // 그 항목 안에서 지금 위치
  const [started, setStarted] = useState(false) // 그 항목을 TV에 띄우기 시작했는지
  const [error, setError] = useState('')
  const [live, setLive] = useState<Slide | null>(null) // 마지막으로 송출한 구절
  const [liveItemId, setLiveItemId] = useState<string | null>(null) // 송출 중인 순서 항목
  const [blackout, setBlackout] = useState(false)

  const activeItem = items.find((it) => it.id === activeId)
  const slides = activeItem ? activeItem.slides : []

  // 순서 항목 선택: TV는 그대로, 대기 상태로
  // (단, 지금 송출 중인 항목으로 돌아오면 보던 절 위치 유지)
  const select = (id: string): void => {
    setActiveId(id)
    const item = items.find((it) => it.id === id)
    if (item && id === liveItemId && live) {
      setIndex(Math.max(item.slides.findIndex((s) => s.ref === live.ref), 0))
      setStarted(true)
    } else {
      setIndex(0)
      setStarted(false)
    }
  }

  // 본문 추가: 메인에서 구절을 받아 순서 맨 끝에 붙이기
  const addItem = async (): Promise<void> => {
    if (!query.trim()) return
    try {
      const result = await window.api.getVerses(query)
      if (!result.ok) {
        setError(result.error)
        return
      }
      const item: ServiceItem = {
        id: `${Date.now()}-${Math.random()}`, // 겹치지 않는 고유 이름표
        kind: 'bible',
        title: makeTitle(result.slides),
        slides: result.slides
      }
      setItems((prev) => [...prev, item]) // 기존 목록 + 새 항목
      setActiveId(item.id)
      setIndex(0)
      setStarted(false)
      setQuery('')
      setError('')
      ;(document.activeElement as HTMLElement | null)?.blur()
    } catch (e) {
      setError(`불러오기 실패: ${String(e)}`)
    }
  }

  const removeItem = (id: string): void => {
    setItems((prev) => prev.filter((it) => it.id !== id))
    if (id === activeId) setActiveId(null)
  }

  // 순서 바꾸기: i번째와 i+dir번째 자리 맞바꾸기
  const moveItem = (id: string, dir: -1 | 1): void => {
    setItems((prev) => {
      const i = prev.findIndex((it) => it.id === id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= prev.length) return prev // 맨 위/아래면 그대로
      const copy = [...prev]
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
      return copy
    })
  }

  // ↑/↓: 이전/다음 순서 항목으로
  const selectSibling = (dir: -1 | 1): void => {
    if (items.length === 0) return
    const i = items.findIndex((it) => it.id === activeId)
    const j = i < 0 ? 0 : Math.min(Math.max(i + dir, 0), items.length - 1)
    select(items[j].id)
  }

  // i번째 절을 TV에 바로 송출
  const show = (i: number): void => {
    const slide = slides[i]
    if (!slide) return
    setIndex(i)
    setStarted(true)
    setLive(slide)
    setLiveItemId(activeId)
    setBlackout(false)
    window.api.showSlide(slide)
  }

  const next = (): void => show(started ? Math.min(index + 1, slides.length - 1) : index)
  const prev = (): void => show(started ? Math.max(index - 1, 0) : index)

  const toggleBlackout = (): void => {
    if (blackout) {
      setBlackout(false)
      window.api.showSlide(live)
    } else {
      setBlackout(true)
      window.api.showSlide(null)
    }
  }

  // 키보드 단축키
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      if (e.code === 'KeyB') {
        e.preventDefault()
        toggleBlackout()
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        selectSibling(-1)
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        selectSibling(1)
        return
      }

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
  }, [slides, index, next, prev, show, toggleBlackout, selectSibling])

  const current = started ? slides[index] : undefined
  const upcoming = started ? slides[index + 1] : undefined

  return (
    <main className="app">
      {/* ---------- 왼쪽: 예배 순서 ---------- */}
      <aside className="sidebar">
        <h1>Church Presenter</h1>

        <div className="add-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addItem()
              if (e.key === 'Escape') e.currentTarget.blur()
            }}
            placeholder="예: 창 1:1-5"
          />
          <button onClick={addItem}>추가</button>
        </div>
        {error && <p className="error">{error}</p>}

        <h2>예배 순서</h2>
        <OrderList
          items={items}
          activeId={activeId}
          liveItemId={liveItemId}
          onSelect={select}
          onRemove={removeItem}
          onMove={moveItem}
        />
        <LibraryPanel />
      </aside>

      {/* ---------- 오른쪽: 송출 영역 ---------- */}
      <section className="stage">
        {blackout && <div className="blackout-banner">● TV 블랙 화면 중 · B를 누르면 돌아와요</div>}

        {!activeItem && <p className="stage-empty">왼쪽에서 본문을 추가하거나 선택하세요</p>}

        {activeItem && (
          <>
            <h2 className="stage-title">{activeItem.title}</h2>

            <div className="verse-list">
              {slides.map((s, i) => {
                let className = 'verse'
                if (i === index) className += started ? ' live' : ' active'
                return (
                  <button key={s.ref} className={className} onClick={() => show(i)}>
                    {s.ref}
                  </button>
                )
              })}
            </div>

            {!started && (
              <div className="preview waiting">
                대기 중 · Space 또는 Enter를 누르면 <strong>{slides[index].ref}</strong>부터 시작해요
              </div>
            )}

            {current && (
              <div className="preview live-card">
                <div className="preview-label live">{blackout ? '송출 중 (블랙으로 가림)' : '송출 중'}</div>
                <strong>{current.ref}</strong>
                <p>{current.text}</p>
              </div>
            )}

            {upcoming && (
              <div className="preview next-card">
                <div className="preview-label">다음 절</div>
                <strong>{upcoming.ref}</strong>
                <p>{upcoming.text}</p>
              </div>
            )}
          </>
        )}

        <div className="bottom-row">
          <button className={blackout ? 'blackout-btn on' : 'blackout-btn'} onClick={toggleBlackout}>
            {blackout ? '블랙 해제 (B)' : '블랙 화면 (B)'}
          </button>
          <p className="live-info">TV 화면: {blackout ? '블랙' : live ? live.ref : '없음'}</p>
        </div>

        <p className="shortcuts">
          ↑↓ 순서 이동 · Space / → 다음 절 · ← 이전 절 · Enter 지금 절 송출 · B 블랙 · Esc 입력창 나가기
        </p>
      </section>
    </main>
  )
}

export default App
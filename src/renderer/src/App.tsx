import { useEffect, useRef, useState } from 'react'
import type { LibraryEntry, ServiceFile, ServiceItem, Slide, SplitSlide, TextSlide } from '../../shared/types'
import { defaultServiceName, todayISO, toDotted } from '../../shared/dates'
import { pairSplit, verseTitle } from './split'
import OrderList from './components/OrderList'
import LibraryModal from './components/LibraryModal'
import PageStrip from './components/PageStrip'
import ServiceBar from './components/ServiceBar'
import ServiceBrowser from './components/ServiceBrowser'
import SlideCanvas from './components/SlideCanvas'
import QuickBible from './components/QuickBible'
import SplitBuilder from './components/SplitBuilder'

type Theme = 'light' | 'dark'

const newId = (): string => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

const loadTheme = (): Theme => {
  try {
    return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function App(): React.JSX.Element {
  // ---- 화면 테마 ----
  const [theme, setTheme] = useState<Theme>(loadTheme)

  // ---- 예배 정보 ----
  const [serviceName, setServiceName] = useState(defaultServiceName(todayISO()))
  const [serviceDate, setServiceDate] = useState(todayISO())
  const [restored, setRestored] = useState(false)
  const [saveStatus, setSaveStatus] = useState('')
  const [browserOpen, setBrowserOpen] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [splitOpen, setSplitOpen] = useState(false) // 분할 작업 화면

  // ---- 순서 · 송출 ----
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<ServiceItem[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const [started, setStarted] = useState(false)
  const [error, setError] = useState('')
  const [live, setLive] = useState<Slide | null>(null)
  const [liveItemId, setLiveItemId] = useState<string | null>(null)
  const [liveIndex, setLiveIndex] = useState(0)
  const [blackout, setBlackout] = useState(false)
  const [jump, setJump] = useState('')
  const jumpTimer = useRef<number | null>(null)

  const activeItem = items.find((it) => it.id === activeId)
  const liveItem = items.find((it) => it.id === liveItemId)
  const slides = activeItem ? activeItem.slides : []
  const modalOpen = browserOpen || libraryOpen

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // 저장이 안 돼도 화면 테마는 바뀌어 있으니 넘어감
    }
  }, [theme])

  const currentService = (): ServiceFile => ({ version: 1, name: serviceName, date: serviceDate, items })

  // ---------- 저장 · 불러오기 ----------

  useEffect(() => {
    window.api
      .loadAutosave()
      .then((data) => {
        if (data) {
          setItems(data.items)
          setServiceName(data.name)
          setServiceDate(data.date)
          setSaveStatus('지난번 작업을 불러왔어요')
        }
      })
      .finally(() => setRestored(true))
  }, [])

  useEffect(() => {
    if (!restored) return
    window.api.autosaveService({ version: 1, name: serviceName, date: serviceDate, items })
  }, [items, serviceName, serviceDate, restored])

  const applyService = (data: ServiceFile): void => {
    setItems(data.items)
    setServiceName(data.name)
    setServiceDate(data.date)
    setActiveId(null)
    setIndex(0)
    setStarted(false)
    setLiveItemId(null)
  }

  const newService = (): void => {
    if (items.length > 0 && !window.confirm('지금 순서를 비우고 새 예배를 시작할까요?')) return
    const today = todayISO()
    applyService({ version: 1, name: defaultServiceName(today), date: today, items: [] })
    setSaveStatus('새 예배를 시작했어요')
  }

  const changeDate = (date: string): void => {
    if (serviceName === defaultServiceName(serviceDate)) setServiceName(defaultServiceName(date))
    setServiceDate(date)
  }

  const saveService = async (): Promise<void> => {
    try {
      const path = await window.api.saveService(currentService())
      if (path) setSaveStatus(`${toDotted(serviceDate)} 예배로 저장했어요`)
    } catch (e) {
      setSaveStatus(`저장 실패: ${String(e)}`)
    }
  }

  const pickService = async (date: string): Promise<void> => {
    try {
      const data = await window.api.loadService(date)
      applyService(data)
      setBrowserOpen(false)
      setSaveStatus(`${toDotted(data.date)} 예배를 불러왔어요`)
    } catch (e) {
      setSaveStatus(`불러오기 실패: ${String(e)}`)
    }
  }

  // ---------- 순서 편집 ----------

  const clearJump = (): void => {
    if (jumpTimer.current) window.clearTimeout(jumpTimer.current)
    jumpTimer.current = null
    setJump('')
  }

  const select = (id: string): void => {
    setActiveId(id)
    clearJump()
    if (id === liveItemId && live) {
      setIndex(liveIndex)
      setStarted(true)
    } else {
      setIndex(0)
      setStarted(false)
    }
  }

  const appendItem = (item: ServiceItem): void => {
    setItems((prev) => [...prev, item])
    setActiveId(item.id)
    setIndex(0)
    setStarted(false)
    clearJump()
  }

  // 성경 본문 추가: '창 1:1-5' 하나, 또는 '창 19:24 / 마 10:15' 분할 (빠른 방법)
  const addBible = async (): Promise<void> => {
    const parts = query
      .split('/')
      .map((p) => p.trim())
      .filter(Boolean)
    if (parts.length === 0) return
    if (parts.length > 2) {
      setError('분할은 두 구절까지만 돼요 (예: 창 19:24 / 마 10:15)')
      return
    }

    try {
      const results = await Promise.all(parts.map((p) => window.api.getVerses(p)))
      const lists: TextSlide[][] = []
      for (const result of results) {
        if (!result.ok) {
          setError(result.error)
          return
        }
        lists.push(result.slides)
      }

      if (lists.length === 1) {
        appendItem({ id: newId(), kind: 'bible', title: verseTitle(lists[0]), slides: lists[0] })
      } else {
        const title = `${verseTitle(lists[0])} / ${verseTitle(lists[1])}`
        appendItem({ id: newId(), kind: 'bible', title, slides: pairSplit(lists[0], lists[1]) })
      }
      setQuery('')
      setError('')
      ;(document.activeElement as HTMLElement | null)?.blur()
    } catch (e) {
      setError(`불러오기 실패: ${String(e)}`)
    }
  }

  const addLibrary = (entry: LibraryEntry): void => {
    const pages = Array.from({ length: entry.pageCount }, (_, i): Slide => {
      const verse = entry.verses?.[i]
      return {
        kind: 'image',
        ref: `${entry.title} · ${i + 1}`,
        src: `library://page/${entry.id}/${i + 1}`,
        label: verse ? `${verse}절` : undefined
      }
    })

    const unit = entry.category === 'reading' ? '번' : '장'
    const numbered = entry.number !== undefined && (entry.source === 'book' || entry.category === 'reading')
    let title = entry.title
    if (numbered) {
      const num = `${entry.number}${unit}`
      title = entry.title.trim() === String(entry.number) ? num : `${num} ${entry.title}`
    }

    appendItem({ id: newId(), kind: entry.category, title, slides: pages })
  }

  const removeItem = (id: string): void => {
    setItems((prev) => prev.filter((it) => it.id !== id))
    if (id === activeId) setActiveId(null)
  }

  const reorderItem = (id: string, toIndex: number): void => {
    setItems((prev) => {
      const from = prev.findIndex((it) => it.id === id)
      if (from < 0) return prev
      const copy = [...prev]
      const [moved] = copy.splice(from, 1)
      const target = from < toIndex ? toIndex - 1 : toIndex
      copy.splice(target, 0, moved)
      return copy
    })
  }

  const selectSibling = (dir: -1 | 1): void => {
    if (items.length === 0) return
    const i = items.findIndex((it) => it.id === activeId)
    const j = i < 0 ? 0 : Math.min(Math.max(i + dir, 0), items.length - 1)
    select(items[j].id)
  }

  // ---------- 송출 ----------

  const showFrom = (item: ServiceItem, i: number): void => {
    const slide = item.slides[i]
    if (!slide) return
    setActiveId(item.id)
    setIndex(i)
    setStarted(true)
    setLive(slide)
    setLiveItemId(item.id)
    setLiveIndex(i)
    setBlackout(false)
    window.api.showSlide(slide)
  }

  const show = (i: number): void => {
    if (activeItem) showFrom(activeItem, i)
  }

  const next = (): void => show(started ? Math.min(index + 1, slides.length - 1) : index)
  const prev = (): void => show(started ? Math.max(index - 1, 0) : index)

  const pressDigit = (digit: string): void => {
    const buffer = (jump + digit).slice(0, 3)
    const n = Number(buffer)
    if (jumpTimer.current) window.clearTimeout(jumpTimer.current)

    const go = (): void => {
      clearJump()
      if (n >= 1 && n <= slides.length) show(n - 1)
    }

    const canGrow = Number(buffer + '0') <= slides.length
    if (!canGrow) {
      go()
      return
    }
    setJump(buffer)
    jumpTimer.current = window.setTimeout(go, 700)
  }

  const toggleBlackout = (): void => {
    if (blackout) {
      setBlackout(false)
      window.api.showSlide(live)
    } else {
      setBlackout(true)
      window.api.showSlide(null)
    }
  }

  const quickShow = async (abbr: string, chapter: number, verse: number): Promise<void> => {
    const title = `${abbr} ${chapter}장`
    let item = items.find((it) => it.kind === 'bible' && it.title === title)
    if (!item) {
      const result = await window.api.getVerses(`${abbr} ${chapter}`)
      if (!result.ok) {
        setError(result.error)
        return
      }
      const created: ServiceItem = { id: newId(), kind: 'bible', title, slides: result.slides }
      setItems((prev) => [...prev, created])
      item = created
    }
    showFrom(item, verse - 1)
  }

  // 분할 작업 화면 완료: 예배 순서에 넣고, 원하면 바로 송출 → 원래 화면으로 복귀
  const finishSplit = (title: string, splitSlides: SplitSlide[], goLive: boolean): void => {
    const item: ServiceItem = { id: newId(), kind: 'bible', title, slides: splitSlides }
    setSplitOpen(false)
    if (goLive) {
      setItems((prev) => [...prev, item])
      showFrom(item, 0)
    } else {
      appendItem(item)
    }
  }

  // ---------- 키보드 ----------

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (modalOpen) return
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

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

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        pressDigit(e.key)
        return
      }
      if (e.key === 'Escape') {
        clearJump()
        return
      }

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
  }, [modalOpen, slides, index, jump, next, prev, show, pressDigit, toggleBlackout, selectSibling])

  // 다음에 나갈 화면 (시작 전이면 첫 장)
  const upcoming = started ? slides[index + 1] : slides[index]

  // 오른쪽 '다음' 칸의 상태 글자
  let nextInfo = ''
  if (activeItem) {
    if (!started) nextInfo = '대기 · Space로 시작'
    else nextInfo = upcoming ? `${index + 2} / ${slides.length}` : '마지막'
  }

  return (
    <div className="app">
      {/* ========== 위쪽 바 ========== */}
      <header className="topbar panel">
        <div className="brand">Church Presenter</div>
        <ServiceBar
          name={serviceName}
          date={serviceDate}
          status={saveStatus}
          onNameChange={setServiceName}
          onDateChange={changeDate}
          onNew={newService}
          onOpen={() => setBrowserOpen(true)}
          onSave={saveService}
        />
        <div className="theme-toggle">
          {(['light', 'dark'] as Theme[]).map((t) => (
            <button key={t} className={theme === t ? 'active' : ''} onClick={() => setTheme(t)}>
              {t === 'light' ? '☀ 라이트' : '☾ 다크'}
            </button>
          ))}
        </div>
      </header>

      {/* ========== 왼쪽: 예배 순서 ========== */}
      <aside className="left panel">
        <div className="panel-head">
          <h2>예배 순서</h2>
          <span className="panel-count">{items.length}개</span>
        </div>

        <div className="add-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addBible()
              if (e.key === 'Escape') e.currentTarget.blur()
            }}
            placeholder="성경 본문 (예: 창 1:1-5)"
          />
          <button onClick={addBible}>추가</button>
        </div>
        {error && <p className="error">{error}</p>}

        <div className="tool-row">
          <button className="open-library" onClick={() => setLibraryOpen(true)}>
            자료실
          </button>
          <button className="open-split" onClick={() => setSplitOpen(true)}>
            분할 화면
          </button>
        </div>

        <OrderList
          items={items}
          activeId={activeId}
          liveItemId={liveItemId}
          onSelect={select}
          onRemove={removeItem}
          onReorder={reorderItem}
        />

        <p className="panel-hint">드래그로 순서 변경 · ↑↓ 항목 이동</p>
      </aside>

      {/* ========== 가운데: 지금 TV 화면 (또는 분할 작업 화면) ========== */}
      <section className={splitOpen ? 'center panel' : 'center panel live-view'}>
        {splitOpen ? (
          <SplitBuilder items={items} onCancel={() => setSplitOpen(false)} onDone={finishSplit} />
        ) : (
          <>
            <div className="center-head">
              <span className="live-pill">● 송출 중</span>
              <h2>{blackout ? '블랙 화면' : (liveItem?.title ?? (live ? live.ref : 'TV 화면'))}</h2>
              {liveItem && !blackout && (
                <span className="center-count">
                  {liveIndex + 1} / {liveItem.slides.length}
                </span>
              )}
              <span className="live-ref">{!blackout && live ? live.ref : ''}</span>
            </div>

            <div className="center-canvas">
              <SlideCanvas
                slide={blackout ? null : live}
                overlay={blackout ? '블랙 화면 중' : !live ? '아직 송출 전이에요' : undefined}
              />
            </div>

            <div className="center-nav">
              <button className="ghost" onClick={prev} disabled={!activeItem}>
                ◀ 이전 <kbd>←</kbd>
              </button>
              <button onClick={next} disabled={!activeItem}>
                {started ? '다음 ▶' : '시작 ▶'} <kbd>Space</kbd>
              </button>
              <button className={blackout ? 'blackout-btn on' : 'blackout-btn'} onClick={toggleBlackout}>
                {blackout ? '블랙 해제' : '블랙'} <kbd>B</kbd>
              </button>
              {jump && <span className="jump-box">{jump}번으로 이동…</span>}
              <span className="center-help">숫자 = 바로 이동 · Enter = 지금 장 다시</span>
            </div>
          </>
        )}
      </section>

      {/* ========== 오른쪽: 다음 화면 + 빠른 성경 ========== */}
      <aside className="right panel">
        <div className="next-head">
          <span className="next-pill">다음</span>
          <strong>{activeItem?.title ?? '고른 항목 없음'}</strong>
          <span className="live-ref">{nextInfo}</span>
        </div>

        <div className="next-canvas">
          <SlideCanvas
            slide={upcoming}
            overlay={!activeItem ? '예배 순서에서 고르세요' : !upcoming ? '마지막 장이에요' : undefined}
          />
        </div>

        <QuickBible liveRef={live?.kind === 'text' ? live.ref : null} onPick={quickShow} />
      </aside>

      {/* ========== 아래: 페이지 줄 ========== */}
      {activeItem && <PageStrip item={activeItem} index={index} started={started} onSelect={show} />}

      {browserOpen && <ServiceBrowser onPick={pickService} onClose={() => setBrowserOpen(false)} />}
      {libraryOpen && <LibraryModal onAdd={addLibrary} onClose={() => setLibraryOpen(false)} />}
    </div>
  )
}

export default App
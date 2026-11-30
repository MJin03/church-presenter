import { useEffect, useRef, useState } from 'react'
import type { LibraryEntry, ServiceFile, ServiceItem, Slide } from '../../shared/types'
import { defaultServiceName, todayISO, toDotted } from '../../shared/dates'
import { KIND_LABEL } from './labels'
import OrderList from './components/OrderList'
import LibraryModal from './components/LibraryModal'
import PageStrip from './components/PageStrip'
import ServiceBar from './components/ServiceBar'
import ServiceBrowser from './components/ServiceBrowser'
import SlideCanvas from './components/SlideCanvas'
import QuickBible from './components/QuickBible'

type Theme = 'light' | 'dark'

const newId = (): string => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

// 지난번 테마 불러오기 (localStorage = 브라우저가 기억해주는 작은 저장 공간)
const loadTheme = (): Theme => {
  try {
    return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

// 구절 목록으로 순서 제목 만들기: '창 1:1' 또는 '창 1:1-5'
function makeTitle(slides: Slide[]): string {
  const first = slides[0].ref
  if (slides.length === 1) return first
  const lastVerse = slides[slides.length - 1].ref.split(':')[1]
  return `${first}-${lastVerse}`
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

  // ---- 순서 · 송출 ----
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<ServiceItem[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const [started, setStarted] = useState(false)
  const [error, setError] = useState('')
  const [live, setLive] = useState<Slide | null>(null) // 지금 TV 화면
  const [liveItemId, setLiveItemId] = useState<string | null>(null) // TV에 나가는 항목
  const [liveIndex, setLiveIndex] = useState(0) // 그 항목에서 몇 번째 장
  const [blackout, setBlackout] = useState(false)
  const [jump, setJump] = useState('')
  const jumpTimer = useRef<number | null>(null)

  const activeItem = items.find((it) => it.id === activeId)
  const slides = activeItem ? activeItem.slides : []
  const modalOpen = browserOpen || libraryOpen

  // 테마가 바뀌면 화면 전체에 적용 + 기억
  useEffect(() => {
    document.documentElement.dataset.theme = theme // <html data-theme="dark">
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
      setIndex(liveIndex) // 송출 중인 항목으로 돌아오면 보던 위치 그대로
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

  const addBible = async (): Promise<void> => {
    if (!query.trim()) return
    try {
      const result = await window.api.getVerses(query)
      if (!result.ok) {
        setError(result.error)
        return
      }
      appendItem({ id: newId(), kind: 'bible', title: makeTitle(result.slides), slides: result.slides })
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

    // 예배 순서 제목: 번호가 있는 자료(성경책 찬송가·교독문)는 번호를 앞에
    // 제목이 숫자뿐이면 '23번', 아니면 '529장 온유한 주님의 음성'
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

  // 어떤 항목의 i번째 장을 TV로 (항목을 직접 받아서, 방금 추가한 항목도 바로 송출 가능)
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

  // 빠른 성경: 그 장을 예배 순서에 넣고(이미 있으면 재사용) 고른 절을 바로 TV로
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

  // ---------- 키보드 ----------

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (modalOpen) return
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

  // 가운데 미리보기 = 다음에 나갈 화면 (시작 전이면 첫 장)
  const upcoming = started ? slides[index + 1] : slides[index]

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

        <button className="open-library" onClick={() => setLibraryOpen(true)}>
          자료실 · 찬송가 · 교독문 · 사도신경 · 주기도문
        </button>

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

      {/* ========== 가운데: 다음 화면 미리보기 ========== */}
      <section className="center panel">
        {activeItem ? (
          <>
            <div className="center-head">
              <span className={`order-tag ${activeItem.kind}`}>{KIND_LABEL[activeItem.kind]}</span>
              <h2>{activeItem.title}</h2>
              <span className="center-count">
                {started ? `${index + 1} / ${slides.length}` : `대기 중 · ${slides.length}장`}
              </span>
              <span className="center-badge">다음 화면 미리보기 · TV에 안 보임</span>
            </div>

            <div className="center-canvas">
              {upcoming ? (
                <SlideCanvas slide={upcoming} />
              ) : (
                <div className="canvas canvas-end">마지막 장이에요</div>
              )}
            </div>

            <div className="center-nav">
              <button className="ghost" onClick={prev}>
                ◀ 이전 <kbd>←</kbd>
              </button>
              <button onClick={next}>
                {started ? '다음 ▶' : '시작 ▶'} <kbd>Space</kbd>
              </button>
              {jump && <span className="jump-box">{jump}번으로 이동…</span>}
              <span className="center-help">숫자 = 바로 이동 · Enter = 지금 장 다시 · B = 블랙</span>
            </div>
          </>
        ) : (
          <p className="empty">왼쪽에서 본문을 추가하거나, 오른쪽 빠른 성경·자료실에서 고르세요</p>
        )}
      </section>

      {/* ========== 오른쪽: TV 화면 + 빠른 성경 ========== */}
      <aside className="right panel">
        <div className="live-head">
          <span className="live-pill">● 송출</span>
          <strong>TV 화면</strong>
          <span className="live-ref">{blackout ? '블랙' : (live?.ref ?? '없음')}</span>
        </div>

        <SlideCanvas slide={blackout ? null : live} overlay={blackout ? '블랙 화면 중' : undefined} />

        <button className={blackout ? 'blackout-btn on' : 'blackout-btn'} onClick={toggleBlackout}>
          {blackout ? '블랙 해제' : '블랙 화면'} <kbd>B</kbd>
        </button>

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
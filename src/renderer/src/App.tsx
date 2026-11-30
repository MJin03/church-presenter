import { useEffect, useRef, useState } from 'react'
import type { LibraryEntry, ServiceFile, ServiceItem, Slide } from '../../shared/types'
import { defaultServiceName, todayISO, toDotted } from '../../shared/dates'
import OrderList from './components/OrderList'
import LibraryModal from './components/LibraryModal'
import SlideView from './components/SlideView'
import PageStrip from './components/PageStrip'
import ServiceBar from './components/ServiceBar'
import ServiceBrowser from './components/ServiceBrowser'

const newId = (): string => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

// 구절 목록으로 순서 제목 만들기: '창 1:1' 또는 '창 1:1-5'
function makeTitle(slides: Slide[]): string {
  const first = slides[0].ref
  if (slides.length === 1) return first
  const lastVerse = slides[slides.length - 1].ref.split(':')[1]
  return `${first}-${lastVerse}`
}

function App(): React.JSX.Element {
  // ---- 예배 정보 ----
  const [serviceName, setServiceName] = useState(defaultServiceName(todayISO()))
  const [serviceDate, setServiceDate] = useState(todayISO())
  const [restored, setRestored] = useState(false)
  const [saveStatus, setSaveStatus] = useState('')
  const [browserOpen, setBrowserOpen] = useState(false) // 불러오기 창
  const [libraryOpen, setLibraryOpen] = useState(false) // 자료실 창

  // ---- 순서 · 송출 ----
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<ServiceItem[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const [started, setStarted] = useState(false)
  const [error, setError] = useState('')
  const [live, setLive] = useState<Slide | null>(null)
  const [liveItemId, setLiveItemId] = useState<string | null>(null)
  const [blackout, setBlackout] = useState(false)
  const [jump, setJump] = useState('')
  const jumpTimer = useRef<number | null>(null)

  const activeItem = items.find((it) => it.id === activeId)
  const slides = activeItem ? activeItem.slides : []
  const modalOpen = browserOpen || libraryOpen // 창이 열려 있으면 송출 단축키 끄기

  const currentService = (): ServiceFile => ({
    version: 1,
    name: serviceName,
    date: serviceDate,
    items
  })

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

  // 날짜 변경: 이름이 기본 이름 그대로면 새 날짜의 요일에 맞게 같이 바꾸기
  const changeDate = (date: string): void => {
    if (serviceName === defaultServiceName(serviceDate)) {
      setServiceName(defaultServiceName(date))
    }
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
    const item = items.find((it) => it.id === id)
    if (item && id === liveItemId && live) {
      setIndex(Math.max(item.slides.findIndex((s) => s.ref === live.ref), 0))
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

  // 자료실 항목(PPT) 추가: 장마다 이미지 슬라이드 + 절 표시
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
    appendItem({ id: newId(), kind: entry.category, title: entry.title, slides: pages })
  }

  const removeItem = (id: string): void => {
    setItems((prev) => prev.filter((it) => it.id !== id))
    if (id === activeId) setActiveId(null)
  }

  // 끌어서 놓은 자리로 옮기기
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

  // 숫자 누르면 이동: 더 붙을 수 없으면 즉시, 붙을 수 있으면 0.7초 기다렸다가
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

  const current = started ? slides[index] : undefined
  const upcoming = started ? slides[index + 1] : undefined

  return (
    <main className="app">
      <aside className="sidebar">
        <h1>Church Presenter</h1>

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
          자료실에서 추가 (찬송가 · 교독문 · 사도신경 · 주기도문 · 기타)
        </button>

        <h2>예배 순서</h2>
        <OrderList
          items={items}
          activeId={activeId}
          liveItemId={liveItemId}
          onSelect={select}
          onRemove={removeItem}
          onReorder={reorderItem}
        />
      </aside>

      <section className="stage">
        <div className="stage-main">
          {blackout && <div className="blackout-banner">● TV 블랙 화면 중 · B를 누르면 돌아와요</div>}
          {jump && <div className="jump-box">{jump}번으로 이동…</div>}

          {!activeItem && <p className="stage-empty">왼쪽에서 본문을 추가하거나 자료실에서 고르세요</p>}

          {activeItem && !started && (
            <div className="preview waiting">
              대기 중 · Space 또는 Enter를 누르면 <strong>{slides[index].ref}</strong>부터 시작해요
            </div>
          )}

          {current && (
            <div className="preview live-card">
              <div className="preview-label live">{blackout ? '송출 중 (블랙으로 가림)' : '송출 중'}</div>
              <SlideView slide={current} />
            </div>
          )}

          {upcoming && (
            <div className="preview next-card">
              <div className="preview-label">다음</div>
              <SlideView slide={upcoming} />
            </div>
          )}

          <div className="bottom-row">
            <button className={blackout ? 'blackout-btn on' : 'blackout-btn'} onClick={toggleBlackout}>
              {blackout ? '블랙 해제 (B)' : '블랙 화면 (B)'}
            </button>
            <p className="live-info">TV 화면: {blackout ? '블랙' : live ? live.ref : '없음'}</p>
          </div>

          <p className="shortcuts">
            ↑↓ 순서 이동 · Space / → 다음 · ← 이전 · 숫자 바로 이동 · Enter 지금 장 송출 · B 블랙
          </p>
        </div>

        {activeItem && <PageStrip item={activeItem} index={index} started={started} onSelect={show} />}
      </section>

      {browserOpen && <ServiceBrowser onPick={pickService} onClose={() => setBrowserOpen(false)} />}
      {libraryOpen && <LibraryModal onAdd={addLibrary} onClose={() => setLibraryOpen(false)} />}
    </main>
  )
}

export default App
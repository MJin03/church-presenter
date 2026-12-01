import { useEffect, useRef, useState } from 'react'
import type {
  DisplaySettings,
  LibraryEntry,
  ServiceFile,
  ServiceItem,
  Slide,
  SplitSlide,
  TextSlide,
  TvStatus
} from '../../shared/types'
import { defaultServiceName, todayISO, toDotted } from '../../shared/dates'
import { DEFAULT_DISPLAY } from '../../shared/display'
import { pairSplit, verseTitle } from './split'
import OrderList from './components/OrderList'
import LibraryModal from './components/LibraryModal'
import PageStrip from './components/PageStrip'
import ServiceBar from './components/ServiceBar'
import ServiceBrowser from './components/ServiceBrowser'
import SlideCanvas from './components/SlideCanvas'
import QuickBible from './components/QuickBible'
import SplitBuilder from './components/SplitBuilder'
import DisplaySettingsModal from './components/DisplaySettingsModal'
import TvBadge from './components/TvBadge'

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

function App(): React.JSX.Element {
  // ---- 화면 테마 ----
  const [theme, setTheme] = useState<Theme>(loadTheme)

  // ---- 예배 정보 ----
  const [serviceName, setServiceName] = useState(defaultServiceName(todayISO()))
  const [serviceDate, setServiceDate] = useState(todayISO())
  const [restored, setRestored] = useState(false) // 자동 저장본 복구가 끝났는지
  const [saveStatus, setSaveStatus] = useState('')

  // ---- 열려 있는 창 ----
  const [browserOpen, setBrowserOpen] = useState(false) // 불러오기 창
  const [libraryOpen, setLibraryOpen] = useState(false) // 자료실 창
  const [splitOpen, setSplitOpen] = useState(false) // 분할 작업 화면
  const [settingsOpen, setSettingsOpen] = useState(false) // 화면 설정 창

  // ---- 화면 설정 · TV ----
  const [display, setDisplay] = useState<DisplaySettings>(DEFAULT_DISPLAY)
  const [tv, setTv] = useState<TvStatus | null>(null)

  // ---- 순서 · 송출 ----
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<ServiceItem[]>([])
  const [activeId, setActiveId] = useState<string | null>(null) // 고른 항목
  const [index, setIndex] = useState(0) // 고른 항목 안에서 지금 위치
  const [started, setStarted] = useState(false) // 고른 항목을 송출 시작했는지
  const [error, setError] = useState('')
  const [live, setLive] = useState<Slide | null>(null) // 지금 TV 화면
  const [liveItemId, setLiveItemId] = useState<string | null>(null) // TV에 나가는 항목
  const [liveIndex, setLiveIndex] = useState(0) // 그 항목에서 몇 번째 장
  const [blackout, setBlackout] = useState(false)
  const [jump, setJump] = useState('') // 입력 중인 숫자 (바로 이동)
  const jumpTimer = useRef<number | null>(null)

  const activeItem = items.find((it) => it.id === activeId)
  const liveItem = items.find((it) => it.id === liveItemId)
  const slides = activeItem ? activeItem.slides : []
  const modalOpen = browserOpen || libraryOpen || settingsOpen // 창이 열려 있으면 송출 단축키 끄기

  // ---------- 테마 · 화면 설정 · TV ----------

  // 테마가 바뀌면 화면 전체에 적용 + 기억
  useEffect(() => {
    document.documentElement.dataset.theme = theme // <html data-theme="dark">
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // 저장이 안 돼도 화면 테마는 바뀌어 있으니 넘어감
    }
  }, [theme])

  // 화면 설정 불러오기
  useEffect(() => {
    window.api.getDisplay().then(setDisplay)
  }, [])

  // 화면 설정 바꾸기: 화면에 바로 반영 + 메인에 저장 (메인이 TV에도 알려줌)
  const updateDisplay = (next: DisplaySettings): void => {
    setDisplay(next)
    window.api.setDisplay(next)
  }

  // TV 상태: 처음에 물어보고, 바뀌면 메인이 알려줌
  useEffect(() => {
    window.api.getTvStatus().then(setTv)
    return window.api.onTvStatus(setTv)
  }, [])

  // 상태 표시를 누르면: TV 다시 찾기 (송출 창이 닫혔으면 다시 열기)
  const refreshTv = async (): Promise<void> => setTv(await window.api.refreshTv())

  // ---------- 저장 · 불러오기 ----------

  const currentService = (): ServiceFile => ({ version: 1, name: serviceName, date: serviceDate, items })

  // 처음 한 번: 자동 저장본 복구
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

  // 순서·이름·날짜가 바뀔 때마다 자동 저장 (복구가 끝난 뒤부터!)
  useEffect(() => {
    if (!restored) return
    window.api.autosaveService({ version: 1, name: serviceName, date: serviceDate, items })
  }, [items, serviceName, serviceDate, restored])

  // 불러온 예배로 화면 상태 정리 (TV는 그대로)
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

  // 순서 항목 고르기: TV는 그대로 (송출 중인 항목으로 돌아오면 보던 위치 그대로)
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

  // 순서 맨 끝에 항목 붙이고 바로 고르기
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
      // 구절들을 동시에 요청하고 전부 올 때까지 기다리기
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

  // 자료실 항목(PPT·사진) 추가: 장마다 이미지 슬라이드 + 절 표시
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

    // 번호가 있는 자료(성경책 찬송가·교독문)는 번호를 제목 앞에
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

  // 끌어서 놓은 자리로 옮기기
  const reorderItem = (id: string, toIndex: number): void => {
    setItems((prev) => {
      const from = prev.findIndex((it) => it.id === id)
      if (from < 0) return prev
      const copy = [...prev]
      const [moved] = copy.splice(from, 1)
      const target = from < toIndex ? toIndex - 1 : toIndex // 앞에서 하나 빠지면 한 칸 당겨짐
      copy.splice(target, 0, moved)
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

  // ---------- 송출 ----------

  // 어떤 항목의 i번째 장을 TV로 (항목을 직접 받아서, 방금 만든 항목도 바로 송출 가능)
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

  // 시작 전이면 지금 장부터, 시작했으면 다음/이전 장으로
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

  // 블랙 화면 켜기/끄기 (끄면 마지막 화면으로 복귀)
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
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return // 입력 중엔 무시

      // B: 블랙 (한글 모드여도 되게 e.code로)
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
        <TvBadge status={tv} onRefresh={refreshTv} />
        <button className="ghost settings-btn" onClick={() => setSettingsOpen(true)}>
          ⚙ 화면 설정
        </button>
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
          <SplitBuilder
            items={items}
            display={display}
            onCancel={() => setSplitOpen(false)}
            onDone={finishSplit}
          />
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
                display={display}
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
            display={display}
            overlay={!activeItem ? '예배 순서에서 고르세요' : !upcoming ? '마지막 장이에요' : undefined}
          />
        </div>

        <QuickBible liveRef={live?.kind === 'text' ? live.ref : null} onPick={quickShow} />
      </aside>

      {/* ========== 아래: 페이지 줄 ========== */}
      {activeItem && <PageStrip item={activeItem} index={index} started={started} onSelect={show} />}

      {/* ========== 창(모달) ========== */}
      {browserOpen && <ServiceBrowser onPick={pickService} onClose={() => setBrowserOpen(false)} />}
      {libraryOpen && <LibraryModal onAdd={addLibrary} onClose={() => setLibraryOpen(false)} />}
      {settingsOpen && (
        <DisplaySettingsModal
          value={display}
          sample={live}
          onChange={updateDisplay}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}

export default App
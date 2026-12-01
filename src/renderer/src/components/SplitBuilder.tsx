import { useState } from 'react'
import type { DisplaySettings, ServiceItem, SplitSlide, TextSlide } from '../../../shared/types'
import { isTextOnly, pairSplit, verseTitle } from '../split'
import SlideCanvas from './SlideCanvas'
import QuickBible from './QuickBible'

// 한쪽(왼쪽 또는 오른쪽)에 고른 구절
type Side = { title: string; slides: TextSlide[] }

type PickTab = 'search' | 'quick' // 검색 / 빠른 성경

// ---------- 한쪽 고르기 ----------

type SideProps = {
  label: string
  side: Side | null
  items: ServiceItem[]
  onChange: (side: Side) => void
}

function SidePicker({ label, side, items, onChange }: SideProps): React.JSX.Element {
  const [tab, setTab] = useState<PickTab>('search')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')

  // 구절 불러오기 (검색 탭·빠른 성경 탭 공통)
  const loadQuery = async (q: string): Promise<void> => {
    if (!q.trim()) return
    const result = await window.api.getVerses(q)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError('')
    onChange({ title: verseTitle(result.slides), slides: result.slides })
  }

  // 빠른 성경에서 범위를 고르면 '창 19:24-26' 같은 글자로 만들어 불러오기
  const pickRange = (abbr: string, chapter: number, start: number, end: number): void => {
    const q = start === end ? `${abbr} ${chapter}:${start}` : `${abbr} ${chapter}:${start}-${end}`
    setQuery(q)
    loadQuery(q)
  }

  // 예배 순서에 있는 성경 본문에서 고르기
  const bibleItems = items.filter((it) => it.kind === 'bible' && isTextOnly(it.slides))
  const pickItem = (id: string): void => {
    const item = bibleItems.find((it) => it.id === id)
    if (item && isTextOnly(item.slides)) onChange({ title: item.title, slides: item.slides })
  }

  return (
    <div className="split-side">
      <div className="split-side-head">
        <h3>{label}</h3>
        <div className="quick-tabs">
          {(['search', 'quick'] as PickTab[]).map((t) => (
            <button key={t} className={tab === t ? 'quick-tab active' : 'quick-tab'} onClick={() => setTab(t)}>
              {t === 'search' ? '검색' : '빠른 성경'}
            </button>
          ))}
        </div>
      </div>

      {tab === 'search' ? (
        <>
          <div className="add-row">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') loadQuery(query)
                if (e.key === 'Escape') e.currentTarget.blur()
              }}
              placeholder="예: 창 19:24-26"
            />
            <button onClick={() => loadQuery(query)}>불러오기</button>
          </div>

          {bibleItems.length > 0 && (
            <select value="" onChange={(e) => pickItem(e.target.value)}>
              <option value="">예배 순서에서 가져오기…</option>
              {bibleItems.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.title}
                </option>
              ))}
            </select>
          )}
        </>
      ) : (
        <QuickBible title="" onPickRange={pickRange} />
      )}

      {error && <p className="error">{error}</p>}
      <p className={side ? 'split-picked done' : 'split-picked'}>
        {side ? `✓ ${side.title} · ${side.slides.length}절` : '아직 고르지 않았어요'}
      </p>
    </div>
  )
}

// ---------- 분할 작업 화면 ----------

type Props = {
  items: ServiceItem[]
  display?: DisplaySettings // 화면 설정 (미리보기에 적용)
  onCancel: () => void
  onDone: (title: string, slides: SplitSlide[], goLive: boolean) => void
}

function SplitBuilder({ items, display, onCancel, onDone }: Props): React.JSX.Element {
  const [left, setLeft] = useState<Side | null>(null)
  const [right, setRight] = useState<Side | null>(null)
  const [page, setPage] = useState(0)

  const pairs = left && right ? pairSplit(left.slides, right.slides) : []
  const ready = pairs.length > 0
  const preview = ready ? pairs[Math.min(page, pairs.length - 1)] : undefined
  const title = left && right ? `${left.title} / ${right.title}` : ''

  const changeLeft = (side: Side): void => {
    setLeft(side)
    setPage(0)
  }
  const changeRight = (side: Side): void => {
    setRight(side)
    setPage(0)
  }

  const swap = (): void => {
    setLeft(right)
    setRight(left)
    setPage(0)
  }

  return (
    <div className="split-builder">
      <div className="center-head">
        <span className="order-tag bible">분할</span>
        <h2>분할 화면 만들기</h2>
        <button className="ghost split-close" onClick={onCancel}>
          ✕ 닫기
        </button>
      </div>

      <div className="split-sides">
        <SidePicker label="왼쪽" side={left} items={items} onChange={changeLeft} />
        <button className="ghost split-swap" onClick={swap} disabled={!left && !right} title="좌우 바꾸기">
          ⇄
        </button>
        <SidePicker label="오른쪽" side={right} items={items} onChange={changeRight} />
      </div>

      <div className="center-canvas">
        {preview ? (
          <SlideCanvas slide={preview} display={display} />
        ) : (
          <div className="canvas canvas-end">왼쪽과 오른쪽 구절을 고르면 여기에 미리 보여요</div>
        )}
      </div>

      <div className="center-nav">
        <button className="ghost" disabled={!ready || page === 0} onClick={() => setPage((p) => p - 1)}>
          ◀
        </button>
        <span className="center-count">{ready ? `${page + 1} / ${pairs.length}` : '-'}</span>
        <button
          className="ghost"
          disabled={!ready || page >= pairs.length - 1}
          onClick={() => setPage((p) => p + 1)}
        >
          ▶
        </button>
        <span className="center-help">길이가 다르면 짧은 쪽은 마지막 절을 계속 보여줘요</span>
      </div>

      <div className="split-actions">
        <button className="ghost" onClick={onCancel}>
          취소
        </button>
        <button className="ghost" disabled={!ready} onClick={() => onDone(title, pairs, false)}>
          예배 순서에 추가
        </button>
        <button disabled={!ready} onClick={() => onDone(title, pairs, true)}>
          추가하고 바로 송출 ▶
        </button>
      </div>
    </div>
  )
}

export default SplitBuilder
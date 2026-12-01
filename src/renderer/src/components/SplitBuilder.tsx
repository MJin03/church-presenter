import { useState } from 'react'
import type { DisplaySettings, SplitSlide, TextSlide } from '../../../shared/types'
import { pairSplit } from '../split'
import SlideCanvas from './SlideCanvas'
import QuickBible from './QuickBible'

type PickTab = 'search' | 'quick' // 검색 / 빠른 성경

// ---------- 한쪽 고르기 (한 절) ----------

type SideProps = {
  label: string
  side: TextSlide | null
  onChange: (verse: TextSlide) => void
}

function SidePicker({ label, side, onChange }: SideProps): React.JSX.Element {
  const [tab, setTab] = useState<PickTab>('quick')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')

  // 구절 불러오기 (한 절만)
  const loadQuery = async (q: string): Promise<void> => {
    if (!q.trim()) return
    const result = await window.api.getVerses(q)
    if (!result.ok) {
      setError(result.error)
      return
    }
    if (result.slides.length > 1) {
      setError('분할은 한 절씩 골라주세요 (예: 창 19:24)')
      return
    }
    setError('')
    onChange(result.slides[0])
  }

  // 빠른 성경에서 절을 누르면 바로 적용
  const pickVerse = (abbr: string, chapter: number, verse: number): void => {
    const q = `${abbr} ${chapter}:${verse}`
    setQuery(q)
    loadQuery(q)
  }

  return (
    <div className="split-side">
      <div className="split-side-head">
        <h3>{label}</h3>
        <div className="quick-tabs">
          {(['quick', 'search'] as PickTab[]).map((t) => (
            <button key={t} className={tab === t ? 'quick-tab active' : 'quick-tab'} onClick={() => setTab(t)}>
              {t === 'quick' ? '빠른 성경' : '검색'}
            </button>
          ))}
        </div>
      </div>

      {tab === 'quick' ? (
        <QuickBible title="" verseHint="절을 누르면 이쪽에 들어가요" resetOnPick={false} onPick={pickVerse} />
      ) : (
        <div className="add-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') loadQuery(query)
              if (e.key === 'Escape') e.currentTarget.blur()
            }}
            placeholder="예: 창 19:24"
          />
          <button onClick={() => loadQuery(query)}>불러오기</button>
        </div>
      )}

      {error && <p className="error">{error}</p>}
      <p className={side ? 'split-picked done' : 'split-picked'}>
        {side ? `✓ ${side.ref}` : '아직 고르지 않았어요'}
      </p>
    </div>
  )
}

// ---------- 분할 작업 화면 ----------

type Props = {
  display?: DisplaySettings
  onCancel: () => void
  onDone: (title: string, slides: SplitSlide[], goLive: boolean) => void
}

function SplitBuilder({ display, onCancel, onDone }: Props): React.JSX.Element {
  const [left, setLeft] = useState<TextSlide | null>(null)
  const [right, setRight] = useState<TextSlide | null>(null)

  const pairs = left && right ? pairSplit([left], [right]) : [] // 한 장짜리
  const ready = pairs.length > 0
  const title = left && right ? `${left.ref} / ${right.ref}` : ''

  const swap = (): void => {
    setLeft(right)
    setRight(left)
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
        <SidePicker label="왼쪽" side={left} onChange={setLeft} />
        <button className="ghost split-swap" onClick={swap} disabled={!left && !right} title="좌우 바꾸기">
          ⇄
        </button>
        <SidePicker label="오른쪽" side={right} onChange={setRight} />
      </div>

      <div className="center-canvas">
        {ready ? (
          <SlideCanvas slide={pairs[0]} display={display} />
        ) : (
          <div className="canvas canvas-end">왼쪽과 오른쪽 구절을 고르면 여기에 미리 보여요</div>
        )}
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
import { useEffect, useState } from 'react'
import type { BibleBookInfo } from '../../../shared/types'

type Props = {
  title?: string // 머리글 (기본 '빠른 성경', 빈 글자면 숨김)
  liveRef?: string | null // 지금 TV의 성경 구절 (예: '창 19:22') → 빨갛게 표시
  onPick?: (abbr: string, chapter: number, verse: number) => void // 한 절 고르기 (오른쪽 사이드바)
  onPickRange?: (abbr: string, chapter: number, start: number, end: number) => void // 범위 고르기 (분할)
}

type Testament = 'old' | 'new'

function QuickBible({ title = '빠른 성경', liveRef = null, onPick, onPickRange }: Props): React.JSX.Element {
  const [books, setBooks] = useState<BibleBookInfo[]>([])
  const [testament, setTestament] = useState<Testament>('old')
  const [book, setBook] = useState<BibleBookInfo | null>(null)
  const [chapter, setChapter] = useState<number | null>(null)
  const [rangeStart, setRangeStart] = useState<number | null>(null) // 범위 모드: 먼저 누른 시작 절

  const rangeMode = !!onPickRange // onPickRange를 받았으면 범위 고르기 방식

  useEffect(() => {
    window.api.getBibleStructure().then(setBooks)
  }, [])

  // 지금 TV 구절을 조각내기: '창 19:22' → { abbr: '창', chapter: 19, verse: 22 }
  const match = liveRef ? /^(\S+)\s(\d+):(\d+)$/.exec(liveRef) : null
  const live = match ? { abbr: match[1], chapter: Number(match[2]), verse: Number(match[3]) } : null

  const shownBooks = books.filter((b) => (testament === 'old' ? b.id <= 39 : b.id > 39))

  // 책·장을 바꾸면 고르던 시작 절은 취소
  const chooseBook = (b: BibleBookInfo | null): void => {
    setBook(b)
    setChapter(null)
    setRangeStart(null)
  }
  const chooseChapter = (c: number | null): void => {
    setChapter(c)
    setRangeStart(null)
  }

  // 절 버튼을 눌렀을 때
  const clickVerse = (abbr: string, ch: number, verse: number): void => {
    if (!rangeMode) {
      onPick?.(abbr, ch, verse) // 한 절 모드: 바로 넘기기
      return
    }
    if (rangeStart === null) {
      setRangeStart(verse) // 첫 번째 클릭 = 시작 절
      return
    }
    // 두 번째 클릭 = 끝 절 (거꾸로 눌러도 작은 쪽이 시작)
    const start = Math.min(rangeStart, verse)
    const end = Math.max(rangeStart, verse)
    onPickRange?.(abbr, ch, start, end)
    setRangeStart(null)
  }

  // 절 버튼 모양: TV에 나가는 절 = 빨강, 고른 시작 절 = 파랑
  const verseClass = (verse: number): string => {
    if (rangeStart === verse) return 'quick-cell picked'
    const isLive = live && book && live.abbr === book.abbr && live.chapter === chapter && live.verse === verse
    return isLive ? 'quick-cell live' : 'quick-cell'
  }

  let hint = '책 → 장 → 절 순서로 고르세요'
  if (book && chapter) {
    if (!rangeMode) hint = '절을 누르면 바로 TV에 나가요 · 이어서 Space로 다음 절'
    else if (rangeStart === null) hint = '시작 절을 누르세요 (한 절만이면 같은 절을 두 번)'
    else hint = `${rangeStart}절부터 · 끝 절을 누르세요`
  }

  return (
    <section className="quick-bible">
      <div className="quick-head">
        {title && <strong>{title}</strong>}
        <nav className="quick-path">
          <button onClick={() => chooseBook(null)}>전체</button>
          {book && (
            <>
              <span>›</span>
              <button onClick={() => chooseChapter(null)}>{book.name}</button>
            </>
          )}
          {book && chapter && (
            <>
              <span>›</span>
              <span className="quick-here">{chapter}장</span>
            </>
          )}
        </nav>
        {/* 범위 모드에서만: 장 전체 한 번에 */}
        {rangeMode && book && chapter && (
          <button
            className="quick-whole"
            onClick={() => onPickRange?.(book.abbr, chapter, 1, book.verseCounts[chapter - 1])}
          >
            장 전체
          </button>
        )}
      </div>

      {/* 1단계: 책 */}
      {!book && (
        <>
          <div className="quick-tabs">
            {(['old', 'new'] as Testament[]).map((t) => (
              <button
                key={t}
                className={testament === t ? 'quick-tab active' : 'quick-tab'}
                onClick={() => setTestament(t)}
              >
                {t === 'old' ? '구약' : '신약'}
              </button>
            ))}
          </div>
          <div className="quick-grid books">
            {shownBooks.map((b) => (
              <button
                key={b.id}
                className={live?.abbr === b.abbr ? 'quick-cell live' : 'quick-cell'}
                title={b.name}
                onClick={() => chooseBook(b)}
              >
                {b.abbr}
              </button>
            ))}
          </div>
        </>
      )}

      {/* 2단계: 장 */}
      {book && !chapter && (
        <div className="quick-grid">
          {book.verseCounts.map((_, i) => {
            const isLive = live?.abbr === book.abbr && live.chapter === i + 1
            return (
              <button key={i} className={isLive ? 'quick-cell live' : 'quick-cell'} onClick={() => chooseChapter(i + 1)}>
                {i + 1}
              </button>
            )
          })}
        </div>
      )}

      {/* 3단계: 절 */}
      {book && chapter && (
        <div className="quick-grid">
          {Array.from({ length: book.verseCounts[chapter - 1] }, (_, i) => (
            <button key={i} className={verseClass(i + 1)} onClick={() => clickVerse(book.abbr, chapter, i + 1)}>
              {i + 1}
            </button>
          ))}
        </div>
      )}

      <p className="quick-hint">{hint}</p>
    </section>
  )
}

export default QuickBible
import { useEffect, useState } from 'react'
import type { BibleBookInfo } from '../../../shared/types'

type Props = {
  title?: string // 머리글 (기본 '빠른 성경', 빈 글자면 숨김)
  liveRef?: string | null // 지금 TV의 성경 구절 (예: '창 19:22') → 빨갛게 표시
  verseHint?: string // 절 고르는 단계의 안내 문구
  resetOnPick?: boolean // 절을 고르면 처음(책 고르기)으로 돌아갈지 (기본: 돌아감)
  onPick: (abbr: string, chapter: number, verse: number) => void // 절을 누르면
}

type Testament = 'old' | 'new'

function QuickBible({
  title = '빠른 성경',
  liveRef = null,
  verseHint = '절을 누르면 바로 TV에 나가요 · 다음 절은 → 또는 Space',
  resetOnPick = true,
  onPick
}: Props): React.JSX.Element {
  const [books, setBooks] = useState<BibleBookInfo[]>([])
  const [testament, setTestament] = useState<Testament>('old')
  const [book, setBook] = useState<BibleBookInfo | null>(null)
  const [chapter, setChapter] = useState<number | null>(null)

  useEffect(() => {
    window.api.getBibleStructure().then(setBooks)
  }, [])

  // 지금 TV 구절을 조각내기: '창 19:22' → { abbr: '창', chapter: 19, verse: 22 }
  const match = liveRef ? /^(\S+)\s(\d+):(\d+)$/.exec(liveRef) : null
  const live = match ? { abbr: match[1], chapter: Number(match[2]), verse: Number(match[3]) } : null

  const shownBooks = books.filter((b) => (testament === 'old' ? b.id <= 39 : b.id > 39))

  // 처음(책 고르기)으로 돌아가기
  const goHome = (): void => {
    setBook(null)
    setChapter(null)
  }

  // 절을 고르면: 넘겨주고 → (설정에 따라) 처음으로
  const pickVerse = (abbr: string, ch: number, verse: number): void => {
    onPick(abbr, ch, verse)
    if (resetOnPick) goHome()
  }

  return (
    <section className="quick-bible">
      <div className="quick-head">
        {title && <strong>{title}</strong>}
        <nav className="quick-path">
          <button onClick={goHome}>전체</button>
          {book && (
            <>
              <span>›</span>
              <button onClick={() => setChapter(null)}>{book.name}</button>
            </>
          )}
          {book && chapter && (
            <>
              <span>›</span>
              <span className="quick-here">{chapter}장</span>
            </>
          )}
        </nav>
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
                onClick={() => setBook(b)}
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
              <button key={i} className={isLive ? 'quick-cell live' : 'quick-cell'} onClick={() => setChapter(i + 1)}>
                {i + 1}
              </button>
            )
          })}
        </div>
      )}

      {/* 3단계: 절 */}
      {book && chapter && (
        <div className="quick-grid">
          {Array.from({ length: book.verseCounts[chapter - 1] }, (_, i) => {
            const isLive = live?.abbr === book.abbr && live.chapter === chapter && live.verse === i + 1
            return (
              <button
                key={i}
                className={isLive ? 'quick-cell live' : 'quick-cell'}
                onClick={() => pickVerse(book.abbr, chapter, i + 1)}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
      )}

      <p className="quick-hint">{book && chapter ? verseHint : '책 → 장 → 절 순서로 고르세요'}</p>
    </section>
  )
}

export default QuickBible
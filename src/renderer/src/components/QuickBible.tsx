import { useEffect, useState } from 'react'
import type { BibleBookInfo } from '../../../shared/types'

type Props = {
  liveRef: string | null // 지금 TV의 성경 구절 (예: '창 19:22')
  onPick: (abbr: string, chapter: number, verse: number) => void // 절을 누르면
}

type Testament = 'old' | 'new'

function QuickBible({ liveRef, onPick }: Props): React.JSX.Element {
  const [books, setBooks] = useState<BibleBookInfo[]>([])
  const [testament, setTestament] = useState<Testament>('old')
  const [book, setBook] = useState<BibleBookInfo | null>(null) // 고른 책
  const [chapter, setChapter] = useState<number | null>(null) // 고른 장

  // 처음 한 번: 성경 구조(책·장·절 수) 받아오기
  useEffect(() => {
    window.api.getBibleStructure().then(setBooks)
  }, [])

  // 지금 TV 구절을 조각내기: '창 19:22' → { abbr: '창', chapter: 19, verse: 22 }
  const match = liveRef ? /^(\S+)\s(\d+):(\d+)$/.exec(liveRef) : null
  const live = match ? { abbr: match[1], chapter: Number(match[2]), verse: Number(match[3]) } : null

  const shownBooks = books.filter((b) => (testament === 'old' ? b.id <= 39 : b.id > 39))

  const goHome = (): void => {
    setBook(null)
    setChapter(null)
  }

  return (
    <section className="quick-bible">
      <div className="quick-head">
        <strong>빠른 성경</strong>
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

      {/* 1단계: 책 고르기 */}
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

      {/* 2단계: 장 고르기 */}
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

      {/* 3단계: 절 고르기 → 바로 TV */}
      {book && chapter && (
        <div className="quick-grid">
          {Array.from({ length: book.verseCounts[chapter - 1] }, (_, i) => {
            const isLive = live?.abbr === book.abbr && live.chapter === chapter && live.verse === i + 1
            return (
              <button
                key={i}
                className={isLive ? 'quick-cell live' : 'quick-cell'}
                onClick={() => onPick(book.abbr, chapter, i + 1)}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
      )}

      <p className="quick-hint">
        {book && chapter ? '절을 누르면 바로 TV에 나가요 · 이어서 Space로 다음 절' : '책 → 장 → 절 순서로 고르세요'}
      </p>
    </section>
  )
}

export default QuickBible
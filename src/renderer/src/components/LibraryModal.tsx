import { useEffect, useState } from 'react'
import type { HymnSource, ImportResult, LibraryCategory, LibraryEntry } from '../../../shared/types'
import { KIND_LABEL, LIBRARY_CATEGORIES } from '../labels'
import { compareTitle } from '../sortTitles'

type Props = {
  onAdd: (entry: LibraryEntry) => void
  onClose: () => void
}

const SOURCE_LABEL: Record<HymnSource, string> = { book: '성경책 찬송가', custom: '따로 올린 찬송' }

// 올리기 결과를 짧은 안내문으로 (실패 파일은 5개까지만 이름을 보여주고, 첫 실패 이유를 붙이기)
function describeResult(result: ImportResult): string {
  let text = `${result.imported.length}개 올렸어요`
  if (result.failed.length > 0) {
    const names = result.failed.slice(0, 5).map((f) => f.file).join(', ')
    const more = result.failed.length > 5 ? ` 외 ${result.failed.length - 5}개` : ''
    text += ` · ${result.failed.length}개 실패 (${names}${more})\n실패 이유: ${result.failed[0].error}`
  }
  return text
}

function LibraryModal({ onAdd, onClose }: Props): React.JSX.Element {
  const [entries, setEntries] = useState<LibraryEntry[]>([])
  const [category, setCategory] = useState<LibraryCategory>('hymn')
  const [hymnTab, setHymnTab] = useState<HymnSource>('book')
  const [search, setSearch] = useState('')
  const [hovered, setHovered] = useState<LibraryEntry | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState('')

  const refresh = async (): Promise<void> => setEntries(await window.api.listLibrary())

  useEffect(() => {
    refresh()
  }, [])

  useEffect(() => {
    return window.api.onImportProgress((p) => setProgress(`${p.done}/${p.total} 변환 중: ${p.title}`))
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  const isHymn = category === 'hymn'
  const sourceOf = (e: LibraryEntry): HymnSource => e.source ?? 'custom'
  const showingBook = isHymn && hymnTab === 'book' // 성경책 찬송가
  const showGrid = showingBook || category === 'reading' // 번호 버튼으로 보여줄지 (성경책 찬송가 · 교독문)
  const numberUnit = category === 'reading' ? '번' : '장'

  const resetView = (): void => {
    setSearch('')
    setMessage('')
    setHovered(null)
  }

  const changeCategory = (c: LibraryCategory): void => {
    setCategory(c)
    resetView()
  }

  const changeHymnTab = (tab: HymnSource): void => {
    setHymnTab(tab)
    resetView()
  }

  const upload = async (): Promise<void> => {
    setBusy(true)
    setMessage('')
    setProgress('')
    try {
      const result = await window.api.importLibrary(category)
      await refresh()
      if (result.imported.length + result.failed.length > 0) setMessage(describeResult(result))
    } catch (e) {
      setMessage(`올리기 실패: ${String(e)}`)
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  const remove = async (entry: LibraryEntry): Promise<void> => {
    const ok = window.confirm(
      `'${entry.title}'을(를) 자료실에서 지울까요?\n(이 자료를 쓰는 저장된 예배 순서에서도 화면이 안 나와요)`
    )
    if (!ok) return
    await window.api.removeLibrary(entry.id)
    await refresh()
    setMessage(`'${entry.title}'을(를) 지웠어요`)
  }

  const add = (entry: LibraryEntry): void => {
    onAdd(entry)
    setMessage(`'${entry.title}'을(를) 예배 순서에 추가했어요`)
  }

  // 번호 버튼: 추가하고 바로 창 닫기 (Space 한 번이면 TV로)
  const pickFromGrid = (entry: LibraryEntry): void => {
    onAdd(entry)
    onClose()
  }

  // ---- 지금 보이는 목록 ----
  const keyword = search.replace(/\s+/g, '').toLowerCase()
  const inView = entries.filter((e) => e.category === category && (!isHymn || sourceOf(e) === hymnTab))
  const matches = (e: LibraryEntry): boolean =>
    e.title.replace(/\s+/g, '').toLowerCase().includes(keyword) ||
    (e.number !== undefined && String(e.number).includes(keyword))

  // 번호 버튼용: 번호순
  const gridList = inView.filter(matches).sort((a, b) => (a.number ?? 9999) - (b.number ?? 9999))

  // 목록용: ㄱ → a → 1
  const list = inView.filter(matches).sort((a, b) => compareTitle(a.title, b.title))

  const countOf = (c: LibraryCategory): number => entries.filter((e) => e.category === c).length
  const tabCount = (tab: HymnSource): number =>
    entries.filter((e) => e.category === 'hymn' && sourceOf(e) === tab).length
  const verseCount = (e: LibraryEntry): number => Math.max(0, ...(e.verses ?? []).map((v) => v ?? 0))
  const viewTitle = isHymn ? SOURCE_LABEL[hymnTab] : KIND_LABEL[category]

  // 번호 버튼 위에 보여줄 이름: 제목이 숫자뿐이면 '23번', 아니면 '529장 · 제목'
  const hoverText = (e: LibraryEntry): string => {
    const num = e.number !== undefined ? `${e.number}${numberUnit}` : '-'
    return e.title.trim() === String(e.number) ? num : `${num} · ${e.title}`
  }

  return (
    <div className="modal-backdrop" onClick={() => !busy && onClose()}>
      <div className="modal library-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>자료실</h2>
          <button className="modal-close" onClick={onClose} disabled={busy}>
            ✕
          </button>
        </div>

        <div className="library-body">
          <nav className="library-nav">
            {LIBRARY_CATEGORIES.map((c) => (
              <button
                key={c}
                className={c === category ? 'library-cat active' : 'library-cat'}
                onClick={() => changeCategory(c)}
                disabled={busy}
              >
                <span className={`cat-dot ${c}`} />
                <span className="cat-name">{KIND_LABEL[c]}</span>
                <small>{countOf(c)}</small>
              </button>
            ))}
          </nav>

          <div className="library-content">
            {isHymn && (
              <div className="library-tabs">
                {(['book', 'custom'] as HymnSource[]).map((tab) => (
                  <button
                    key={tab}
                    className={hymnTab === tab ? 'library-tab active' : 'library-tab'}
                    onClick={() => changeHymnTab(tab)}
                    disabled={busy}
                  >
                    {SOURCE_LABEL[tab]} <small>{tabCount(tab)}</small>
                  </button>
                ))}
              </div>
            )}

            <div className="library-top">
              <strong>{viewTitle}</strong>
              <span className="library-count">{inView.length}개</span>
              {/* 성경책 찬송가는 고정이라 올리기 없음 */}
              {!showingBook && (
                <button className="library-upload" onClick={upload} disabled={busy}>
                  파일 올리기
                </button>
              )}
            </div>

            {busy && <p className="library-progress">{progress || 'PowerPoint 준비 중…'}</p>}
            {message && <p className="library-message">{message}</p>}

            <input
              className="library-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={showGrid ? `번호로 찾기 (예: ${category === 'reading' ? '23' : '304'})` : `${viewTitle} 제목 검색`}
              autoFocus
            />

            {showGrid ? (
              // ---- 번호 버튼 (성경책 찬송가 · 교독문) ----
              <>
                <p className="hymn-hover">
                  {hovered ? hoverText(hovered) : '번호를 누르면 예배 순서에 들어가요'}
                </p>
                {inView.length === 0 ? (
                  <p className="modal-empty">
                    아직 올린 {viewTitle}이(가) 없어요. <br />
                    &apos;파일 올리기&apos;로 PPT를 한꺼번에 골라서 올리면 번호 버튼으로 정리돼요.
                  </p>
                ) : gridList.length === 0 ? (
                  <p className="modal-empty">검색 결과가 없어요</p>
                ) : (
                  <div className="hymn-grid">
                    {gridList.map((e) => (
                      <button
                        key={e.id}
                        className={`hymn-cell ${category}`}
                        title={hoverText(e)}
                        onMouseEnter={() => setHovered(e)}
                        onClick={() => pickFromGrid(e)}
                      >
                        {e.number ?? '-'}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : inView.length === 0 ? (
              // ---- 목록 (따로 올린 찬송 · 사도신경 · 주기도문 · 기타) ----
              <p className="modal-empty">
                아직 올린 {viewTitle}이(가) 없어요. <br />
                &apos;파일 올리기&apos;로 PPT나 사진을 한 번만 올려두면 계속 쓸 수 있어요.
              </p>
            ) : list.length === 0 ? (
              <p className="modal-empty">검색 결과가 없어요</p>
            ) : (
              <ul className="library-items">
                {list.map((e) => (
                  <li key={e.id}>
                    <span className="lib-title">{e.title}</span>
                    <small>
                      {e.pageCount}장{verseCount(e) > 0 && ` · ${verseCount(e)}절`}
                    </small>
                    <button className="lib-add" onClick={() => add(e)}>
                      추가
                    </button>
                    <button className="lib-remove ghost" onClick={() => remove(e)} title="자료실에서 지우기">
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default LibraryModal
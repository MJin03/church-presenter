import { useEffect, useState } from 'react'
import type { HymnSource, ImportResult, LibraryCategory, LibraryEntry } from '../../../shared/types'
import { KIND_LABEL, LIBRARY_CATEGORIES } from '../labels'
import { compareTitle } from '../sortTitles'

type Props = {
  onAdd: (entry: LibraryEntry) => void // 예배 순서에 추가 + 바로 송출
  onClose: () => void
}

const SOURCE_LABEL: Record<HymnSource, string> = { book: '통일찬송가', custom: '따로 올린 찬송' }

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
  const [deleteMode, setDeleteMode] = useState(false) // 삭제 모드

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
  const showingBook = isHymn && hymnTab === 'book'
  const showGrid = showingBook || category === 'reading'
  const numberUnit = category === 'reading' ? '번' : '장'

  // 화면(분류·탭)이 바뀌면 검색·안내·삭제 모드 초기화
  const resetView = (): void => {
    setSearch('')
    setMessage('')
    setHovered(null)
    setDeleteMode(false)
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
      const result = await window.api.importLibrary(category, isHymn ? hymnTab : 'custom')
      await refresh()
      if (result.imported.length + result.failed.length > 0) setMessage(describeResult(result))
    } catch (e) {
      setMessage(`올리기 실패: ${String(e)}`)
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  // ---------- 삭제 ----------

  const remove = async (entry: LibraryEntry): Promise<void> => {
    const ok = window.confirm(
      `'${entry.title}'을(를) 자료실에서 지울까요?\n지운 자료는 되돌릴 수 없어요. (저장된 예배 순서에서도 화면이 안 나와요)`
    )
    if (!ok) return
    await window.api.removeLibrary(entry.id)
    await refresh()
    setMessage(`'${entry.title}'을(를) 지웠어요`)
  }

  // 지금 보고 있는 분류(탭) 전체 지우기 — 두 번 확인
  const removeAll = async (): Promise<void> => {
    if (inView.length === 0) return
    const first = window.confirm(`${viewTitle} ${inView.length}개를 전부 지울까요?`)
    if (!first) return
    const second = window.confirm(`정말로 ${inView.length}개를 전부 지울까요?\n지운 자료는 되돌릴 수 없어요.`)
    if (!second) return
    setBusy(true)
    try {
      await window.api.removeLibraryMany(inView.map((e) => e.id))
      await refresh()
      setMessage(`${viewTitle} ${inView.length}개를 지웠어요`)
      setDeleteMode(false)
    } finally {
      setBusy(false)
    }
  }

  // ---------- 추가(송출) ----------

  const add = (entry: LibraryEntry): void => {
    onAdd(entry)
    setMessage(`'${entry.title}'을(를) 추가하고 바로 송출했어요`)
  }

  // 번호 버튼: 삭제 모드면 지우기, 아니면 바로 송출하고 창 닫기
  const clickGrid = (entry: LibraryEntry): void => {
    if (deleteMode) {
      remove(entry)
      return
    }
    onAdd(entry)
    onClose()
  }

  // ---- 지금 보이는 목록 ----
  const keyword = search.replace(/\s+/g, '').toLowerCase()
  const inView = entries.filter((e) => e.category === category && (!isHymn || sourceOf(e) === hymnTab))
  const matches = (e: LibraryEntry): boolean =>
    e.title.replace(/\s+/g, '').toLowerCase().includes(keyword) ||
    (e.number !== undefined && String(e.number).includes(keyword))

  const gridList = inView.filter(matches).sort((a, b) => (a.number ?? 9999) - (b.number ?? 9999))
  const list = inView.filter(matches).sort((a, b) => compareTitle(a.title, b.title))

  const countOf = (c: LibraryCategory): number => entries.filter((e) => e.category === c).length
  const tabCount = (tab: HymnSource): number =>
    entries.filter((e) => e.category === 'hymn' && sourceOf(e) === tab).length
  const verseCount = (e: LibraryEntry): number => Math.max(0, ...(e.verses ?? []).map((v) => v ?? 0))
  const viewTitle = isHymn ? SOURCE_LABEL[hymnTab] : KIND_LABEL[category]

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
              <div className="library-actions">
                {deleteMode && (
                  <button className="danger-btn" onClick={removeAll} disabled={busy || inView.length === 0}>
                    전체 지우기
                  </button>
                )}
                <button
                  className={deleteMode ? 'ghost delete-toggle on' : 'ghost delete-toggle'}
                  onClick={() => setDeleteMode((v) => !v)}
                  disabled={busy || inView.length === 0}
                >
                  {deleteMode ? '삭제 끝내기' : '삭제 모드'}
                </button>
                <button className="library-upload" onClick={upload} disabled={busy || deleteMode}>
                  파일 올리기
                </button>
              </div>
            </div>

            {deleteMode && <p className="delete-note">삭제 모드: 지울 자료를 누르세요. 지운 자료는 되돌릴 수 없어요.</p>}
            {busy && <p className="library-progress">{progress || '처리 중…'}</p>}
            {message && <p className="library-message">{message}</p>}

            <input
              className="library-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={showGrid ? `번호로 찾기 (예: ${category === 'reading' ? '23' : '304'})` : `${viewTitle} 제목 검색`}
              autoFocus
            />

            {showGrid ? (
              <>
                <p className="hymn-hover">
                  {hovered ? hoverText(hovered) : deleteMode ? '지울 번호를 누르세요' : '번호를 누르면 바로 송출돼요'}
                </p>
                {inView.length === 0 ? (
                  <p className="modal-empty">
                    아직 올린 {viewTitle}이(가) 없어요. <br />
                    &apos;파일 올리기&apos;로 PPT·PDF를 한꺼번에 골라서 올리면 번호 버튼으로 정리돼요.
                  </p>
                ) : gridList.length === 0 ? (
                  <p className="modal-empty">검색 결과가 없어요</p>
                ) : (
                  <div className="hymn-grid">
                    {gridList.map((e) => (
                      <button
                        key={e.id}
                        className={`hymn-cell ${category}${deleteMode ? ' deleting' : ''}`}
                        title={hoverText(e)}
                        onMouseEnter={() => setHovered(e)}
                        onClick={() => clickGrid(e)}
                      >
                        {e.number ?? '-'}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : inView.length === 0 ? (
              <p className="modal-empty">
                아직 올린 {viewTitle}이(가) 없어요. <br />
                &apos;파일 올리기&apos;로 PPT·PDF·사진을 올리거나, 슬라이드 만들기에서 저장할 수 있어요.
              </p>
            ) : list.length === 0 ? (
              <p className="modal-empty">검색 결과가 없어요</p>
            ) : (
              <ul className="library-items">
                {list.map((e) => (
                  <li key={e.id}>
                    <span className="lib-title">{e.title}</span>
                    {e.custom && <small className="lib-custom">직접 만듦</small>}
                    <small>
                      {e.pageCount}장{verseCount(e) > 0 && ` · ${verseCount(e)}절`}
                    </small>
                    {!deleteMode && (
                      <button className="lib-add" onClick={() => add(e)}>
                        송출
                      </button>
                    )}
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
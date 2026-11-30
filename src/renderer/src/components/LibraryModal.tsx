import { useEffect, useState } from 'react'
import type { LibraryCategory, LibraryEntry } from '../../../shared/types'
import { KIND_LABEL, LIBRARY_CATEGORIES } from '../labels'
import { compareTitle } from '../sortTitles'

type Props = {
  onAdd: (entry: LibraryEntry) => void // 예배 순서에 추가
  onClose: () => void
}

function LibraryModal({ onAdd, onClose }: Props): React.JSX.Element {
  const [entries, setEntries] = useState<LibraryEntry[]>([]) // 자료실 전체 목록
  const [category, setCategory] = useState<LibraryCategory>('hymn') // 지금 보는 분류
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false) // 올리는 중
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState('')

  const refresh = async (): Promise<void> => setEntries(await window.api.listLibrary())

  useEffect(() => {
    refresh()
  }, [])

  useEffect(() => {
    return window.api.onImportProgress((p) => setProgress(`${p.done}/${p.total} 변환 중: ${p.title}`))
  }, [])

  // Esc로 닫기 (올리는 중엔 닫지 않음)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  // 분류를 바꾸면 검색어·메시지 비우기
  const changeCategory = (c: LibraryCategory): void => {
    setCategory(c)
    setSearch('')
    setMessage('')
  }

  // PPT 올리기 (지금 보는 분류로)
  const upload = async (): Promise<void> => {
    setBusy(true)
    setMessage('')
    setProgress('')
    try {
      const result = await window.api.importLibrary(category)
      await refresh()
      const total = result.imported.length + result.failed.length
      if (total > 0) {
        let text = `${result.imported.length}개 올렸어요`
        if (result.failed.length > 0) {
          text += ` · ${result.failed.length}개 실패: ${result.failed.map((f) => f.file).join(', ')}`
        }
        setMessage(text)
      }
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

  // 지금 분류 + 제목 검색으로 거르고 ㄱ → a → 1 순으로 정렬
  const keyword = search.replace(/\s+/g, '').toLowerCase()
  const list = entries
    .filter((e) => e.category === category)
    .filter((e) => e.title.replace(/\s+/g, '').toLowerCase().includes(keyword))
    .sort((a, b) => compareTitle(a.title, b.title))

  const countOf = (c: LibraryCategory): number => entries.filter((e) => e.category === c).length

  // 몇 절까지 있는지 (찾은 절 번호 중 가장 큰 것, 없으면 0)
  const verseCount = (e: LibraryEntry): number => Math.max(0, ...(e.verses ?? []).map((v) => v ?? 0))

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
          {/* 왼쪽: 분류 */}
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

          {/* 오른쪽: 목록 */}
          <div className="library-content">
            <div className="library-top">
              <strong>{KIND_LABEL[category]}</strong>
              <span className="library-count">{countOf(category)}개</span>
              <button className="library-upload" onClick={upload} disabled={busy}>
                파일 올리기
              </button>
            </div>

            {busy && <p className="library-progress">{progress || 'PowerPoint 준비 중…'}</p>}
            {message && <p className="library-message">{message}</p>}

            <input
              className="library-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`${KIND_LABEL[category]} 제목·번호 검색`}
              autoFocus
            />

            {countOf(category) === 0 ? (
              <p className="modal-empty">
                아직 올린 {KIND_LABEL[category]}가 없어요. <br />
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
                    <button className="lib-remove" onClick={() => remove(e)} title="자료실에서 지우기">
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
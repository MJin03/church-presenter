import { useEffect, useState } from 'react'
import type { LibraryCategory, LibraryEntry } from '../../../shared/types'

const LABEL: Record<LibraryCategory, string> = { hymn: '찬송', reading: '교독문' }

type Props = {
  onAdd: (entry: LibraryEntry) => void // '추가' 누르면 예배 순서에 넣어달라고 부모에게 부탁
}

function LibraryPanel({ onAdd }: Props): React.JSX.Element {
  const [entries, setEntries] = useState<LibraryEntry[]>([])
  const [search, setSearch] = useState('') // 검색어
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    window.api.listLibrary().then(setEntries)
  }, [])

  useEffect(() => {
    return window.api.onImportProgress((p) => setProgress(`${p.done}/${p.total} 변환 중: ${p.title}`))
  }, [])

  const importPpt = async (category: LibraryCategory): Promise<void> => {
    setBusy(true)
    setMessage('')
    setProgress('')
    try {
      const result = await window.api.importLibrary(category)
      setEntries(await window.api.listLibrary())
      const total = result.imported.length + result.failed.length
      if (total > 0) {
        let text = `${result.imported.length}개 가져왔어요`
        if (result.failed.length > 0) {
          text += ` · ${result.failed.length}개 실패: ${result.failed.map((f) => f.file).join(', ')}`
        }
        setMessage(text)
      }
    } catch (e) {
      setMessage(`가져오기 실패: ${String(e)}`)
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  const count = (c: LibraryCategory): number => entries.filter((e) => e.category === c).length

  // 검색: 띄어쓰기 무시하고 제목에 검색어가 들어 있으면 보여주기 (최대 50개)
  const keyword = search.replace(/\s+/g, '')
  const results = entries.filter((e) => e.title.replace(/\s+/g, '').includes(keyword)).slice(0, 50)

  return (
    <section className="library">
      <h2>자료실</h2>
      <p className="library-count">
        찬송 {count('hymn')}개 · 교독문 {count('reading')}개
      </p>

      <input
        className="library-search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') e.currentTarget.blur()
        }}
        placeholder="제목·번호 검색 (예: 304)"
      />

      <ul className="library-list">
        {results.map((e) => (
          <li key={e.id}>
            <span className={`lib-tag ${e.category}`}>{LABEL[e.category]}</span>
            <span className="lib-title">{e.title}</span>
            <small>{e.pageCount}장</small>
            <button className="lib-add" onClick={() => onAdd(e)}>
              추가
            </button>
          </li>
        ))}
      </ul>

      <div className="library-buttons">
        <button disabled={busy} onClick={() => importPpt('hymn')}>
          찬송 PPT 가져오기
        </button>
        <button disabled={busy} onClick={() => importPpt('reading')}>
          교독문 PPT 가져오기
        </button>
      </div>

      {busy && <p className="library-progress">{progress || 'PowerPoint 준비 중…'}</p>}
      {message && <p className="library-message">{message}</p>}
    </section>
  )
}

export default LibraryPanel
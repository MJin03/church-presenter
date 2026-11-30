import { useEffect, useState } from 'react'
import type { LibraryCategory, LibraryEntry } from '../../../shared/types'

// 분류별 한글 이름
const LABEL: Record<LibraryCategory, string> = { hymn: '찬송', reading: '교독문' }

function LibraryPanel(): React.JSX.Element {
  const [entries, setEntries] = useState<LibraryEntry[]>([]) // 자료실 목록
  const [busy, setBusy] = useState(false) // 가져오는 중인지
  const [progress, setProgress] = useState('') // 진행 상황 글자
  const [message, setMessage] = useState('') // 결과 메시지

  // 처음 한 번: 자료실 목록 받아오기
  useEffect(() => {
    window.api.listLibrary().then(setEntries)
  }, [])

  // 처음 한 번: 진행 상황 듣기 등록 (돌려받은 '귀 떼기' 함수가 뒷정리)
  useEffect(() => {
    return window.api.onImportProgress((p) => setProgress(`${p.done}/${p.total} 변환 중: ${p.title}`))
  }, [])

  const importPpt = async (category: LibraryCategory): Promise<void> => {
    setBusy(true)
    setMessage('')
    setProgress('')
    try {
      const result = await window.api.importLibrary(category)
      setEntries(await window.api.listLibrary()) // 목록 새로고침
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
      setBusy(false) // 성공하든 실패하든 '가져오는 중' 해제
      setProgress('')
    }
  }

  const count = (c: LibraryCategory): number => entries.filter((e) => e.category === c).length

  return (
    <section className="library">
      <h2>자료실</h2>
      <p className="library-count">
        찬송 {count('hymn')}개 · 교독문 {count('reading')}개
      </p>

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

      <ul className="library-list">
        {entries.map((e) => (
          <li key={e.id}>
            <span className={`lib-tag ${e.category}`}>{LABEL[e.category]}</span>
            <span className="lib-title">{e.title}</span>
            <small>{e.pageCount}장</small>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default LibraryPanel
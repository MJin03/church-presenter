import { useEffect, useState } from 'react'
import { toDotted, weekdayLabel } from '../../../shared/dates'
import type { ServiceYear } from '../../../shared/types'

type Props = {
  onPick: (date: string) => void
  onClose: () => void
}

function ServiceBrowser({ onPick, onClose }: Props): React.JSX.Element {
  const [years, setYears] = useState<ServiceYear[] | null>(null)
  const [error, setError] = useState('')
  const [openYears, setOpenYears] = useState<Set<string>>(new Set()) // 펼친 연도
  const [openMonths, setOpenMonths] = useState<Set<string>>(new Set()) // 펼친 월 ('2026-11' 형식)

  useEffect(() => {
    window.api
      .listServices()
      .then(setYears)
      .catch((e) => setError(`목록을 불러오지 못했어요: ${String(e)}`))
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Set에서 key를 넣었다 뺐다 (새 Set을 만들어야 React가 바뀐 걸 알아요)
  const toggle = (set: Set<string>, key: string): Set<string> => {
    const next = new Set(set)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>예배 순서 불러오기</h2>
          <button className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>

        {error && <p className="error">{error}</p>}
        {years === null && !error && <p className="modal-empty">불러오는 중…</p>}
        {years?.length === 0 && <p className="modal-empty">저장된 예배가 아직 없어요</p>}

        <div className="service-tree">
          {years?.map((y) => {
            const yearOpen = openYears.has(y.year)
            return (
              <section key={y.year} className="tree-year">
                <button className="tree-toggle year" onClick={() => setOpenYears((s) => toggle(s, y.year))}>
                  <span className="tree-arrow">{yearOpen ? '▾' : '▸'}</span>
                  {y.year}년
                </button>

                {yearOpen &&
                  y.months.map((m) => {
                    const monthKey = `${y.year}-${m.month}`
                    const monthOpen = openMonths.has(monthKey)
                    return (
                      <div key={monthKey} className="tree-month">
                        <button
                          className="tree-toggle month"
                          onClick={() => setOpenMonths((s) => toggle(s, monthKey))}
                        >
                          <span className="tree-arrow">{monthOpen ? '▾' : '▸'}</span>
                          {Number(m.month)}월<small>{m.services.length}개</small>
                        </button>

                        {monthOpen && (
                          <ul>
                            {m.services.map((s) => (
                              <li key={s.date}>
                                <button className="tree-item" onClick={() => onPick(s.date)}>
                                  <span className="tree-date">
                                    {toDotted(s.date)} ({weekdayLabel(s.date)})
                                  </span>
                                  <span className="tree-name">{s.name}</span>
                                  <small>{s.count}개</small>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )
                  })}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default ServiceBrowser
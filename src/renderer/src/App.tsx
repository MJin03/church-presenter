import { useState } from 'react'
import type { Slide } from './types'

// 테스트용 구절 (개역한글)
const SAMPLE: Slide[] = [
  { ref: '창 1:1', text: '태초에 하나님이 천지를 창조하시니라' },
  { ref: '창 1:2', text: '땅이 혼돈하고 공허하며 흑암이 깊음 위에 있고 하나님의 신은 수면에 운행하시니라' },
  { ref: '창 1:3', text: '하나님이 가라사대 빛이 있으라 하시매 빛이 있었고' }
]

function App(): React.JSX.Element {
  // 지금 고른 구절 (미리보기)
  const [selected, setSelected] = useState<Slide>(SAMPLE[0])
  // 지금 TV에 나가는 구절 (아직 없으면 null)
  const [live, setLive] = useState<Slide | null>(null)

  // 송출 버튼: 메인에 보내고, '송출 중' 표시도 바꾸기
  const send = (): void => {
    window.api.showSlide(selected)
    setLive(selected)
  }

  return (
    <main className="app">
      <h1>Church Presenter</h1>

      {/* 구절 버튼 목록: SAMPLE 배열을 버튼으로 바꾸기 */}
      <div className="verse-list">
        {SAMPLE.map((s) => (
          <button
            key = {s.ref}
            className = {s.ref === selected.ref ? 'verse active' : 'verse'}
            onClick = {() => setSelected(s)}
          >
            {s.ref}
          </button>
        ))}
      </div>
      
      {/* 미리보기: TV엔 아직 안 나감 */}
      <div className = "preview">
        <div className = "preview-label">미리보기</div>
        <strong>{selected.ref}</strong>
        <p>{selected.text}</p>
      </div>

      <button className = "send" onClick = {send}>
        송출 ▶
      </button>
      <p className = "live-info">송출 중: {live ? live.ref : '없음'}</p>
    </main>
  )
}

export default App
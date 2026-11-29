// App: 조작 화면 전체를 그리는 컴포넌트 (컴포넌트 = 화면 조각을 돌려주는 함수)
function App(): React.JSX.Element {
  // 버튼을 누르면 메인 프로세스에 'ping' 메시지 보내기
  const sendPing = (): void => window.electron.ipcRenderer.send('ping')

  // return 안의 HTML처럼 생긴 문법 = JSX
  return (
    <main className="app">
      <h1>Church Presenter</h1>
      <p>예배 송출 프로그램 개발 시작!</p>
      <button onClick={sendPing}>메인에 신호 보내기</button>
    </main>
  )
}

export default App // 다른 파일(main.tsx)에서 불러다 쓸 수 있게 내보내기
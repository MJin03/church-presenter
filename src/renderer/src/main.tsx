import 'pretendard/dist/web/variable/pretendardvariable.css'
import './assets/main.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import OutputScreen from './OutputScreen'

// 주소 끝이 #output이면 송출 창
const isOutput = window.location.hash === '#output'
// 송출 창이면 창 제목을 '송출 화면'으로 (index.html의 title을 덮어쓰기)
if (isOutput) document.title = '송출 화면'

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isOutput ? <OutputScreen /> : <App />}</StrictMode>
)

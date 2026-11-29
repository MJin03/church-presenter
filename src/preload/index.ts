import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
type Slide = { ref: string; text: string }

const api = {
  // 조작 창 → 메인 : "이 슬라이드 송출해줘"
  showSlide: (slide: Slide): void => ipcRenderer.send('show-slide', slide),

  // 송출 창: "새 슬라이드 오면 알려줘" (알림 끄는 함수 돌려줌)
  onSlide: (callback: (slide: Slide) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, slide: Slide): void => callback(slide)
    // 귀 달기
    ipcRenderer.on('slide', listener)
    // 귀 떼는 함수
    return () => ipcRenderer.removeListener('slide', listener)
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}

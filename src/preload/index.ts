import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type { ImportProgress, ImportResult, LibraryCategory, LibraryEntry, Slide, VerseResult } from '../shared/types'

// 화면에 열어줄 기능들 (필요한 것만!)
const api = {
    // 조작 창 → 메인: "이 슬라이드 송출해줘" (null = 검은 화면)
  showSlide: (slide: Slide | null): void => ipcRenderer.send('show-slide', slide),

  // 송출 창: "새 슬라이드 오면 알려줘" (알림 끄는 함수를 돌려줌)
  onSlide: (callback: (slide: Slide | null) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, slide: Slide | null): void =>
      callback(slide)
    ipcRenderer.on('slide', listener)
    return () => ipcRenderer.removeListener('slide', listener)
  },

  // 조작 창: "이 구절들 줘" → 결과를 나중에 받음(Promise)
  getVerses: (query: string): Promise<VerseResult> => ipcRenderer.invoke('get-verses', query),

  // 자료실 목록 받기
  listLibrary: (): Promise<LibraryEntry[]> => ipcRenderer.invoke('library-list'),

  // PPT 가져오기 시작 (끝나면 결과)
  importLibrary: (category: LibraryCategory): Promise<ImportResult> => 
    ipcRenderer.invoke('library-import', category),

  // 가져오기 진행 상황 듣기
  onImportProgress: (callback: (p: ImportProgress) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, p: ImportProgress): void => callback(p)
    ipcRenderer.on('import-progress', listener)
    return () => ipcRenderer.removeListener('import-progress', listener)
  }
}

// 화면(window)에 electron, api 두 개를 공개
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (보안 격리가 꺼진 경우를 위한 예비 코드)
  window.electron = electronAPI
  // @ts-ignore
  window.api = api
}
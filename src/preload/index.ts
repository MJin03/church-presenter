import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type {
  BibleBookInfo,
  ImportProgress,
  ImportResult,
  LibraryCategory,
  LibraryEntry,
  ServiceFile,
  ServiceYear,
  Slide,
  VerseResult
} from '../shared/types'

const api = {
  // ---- 송출 ----
  showSlide: (slide: Slide | null): void => ipcRenderer.send('show-slide', slide),
  onSlide: (callback: (slide: Slide | null) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, slide: Slide | null): void => callback(slide)
    ipcRenderer.on('slide', listener)
    return () => ipcRenderer.removeListener('slide', listener)
  },

  // ---- 성경 ----
  getVerses: (query: string): Promise<VerseResult> => ipcRenderer.invoke('get-verses', query),
  getBibleStructure: (): Promise<BibleBookInfo[]> => ipcRenderer.invoke('bible-structure'),

  // ---- 자료실 ----
  listLibrary: (): Promise<LibraryEntry[]> => ipcRenderer.invoke('library-list'),
  removeLibrary: (id: string): Promise<void> => ipcRenderer.invoke('library-remove', id),
  importLibrary: (category: LibraryCategory): Promise<ImportResult> =>
    ipcRenderer.invoke('library-import', category),
  onImportProgress: (callback: (p: ImportProgress) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, p: ImportProgress): void => callback(p)
    ipcRenderer.on('import-progress', listener)
    return () => ipcRenderer.removeListener('import-progress', listener)
  },

  // ---- 예배 순서 저장 ----
  autosaveService: (data: ServiceFile): void => ipcRenderer.send('service-autosave', data),
  loadAutosave: (): Promise<ServiceFile | null> => ipcRenderer.invoke('service-load-autosave'),
  saveService: (data: ServiceFile): Promise<string | null> => ipcRenderer.invoke('service-save', data),
  listServices: (): Promise<ServiceYear[]> => ipcRenderer.invoke('service-list'),
  loadService: (date: string): Promise<ServiceFile> => ipcRenderer.invoke('service-load', date),
  deleteService: (date: string): Promise<void> => ipcRenderer.invoke('service-delete', date)
}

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
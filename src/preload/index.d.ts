import { ElectronAPI } from '@electron-toolkit/preload'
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

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      // 송출
      showSlide: (slide: Slide | null) => void
      onSlide: (callback: (slide: Slide | null) => void) => () => void
      // 성경
      getVerses: (query: string) => Promise<VerseResult>
      getBibleStructure: () => Promise<BibleBookInfo[]>
      // 자료실
      listLibrary: () => Promise<LibraryEntry[]>
      removeLibrary: (id: string) => Promise<void>
      importLibrary: (category: LibraryCategory) => Promise<ImportResult>
      onImportProgress: (callback: (p: ImportProgress) => void) => () => void
      // 예배 순서 저장
      autosaveService: (data: ServiceFile) => void
      loadAutosave: () => Promise<ServiceFile | null>
      saveService: (data: ServiceFile) => Promise<string | null>
      listServices: () => Promise<ServiceYear[]>
      loadService: (date: string) => Promise<ServiceFile>
      deleteService: (date: string) => Promise<void>
    }
  }
}
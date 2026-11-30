import { ElectronAPI } from '@electron-toolkit/preload'
import type {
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
      showSlide: (slide: Slide | null) => void
      onSlide: (callback: (slide: Slide | null) => void) => () => void
      getVerses: (query: string) => Promise<VerseResult>
      listLibrary: () => Promise<LibraryEntry[]>
      importLibrary: (category: LibraryCategory) => Promise<ImportResult>
      onImportProgress: (callback: (p: ImportProgress) => void) => () => void
      autosaveService: (data: ServiceFile) => void
      loadAutosave: () => Promise<ServiceFile | null>
      saveService: (data: ServiceFile) => Promise<string | null>
      listServices: () => Promise<ServiceYear[]>
      loadService: (date: string) => Promise<ServiceFile>
      deleteService: (date: string) => Promise<void>
    }
  }
}
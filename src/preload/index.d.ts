import { ElectronAPI } from '@electron-toolkit/preload'
import type { Slide, VerseResult } from '../shared/types'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      showSlide: (slide: Slide | null) => void
      onSlide: (callback: (slide: Slide | null) => void) => () => void
      getVerses: (query: string) => Promise<VerseResult>
    }
  }
}
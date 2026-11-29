import { ElectronAPI } from '@electron-toolkit/preload'
import type { Slide, VerseResult } from '../shared/types'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      showSlide: (slide: Slide) => void
      onSlide: (callback: (slide: Slide) => void) => () => void
      getVerses: (query: string) => Promise<VerseResult>
    }
  }
}
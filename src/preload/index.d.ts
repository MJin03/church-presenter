import { ElectronAPI } from '@electron-toolkit/preload'

type Slide = { ref: string; text: string }

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      showSlide: (slide: Slide) => void
      onSlide: (callback: (slide: Slide) => void) => () => void
    }
  }
}

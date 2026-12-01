import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_DISPLAY } from '../shared/display'
import type { DisplaySettings } from '../shared/types'

const settingsFile = (): string => join(app.getPath('userData'), 'display.json')

let current: DisplaySettings = { ...DEFAULT_DISPLAY }

// 들어온 값을 검사해서 올바른 설정으로 (이상한 값은 기본값으로)
function normalize(raw: unknown): DisplaySettings {
  const r = (raw ?? {}) as Partial<DisplaySettings>
  const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
  return {
    background: isHex(r.background) ? r.background : DEFAULT_DISPLAY.background,
    textColor: r.textColor === 'auto' || isHex(r.textColor) ? r.textColor : 'auto',
    fontScale:
      typeof r.fontScale === 'number'
        ? Math.min(1.6, Math.max(0.6, r.fontScale))
        : DEFAULT_DISPLAY.fontScale,
  }
}

export function loadDisplay(): void {
  try {
    if (existsSync(settingsFile())) current = normalize(JSON.parse(readFileSync(settingsFile(), 'utf-8')))
  } catch {
    current = { ...DEFAULT_DISPLAY } // 파일이 망가졌으면 기본값으로
  }
}

export function getDisplay(): DisplaySettings {
  return current
}

export function setDisplay(next: unknown): DisplaySettings {
  current = normalize(next)
  writeFileSync(settingsFile(), JSON.stringify(current, null, 2))
  return current
}
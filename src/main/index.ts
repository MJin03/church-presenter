import { app, shell, BrowserWindow, ipcMain, screen, dialog, protocol } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { loadBible, getVerses, getBibleStructure } from './bible'
import { loadLibrary, listLibrary, importFiles, registerLibraryProtocol, removeEntry } from './library'
import {
  initServices,
  autosave,
  loadAutosave,
  saveService,
  listServices,
  loadService,
  deleteService
} from './services'
import type { LibraryCategory, ServiceFile, Slide } from '../shared/types'

// library:// 주소를 '안전한 정식 주소'로 등록 (반드시 app 준비 전에!)
protocol.registerSchemesAsPrivileged([
  { scheme: 'library', privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

function loadRenderer(win: BrowserWindow, hash = ''): void {
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#${hash}`)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), { hash })
  }
}

let outputWindow: BrowserWindow | null = null

function createOutputWindow(): void {
  const primary = screen.getPrimaryDisplay()
  const external = screen.getAllDisplays().find((d) => d.id !== primary.id)
  const target = external ?? primary

  outputWindow = new BrowserWindow({
    x: target.bounds.x,
    y: target.bounds.y,
    width: external ? target.bounds.width : 960,
    height: external ? target.bounds.height : 540,
    fullscreen: !!external,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    title: '송출 화면',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  loadRenderer(outputWindow, 'output')
  outputWindow.on('closed', () => {
    outputWindow = null
  })
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 760,
    backgroundColor: '#F3F4F7',
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })
  mainWindow.on('closed', () => app.quit())

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  loadRenderer(mainWindow)
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('org.yehyangchurch.worship')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // ---- 데이터 준비 ----
  loadBible()
  loadLibrary()
  registerLibraryProtocol()
  initServices()

  // ---- 송출 ----
  ipcMain.on('show-slide', (_event, slide: Slide | null) => {
    outputWindow?.webContents.send('slide', slide)
  })

  // ---- 성경 ----
  ipcMain.handle('get-verses', (_event, query: string) => getVerses(query))
  ipcMain.handle('bible-structure', () => getBibleStructure())

  // ---- 자료실 ----
  ipcMain.handle('library-list', () => listLibrary())
  ipcMain.handle('library-remove', (_event, id: string) => removeEntry(id))
  ipcMain.handle('library-import', async (event, category: LibraryCategory) => {
    const pick = await dialog.showOpenDialog({
      title: '자료실에 올릴 파일 선택 (PPT 또는 사진, 여러 개 가능)',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'PPT · 사진', extensions: ['ppt', 'pptx', 'png', 'jpg', 'jpeg'] }]
    })
    if (pick.canceled) return { imported: [], failed: [] }

    // 성경책 찬송가 645곡은 고정 → 새로 올리는 건 항상 '따로 올린 찬송'
    return importFiles(pick.filePaths, category, 'custom', (done, total, title) => {
      event.sender.send('import-progress', { done, total, title })
    })
  })

  // ---- 예배 순서 저장 ----
  ipcMain.on('service-autosave', (_event, data: ServiceFile) => autosave(data))
  ipcMain.handle('service-load-autosave', () => loadAutosave())
  ipcMain.handle('service-save', (_event, data: ServiceFile) => saveService(data))
  ipcMain.handle('service-list', () => listServices())
  ipcMain.handle('service-load', (_event, date: string) => loadService(date))
  ipcMain.handle('service-delete', (_event, date: string) => deleteService(date))

  createWindow()
  createOutputWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
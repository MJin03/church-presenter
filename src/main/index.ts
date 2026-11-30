import { app, shell, BrowserWindow, ipcMain, screen, dialog } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { loadBible, getVerses } from './bible'
import { loadLibrary, listLibrary, importFiles } from './library'
import type { LibraryCategory, Slide } from '../shared/types'


// 창에 React 화면을 불러오는 함수
// hash: 주소 끝에 붙일 표시 ('' = 조작 화면, 'output' = 송출 화면)
function loadRenderer(win: BrowserWindow, hash = ''): void {
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#${hash}`)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), { hash })
  }
}

// 송출 창을 담아둘 변수 (없을 땐 null)
let outputWindow: BrowserWindow | null = null

function createOutputWindow(): void {
  const primary = screen.getPrimaryDisplay() // 기본 모니터 (노트북 화면)
  const external = screen.getAllDisplays().find((d) => d.id !== primary.id) // 그 외 모니터 = TV
  const target = external ?? primary // TV가 있으면 TV, 없으면 노트북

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

  // 조작 창을 닫으면 프로그램 전체 종료
  mainWindow.on('closed', () => app.quit())

  // 링크를 누르면 프로그램 안이 아니라 기본 브라우저로 열기
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  loadRenderer(mainWindow)
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('org.yehyangchurch.worship')

  // 개발 중 F12로 개발자 도구 열기 등 단축키 설정
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // 성경 데이터 먼저 불러오기
  loadBible()

  // 자료실 목록 불러오기
  loadLibrary()

  // 자료실 목록 주기
  ipcMain.handle('library-list', () => listLibrary())

  // PPT 가져오기: 파일 선택 창 → 변환 → 결과 돌려주기
  ipcMain.handle('library-import', async (event, category: LibraryCategory) => {
    const pick = await dialog.showOpenDialog({
      title: category === 'hymn' ? '찬송 PPT 선택' : '교독문 PPT 선택',
      // 파일 여러개 선택 가능
      properties: ['openFile', 'multiSelections'], 
      filters: [{ name: 'PowerPoint', extensions: ['ppt', 'pptx'] }]
    })
    if (pick.canceled) return { imported: [], failed: [] }

    return importFiles(pick.filePaths, category, (done, total, title) => {
      // 진행 상황 알리기
      event.sender.send('import-progress', { done, total, title })
    })
  })
  
  // 조작 창에서 'show-slide'가 오면 → 송출 창에 'slide'로 전달
  ipcMain.on('show-slide', (_event, slide: Slide | null) => {
    outputWindow?.webContents.send('slide', slide)
  })

  // 조작 창이 "구절 줘" 하면 → 찾아서 돌려주기
  ipcMain.handle('get-verses', (_event, query: string) => getVerses(query))

  createWindow()
  createOutputWindow()

  // macOS용: 독 아이콘을 눌렀는데 창이 없으면 다시 만들기
  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// 창을 다 닫으면 종료 (macOS 제외)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
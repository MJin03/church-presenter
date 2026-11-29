import { app, shell, BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

// 창에 React 화면을 불러오는 함수
// hash: 주소 끝에 붙일 표시 ('' = 조작 화면, 'output' = 송출 화면)
function loadRenderer(win: BrowserWindow, hash = ''): void {
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    // 개발 중: 개발 서버 주소 + #표시
    win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#${hash}`)
  } else {
    // 완성본: 파일을 열면서 #표시 붙이기
    win.loadFile(join(__dirname, '../renderer/index.html'), { hash })
  }
}

// 송출 창 만드는 함수
// 송출 창을 담아둘 변수 (없을 땐 null)
let outputWindow: BrowserWindow | null = null

function createOutputWindow(): void {
  // 기본 모니터 (노트북 화면)
  const primary = screen.getPrimaryDisplay()
  // 그 외 모니터 = 프로젝터
  const external = screen.getAllDisplays().find((d) => d.id !== primary.id)
  // 프로젝터가 있으면 프로젝터, 없으면 기본 모니터
  const target = external ?? primary

  outputWindow = new BrowserWindow({
    // 그 모니터의 위치에 창 놓기
    x: target.bounds.x,
    y: target.bounds.y,
    // 프로젝터면 꽉 차게, 없으면 작은 창
    width: external ? target.bounds.width : 960,
    height: external ? target.bounds.height : 540,
    // 프로젝터가 있으면 전체화면
    fullscreen: !!external,
    // 로딩 중에도 검은 화면 (하얀 번쩍임 방지)
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    title: '송출 화면',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  // 주소 끝에 #output 붙여서 열기
  loadRenderer(outputWindow, 'output')
  outputWindow.on('closed', () => {
    // 창이 닫히면 변수 비우기
    outputWindow = null
  })
}

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 980,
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

  // 조작 창을 닫으면 송출 창도 남기지 않고 프로그램 전체 종료
  mainWindow.on('closed', () => app.quit())

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  loadRenderer(mainWindow)
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('org.yehyangchurch.worship')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  // 조작 창에서 'show-slide'가 오면 → 송출 창에 'slide'로 전달
  ipcMain.on('show-slide', (_event, slide) => {
    outputWindow?.webContents.send('slide', slide)
  })

  createWindow()
  createOutputWindow()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.

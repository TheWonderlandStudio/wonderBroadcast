import { app, BrowserWindow, desktopCapturer, ipcMain, session, shell } from 'electron'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ffmpegStatic from 'ffmpeg-static'
import { attachRelay } from '../stream-relay.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ICON_PATH = path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png')

// The desktop app opens the same studio URL as the web app so Google sign-in
// and YouTube authorization use the exact same origin. Local processing (the
// RTMP relay + ffmpeg) runs inside this Electron process.
const WEB_APP_URL = 'https://thewonderlandstudio.github.io/wonderBroadcast/'
const DEV_URL = 'http://127.0.0.1:5173/'
const IS_DEV = process.argv.includes('--dev') || process.env.WONDER_DESKTOP_DEV === '1'
const START_URL = (process.env.WONDER_DESKTOP_URL || (IS_DEV ? DEV_URL : WEB_APP_URL)).trim()

const ALLOWED_PERMISSIONS = new Set([
  'media',
  'display-capture',
  'clipboard-read',
  'clipboard-sanitized-write',
  'fullscreen',
  'notifications',
  'speaker-selection',
  'pointerLock',
])

let mainWindow = null
let relayServer = null
let relayHandle = null
let relayUrl = ''

// Google blocks OAuth in embedded browsers that advertise Electron in the user
// agent. Present a normal Chrome user agent so the same Google sign-in works.
app.userAgentFallback = app.userAgentFallback
  .replace(/\sElectron\/\S+/g, '')
  .replace(/\swonder-broadcast\/\S+/g, '')
  .replace(/\sWonder Broadcast\/\S+/g, '')

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
if (process.platform === 'win32') {
  // Keep rendering and timers running when the window is covered or minimized.
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
  app.setAppUserModelId('com.thewonderlandstudio.wonderbroadcast')
}

function isAppOrigin(raw) {
  try {
    return new URL(raw).origin === new URL(START_URL).origin
  } catch (e) {
    return false
  }
}

function isAppUrl(raw) {
  try {
    const url = new URL(raw)
    const base = new URL(START_URL)
    if (url.origin !== base.origin) return false
    const basePath = base.pathname.replace(/\/+$/, '')
    return !basePath || url.pathname === basePath || url.pathname.startsWith(`${basePath}/`)
  } catch (e) {
    return false
  }
}

function isAuthPopup(raw) {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return false
    return (
      url.hostname === 'accounts.google.com' ||
      url.hostname.endsWith('.google.com') ||
      url.hostname.endsWith('.youtube.com')
    )
  } catch (e) {
    return false
  }
}

function resolveFfmpeg() {
  let binary = ffmpegStatic
  if (binary && binary.includes('app.asar')) {
    binary = binary.replace('app.asar', 'app.asar.unpacked')
  }
  if (binary && fs.existsSync(binary)) return binary
  return process.env.FFMPEG_PATH || 'ffmpeg'
}

function startLocalRelay() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
      res.end('ok')
    })
    relayHandle = attachRelay(server, {
      ffmpegPath: resolveFfmpeg(),
      maxStreams: 2,
      threads: 2,
    })
    server.once('error', (err) => {
      console.error('Local relay failed to start:', err)
      resolve('')
    })
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      relayServer = server
      relayUrl = `ws://127.0.0.1:${address.port}/rtmp-relay`
      resolve(relayUrl)
    })
  })
}

function setupPermissions() {
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const origin = details?.requestingUrl || webContents?.getURL() || ''
    callback(isAppOrigin(origin) && ALLOWED_PERMISSIONS.has(permission))
  })
  ses.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
    return isAppOrigin(requestingOrigin) && ALLOWED_PERMISSIONS.has(permission)
  })
}

function pickSource(sources, audioRequested) {
  if (process.env.WONDER_DESKTOP_AUTO_SCREEN === '1') {
    const screen = sources.find((source) => source.id.startsWith('screen:')) || sources[0]
    return Promise.resolve(screen ? screen.id : null)
  }
  return new Promise((resolve) => {
    const picker = new BrowserWindow({
      width: 780,
      height: 600,
      minWidth: 560,
      minHeight: 420,
      parent: mainWindow || undefined,
      modal: Boolean(mainWindow),
      show: false,
      backgroundColor: '#141414',
      title: 'Share your screen',
      icon: ICON_PATH,
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'picker-preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    })
    let settled = false
    const finish = (id) => {
      if (settled) return
      settled = true
      ipcMain.removeListener('wonder:picker-choose', onChoose)
      ipcMain.removeListener('wonder:picker-cancel', onCancel)
      if (!picker.isDestroyed()) picker.close()
      resolve(id || null)
    }
    const onChoose = (event, id) => {
      if (event.sender === picker.webContents) finish(String(id || ''))
    }
    const onCancel = (event) => {
      if (event.sender === picker.webContents) finish(null)
    }
    ipcMain.on('wonder:picker-choose', onChoose)
    ipcMain.on('wonder:picker-cancel', onCancel)
    picker.on('closed', () => finish(null))
    picker.once('ready-to-show', () => picker.show())
    picker.loadFile(path.join(__dirname, 'picker.html'))
    picker.webContents.once('did-finish-load', () => {
      picker.webContents.send('wonder:picker-sources', {
        audioRequested,
        sources: sources.map((source) => ({
          id: source.id,
          name: source.name,
          thumbnail: source.thumbnail?.toDataURL?.() || '',
        })),
      })
    })
  })
}

function setupDisplayMedia() {
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen', 'window'],
        thumbnailSize: { width: 320, height: 180 },
        fetchWindowIcons: false,
      })
      if (!sources.length) {
        callback({})
        return
      }
      const choice = await pickSource(sources, Boolean(request.audioRequested))
      const source = sources.find((item) => item.id === choice)
      if (!source) {
        callback({})
        return
      }
      const result = { video: source }
      if (request.audioRequested) result.audio = 'loopback'
      try {
        callback(result)
      } catch (err) {
        // Some platforms cannot capture system audio; share video only.
        callback({ video: source })
      }
    } catch (err) {
      console.error('Screen capture failed:', err)
      callback({})
    }
  })
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    backgroundColor: '#0c0c0c',
    title: 'Wonder Broadcast',
    icon: ICON_PATH,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Keep the compositor and timers running while minimized or covered.
      backgroundThrottling: false,
    },
  })

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAuthPopup(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 700,
          parent: mainWindow || undefined,
          autoHideMenuBar: true,
          backgroundColor: '#ffffff',
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      }
    }
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (isAppUrl(url)) return
    event.preventDefault()
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
  })

  mainWindow.webContents.on(
    'did-fail-load',
    (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return
      if (!mainWindow || mainWindow.isDestroyed()) return
      mainWindow.loadFile(path.join(__dirname, 'offline.html'), { query: { url: START_URL } })
    },
  )

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.loadURL(START_URL)
}

function authResultPage(ok, mode) {
  const title = ok
    ? mode === 'youtube'
      ? 'YouTube chat access allowed'
      : 'You are signed in'
    : 'Sign in did not finish'
  const message = ok
    ? 'You can close this tab and return to Wonder Broadcast.'
    : 'Return to Wonder Broadcast and try again.'
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Wonder Broadcast</title>
<style>
  html,body{height:100%;margin:0}
  body{display:grid;place-items:center;background:#0c0c0c;color:#f0f0f0;font-family:'Segoe UI',Roboto,sans-serif;padding:24px}
  .card{max-width:420px;padding:28px;border-radius:18px;border:1px solid #343434;background:#171717;text-align:center}
  h1{margin:0 0 8px;font-size:20px}
  p{margin:0;font-size:13px;line-height:1.6;color:#a8a8a8}
</style></head>
<body><div class="card"><h1>${title}</h1><p>${message}</p></div></body></html>`
}

// Google blocks OAuth inside embedded browsers ("This browser or app may not be
// secure"). The desktop app opens the same studio URL in the user's default
// browser, which finishes Google sign-in / YouTube consent and redirects back
// to a one-time loopback listener on 127.0.0.1.
function openAuthInBrowser({ mode = 'signin', silent = false, email = '' } = {}) {
  return new Promise((resolve, reject) => {
    const state = crypto.randomBytes(24).toString('hex')
    let settled = false
    let timer = null

    const finish = (fn, value) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      setTimeout(() => {
        try {
          server.close()
        } catch (e) {}
      }, 250)
      fn(value)
    }

    const server = http.createServer((req, res) => {
      let url
      try {
        url = new URL(req.url || '/', 'http://127.0.0.1')
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'text/plain' })
        res.end('Bad request')
        return
      }
      if (url.pathname !== '/auth/callback') {
        res.writeHead(404, { 'Content-Type': 'text/plain' })
        res.end('Not found')
        return
      }
      const params = url.searchParams
      if (params.get('state') !== state) {
        res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(authResultPage(false, mode))
        return
      }
      const error = params.get('error') || ''
      const credential = params.get('credential') || ''
      const accessToken = params.get('access_token') || ''
      const expiresIn = Number(params.get('expires_in')) || 3600
      const ok = !error && (mode === 'youtube' ? Boolean(accessToken) : Boolean(credential))
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(authResultPage(ok, mode))
      if (error) {
        finish(reject, new Error(error))
      } else if (mode === 'youtube') {
        if (!accessToken) finish(reject, new Error('Google did not return a YouTube access token.'))
        else finish(resolve, { accessToken, expiresIn })
      } else if (!credential) {
        finish(reject, new Error('Google did not return a sign-in credential.'))
      } else {
        finish(resolve, { credential })
      }
    })

    server.once('error', () => {
      finish(reject, new Error('Could not start the local sign-in listener.'))
    })

    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const callback = `http://127.0.0.1:${address.port}/auth/callback`
      const bridge = new URL(START_URL)
      const hashParams = new URLSearchParams({ state, callback, mode })
      if (mode === 'youtube') {
        if (silent) hashParams.set('silent', '1')
        if (email) hashParams.set('email', email)
      }
      bridge.hash = `/desktop-auth?${hashParams.toString()}`
      const target = bridge.toString()
      const open = () => {
        if (process.env.WONDER_DESKTOP_AUTH_TEST === '1') {
          console.log(`WONDER_AUTH_URL ${target}`)
          return Promise.resolve()
        }
        return shell.openExternal(target)
      }
      open().catch(() => {
        finish(reject, new Error('Could not open your default browser.'))
      })
      timer = setTimeout(() => {
        finish(reject, new Error('Sign in timed out. Try again.'))
      }, 3 * 60 * 1000)
    })
  })
}

let authInProgress = false
async function runBrowserAuth(options) {
  if (authInProgress) throw new Error('Sign in is already in progress in your browser.')
  authInProgress = true
  try {
    return await openAuthInBrowser(options)
  } finally {
    authInProgress = false
  }
}

ipcMain.handle('wonder:signin-browser', () => runBrowserAuth({ mode: 'signin' }))
ipcMain.handle('wonder:youtube-token', (event, options = {}) =>
  runBrowserAuth({
    mode: 'youtube',
    silent: Boolean(options.silent),
    email: String(options.email || ''),
  }),
)

ipcMain.on('wonder:info', (event) => {
  event.returnValue = {
    isDesktop: true,
    relayUrl,
    platform: process.platform,
    arch: process.arch,
    version: app.getVersion(),
    appUrl: START_URL,
    authUrl: WEB_APP_URL,
  }
})

ipcMain.on('wonder:open-external', (event, url) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) shell.openExternal(url)
})

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(async () => {
    await startLocalRelay()
    setupPermissions()
    setupDisplayMedia()
    createMainWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('before-quit', () => {
    if (relayHandle) {
      try {
        relayHandle.close()
      } catch (e) {}
      relayHandle = null
    }
    if (relayServer) {
      try {
        relayServer.close()
      } catch (e) {}
      relayServer = null
    }
  })
}

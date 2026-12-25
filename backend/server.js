import 'dotenv/config'
import http from 'node:http'
import { spawn } from 'node:child_process'
import net from 'node:net'
import tls from 'node:tls'
import { WebSocketServer } from 'ws'
import {
  AuthError,
  assertAuthConfigured,
  createSessionToken,
  getAuthConfigState,
  verifyGoogleCredential,
  verifySessionToken,
} from './auth.js'
import { findUserByEmail, initDatabase, isDatabaseConfigured, upsertUser } from './db.js'
import {
  avatarExists,
  avatarHash,
  getAvatarObjectByHash,
  isAvatarStorageConfigured,
  uploadAvatar,
} from './avatar.js'

const PORT = Number(process.env.PORT || 8080)
const HOST = process.env.HOST || '0.0.0.0'
const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://thewonderlandstudio.github.io',
]

function parseServer(server) {
  let url
  try {
    url = new URL(server)
  } catch (e) {
    throw new Error('Server URL is not valid.')
  }
  if (url.protocol !== 'rtmp:' && url.protocol !== 'rtmps:') {
    throw new Error('Server must start with rtmp:// or rtmps://')
  }
  if (!url.hostname) throw new Error('Server host is missing.')
  return {
    url,
    host: url.hostname,
    port: Number(url.port) || (url.protocol === 'rtmps:' ? 443 : 1935),
  }
}

function checkServer(server) {
  return new Promise((resolve) => {
    let info
    try {
      info = parseServer(server)
    } catch (e) {
      resolve({ ok: false, message: e.message })
      return
    }
    const { url, host, port } = info
    const secure = url.protocol === 'rtmps:'
    const socket = secure
      ? tls.connect({ host, port, servername: host, rejectUnauthorized: false })
      : net.connect({ host, port })
    let done = false
    const finish = (res) => {
      if (done) return
      done = true
      try {
        socket.destroy()
      } catch (e) {}
      resolve(res)
    }
    socket.setTimeout(7000)
    socket.once(secure ? 'secureConnect' : 'connect', () =>
      finish({ ok: true, message: `Reached ${host}:${port}` }),
    )
    socket.once('timeout', () => finish({ ok: false, message: `No response from ${host}:${port}.` }))
    socket.once('error', (err) =>
      finish({ ok: false, message: `Cannot reach ${host}:${port} (${err.code || err.message}).` }),
    )
  })
}

function attachRelay(httpServer) {
  const wss = new WebSocketServer({ noServer: true })
  const onUpgrade = (req, socket, head) => {
    let pathname = ''
    try {
      pathname = new URL(req.url, 'http://localhost').pathname
    } catch (e) {
      return
    }
    if (pathname !== '/rtmp-relay') return
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
  }
  httpServer.on('upgrade', onUpgrade)

  wss.on('connection', (ws) => {
    let ffmpeg = null
    let stderrTail = ''
    const send = (obj) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(obj))
    }

    const stopFfmpeg = () => {
      if (!ffmpeg) return
      const proc = ffmpeg
      ffmpeg = null
      try {
        proc.stdin.end()
      } catch (e) {}
      const timer = setTimeout(() => {
        try {
          proc.kill('SIGKILL')
        } catch (e) {}
      }, 2000)
      if (typeof timer.unref === 'function') timer.unref()
    }

    ws.on('message', async (data, isBinary) => {
      if (isBinary) {
        if (ffmpeg && ffmpeg.stdin.writable) {
          ffmpeg.stdin.write(data)
        }
        return
      }
      let msg
      try {
        msg = JSON.parse(data.toString())
      } catch (e) {
        return
      }
      if (msg.type === 'check') {
        const result = await checkServer(String(msg.server || ''))
        send({ type: 'check-result', ...result })
        return
      }
      if (msg.type === 'start') {
        if (ffmpeg) return
        const server = String(msg.server || '')
          .trim()
          .replace(/\/+$/, '')
        const key = String(msg.key || '').trim()
        try {
          parseServer(server)
        } catch (e) {
          send({ type: 'ended', code: 1, message: e.message })
          return
        }
        if (!key) {
          send({ type: 'ended', code: 1, message: 'Stream key is empty.' })
          return
        }
        const target = `${server}/${key}`
        stderrTail = ''
        const args = [
          '-hide_banner',
          '-loglevel',
          'warning',
          '-fflags',
          '+genpts',
          '-i',
          'pipe:0',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-tune',
          'zerolatency',
          '-pix_fmt',
          'yuv420p',
          '-r',
          '30',
          '-g',
          '60',
          '-b:v',
          '2500k',
          '-maxrate',
          '2500k',
          '-bufsize',
          '5000k',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-ar',
          '44100',
          '-f',
          'flv',
          target,
        ]
        const proc = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] })
        ffmpeg = proc
        proc.stderr.on('data', (chunk) => {
          stderrTail = (stderrTail + chunk.toString()).slice(-4000)
        })
        proc.on('error', (err) => {
          if (ffmpeg === proc) ffmpeg = null
          send({ type: 'ended', code: 1, message: `ffmpeg failed to start: ${err.message}` })
        })
        proc.on('exit', (code) => {
          if (ffmpeg === proc) ffmpeg = null
          const lines = stderrTail
            .trim()
            .split(/\r?\n/)
            .filter(Boolean)
          send({
            type: 'ended',
            code: code ?? 1,
            message: lines.slice(-2).join(' ') || 'Stream ended.',
          })
        })
        send({ type: 'started' })
        return
      }
      if (msg.type === 'stop') stopFfmpeg()
    })

    ws.on('close', stopFfmpeg)
    ws.on('error', stopFfmpeg)
  })

  httpServer.on('close', () => {
    httpServer.off('upgrade', onUpgrade)
    wss.close()
  })
}

function getCorsOrigins() {
  const configured = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  return configured.length ? configured : DEFAULT_CORS_ORIGINS
}

function applyCors(req, res) {
  const origin = req.headers.origin
  if (!origin) return
  if (!getCorsOrigins().includes(origin)) return
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const limit = 64 * 1024
    let size = 0
    let tooLarge = false
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        tooLarge = true
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooLarge) {
        reject(new AuthError('Request body is too large.', 413))
        return
      }
      const text = Buffer.concat(chunks).toString('utf8').trim()
      if (!text) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(text))
      } catch {
        reject(new AuthError('Invalid JSON body.', 400))
      }
    })
    req.on('error', () => reject(new AuthError('Could not read request body.', 400)))
  })
}

function getAvatarPublicUrl(req, email) {
  const override = (process.env.AUTH_PUBLIC_URL || '').trim().replace(/\/+$/, '')
  if (override) return `${override}/auth/avatar/${avatarHash(email)}`
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
  const proto = forwardedProto || (req.socket.encrypted ? 'https' : 'http')
  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim()
  const host = forwardedHost || req.headers.host || `localhost:${PORT}`
  return `${proto}://${host}/auth/avatar/${avatarHash(email)}`
}

async function resolveUserPicture(req, email, fallbackPicture) {
  if (isAvatarStorageConfigured() && (await avatarExists(email))) {
    return getAvatarPublicUrl(req, email)
  }
  return fallbackPicture || ''
}

async function handleAvatarRequest(req, res, hash) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' })
    res.end()
    return
  }
  const avatar = await getAvatarObjectByHash(hash)
  if (!avatar) {
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    res.end('not found')
    return
  }
  const headers = {
    'Content-Type': avatar.contentType,
    'Cache-Control': 'public, max-age=3600',
  }
  if (avatar.contentLength) headers['Content-Length'] = String(avatar.contentLength)
  res.writeHead(200, headers)
  if (req.method === 'HEAD') {
    try {
      avatar.body?.destroy?.()
    } catch (e) {}
    res.end()
    return
  }
  avatar.body.on('error', () => {
    try {
      res.destroy()
    } catch (e) {}
  })
  avatar.body.pipe(res)
}

async function handleAuthRequest(req, res, pathname) {
  applyCors(req, res)
  if (pathname.startsWith('/auth/avatar/')) {
    await handleAvatarRequest(req, res, pathname.slice('/auth/avatar/'.length))
    return
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }
  try {
    if (pathname === '/auth/google' && req.method === 'POST') {
      assertAuthConfigured()
      const body = await readJsonBody(req)
      const verified = await verifyGoogleCredential(body.credential)
      const user = await upsertUser(verified)
      const stored = await uploadAvatar(user.email, verified.picture)
      const fallbackPicture = verified.picture || ''
      const session = createSessionToken({ ...user, picture: fallbackPicture })
      const picture = stored ? getAvatarPublicUrl(req, user.email) : fallbackPicture
      sendJson(res, 200, {
        token: session.token,
        user: { ...user, picture },
        expiresAt: session.expiresAt,
      })
      return
    }
    if (pathname === '/auth/me' && req.method === 'GET') {
      assertAuthConfigured()
      const header = String(req.headers.authorization || '')
      if (!header.startsWith('Bearer ')) {
        throw new AuthError('Missing session token.', 401)
      }
      const session = verifySessionToken(header.slice(7).trim())
      const user = await findUserByEmail(session.email)
      if (!user) throw new AuthError('Session is no longer valid. Sign in again.', 401)
      const picture = await resolveUserPicture(req, user.email, session.picture)
      sendJson(res, 200, {
        user: { ...user, picture },
        expiresAt: session.exp,
      })
      return
    }
    sendJson(res, 404, { error: 'Not found.' })
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500
    const message =
      err instanceof AuthError ? err.message : 'Authentication failed. Try again.'
    if (status >= 500) console.error('Auth error:', err)
    sendJson(res, status, { error: message })
  }
}

const httpServer = http.createServer(async (req, res) => {
  let pathname = req.url || '/'
  try {
    pathname = new URL(req.url || '/', 'http://localhost').pathname
  } catch {
    pathname = req.url || '/'
  }
  if (pathname === '/auth' || pathname.startsWith('/auth/')) {
    await handleAuthRequest(req, res, pathname)
    return
  }
  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('ok')
    return
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' })
  res.end('not found')
})

attachRelay(httpServer)

async function start() {
  const authState = getAuthConfigState()
  if (authState.configured && isDatabaseConfigured()) {
    try {
      await initDatabase()
      console.log('Auth database ready.')
    } catch (err) {
      console.error('Failed to initialize auth database:', err.message)
    }
  } else {
    console.warn(
      `Auth is not configured. Missing: ${authState.missing.join(', ') || 'DATABASE_URL'}.`,
    )
  }
  httpServer.listen(PORT, HOST, () => {
    console.log(`Wonder Broadcast relay listening on ${HOST}:${PORT}`)
    console.log(`WebSocket endpoint: ws://localhost:${PORT}/rtmp-relay`)
  })
}

start()

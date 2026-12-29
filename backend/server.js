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
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 * 1024 })
  const maxStreams = Math.max(1, Number(process.env.MAX_RELAY_STREAMS) || 2)
  const ffmpegThreads = Math.max(1, Math.min(8, Number(process.env.RELAY_FFMPEG_THREADS) || 2))
  // YouTube warns ("not receiving enough video") when a browser's VBR
  // MediaRecorder drops to a very low bitrate on calm scenes. Re-encoding to
  // constant 3 Mbps / 30 fps keeps ingest steady. Set RELAY_VIDEO_MODE=copy to
  // pass H.264 through untouched on a server too weak to transcode.
  const relayVideoMode = String(process.env.RELAY_VIDEO_MODE || 'cbr').toLowerCase()
  let activeStreams = 0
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
    let slotHeld = false
    const send = (obj) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(obj))
    }
    const releaseSlot = () => {
      if (!slotHeld) return
      slotHeld = false
      activeStreams = Math.max(0, activeStreams - 1)
    }

    const stopFfmpeg = () => {
      if (!ffmpeg) return
      const proc = ffmpeg
      ffmpeg = null
      proc._stopping = true
      releaseSlot()
      try {
        proc.stdin.end()
      } catch (e) {}
      const timer = setTimeout(() => {
        try {
          proc.kill('SIGKILL')
        } catch (e) {}
      }, 4000)
      if (typeof timer.unref === 'function') timer.unref()
    }

    ws.on('message', async (data, isBinary) => {
      if (isBinary) {
        const proc = ffmpeg
        if (proc && proc.stdin.writable) {
          // Apply backpressure: pause the socket while ffmpeg is busy so
          // chunks do not pile up in memory and add delay.
          if (!proc.stdin.write(data)) {
            try {
              ws.pause()
              proc.stdin.once('drain', () => {
                if (ffmpeg !== proc) return
                try {
                  ws.resume()
                } catch (e) {}
              })
            } catch (e) {}
          }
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
        if (activeStreams >= maxStreams) {
          send({ type: 'ended', code: 1, message: 'Relay is busy with another stream. Try again in a moment.' })
          return
        }
        const target = `${server}/${key}`
        stderrTail = ''
        // Constant-bitrate H.264 at 720p30 (YouTube's recommended range is
        // 2.5-4 Mbps). force-cfr fills any gaps so ingest always gets 30 fps.
        const copyVideo =
          relayVideoMode === 'copy' && String(msg.videoCodec || '').toLowerCase() === 'h264'
        const videoArgs = copyVideo
          ? ['-c:v', 'copy']
          : [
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
              '-threads',
              String(ffmpegThreads),
              '-b:v',
              '3000k',
              '-minrate',
              '3000k',
              '-maxrate',
              '3000k',
              '-bufsize',
              '6000k',
              '-x264-params',
              'nal-hrd=cbr:force-cfr=1',
            ]
        const args = [
          '-hide_banner',
          '-nostdin',
          '-loglevel',
          'warning',
          '-fflags',
          '+genpts',
          // Small probe settings keep latency low: ffmpeg starts sending as
          // soon as the first frames arrive, instead of waiting for a full
          // multi-second analyze buffer.
          '-probesize',
          '500000',
          '-analyzeduration',
          '500000',
          '-i',
          'pipe:0',
          ...videoArgs,
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-ar',
          '44100',
          '-ac',
          '2',
          '-aac_coder',
          'fast',
          '-f',
          'flv',
          '-flvflags',
          'no_duration_filesize',
          target,
        ]
        let proc
        try {
          proc = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] })
        } catch (err) {
          send({ type: 'ended', code: 1, message: `ffmpeg failed to start: ${err.message}` })
          return
        }
        ffmpeg = proc
        slotHeld = true
        activeStreams += 1
        proc.stdin.on('error', () => {})
        proc.stderr.on('data', (chunk) => {
          stderrTail = (stderrTail + chunk.toString()).slice(-4000)
        })
        proc.on('error', (err) => {
          if (ffmpeg !== proc) return
          ffmpeg = null
          releaseSlot()
          send({
            type: 'ended',
            code: 1,
            message:
              err.code === 'ENOENT'
                ? 'ffmpeg is not available on the relay server.'
                : 'The relay encoder failed to start.',
          })
        })
        proc.on('exit', (code) => {
          if (proc._stopping || ffmpeg !== proc) return
          ffmpeg = null
          releaseSlot()
          const lower = stderrTail.toLowerCase()
          const rejected =
            /input\/output error|broken pipe|connection reset|connection refused|rtmp_write|error writing trailer|error closing file|end of file|server error|failed to resolve|network is unreachable|no route to host/.test(
              lower,
            )
          const optionError = /unrecognized option|error setting option|option not found/.test(lower)
          const missingFfmpeg = /enoent|no such file or directory/.test(lower)
          let message = 'Stream ended unexpectedly. Check your internet connection and try again.'
          if (rejected) {
            message =
              'The streaming platform rejected the connection. Check the server URL and stream key, and make sure this stream is not already live elsewhere.'
          } else if (missingFfmpeg) {
            message = 'ffmpeg is not available on the relay server.'
          } else if (optionError) {
            message = 'The relay encoder could not start. Check the relay configuration.'
          }
          console.error(
            `[relay] ffmpeg exited (${code ?? 'unknown'}): ${stderrTail.replaceAll(key, '***').slice(-600)}`,
          )
          send({ type: 'ended', code: code ?? 1, message })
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

async function handleAuthRequest(req, res, pathname) {
  applyCors(req, res)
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
      const picture = verified.picture || ''
      const session = createSessionToken({ ...user, picture })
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
      sendJson(res, 200, {
        user: { ...user, picture: session.picture || '' },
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
    applyCors(req, res)
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }
    if (req.method !== 'GET') {
      res.writeHead(405, { 'Content-Type': 'text/plain' })
      res.end('method not allowed')
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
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

import http from 'node:http'
import { spawn } from 'node:child_process'
import net from 'node:net'
import tls from 'node:tls'
import { WebSocketServer } from 'ws'

const PORT = Number(process.env.PORT || 8080)
const HOST = process.env.HOST || '0.0.0.0'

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

const httpServer = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('ok')
    return
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' })
  res.end('not found')
})

attachRelay(httpServer)

httpServer.listen(PORT, HOST, () => {
  console.log(`Wonder Broadcast relay listening on ${HOST}:${PORT}`)
  console.log(`WebSocket endpoint: ws://localhost:${PORT}/rtmp-relay`)
})

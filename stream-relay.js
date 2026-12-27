import { spawn } from 'node:child_process'
import net from 'node:net'
import tls from 'node:tls'
import { WebSocketServer } from 'ws'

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
    let stopping = false
    const send = (obj) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(obj))
    }

    const stopFfmpeg = () => {
      if (!ffmpeg) return
      stopping = true
      const proc = ffmpeg
      ffmpeg = null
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
        const target = `${server}/${key}`
        stderrTail = ''
        stopping = false
        const args = [
          '-hide_banner',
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
          '-flvflags',
          'no_duration_filesize',
          target,
        ]
        const proc = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] })
        ffmpeg = proc
        proc.stdin.on('error', () => {})
        proc.stderr.on('data', (chunk) => {
          stderrTail = (stderrTail + chunk.toString()).slice(-4000)
        })
        proc.on('error', (err) => {
          if (ffmpeg === proc) ffmpeg = null
          send({ type: 'ended', code: 1, message: `ffmpeg failed to start: ${err.message}` })
        })
        proc.on('exit', (code) => {
          if (ffmpeg === proc) ffmpeg = null
          if (stopping) return
          const lines = stderrTail
            .trim()
            .split(/\r?\n/)
            .filter(Boolean)
          const tail = lines.slice(-2).join(' ')
          const dropped = /Error writing trailer|Error closing file|End of file|Broken pipe|Connection reset|RTMP_Write/i.test(
            stderrTail,
          )
          send({
            type: 'ended',
            code: code ?? 1,
            message: dropped
              ? 'The stream server closed the connection. Check your internet and start the stream again.'
              : tail || 'Stream ended.',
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

export function rtmpRelayPlugin() {
  return {
    name: 'rtmp-relay',
    configureServer(server) {
      if (server.httpServer) attachRelay(server.httpServer)
    },
    configurePreviewServer(server) {
      if (server.httpServer) attachRelay(server.httpServer)
    },
  }
}

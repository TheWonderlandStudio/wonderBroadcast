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

export function attachRelay(httpServer, options = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 * 1024 })
  const maxStreams = Math.max(1, Number(options.maxStreams ?? process.env.MAX_RELAY_STREAMS) || 2)
  const ffmpegThreads = Math.max(
    1,
    Math.min(8, Number(options.threads ?? process.env.RELAY_FFMPEG_THREADS) || 2),
  )
  const ffmpegBin = options.ffmpegPath || process.env.FFMPEG_PATH || 'ffmpeg'
  // YouTube warns ("not receiving enough video") when a browser's VBR
  // MediaRecorder drops to a very low bitrate on calm scenes. Re-encoding to
  // constant 3 Mbps / 30 fps keeps ingest steady. Set RELAY_VIDEO_MODE=copy to
  // pass H.264 through untouched on a server too weak to transcode.
  const relayVideoMode = String(options.videoMode ?? process.env.RELAY_VIDEO_MODE ?? 'cbr').toLowerCase()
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
          proc = spawn(ffmpegBin, args, { stdio: ['pipe', 'ignore', 'pipe'] })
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

  const close = () => {
    for (const client of wss.clients) {
      try {
        client.terminate()
      } catch (e) {}
    }
    try {
      wss.close()
    } catch (e) {}
    httpServer.off('upgrade', onUpgrade)
  }

  httpServer.on('close', close)

  return { close }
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

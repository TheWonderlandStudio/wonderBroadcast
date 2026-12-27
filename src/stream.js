import { startFrameLoop } from './backgroundTicker.js'

const DEFAULT_TEXT = {
  fontFamily: 'sans-serif',
  fontSize: 24,
  fontWeight: 400,
  fontStyle: 'normal',
  color: '#ffffff',
  textAlign: 'left',
}

function wrapText(ctx, text, maxWidth) {
  const out = []
  const splitLong = (word) => {
    let chunk = ''
    for (const ch of word) {
      if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
        out.push(chunk)
        chunk = ch
      } else {
        chunk += ch
      }
    }
    return chunk
  }
  String(text || '')
    .split('\n')
    .forEach((paragraph) => {
      const words = paragraph.split(/\s+/).filter(Boolean)
      if (!words.length) {
        out.push('')
        return
      }
      let line = ''
      words.forEach((word) => {
        const candidate = line ? `${line} ${word}` : word
        if (ctx.measureText(candidate).width <= maxWidth) {
          line = candidate
          return
        }
        if (line) out.push(line)
        line = ctx.measureText(word).width <= maxWidth ? word : splitLong(word)
      })
      if (line) out.push(line)
    })
  return out
}

function drawText(ctx, source) {
  const style = { ...DEFAULT_TEXT, ...(source.style || {}) }
  const weight = style.fontWeight >= 600 ? 700 : 400
  ctx.font = `${style.fontStyle} ${weight} ${style.fontSize}px ${style.fontFamily}`
  ctx.fillStyle = style.color
  ctx.textBaseline = 'top'
  const lines = String(source.text || '').split('\n')
  const lineHeight = style.fontSize * 1.25
  let maxW = 1
  lines.forEach((line) => {
    maxW = Math.max(maxW, ctx.measureText(line).width)
  })
  const naturalW = Math.max(1, Math.ceil(maxW))
  const naturalH = Math.max(1, Math.ceil(lines.length * lineHeight))
  ctx.textAlign = style.textAlign || 'left'
  const ax =
    style.textAlign === 'center' ? naturalW / 2 : style.textAlign === 'right' ? naturalW : 0
  lines.forEach((line, i) => {
    ctx.fillText(line, ax, i * lineHeight)
  })
  return { naturalW, naturalH }
}

function drawBadge(ctx, source, w, h) {
  ctx.fillStyle = 'rgba(30, 30, 30, 0.85)'
  const r = Math.min(16, h / 4)
  ctx.beginPath()
  ctx.roundRect(0, 0, w, h, r)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = `600 ${Math.max(12, Math.min(32, h * 0.45))}px sans-serif`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText(String(source.name || ''), Math.min(16, w * 0.05), h / 2)
}

function drawBrowserPlaceholder(ctx, source, w, h) {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#333333'
  ctx.font = `600 ${Math.max(12, Math.min(32, h * 0.2))}px sans-serif`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillText(String(source.name || 'Browser'), w / 2, h / 2)
}

function drawSource(ctx, source, previewEl) {
  const t = {
    x: 0,
    y: 0,
    width: 640,
    height: 360,
    rotation: 0,
    opacity: 100,
    ...(source.transform || {}),
  }
  const crop = { left: 0, right: 0, top: 0, bottom: 0, ...(t.crop || {}) }
  const contentW = t.width + crop.left + crop.right
  const contentH = t.height + crop.top + crop.bottom
  if (contentW <= 0 || contentH <= 0 || t.width <= 0 || t.height <= 0) return

  ctx.save()
  ctx.globalAlpha = Math.min(1, Math.max(0, t.opacity / 100))
  ctx.translate(t.x + t.width / 2, t.y + t.height / 2)
  ctx.rotate((t.rotation * Math.PI) / 180)
  ctx.scale(t.flipH ? -1 : 1, t.flipV ? -1 : 1)
  ctx.translate(-t.width / 2, -t.height / 2)
  ctx.beginPath()
  ctx.rect(0, 0, t.width, t.height)
  ctx.clip()
  ctx.translate(-crop.left, -crop.top)

  if (source.type === 'text' || source.type === 'captions') {
    const isCaption = source.type === 'captions'
    const baseStyle = {
      ...DEFAULT_TEXT,
      ...(isCaption ? { fontSize: 32, fontWeight: 700, textAlign: 'center' } : {}),
      ...(source.style || {}),
    }
    const weight = baseStyle.fontWeight >= 600 ? 700 : 400
    const maxW = Math.max(1, contentW)
    const setFont = (size) => {
      ctx.font = `${baseStyle.fontStyle} ${weight} ${size}px ${baseStyle.fontFamily}`
    }
    let fontSize = Math.max(8, Number(baseStyle.fontSize) || 24)
    setFont(fontSize)
    let lines = wrapText(ctx, source.text, maxW)
    if (isCaption && String(source.text || '').trim()) {
      let guard = 0
      while (
        guard < 24 &&
        fontSize > 8 &&
        lines.length * fontSize * 1.25 > contentH
      ) {
        fontSize = Math.max(8, Math.floor(fontSize * 0.92))
        setFont(fontSize)
        lines = wrapText(ctx, source.text, maxW)
        guard += 1
      }
    }
    ctx.save()
    ctx.fillStyle = baseStyle.color
    ctx.textBaseline = 'top'
    const align = baseStyle.textAlign || 'left'
    ctx.textAlign = align
    const lineHeight = fontSize * 1.25
    const ax =
      align === 'center' ? contentW / 2 : align === 'right' ? contentW : 0
    const totalH = lines.length * lineHeight
    const startY = isCaption ? Math.max(0, (contentH - totalH) / 2) : 0
    lines.forEach((line, i) => {
      const y = startY + i * lineHeight
      if (y >= contentH) return
      ctx.fillText(line, ax, y)
    })
    ctx.restore()
  } else if (source.type === 'audio' || source.type === 'mic') {
    drawBadge(ctx, source, contentW, contentH)
  } else if (source.type === 'browser' || source.type === 'chat') {
    drawBrowserPlaceholder(ctx, source, contentW, contentH)
  } else {
    const el = previewEl?.querySelector(
      `[data-preview-source="${source.id}"] video, [data-preview-source="${source.id}"] img, [data-preview-source="${source.id}"] canvas`,
    )
    if (el) {
      const tag = el.tagName ? el.tagName.toLowerCase() : ''
      if (tag === 'video') {
        if (el.readyState >= 2 && el.videoWidth > 0 && el.videoHeight > 0) {
          ctx.drawImage(el, 0, 0, contentW, contentH)
        }
      } else {
        ctx.drawImage(el, 0, 0, contentW, contentH)
      }
    }
  }
  ctx.restore()
}

export function createPreviewStream({ canvas, getScene, getAudioStream }) {
  const out = document.createElement('canvas')
  const srcW = Math.max(2, Math.round(canvas?.width || 1280))
  const srcH = Math.max(2, Math.round(canvas?.height || 720))
  // Cap the stream at 720p. Smaller frames are lighter to encode in the
  // browser and reach YouTube faster, which keeps the stream smooth.
  const scale = Math.min(1, 1280 / srcW, 720 / srcH)
  out.width = Math.max(2, Math.round(srcW * scale))
  out.height = Math.max(2, Math.round(srcH * scale))
  const ctx = out.getContext('2d', { alpha: false })

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = canvas?.bg || '#000000'
    ctx.fillRect(0, 0, out.width, out.height)
    if (scale !== 1) ctx.setTransform(scale, 0, 0, scale, 0, 0)
    const scene = getScene && getScene()
    const previewEl = document.querySelector('[data-preview]')
    if (scene) {
      const list = scene.sources || []
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const s = list[i]
        if (s.visible === false) continue
        drawSource(ctx, s, previewEl)
      }
    }
  }
  draw()
  // Keep compositing frames while the tab is hidden so captureStream() keeps
  // feeding live streams and MediaRecorder instead of freezing.
  const loop = startFrameLoop(draw, { fps: 30 })

  const stream = out.captureStream(30)
  const audio = getAudioStream && getAudioStream()
  if (audio && typeof audio.getAudioTracks === 'function') {
    audio.getAudioTracks().forEach((track) => {
      try {
        stream.addTrack(track.clone())
      } catch (e) {}
    })
  }

  return {
    stream,
    stop: () => {
      loop.stop()
      stream.getTracks().forEach((t) => t.stop())
    },
  }
}

const isWhipUrl = (server) => /^https?:\/\//i.test(String(server || '').trim())

function normalizeRelayUrl(raw) {
  let value = String(raw || '').trim()
  if (!value) {
    try {
      value = String(import.meta.env.VITE_RELAY_URL || '').trim()
    } catch (e) {
      value = ''
    }
  }
  if (!value) {
    if (window.location.host.includes('github.io')) {
      return 'wss://wonderbroadcast-k2xj.onrender.com/rtmp-relay'
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${proto}//${window.location.host}/rtmp-relay`
  }
  try {
    const url = new URL(value)
    const proto = url.protocol === 'https:' ? 'wss:' : url.protocol === 'http:' ? 'ws:' : url.protocol
    const path =
      url.pathname && url.pathname !== '/' ? url.pathname.replace(/\/+$/, '') : '/rtmp-relay'
    return `${proto}//${url.host}${path}${url.search}`
  } catch (e) {
    return value.replace(/\/+$/, '')
  }
}

function relayUrl() {
  let stored = ''
  try {
    stored = localStorage.getItem('broadcast.relayUrl') || ''
  } catch (e) {}
  return normalizeRelayUrl(stored)
}

export function checkServerReachable(server) {
  if (isWhipUrl(server)) {
    try {
      const url = new URL(String(server).trim())
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('bad')
      return Promise.resolve({
        ok: true,
        message: `Direct WHIP endpoint: ${url.host}`,
      })
    } catch (e) {
      return Promise.resolve({ ok: false, message: 'Enter a valid WHIP endpoint URL.' })
    }
  }
  return new Promise((resolve) => {
    let ws
    try {
      ws = new WebSocket(relayUrl())
    } catch (e) {
      resolve({ ok: false, message: 'Relay connection failed.' })
      return
    }
    let settled = false
    const finish = (res) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        ws.close()
      } catch (e) {}
      resolve(res)
    }
    const timer = setTimeout(
      () => finish({ ok: false, message: 'Check timed out. Server did not respond.' }),
      12000,
    )
    ws.onopen = () => ws.send(JSON.stringify({ type: 'check', server }))
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data)
        if (msg.type === 'check-result') {
          finish({ ok: Boolean(msg.ok), message: msg.message || '' })
        }
      } catch (err) {}
    }
    ws.onerror = () =>
      finish({
        ok: false,
        message:
          'RTMP needs the local relay. Run npm run dev, or use Twitch / a WHIP endpoint for direct browser streaming.',
      })
  })
}

function waitForIceGathering(pc, timeoutMs = 3000) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    const timer = setTimeout(finish, timeoutMs)
    function finish() {
      clearTimeout(timer)
      pc.removeEventListener('icegatheringstatechange', onChange)
      resolve()
    }
    function onChange() {
      if (pc.iceGatheringState === 'complete') finish()
    }
    pc.addEventListener('icegatheringstatechange', onChange)
  })
}

function preferCodecs(transceivers) {
  try {
    const videoCaps = RTCRtpSender.getCapabilities?.('video')
    if (videoCaps && transceivers.video) {
      const h264 = videoCaps.codecs.filter((c) => /h264/i.test(c.mimeType))
      const others = videoCaps.codecs.filter((c) => !/h264/i.test(c.mimeType))
      if (h264.length) transceivers.video.sender.setCodecPreferences([...h264, ...others])
    }
  } catch (e) {}
  try {
    const audioCaps = RTCRtpSender.getCapabilities?.('audio')
    if (audioCaps && transceivers.audio) {
      const opus = audioCaps.codecs.filter((c) => /opus/i.test(c.mimeType))
      const others = audioCaps.codecs.filter((c) => !/opus/i.test(c.mimeType))
      if (opus.length) transceivers.audio.sender.setCodecPreferences([...opus, ...others])
    }
  } catch (e) {}
}

export function startWhipStream({ endpoint, key, stream, onEvent }) {
  const url = String(endpoint || '').trim()
  const token = String(key || '').trim()
  let pc = null
  let resourceUrl = null
  let stopped = false

  const cleanup = () => {
    if (pc) {
      try {
        pc.close()
      } catch (e) {}
      pc = null
    }
  }

  const endWithError = (message) => {
    if (stopped) return
    stopped = true
    cleanup()
    onEvent && onEvent({ type: 'ended', code: 1, message })
  }

  const run = async () => {
    if (typeof RTCPeerConnection === 'undefined') {
      endWithError('This browser does not support WebRTC streaming.')
      return
    }
    try {
      pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      })
      const videoTrack = stream.getVideoTracks()[0]
      const audioTrack = stream.getAudioTracks()[0]
      const transceivers = {}
      if (videoTrack) {
        transceivers.video = pc.addTransceiver(videoTrack, {
          direction: 'sendonly',
          streams: [stream],
        })
      }
      if (audioTrack) {
        transceivers.audio = pc.addTransceiver(audioTrack, {
          direction: 'sendonly',
          streams: [stream],
        })
      }
      preferCodecs(transceivers)

      pc.onconnectionstatechange = () => {
        if (stopped || !pc) return
        const state = pc.connectionState
        if (state === 'connected') {
          onEvent && onEvent({ type: 'started' })
        } else if (state === 'failed' || state === 'closed') {
          endWithError('Stream connection closed.')
        }
      }

      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      await waitForIceGathering(pc)

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/sdp',
          Authorization: `Bearer ${token}`,
        },
        body: pc.localDescription.sdp,
      })
      if (!res.ok) {
        let detail = ''
        try {
          detail = (await res.text()).trim().slice(0, 180)
        } catch (e) {}
        endWithError(
          `WHIP server rejected the stream (${res.status}). Check the stream key and endpoint.${detail ? ` ${detail}` : ''}`,
        )
        return
      }
      const answer = await res.text()
      const location = res.headers.get('Location')
      if (location) {
        try {
          resourceUrl = new URL(location, res.url).toString()
        } catch (e) {}
      }
      if (stopped) return
      await pc.setRemoteDescription({ type: 'answer', sdp: answer })
    } catch (err) {
      endWithError(err?.message || 'Could not connect to the WHIP server.')
    }
  }

  run()

  return {
    stop: () => {
      if (stopped) return
      stopped = true
      if (resourceUrl) {
        fetch(resourceUrl, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {})
      }
      cleanup()
    },
  }
}

export function startRelayStream({ server, key, stream, onEvent }) {
  const ws = new WebSocket(relayUrl())
  ws.binaryType = 'arraybuffer'
  let recorder = null
  let closed = false

  const cleanup = () => {
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop()
      } catch (e) {}
    }
    recorder = null
  }

  ws.onopen = () => {
    ws.send(JSON.stringify({ type: 'start', server, key }))
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm'
    try {
      recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 2500000,
        audioBitsPerSecond: 128000,
      })
    } catch (e) {
      onEvent && onEvent({ type: 'ended', code: 1, message: `Recorder failed: ${e.message}` })
      return
    }
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
        ws.send(e.data)
      }
    }
    recorder.onerror = () => {
      onEvent && onEvent({ type: 'ended', code: 1, message: 'Media recorder error.' })
    }
    // Short slices keep the video flowing to the relay with less delay.
    recorder.start(250)
    onEvent && onEvent({ type: 'recording' })
  }

  ws.onmessage = (e) => {
    let msg
    try {
      msg = JSON.parse(e.data)
    } catch (err) {
      return
    }
    if (msg.type === 'started' && onEvent) onEvent({ type: 'started' })
    if (msg.type === 'ended') {
      // Stop sending video once the relay has ended the stream.
      cleanup()
      try {
        ws.close()
      } catch (err) {}
      if (onEvent) onEvent({ type: 'ended', code: msg.code, message: msg.message })
    }
  }

  ws.onerror = () => {
    if (closed) return
    onEvent &&
      onEvent({
        type: 'ended',
        code: 1,
        message:
          'RTMP relay is not running. Use Twitch or a WHIP endpoint for direct streaming, or start the app with npm run dev.',
      })
  }

  ws.onclose = () => {
    cleanup()
  }

  return {
    stop: () => {
      if (closed) return
      closed = true
      cleanup()
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stop' }))
          ws.close()
        }
      } catch (e) {}
    },
  }
}

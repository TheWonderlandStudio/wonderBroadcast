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

function getSourceMediaEl(previewEl, sourceId, caches) {
  const cached = caches?.elements?.get(sourceId)
  if (cached && cached.isConnected) return cached
  const el = previewEl?.querySelector(
    `[data-preview-source="${sourceId}"] video, [data-preview-source="${sourceId}"] img, [data-preview-source="${sourceId}"] canvas`,
  )
  if (el) caches?.elements?.set(sourceId, el)
  else caches?.elements?.delete(sourceId)
  return el || null
}

function layoutSourceText(ctx, source, contentW, contentH, caches) {
  const isCaption = source.type === 'captions'
  const baseStyle = {
    ...DEFAULT_TEXT,
    ...(isCaption ? { fontSize: 32, fontWeight: 700, textAlign: 'center' } : {}),
    ...(source.style || {}),
  }
  const weight = baseStyle.fontWeight >= 600 ? 700 : 400
  const key = [
    isCaption ? 1 : 0,
    baseStyle.fontStyle,
    weight,
    baseStyle.fontSize,
    baseStyle.fontFamily,
    baseStyle.color,
    baseStyle.textAlign,
    contentW,
    contentH,
    source.text || '',
  ].join('\u0001')
  const cached = caches?.text?.get(source.id)
  if (cached && cached.key === key) return cached
  const setFont = (size) => {
    ctx.font = `${baseStyle.fontStyle} ${weight} ${size}px ${baseStyle.fontFamily}`
  }
  let fontSize = Math.max(8, Number(baseStyle.fontSize) || 24)
  setFont(fontSize)
  let lines = wrapText(ctx, source.text, Math.max(1, contentW))
  if (isCaption && String(source.text || '').trim()) {
    let guard = 0
    while (guard < 24 && fontSize > 8 && lines.length * fontSize * 1.25 > contentH) {
      fontSize = Math.max(8, Math.floor(fontSize * 0.92))
      setFont(fontSize)
      lines = wrapText(ctx, source.text, Math.max(1, contentW))
      guard += 1
    }
  }
  const lineHeight = fontSize * 1.25
  const totalH = lines.length * lineHeight
  const layout = {
    key,
    lines,
    fontSize,
    lineHeight,
    startY: isCaption ? Math.max(0, (contentH - totalH) / 2) : 0,
    align: baseStyle.textAlign || 'left',
    color: baseStyle.color,
    fontStyle: baseStyle.fontStyle,
    fontFamily: baseStyle.fontFamily,
    weight,
  }
  caches?.text?.set(source.id, layout)
  return layout
}

function drawSource(ctx, source, previewEl, caches, alpha = 1) {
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
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha * (t.opacity / 100)))
  ctx.translate(t.x + t.width / 2, t.y + t.height / 2)
  ctx.rotate((t.rotation * Math.PI) / 180)
  ctx.scale(t.flipH ? -1 : 1, t.flipV ? -1 : 1)
  ctx.translate(-t.width / 2, -t.height / 2)
  ctx.beginPath()
  ctx.rect(0, 0, t.width, t.height)
  ctx.clip()
  ctx.translate(-crop.left, -crop.top)

  if (source.type === 'text' || source.type === 'captions') {
    const layout = layoutSourceText(ctx, source, contentW, contentH, caches)
    ctx.save()
    ctx.font = `${layout.fontStyle} ${layout.weight} ${layout.fontSize}px ${layout.fontFamily}`
    ctx.fillStyle = layout.color
    ctx.textBaseline = 'top'
    ctx.textAlign = layout.align
    const ax =
      layout.align === 'center' ? contentW / 2 : layout.align === 'right' ? contentW : 0
    layout.lines.forEach((line, i) => {
      const y = layout.startY + i * layout.lineHeight
      if (y >= contentH) return
      ctx.fillText(line, ax, y)
    })
    ctx.restore()
  } else if (source.type === 'audio' || source.type === 'mic') {
    drawBadge(ctx, source, contentW, contentH)
  } else if (source.type === 'browser' || source.type === 'chat') {
    drawBrowserPlaceholder(ctx, source, contentW, contentH)
  } else {
    const el = getSourceMediaEl(previewEl, source.id, caches)
    if (el) {
      const tag = el.tagName ? el.tagName.toLowerCase() : ''
      if (tag === 'video') {
        if (el.readyState >= 2 && el.videoWidth > 0 && el.videoHeight > 0) {
          drawContained(ctx, el, el.videoWidth, el.videoHeight, contentW, contentH)
        }
      } else if (tag === 'img') {
        if (el.naturalWidth > 0 && el.naturalHeight > 0) {
          drawContained(ctx, el, el.naturalWidth, el.naturalHeight, contentW, contentH)
        }
      } else {
        ctx.drawImage(el, 0, 0, contentW, contentH)
      }
    }
  }
  ctx.restore()
}

// Draw media inside its box without stretching it: same as CSS object-fit: contain.
function drawContained(ctx, el, srcW, srcH, boxW, boxH) {
  if (!(srcW > 0 && srcH > 0 && boxW > 0 && boxH > 0)) return
  const scale = Math.min(boxW / srcW, boxH / srcH)
  const width = srcW * scale
  const height = srcH * scale
  ctx.drawImage(el, (boxW - width) / 2, (boxH - height) / 2, width, height)
}

export function createPreviewStream({ canvas, getScene, getAudioStream, getTransition }) {
  const out = document.createElement('canvas')
  const srcW = Math.max(2, Math.round(canvas?.width || 1280))
  const srcH = Math.max(2, Math.round(canvas?.height || 720))
  // Cap the stream at 720p. Smaller frames are lighter to encode in the
  // browser and reach YouTube faster, which keeps the stream smooth.
  const scale = Math.min(1, 1280 / srcW, 720 / srcH)
  out.width = Math.max(2, Math.round(srcW * scale))
  out.height = Math.max(2, Math.round(srcH * scale))
  const ctx = out.getContext('2d', { alpha: false })
  const layerA = document.createElement('canvas')
  layerA.width = out.width
  layerA.height = out.height
  const layerActx = layerA.getContext('2d', { alpha: false })
  const layerB = document.createElement('canvas')
  layerB.width = out.width
  layerB.height = out.height
  const layerBctx = layerB.getContext('2d', { alpha: false })
  const caches = { text: new Map(), elements: new Map() }
  let previewEl = null

  const drawScene = (scene, alpha = 1, offsetX = 0, fillBackground = true) => {
    if (!scene) return
    ctx.save()
    if (offsetX) ctx.translate(offsetX, 0)
    if (fillBackground) {
      ctx.globalAlpha = Math.min(1, Math.max(0, alpha))
      ctx.fillStyle = canvas?.bg || '#000000'
      ctx.fillRect(0, 0, srcW, srcH)
    }
    const list = scene.sources || []
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const s = list[i]
      if (s.visible === false) continue
      drawSource(ctx, s, previewEl, caches, alpha)
    }
    ctx.restore()
  }

  const drawTransition = ({ fromScene, toScene, type, progress }) => {
    const p = Math.min(1, Math.max(0, Number(progress) || 0))
    if (type === 'slide') {
      // Old scene slides out to the left while the new scene slides in from the right.
      drawScene(fromScene, 1, -p * srcW)
      drawScene(toScene, 1, (1 - p) * srcW)
    } else if (type === 'wipe') {
      // Old scene wipes out to the right while the new scene wipes in from the left.
      ctx.save()
      ctx.beginPath()
      ctx.rect(p * srcW, 0, (1 - p) * srcW, srcH)
      ctx.clip()
      drawScene(fromScene, 1)
      ctx.restore()
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, p * srcW, srcH)
      ctx.clip()
      drawScene(toScene, 1)
      ctx.restore()
    } else if (type === 'dip') {
      ctx.save()
      ctx.globalAlpha = 1
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, srcW, srcH)
      ctx.restore()
      drawScene(fromScene, Math.max(0, 1 - p * 2), 0, false)
      drawScene(toScene, Math.max(0, p * 2 - 1), 0, false)
    } else if (type === 'cut') {
      drawScene(toScene, 1)
    } else {
      // fade (default): true crossfade - old fades out while new fades in
      drawScene(fromScene, 1)
      layerActx.drawImage(out, 0, 0)
      drawScene(toScene, 1)
      layerBctx.drawImage(out, 0, 0)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, out.width, out.height)
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 1 - p
      ctx.drawImage(layerA, 0, 0)
      ctx.globalAlpha = p
      ctx.drawImage(layerB, 0, 0)
      ctx.restore()
    }
  }

  // Manual frame capture keeps frames flowing while the tab/window is hidden.
  // Automatic captureStream(30) can stall when the compositor pauses, while
  // requestFrame() pushes every drawn frame into the track explicitly.
  let stream = out.captureStream(0)
  let videoTrack = stream.getVideoTracks()[0]
  const manualFrames = Boolean(videoTrack && typeof videoTrack.requestFrame === 'function')
  if (!manualFrames) {
    stream = out.captureStream(30)
    videoTrack = stream.getVideoTracks()[0]
  }

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.fillStyle = canvas?.bg || '#000000'
    ctx.fillRect(0, 0, out.width, out.height)
    if (scale !== 1) ctx.setTransform(scale, 0, 0, scale, 0, 0)
    const scene = getScene && getScene()
    let transition = null
    try {
      transition = getTransition && getTransition()
    } catch (e) {}
    if (!previewEl || !previewEl.isConnected) {
      previewEl =
        document.querySelector('[data-preview="program"]') || document.querySelector('[data-preview]')
    }
    if (transition && transition.fromScene && transition.toScene) {
      drawTransition(transition)
    } else if (scene) {
      drawScene(scene, 1)
    }
    if (manualFrames) {
      try {
        videoTrack.requestFrame()
      } catch (e) {}
    }
  }
  draw()
  // Keep compositing frames while the tab is hidden so captureStream() keeps
  // feeding live streams and MediaRecorder instead of freezing.
  const loop = startFrameLoop(draw, { fps: 30 })

  // Keep the audio track in sync with the mixer. The mixer stream can be
  // replaced or get its tracks later (mic permission, reload, remount), and
  // the output stream must always carry live audio tracks.
  const audioClones = []
  let audioKey = null
  const syncAudio = () => {
    let audio = null
    try {
      audio = getAudioStream && getAudioStream()
    } catch (e) {}
    const tracks =
      audio && typeof audio.getAudioTracks === 'function'
        ? audio.getAudioTracks().filter((t) => t && t.readyState !== 'ended')
        : []
    const key = tracks.map((t) => t.id).join('|')
    if (key === audioKey) return
    audioKey = key
    for (const clone of audioClones.splice(0)) {
      try {
        stream.removeTrack(clone)
      } catch (e) {}
      try {
        clone.stop()
      } catch (e) {}
    }
    for (const track of tracks) {
      try {
        const clone = track.clone()
        stream.addTrack(clone)
        audioClones.push(clone)
      } catch (e) {}
    }
  }
  syncAudio()
  const audioSyncTimer = setInterval(syncAudio, 500)

  return {
    stream,
    stop: () => {
      clearInterval(audioSyncTimer)
      loop.stop()
      for (const clone of audioClones.splice(0)) {
        try {
          clone.stop()
        } catch (e) {}
      }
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
  if (stored) return normalizeRelayUrl(stored)
  // The desktop app runs its own local relay + ffmpeg, so streaming is
  // processed on this computer instead of going through a remote relay.
  const desktopRelay =
    typeof window !== 'undefined' ? window.wonderDesktop?.relayUrl || '' : ''
  if (desktopRelay) return normalizeRelayUrl(desktopRelay)
  return normalizeRelayUrl('')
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
  let audioSender = null
  let audioTrackId = ''
  let audioWatch = 0

  const cleanup = () => {
    if (audioWatch) {
      clearInterval(audioWatch)
      audioWatch = 0
    }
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
        audioSender = transceivers.audio.sender
        audioTrackId = audioTrack.id
      }
      preferCodecs(transceivers)
      // If the mixer replaces its audio track (for example after a remount),
      // keep sending the new track instead of the ended one.
      audioWatch = setInterval(() => {
        if (stopped || !pc || !audioSender) return
        const next = stream.getAudioTracks().find((t) => t.readyState === 'live')
        if (!next || next.id === audioTrackId) return
        audioTrackId = next.id
        audioSender.replaceTrack(next).catch(() => {})
      }, 500)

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

// Picks the lightest encoder the browser can record. H.264 is hardware
// accelerated in most browsers and decodes cheaply on the relay, which
// re-encodes it to constant-bitrate H.264 for YouTube. VP8 is the fallback for
// browsers without H.264 recording support.
export function pickRelayFormat() {
  if (typeof MediaRecorder === 'undefined') return { mime: '', codec: 'vp8' }
  const candidates = [
    { mime: 'video/webm;codecs=h264,opus', codec: 'h264' },
    { mime: 'video/webm;codecs=vp8,opus', codec: 'vp8' },
    { mime: 'video/webm;codecs=vp9,opus', codec: 'vp9' },
  ]
  for (const candidate of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(candidate.mime)) return candidate
    } catch (e) {}
  }
  return { mime: '', codec: 'vp8' }
}

const RELAY_SEND_BUFFER_LIMIT = 512 * 1024
const RELAY_MAX_QUEUE_BYTES = 2 * 1024 * 1024

function friendlyRelayError(message, key) {
  const raw = String(message || '')
  const lower = raw.toLowerCase()
  const secret = String(key || '').trim()
  const leaksKey = Boolean(secret) && raw.includes(secret)
  const rejected =
    leaksKey ||
    /input\/output error|broken pipe|connection reset|connection refused|rtmp_write|error writing trailer|error closing file|end of file|server error|failed to resolve|network is unreachable|no route to host|rtmp:\/\/|rtmps:\/\//.test(
      lower,
    )
  if (rejected) {
    return 'The streaming platform rejected the connection. Check the server URL and stream key, and make sure this stream is not already live elsewhere.'
  }
  if (/unrecognized option|error setting option|option not found/.test(lower)) {
    return 'The relay encoder could not start. Check the relay configuration.'
  }
  if (/enoent|no such file|ffmpeg is not available/.test(lower)) {
    return 'ffmpeg is not available on the relay server.'
  }
  if (!raw.trim()) return 'Stream ended unexpectedly. Check your internet connection and try again.'
  return secret ? raw.replaceAll(secret, '***') : raw
}

export function startRelayStream({ server, key, stream, onEvent }) {
  const format = pickRelayFormat()
  let ws = null
  let recorder = null
  let closed = false
  let ended = false
  let started = false
  let attempts = 0
  let retryTimer = 0
  let connectTimer = 0
  let queue = []
  let queuedBytes = 0
  let pumpTimer = 0

  const MAX_ATTEMPTS = 8
  const CONNECT_TIMEOUT_MS = 20000
  let wokeRelay = false

  // Wake a sleeping remote relay (free hosting) in parallel with the retries.
  const wakeRelay = () => {
    if (wokeRelay) return
    wokeRelay = true
    try {
      const url = new URL(relayUrl())
      const proto = url.protocol === 'wss:' ? 'https:' : 'http:'
      fetch(`${proto}//${url.host}/health`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {})
    } catch (e) {}
  }

  const clearConnectTimers = () => {
    if (retryTimer) {
      clearTimeout(retryTimer)
      retryTimer = 0
    }
    if (connectTimer) {
      clearTimeout(connectTimer)
      connectTimer = 0
    }
  }

  const cleanupRecorder = () => {
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop()
      } catch (e) {}
    }
    recorder = null
    if (pumpTimer) {
      clearTimeout(pumpTimer)
      pumpTimer = 0
    }
    queue = []
    queuedBytes = 0
  }

  const finish = (code, message) => {
    if (ended) return
    ended = true
    clearConnectTimers()
    cleanupRecorder()
    const socket = ws
    ws = null
    try {
      socket?.close()
    } catch (e) {}
    if (onEvent) onEvent({ type: 'ended', code, message })
  }

  // Bounded send queue: never let an upload stall build up seconds of video
  // in memory. If the connection falls behind, old slices are dropped so the
  // relay keeps receiving the newest frames with low delay.
  const pump = () => {
    pumpTimer = 0
    if (closed || ended || !ws || ws.readyState !== WebSocket.OPEN) return
    while (queue.length && ws.bufferedAmount < RELAY_SEND_BUFFER_LIMIT) {
      const item = queue.shift()
      queuedBytes -= item.size
      try {
        ws.send(item.data)
      } catch (e) {
        finish(1, 'Relay connection failed while sending video.')
        return
      }
    }
    if (queue.length) pumpTimer = setTimeout(pump, 25)
  }

  const enqueue = (data) => {
    if (closed || ended) return
    const size = data.size || 0
    while (queue.length && queuedBytes + size > RELAY_MAX_QUEUE_BYTES) {
      // Never drop the first slice: it carries the WebM header ffmpeg needs.
      if (queue.length === 1) return
      const dropped = queue.splice(1, 1)[0]
      queuedBytes -= dropped.size
    }
    queue.push({ data, size })
    queuedBytes += size
    pump()
  }

  const startRecorder = () => {
    if (recorder || closed || ended || started) return
    started = true
    const options = {
      videoBitsPerSecond: 3000000,
      audioBitsPerSecond: 128000,
    }
    try {
      recorder = new MediaRecorder(stream, {
        ...options,
        ...(format.mime ? { mimeType: format.mime } : {}),
      })
    } catch (e) {
      try {
        recorder = new MediaRecorder(stream, options)
      } catch (err) {
        finish(1, `Recorder failed: ${err.message || e.message}`)
        return
      }
    }
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) enqueue(e.data)
    }
    recorder.onerror = () => finish(1, 'Media recorder error.')
    // Short slices keep the video flowing to the relay with less delay.
    recorder.start(250)
    onEvent && onEvent({ type: 'recording' })
  }

  const scheduleRetry = () => {
    if (closed || ended || started) return
    if (attempts >= MAX_ATTEMPTS) {
      finish(
        1,
        'Could not reach the RTMP relay. It may be starting up — wait a moment and try again, or use the desktop app for local processing.',
      )
      return
    }
    wakeRelay()
    attempts += 1
    retryTimer = setTimeout(() => {
      retryTimer = 0
      if (!closed && !ended && !started) connect()
    }, Math.min(5000, 1500 * attempts))
  }

  const connect = () => {
    if (closed || ended || started) return
    let socket
    try {
      socket = new WebSocket(relayUrl())
    } catch (e) {
      scheduleRetry()
      return
    }
    ws = socket
    socket.binaryType = 'arraybuffer'
    connectTimer = setTimeout(() => {
      if (ws === socket && !started && !closed && !ended) {
        ws = null
        try {
          socket.close()
        } catch (e) {}
        scheduleRetry()
      }
    }, CONNECT_TIMEOUT_MS)
    socket.onopen = () => {
      if (closed || ended || ws !== socket) return
      try {
        socket.send(JSON.stringify({ type: 'start', server, key, videoCodec: format.codec }))
      } catch (e) {
        ws = null
        try {
          socket.close()
        } catch (err) {}
        scheduleRetry()
      }
    }
    socket.onmessage = (e) => {
      if (closed || ended || ws !== socket) return
      let msg
      try {
        msg = JSON.parse(e.data)
      } catch (err) {
        return
      }
      if (msg.type === 'started') {
        // Start encoding only once the relay's ffmpeg process is ready, so no
        // opening slices are lost.
        if (connectTimer) {
          clearTimeout(connectTimer)
          connectTimer = 0
        }
        startRecorder()
        onEvent && onEvent({ type: 'started' })
      }
      if (msg.type === 'ended') {
        finish(msg.code ?? 1, friendlyRelayError(msg.message, key))
      }
    }
    socket.onerror = () => {
      if (closed || ended || ws !== socket) return
      // Let onclose trigger the retry; closing here makes sure it fires.
      try {
        socket.close()
      } catch (e) {}
    }
    socket.onclose = () => {
      if (ws !== socket) return
      ws = null
      if (closed || ended) {
        cleanupRecorder()
        return
      }
      if (started) {
        finish(1, 'Relay connection closed. Start the stream again.')
      } else {
        scheduleRetry()
      }
    }
  }

  connect()

  return {
    stop: () => {
      if (closed) return
      closed = true
      clearConnectTimers()
      cleanupRecorder()
      const socket = ws
      ws = null
      try {
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'stop' }))
          socket.close()
        } else {
          socket?.close()
        }
      } catch (e) {}
    },
  }
}

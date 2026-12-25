export const SARVAM_LANGUAGES = [
  { code: 'auto', name: 'Auto detect' },
  { code: 'en-IN', name: 'English (India)' },
  { code: 'hi-IN', name: 'Hindi' },
  { code: 'bn-IN', name: 'Bengali' },
  { code: 'kn-IN', name: 'Kannada' },
  { code: 'ml-IN', name: 'Malayalam' },
  { code: 'mr-IN', name: 'Marathi' },
  { code: 'or-IN', name: 'Odia' },
  { code: 'pa-IN', name: 'Punjabi' },
  { code: 'ta-IN', name: 'Tamil' },
  { code: 'te-IN', name: 'Telugu' },
  { code: 'gu-IN', name: 'Gujarati' },
  { code: 'as-IN', name: 'Assamese' },
  { code: 'ur-IN', name: 'Urdu' },
  { code: 'ne-IN', name: 'Nepali' },
  { code: 'kok-IN', name: 'Konkani' },
  { code: 'ks-IN', name: 'Kashmiri' },
  { code: 'sd-IN', name: 'Sindhi' },
  { code: 'sa-IN', name: 'Sanskrit' },
  { code: 'sat-IN', name: 'Santali' },
  { code: 'mni-IN', name: 'Manipuri' },
  { code: 'brx-IN', name: 'Bodo' },
  { code: 'mai-IN', name: 'Maithili' },
  { code: 'doi-IN', name: 'Dogri' },
]

function toBase64(buffer) {
  let binary = ''
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x1000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode.apply(null, chunk)
  }
  return btoa(binary)
}

export function startSarvamCaptions({ apiKey, language, onText, onError, windowSeconds = 5 }) {
  let stopped = false
  let ws = null
  let audioContext = null
  let stream = null
  let sourceNode = null
  let processor = null
  const finals = []
  let partial = ''
  const windowMs = Math.max(1, Number(windowSeconds) || 5) * 1000

  const emit = () => {
    const now = Date.now()
    const recent = finals.filter((f) => now - f.time < windowMs)
    const lines = recent.map((f) => f.text).filter(Boolean)
    if (partial) lines.push(partial)
    onText?.(lines.join('\n'))
  }

  const ticker = setInterval(() => {
    if (stopped) return
    emit()
  }, 1000)

  const url = `wss://api.sarvam.ai/speech-to-text-realtime/ws?language_code=${encodeURIComponent(
    language || 'auto',
  )}&model=saaras:v4&encoding=linear16&sample_rate=16000`

  const cleanupAudio = () => {
    clearInterval(ticker)
    try {
      processor?.disconnect()
    } catch (e) {}
    try {
      sourceNode?.disconnect()
    } catch (e) {}
    try {
      stream?.getTracks().forEach((t) => t.stop())
    } catch (e) {}
    try {
      audioContext?.close()
    } catch (e) {}
    processor = null
    sourceNode = null
    stream = null
    audioContext = null
  }

  const stop = () => {
    stopped = true
    clearInterval(ticker)
    try {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ event: 'end' }))
      }
    } catch (e) {}
    setTimeout(() => {
      try {
        ws?.close()
      } catch (e) {}
    }, 100)
    cleanupAudio()
  }

  ;(async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioContext = new AudioContext({ sampleRate: 16000 })
      await audioContext.resume()
      sourceNode = audioContext.createMediaStreamSource(stream)
      processor = audioContext.createScriptProcessor(2048, 1, 1)

      const gain = audioContext.createGain()
      gain.gain.value = 0
      gain.connect(audioContext.destination)

      ws = new WebSocket(url, [`api-subscription-key.${apiKey}`])

      ws.onopen = () => {
        if (stopped) return
        sourceNode.connect(processor)
        processor.connect(gain)
      }

      processor.onaudioprocess = (e) => {
        if (stopped || !ws || ws.readyState !== WebSocket.OPEN) return
        const input = e.inputBuffer.getChannelData(0)
        const pcm = new Int16Array(input.length)
        for (let i = 0; i < input.length; i += 1) {
          const s = Math.max(-1, Math.min(1, input[i]))
          pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff
        }
        try {
          ws.send(JSON.stringify({ event: 'audio_input', audio: toBase64(pcm.buffer) }))
        } catch (err) {
          onError?.(err)
        }
      }

      ws.onmessage = (ev) => {
        if (stopped) return
        let msg = null
        try {
          msg = JSON.parse(ev.data)
        } catch (e) {
          return
        }
        if (!msg || !msg.event) return
        if (msg.event === 'transcript.partial') {
          partial = msg.text || ''
          emit()
        } else if (msg.event === 'transcript.final') {
          finals.push({ text: msg.text || '', time: Date.now() })
          partial = ''
          emit()
        } else if (msg.event === 'error') {
          onError?.(msg)
        } else if (msg.event === 'session.end') {
          // no-op
        }
      }

      ws.onerror = (e) => {
        if (stopped) return
        onError?.(e)
      }
      ws.onclose = () => {
        if (stopped) return
        cleanupAudio()
      }
    } catch (err) {
      onError?.(err)
      cleanupAudio()
    }
  })()

  return { stop }
}

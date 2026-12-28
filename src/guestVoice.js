import { SARVAM_CHAT_API, SARVAM_CHAT_MODEL, synthesizeSpeech } from './aiVtuberReader.js'

const SAMPLE_RATE = 16000
const STT_URL = 'wss://api.sarvam.ai/speech-to-text-realtime/ws?model=saaras:v4&language_code=auto&encoding=linear16&sample_rate=16000&stream_type=fast'
const SPEECH_LANGUAGES = new Set(['en-IN', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN'])

function createGuestOutput(context) {
  const destination = context.createMediaStreamDestination()
  const analyser = context.createAnalyser()
  const monitor = context.createGain()
  const samples = new Float32Array(analyser.fftSize)
  monitor.gain.value = 0
  analyser.connect(destination)
  analyser.connect(monitor)
  monitor.connect(context.destination)
  let playing
  let onSpeaking

  const interrupt = () => {
    if (!playing) return
    const source = playing
    playing = null
    source.stop()
    onSpeaking?.(false)
  }

  return {
    stream: destination.stream,
    setOnSpeaking(callback) {
      onSpeaking = callback
      onSpeaking?.(Boolean(playing))
    },
    play(buffer) {
      interrupt()
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(analyser)
      source.onended = () => {
        source.disconnect()
        if (playing !== source) return
        playing = null
        onSpeaking?.(false)
      }
      playing = source
      source.start()
      onSpeaking?.(true)
    },
    interrupt,
    setMonitor(enabled, volume = 1) {
      if (context.state !== 'closed') monitor.gain.value = enabled ? volume : 0
    },
    getMouthLevel() {
      if (!playing) return 0
      analyser.getFloatTimeDomainData(samples)
      let energy = 0
      for (const value of samples) energy += value * value
      return Math.min(1, Math.sqrt(energy / samples.length) * 5)
    },
    stop() {
      interrupt()
      destination.stream.getTracks().forEach((track) => track.stop())
      void context.close().catch(() => {})
    },
  }
}

function replyVoice(detectedLanguage) {
  const code = detectedLanguage === 'or-IN' ? 'od-IN' : detectedLanguage
  if (code === 'hi-IN') return { language: code, speaker: 'shubh_enhi_companion' }
  if (!SPEECH_LANGUAGES.has(code) || code === 'en-IN') {
    return { language: 'en-IN', speaker: 'simran_en_customer' }
  }
  return { language: code }
}

async function generateGuestReply(apiKey, history, text, voice, signal) {
  const response = await fetch(SARVAM_CHAT_API, {
    method: 'POST',
    signal,
    headers: { 'api-subscription-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: SARVAM_CHAT_MODEL,
      max_tokens: 180,
      messages: [
        { role: 'system', content: 'You are a friendly AI guest having a live voice conversation with a streamer. Reply conversationally in one or two short sentences. Use plain speech with no formatting, links, stage directions, or emoji. Write the reply in the native script for this output language: ' + voice.language + '.' },
        ...history,
        { role: 'user', content: text },
      ],
    }),
  })
  if (!response.ok) throw new Error('Sarvam reply failed (' + response.status + ').')
  const reply = (await response.json())?.choices?.[0]?.message?.content
  if (typeof reply !== 'string' || !reply.trim()) throw new Error('Sarvam returned an empty reply.')
  return reply.trim().slice(0, 500)
}

export function startGuestVoice(apiKey, { onEnd } = {}) {
  const AudioContext = window.AudioContext || window.webkitAudioContext
  if (!AudioContext || !window.AudioWorkletNode || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('AI Guest VTuber needs a secure tab with microphone and AudioWorklet support.')
  }

  const context = new AudioContext({ sampleRate: SAMPLE_RATE })
  const audio = createGuestOutput(context)
  const history = []
  let mic
  let processor
  let socket
  let turn
  let muted = false
  let connected = false
  let stopped = false
  let closeTimer
  let resolveReady
  let rejectReady
  const ready = new Promise((resolve, reject) => { resolveReady = resolve; rejectReady = reject })

  const interrupt = () => {
    turn?.abort()
    turn = null
    audio.interrupt()
  }

  const stop = (message) => {
    if (stopped) return
    stopped = true
    clearTimeout(startupTimer)
    rejectReady(new Error(message || 'Conversation cancelled.'))
    interrupt()
    history.length = 0
    if (processor) {
      processor.port.onmessage = null
      processor.port.close()
      processor.disconnect()
    }
    mic?.getTracks().forEach((track) => track.stop())
    audio.stop()
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ event: 'end' }))
      closeTimer = setTimeout(() => socket.close(), 750)
    } else {
      socket?.close()
    }
    onEnd?.(message)
  }

  const startupTimer = setTimeout(() => stop('Could not start the voice session. Check your mic and connection.'), 25_000)

  const respond = async (transcript, detectedLanguage) => {
    interrupt()
    const current = new AbortController()
    turn = current
    const signal = AbortSignal.any([current.signal, AbortSignal.timeout(20_000)])
    const text = transcript.slice(0, 1000)
    const voice = replyVoice(detectedLanguage)
    try {
      const reply = await generateGuestReply(apiKey, history, text, voice, signal)
      const bytes = await synthesizeSpeech(apiKey, reply, voice, signal)
      if (current.signal.aborted || stopped) return
      const buffer = await context.decodeAudioData(bytes)
      if (current.signal.aborted || stopped) return
      history.push({ role: 'user', content: text }, { role: 'assistant', content: reply })
      if (history.length > 8) history.splice(0, 2)
      audio.play(buffer)
    } catch {
      if (!current.signal.aborted && !stopped) {
        stop('Could not generate a voice reply. Check your Sarvam key, credits, and connection.')
      }
    } finally {
      if (turn === current) turn = null
    }
  }

  void (async () => {
    try {
      await context.resume()
      if (stopped) return
      mic = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      if (stopped) {
        mic.getTracks().forEach((track) => track.stop())
        return
      }
      mic.getAudioTracks()[0]?.addEventListener('ended', () => stop('Microphone disconnected.'))
      await context.audioWorklet.addModule(new URL('./guestMic.worklet.js', import.meta.url))
      if (stopped) return

      processor = new AudioWorkletNode(context, 'guest-mic', { channelCount: 1 })
      const input = context.createMediaStreamSource(mic)
      const silentOutput = context.createGain()
      silentOutput.gain.value = 0
      input.connect(processor)
      processor.connect(silentOutput)
      silentOutput.connect(context.destination)
      const silence = new ArrayBuffer(Math.round(SAMPLE_RATE * 0.04) * 2)

      socket = new WebSocket(STT_URL, ['api-subscription-key.' + apiKey])
      processor.port.onmessage = ({ data }) => {
        if (stopped || !connected || socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > SAMPLE_RATE) return
        socket.send(muted ? silence : data)
      }
      socket.onmessage = ({ data }) => {
        let message
        try { message = JSON.parse(data) } catch { return }
        if (message?.event === 'session.end') {
          if (!stopped) stop('The Sarvam voice session ended. Start a new conversation to continue.')
          socket.close()
          return
        }
        if (stopped) return
        if (message?.event === 'session.begin') {
          connected = true
          clearTimeout(startupTimer)
          resolveReady()
        } else if (message?.event === 'error' && message.is_fatal !== false) {
          stop('Sarvam could not transcribe your microphone. Check your API key and credits.')
        } else if (connected && !muted && message?.event === 'vad.speech_start') {
          interrupt()
        } else if (connected && !muted && message?.event === 'transcript.final') {
          const text = typeof message.text === 'string' ? message.text.trim() : ''
          if (text) void respond(text, message.language)
        }
      }
      socket.onerror = () => stop('Could not connect to Saaras. Check your Sarvam key and network.')
      socket.onclose = () => {
        clearTimeout(closeTimer)
        if (!stopped) stop('The Sarvam voice connection closed. Start a new conversation to reconnect.')
      }
    } catch (error) {
      if (stopped) return
      stop(error.name === 'NotAllowedError' ? 'Microphone access was denied.' :
        'Could not start the microphone or connect to Sarvam. Check your key and browser permissions.')
    }
  })()

  return {
    ready,
    stop,
    stream: audio.stream,
    getMouthLevel: audio.getMouthLevel,
    setOnSpeaking: audio.setOnSpeaking,
    setMonitor: audio.setMonitor,
    isMicMuted: () => muted,
    setMicMuted(value) { muted = value },
  }
}

import { AgentState, BrowserAudioInterface, ConversationAgent, InteractionType } from '@sarvam/voice-agents-sdk/browser'

const SAMPLE_RATE = 16000

function createGuestOutput(context) {
  const destination = context.createMediaStreamDestination()
  const analyser = context.createAnalyser()
  const monitor = context.createGain()
  const samples = new Float32Array(analyser.fftSize)
  monitor.gain.value = 0
  analyser.connect(destination)
  analyser.connect(monitor)
  monitor.connect(context.destination)
  const playing = new Set()
  let nextStart = 0
  let onSpeaking

  const interrupt = () => {
    for (const source of playing) source.stop()
    playing.clear()
    nextStart = 0
    onSpeaking?.(false)
  }

  return {
    stream: destination.stream,
    setOnSpeaking(callback) {
      onSpeaking = callback
      onSpeaking?.(playing.size > 0)
    },
    output(bytes, sampleRate = SAMPLE_RATE) {
      const count = Math.floor(bytes.byteLength / 2)
      if (!count || context.state === 'closed') return
      const pcm = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      const buffer = context.createBuffer(1, count, sampleRate)
      const output = buffer.getChannelData(0)
      for (let i = 0; i < count; i += 1) output[i] = pcm.getInt16(i * 2, true) / 32768
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(analyser)
      const wasSilent = playing.size === 0
      playing.add(source)
      source.onended = () => {
        playing.delete(source)
        source.disconnect()
        if (!playing.size) onSpeaking?.(false)
      }
      const start = Math.max(nextStart, context.currentTime)
      source.start(start)
      nextStart = start + buffer.duration
      if (wasSilent) onSpeaking?.(true)
    },
    interrupt,
    setMonitor(enabled, volume = 1) {
      if (context.state !== 'closed') monitor.gain.value = enabled ? volume : 0
    },
    getMouthLevel() {
      if (!playing.size) return 0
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

export function startGuestVoice({ apiKey, config }, { onEnd } = {}) {
  const AudioContext = window.AudioContext || window.webkitAudioContext
  if (!AudioContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Guest VTuber needs microphone access in a secure browser tab.')
  }
  const context = new AudioContext()
  const resume = context.resume()
  const abort = new AbortController()
  const audio = createGuestOutput(context)
  const microphone = new BrowserAudioInterface(SAMPLE_RATE)
  let agent
  let inputStart
  let inputStop
  const stopInput = () => {
    if (!inputStart) return Promise.resolve()
    inputStop ??= inputStart.catch(() => {}).then(() => microphone.stop()).catch(() => {})
    return inputStop
  }

  const stop = (message) => {
    if (abort.signal.aborted) return
    abort.abort()
    audio.stop()
    if (agent) void agent.stop().catch(() => {})
    void stopInput()
    onEnd?.(message)
  }

  const ready = (async () => {
    try {
      await resume
      abort.signal.throwIfAborted()
      let connected = false
      let micReady = false
      let resolveReady
      const handshake = new Promise((resolve) => { resolveReady = resolve })
      const checkReady = () => {
        if (connected && micReady) resolveReady()
      }
      agent = new ConversationAgent({
        apiKey,
        config: {
          ...config,
          user_identifier: crypto.randomUUID(),
          user_identifier_type: 'custom',
          interaction_type: InteractionType.CALL,
          input_sample_rate: SAMPLE_RATE,
          output_sample_rate: SAMPLE_RATE,
        },
        audioInterface: {
          async start(callback) {
            if (abort.signal.aborted) return
            inputStart = microphone.start((...args) => abort.signal.aborted ? Promise.resolve() : callback(...args))
            try {
              await inputStart
              if (abort.signal.aborted) return
              micReady = true
              checkReady()
            } catch (error) {
              stop(error.name === 'NotAllowedError' ? 'Microphone access was denied.' : 'Could not start the microphone.')
            }
          },
          stop: async () => { void stopInput() },
          output: (bytes, rate) => audio.output(bytes, rate),
          interrupt: audio.interrupt,
        },
        stateCallback(state) {
          if (abort.signal.aborted) return
          if (state === AgentState.ERROR) stop('The Sarvam voice connection failed.')
          if (state === AgentState.CONNECTED) {
            connected = true
            checkReady()
          }
        },
        endCallback: async () => stop('The voice conversation ended.'),
      })
      // Race startup against cancellation, including a dismissed mic prompt.
      const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(25_000)])
      await new Promise((resolve, reject) => {
        const cancel = () => reject(signal.reason)
        signal.addEventListener('abort', cancel, { once: true })
        void agent.start().then(() => {
          if (signal.aborted) return agent.stop()
          void agent.waitForDisconnect().then(() => stop('The voice conversation ended.'))
          return handshake
        }).then(resolve, reject).finally(() => signal.removeEventListener('abort', cancel))
      })
      abort.signal.throwIfAborted()
    } catch (error) {
      if (!abort.signal.aborted) {
        // SDK response errors can include upstream details. Keep them out of the UI.
        const message = error.name === 'TimeoutError' ? 'The voice session timed out. Try again.' :
          error.name === 'AuthenticationError' || error.name === 'ForbiddenError' ?
            'Check that your Sarvam API key can access this organisation, workspace, and agent.' :
            error.name === 'NotFoundError' ?
              'Check the agent IDs and make sure the Voice Agent has a committed version.' :
              'Could not connect to Sarvam Voice Agents. Check your connection and agent settings.'
        stop(message)
      }
      throw error
    }
  })()

  return {
    ready,
    stop,
    stream: audio.stream,
    getMouthLevel: audio.getMouthLevel,
    setOnSpeaking: audio.setOnSpeaking,
    setMonitor: audio.setMonitor,
    isMicMuted: () => agent?.isMuted() === true,
    setMicMuted(muted) { if (muted) agent?.mute(); else agent?.unmute() },
  }
}

class GuestMicProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.chunkLength = Math.round(sampleRate * 0.04)
    this.chunk = new Int16Array(this.chunkLength)
    this.filled = 0
  }

  process(inputs) {
    for (const sample of inputs[0]?.[0] || []) {
      const clamped = Math.max(-1, Math.min(1, sample))
      this.chunk[this.filled++] = clamped * (clamped < 0 ? 32768 : 32767)
      if (this.filled === this.chunkLength) {
        this.port.postMessage(this.chunk.buffer, [this.chunk.buffer])
        this.chunk = new Int16Array(this.chunkLength)
        this.filled = 0
      }
    }
    return true
  }
}

registerProcessor('guest-mic', GuestMicProcessor)

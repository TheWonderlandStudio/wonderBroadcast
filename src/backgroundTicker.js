// Background-safe frame loop for canvas/3D renderers that feed live streams and
// recordings. Browsers pause requestAnimationFrame() in hidden tabs, which
// freezes canvas.captureStream() output and stalls streaming/recording. While
// the tab is hidden we keep ticking from a tiny Web Worker timer (worker timers
// are not throttled by page visibility), falling back to setInterval when
// workers are unavailable.

const WORKER_TICK_MS = 16

let worker = null
let workerRunning = false
const workerListeners = new Set()

function ensureWorker() {
  if (worker) return worker
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return null
  }
  try {
    const code = `
      let timer = null;
      self.onmessage = (event) => {
        const data = event.data || {};
        if (data.type === 'start') {
          if (!timer) timer = setInterval(() => self.postMessage('tick'), ${WORKER_TICK_MS});
        } else if (data.type === 'stop') {
          if (timer) clearInterval(timer);
          timer = null;
        }
      };
    `
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
    worker = new Worker(url)
    worker.onmessage = () => {
      for (const listener of Array.from(workerListeners)) {
        try {
          listener()
        } catch (e) {}
      }
    }
  } catch (e) {
    worker = null
    return null
  }
  return worker
}

function setWorkerRunning(running) {
  if (running === workerRunning) return
  const w = running ? ensureWorker() : worker
  if (!w) return
  workerRunning = running
  try {
    w.postMessage({ type: running ? 'start' : 'stop' })
  } catch (e) {}
}

function subscribeWorker(listener) {
  const w = ensureWorker()
  if (!w) return null
  workerListeners.add(listener)
  setWorkerRunning(true)
  return () => {
    workerListeners.delete(listener)
    if (workerListeners.size === 0) setWorkerRunning(false)
  }
}

/**
 * Runs `callback(timestamp)` continuously.
 * - Visible tab: requestAnimationFrame (capped at `fps`).
 * - Hidden tab: worker-driven ticks so stream/recording frames keep flowing.
 * Returns `{ stop }`.
 */
export function startFrameLoop(callback, { fps = 30 } = {}) {
  const safeFps = Math.max(1, Number(fps) || 30)
  const minInterval = 1000 / safeFps
  // Allow slightly early worker ticks so a 16ms worker cadence can hit 30fps.
  const tolerance = Math.min(8, minInterval * 0.25)
  const threshold = minInterval - tolerance

  let stopped = false
  let rafId = 0
  let timerId = 0
  let unsubscribeWorker = null
  let lastRun = 0
  let lastRaf = 0
  let hiddenMode = false

  const tick = (now) => {
    if (stopped) return
    lastRun = now
    try {
      callback(now)
    } catch (e) {}
  }

  const visibleTick = (now) => {
    if (stopped) return
    const t = typeof now === 'number' ? now : performance.now()
    lastRaf = t
    // rAF can fire at 60/120Hz; only render at the requested frame rate.
    if (t - lastRun >= threshold) tick(t)
    rafId = requestAnimationFrame(visibleTick)
  }

  // Called by the worker timer while the tab is hidden, or as a watchdog when
  // rAF stalls without a visibilitychange event (occluded/minimized windows).
  const backgroundTick = (now = performance.now()) => {
    if (stopped) return
    if (!document.hidden && now - lastRaf < 200) return
    if (now - lastRun < threshold) return
    tick(now)
  }

  const startFallbackTimer = () => {
    if (timerId) return
    timerId = setInterval(() => backgroundTick(performance.now()), Math.max(16, Math.round(minInterval)))
  }

  function enterHidden() {
    hiddenMode = true
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    if (!unsubscribeWorker) {
      const listener = () => backgroundTick(performance.now())
      unsubscribeWorker = subscribeWorker(listener)
      if (!unsubscribeWorker) startFallbackTimer()
    }
    // Render one frame immediately so hiding the tab never leaves a stale frame.
    lastRun = 0
    tick(performance.now())
  }

  function enterVisible() {
    hiddenMode = false
    // Keep the worker subscribed: it doubles as a watchdog for stalled rAF.
    if (rafId) cancelAnimationFrame(rafId)
    lastRaf = performance.now()
    rafId = requestAnimationFrame(visibleTick)
  }

  const onVisibility = () => {
    if (stopped) return
    if (document.hidden) enterHidden()
    else enterVisible()
  }

  // Worker timer runs for the lifetime of the loop so a stalled rAF is always
  // detected, even on browsers that do not fire visibilitychange on minimize.
  const workerListener = () => backgroundTick(performance.now())
  unsubscribeWorker = subscribeWorker(workerListener)
  if (!unsubscribeWorker) startFallbackTimer()

  document.addEventListener('visibilitychange', onVisibility)
  if (document.hidden) enterHidden()
  else {
    lastRaf = performance.now()
    rafId = requestAnimationFrame(visibleTick)
  }

  return {
    stop() {
      if (stopped) return
      stopped = true
      hiddenMode = false
      document.removeEventListener('visibilitychange', onVisibility)
      if (rafId) cancelAnimationFrame(rafId)
      rafId = 0
      if (timerId) clearInterval(timerId)
      timerId = 0
      if (unsubscribeWorker) {
        unsubscribeWorker()
        unsubscribeWorker = null
      }
    },
    get running() {
      return !stopped && hiddenMode
    },
  }
}

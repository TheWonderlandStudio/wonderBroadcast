import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'
import { startFrameLoop } from './backgroundTicker.js'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'

const MODELS = {
  landscape:
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter_landscape/float16/latest/selfie_segmenter_landscape.tflite',
  square:
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
}

let filesetPromise = null
const segmenterPromises = {}

function getFileset() {
  if (!filesetPromise) {
    filesetPromise = FilesetResolver.forVisionTasks(WASM_URL).catch((err) => {
      filesetPromise = null
      throw err
    })
  }
  return filesetPromise
}

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(label)), ms)),
  ])
}

async function createSegmenter(modelUrl, delegate) {
  const fileset = await getFileset()
  const segmenter = await ImageSegmenter.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: modelUrl,
      delegate,
    },
    runningMode: 'VIDEO',
    outputCategoryMask: false,
    outputConfidenceMasks: true,
  })
  const labels = segmenter.getLabels?.() || []
  const bgIndex = labels.findIndex((l) => /background/i.test(String(l)))
  return { segmenter, labels, bgIndex, modelUrl, users: 0 }
}

function getSegmenter(isLandscape) {
  const key = isLandscape ? 'landscape' : 'square'
  if (!segmenterPromises[key]) {
    const fallbackUrl = MODELS[key] || MODELS.landscape
    segmenterPromises[key] = (async () => {
      let gpuTimedOut = false
      const gpuAttempt = createSegmenter(fallbackUrl, 'GPU').then((entry) => {
        if (gpuTimedOut) {
          entry.segmenter.close()
          throw new Error('Late GPU segmenter initialization was discarded.')
        }
        return entry
      })
      try {
        const entry = await withTimeout(
          gpuAttempt,
          4500,
          'selfie-segmenter-gpu-timeout',
        )
        return { ...entry, key }
      } catch (e) {
        gpuTimedOut = true
        const entry = await createSegmenter(fallbackUrl, 'CPU')
        return { ...entry, key }
      }
    })().catch((err) => {
      delete segmenterPromises[key]
      throw err
    })
  }
  return segmenterPromises[key]
}

const clamp = (x, min, max) => Math.min(max, Math.max(min, x))

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1)
  return t * t * (3 - 2 * t)
}

function getPersonMask(entry, result) {
  const masks = result?.confidenceMasks
  if (!masks?.length) return null
  const bgIdx = entry.bgIndex
  if (bgIdx >= 0 && bgIdx < masks.length) {
    return { data: masks[bgIdx].getAsFloat32Array(), invert: true }
  }
  return { data: masks[0].getAsFloat32Array(), invert: false }
}

function closeResultMasks(result) {
  if (result?.confidenceMasks) {
    for (const m of result.confidenceMasks) {
      try {
        m.close()
      } catch (e) {}
    }
  }
  if (result?.categoryMask) {
    try {
      result.categoryMask.close()
    } catch (e) {}
  }
}

export async function removeCameraBackground(rawStream) {
  const video = document.createElement('video')
  video.srcObject = rawStream
  video.muted = true
  video.playsInline = true

  const stopRaw = () => {
    try {
      rawStream.getTracks().forEach((t) => t.stop())
    } catch (e) {}
    video.srcObject = null
  }

  let entry
  let segmenterReleased = false
  const releaseSegmenter = () => {
    if (!entry || segmenterReleased) return
    segmenterReleased = true
    entry.users = Math.max(0, entry.users - 1)
    if (entry.users === 0) {
      try {
        entry.segmenter.close()
      } catch (e) {}
      delete segmenterPromises[entry.key]
    }
  }

  try {
    await Promise.race([
      video.play().then(() => undefined).catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ])
    await new Promise((resolve) => {
      if (video.readyState >= 2) resolve()
      else video.addEventListener('loadeddata', () => resolve(), { once: true })
      setTimeout(resolve, 1500)
    })
    const probeW = video.videoWidth || 0
    const probeH = video.videoHeight || 0
    const isLandscape = probeW > 0 && probeH > 0 && probeW / probeH >= 1.2
    entry = await getSegmenter(isLandscape)
    entry.users += 1
  } catch (err) {
    releaseSegmenter()
    stopRaw()
    throw err
  }

  const { segmenter } = entry
  const track = rawStream.getVideoTracks()[0]
  const settings = track?.getSettings?.() || {}
  const width = video.videoWidth || settings.width || 640
  const height = video.videoHeight || settings.height || 480
  const outputScale = Math.min(1, 960 / width, 960 / height)
  const outputWidth = Math.max(1, Math.round(width * outputScale))
  const outputHeight = Math.max(1, Math.round(height * outputScale))

  const canvas = document.createElement('canvas')
  canvas.width = outputWidth
  canvas.height = outputHeight
  const ctx = canvas.getContext('2d', { alpha: true })

  const maskCanvas = document.createElement('canvas')
  const maskCtx = maskCanvas.getContext('2d')

  if (!ctx || !maskCtx) {
    releaseSegmenter()
    stopRaw()
    throw new Error('Could not create the background-removal canvas.')
  }

  let stopped = false
  let lastTs = 0
  let lastVideoTime = -1
  let lastSegmentAt = 0

  let maskW = 0
  let maskH = 0
  let smooth = null
  let lastData = null

  const rampLow = 0.4
  const rampHigh = 0.74

  const ensureBuffers = (mw, mh) => {
    const count = mw * mh
    if (mw === maskW && mh === maskH && smooth && smooth.length === count) return false
    maskW = mw
    maskH = mh
    smooth = new Float32Array(count)
    maskCanvas.width = mw
    maskCanvas.height = mh
    lastData = maskCtx.createImageData(mw, mh)
    return true
  }

  const draw = () => {
    if (stopped) return
    if (video.readyState >= 2 && video.videoWidth > 0) {
      const vt = video.currentTime
      const hasNewFrame = vt !== lastVideoTime
      if (hasNewFrame) {
        lastVideoTime = vt
        const now = performance.now()
        const shouldSegment = now - lastSegmentAt >= 1000 / 15

        if (shouldSegment) {
          lastSegmentAt = now
          let ts = Math.round(now)
          if (ts <= lastTs) ts = lastTs + 1
          lastTs = ts

          let result = null
          try {
            result = segmenter.segmentForVideo(video, ts)
          } catch (e) {
            result = null
          }

          try {
            const firstMask = result?.confidenceMasks?.[0]
            const personMask = getPersonMask(entry, result)
            if (firstMask && personMask) {
              const mw = firstMask.width
              const mh = firstMask.height
              const reset = ensureBuffers(mw, mh)
              const count = mw * mh
              if (personMask.data.length === count) {
                const out = lastData.data
                for (let i = 0; i < count; i += 1) {
                  const target = clamp(
                    personMask.invert ? 1 - personMask.data[i] : personMask.data[i],
                    0,
                    1,
                  )
                  const diff = target - smooth[i]
                  smooth[i] = reset ? target : smooth[i] + diff * (Math.abs(diff) > 0.3 ? 0.85 : 0.55)
                  const o = i * 4
                  out[o] = 255
                  out[o + 1] = 255
                  out[o + 2] = 255
                  out[o + 3] = Math.round(smoothstep(rampLow, rampHigh, smooth[i]) * 255)
                }
                maskCtx.putImageData(lastData, 0, 0)
              }
            }
          } catch (e) {
          } finally {
            closeResultMasks(result)
          }
        }
      }

      if (hasNewFrame && maskW > 0) {
        ctx.globalCompositeOperation = 'source-over'
        ctx.clearRect(0, 0, outputWidth, outputHeight)
        ctx.drawImage(video, 0, 0, outputWidth, outputHeight)
        ctx.globalCompositeOperation = 'destination-in'
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'medium'
        ctx.drawImage(maskCanvas, 0, 0, outputWidth, outputHeight)
        ctx.globalCompositeOperation = 'source-over'
      }
    }
  }

  draw()
  // Keep the processed camera output updating while the tab is hidden.
  const loop = startFrameLoop(draw, { fps: 15 })

  const stream = canvas.captureStream(15)
  rawStream.getAudioTracks().forEach((audioTrack) => {
    try {
      stream.addTrack(audioTrack.clone())
    } catch (e) {}
  })

  const stopProcessed = () => {
    if (stopped) return
    stopped = true
    loop.stop()
    try {
      stream.getTracks().forEach((t) => t.stop())
    } catch (e) {}
    video.srcObject = null
    releaseSegmenter()
  }
  const stop = () => {
    stopProcessed()
    try {
      rawStream.getTracks().forEach((t) => t.stop())
    } catch (e) {}
  }

  stream._rawStream = rawStream
  stream._bgCanvas = canvas
  stream._stopBg = stop
  stream._stopBgProcessed = stopProcessed
  return { stream, stop }
}

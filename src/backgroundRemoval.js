import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'

const MODELS = {
  multiclass:
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite',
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
  return { segmenter, labels, bgIndex, modelUrl }
}

function getSegmenter(isLandscape) {
  const key = isLandscape ? 'landscape' : 'square'
  if (!segmenterPromises[key]) {
    const fallbackUrl = MODELS[key] || MODELS.landscape
    segmenterPromises[key] = (async () => {
      // Prefer multiclass on GPU: it explicitly models hair, skin, clothes, and
      // accessories (headphones/glasses), giving much cleaner cutouts.
      try {
        const entry = await withTimeout(
          createSegmenter(MODELS.multiclass, 'GPU'),
          6000,
          'multiclass-gpu-timeout',
        )
        return { ...entry, isMulticlass: true }
      } catch (e) {}

      // Fast fallback: selfie_segmenter with soft confidence masks.
      try {
        const entry = await withTimeout(
          createSegmenter(fallbackUrl, 'GPU'),
          4500,
          'selfie-gpu-timeout',
        )
        return { ...entry, isMulticlass: false }
      } catch (e) {
        const entry = await createSegmenter(fallbackUrl, 'CPU')
        return { ...entry, isMulticlass: false }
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

// Precomputed 5x5 spatial weights for the edge-aware joint bilateral filter.
const BILATERAL_RADIUS = 2
const SPATIAL_SIGMA = 1.65
const SPATIAL_WEIGHTS = (() => {
  const size = BILATERAL_RADIUS * 2 + 1
  const out = new Float32Array(size * size)
  const inv2 = 1 / (2 * SPATIAL_SIGMA * SPATIAL_SIGMA)
  for (let dy = -BILATERAL_RADIUS; dy <= BILATERAL_RADIUS; dy += 1) {
    for (let dx = -BILATERAL_RADIUS; dx <= BILATERAL_RADIUS; dx += 1) {
      out[(dy + BILATERAL_RADIUS) * size + (dx + BILATERAL_RADIUS)] = Math.exp(
        -(dx * dx + dy * dy) * inv2,
      )
    }
  }
  return out
})()
const INV_COLOR_2SIGMA2 = 1 / (2 * 24 * 24)

// Extract per-pixel person foreground probability (0 = background, 1 = person)
// regardless of whether the model outputs multiclass or binary confidence masks.
function extractPersonProb(entry, result, out) {
  const masks = result?.confidenceMasks
  if (!masks || !masks.length) return false

  let bgIdx = entry.bgIndex
  if (bgIdx < 0 && entry.isMulticlass) bgIdx = 0

  if (bgIdx >= 0 && bgIdx < masks.length) {
    const bg = masks[bgIdx].getAsFloat32Array()
    if (bg.length !== out.length) return false
    for (let i = 0; i < bg.length; i += 1) {
      out[i] = clamp(1 - bg[i], 0, 1)
    }
    return true
  }

  // Single-mask fallback: assume the single confidence mask is the person mask.
  const fg = masks[0].getAsFloat32Array()
  if (fg.length !== out.length) return false
  for (let i = 0; i < fg.length; i += 1) {
    out[i] = clamp(fg[i], 0, 1)
  }
  return true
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
  } catch (err) {
    stopRaw()
    throw err
  }

  const { segmenter, isMulticlass } = entry
  const track = rawStream.getVideoTracks()[0]
  const settings = track?.getSettings?.() || {}
  const width = video.videoWidth || settings.width || 640
  const height = video.videoHeight || settings.height || 480

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: true })

  const maskCanvas = document.createElement('canvas')
  const maskCtx = maskCanvas.getContext('2d')

  const guideCanvas = document.createElement('canvas')
  const guideCtx = guideCanvas.getContext('2d', { willReadFrequently: true })

  let stopped = false
  let raf = null
  let lastTs = 0
  let lastVideoTime = -1

  let maskW = 0
  let maskH = 0
  let rawProb = null
  let smooth = null
  let refined = null
  let prevLuma = null
  let lastData = null

  const rampLow = isMulticlass ? 0.36 : 0.4
  const rampHigh = isMulticlass ? 0.72 : 0.74
  const strideSize = BILATERAL_RADIUS * 2 + 1

  const ensureBuffers = (mw, mh) => {
    const count = mw * mh
    if (mw === maskW && mh === maskH && smooth && smooth.length === count) return false
    maskW = mw
    maskH = mh
    rawProb = new Float32Array(count)
    smooth = new Float32Array(count)
    refined = new Float32Array(count)
    prevLuma = new Float32Array(count)
    maskCanvas.width = mw
    maskCanvas.height = mh
    guideCanvas.width = mw
    guideCanvas.height = mh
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

        let ts = Math.round(performance.now())
        if (ts <= lastTs) ts = lastTs + 1
        lastTs = ts

        let result = null
        try {
          result = segmenter.segmentForVideo(video, ts)
        } catch (e) {
          result = null
        }

        const firstMask = result?.confidenceMasks?.[0]
        if (firstMask) {
          try {
            const mw = firstMask.width
            const mh = firstMask.height
            const reset = ensureBuffers(mw, mh)
            if (extractPersonProb(entry, result, rawProb)) {
              // Capture a matching-resolution guide frame to snap mask edges to
              // real hair, shoulder, and clothing boundaries and detect motion.
              guideCtx.drawImage(video, 0, 0, mw, mh)
              const guide = guideCtx.getImageData(0, 0, mw, mh).data
              const count = mw * mh

              // Step 1: motion-aware temporal smoothing (zero ghost trails when
              // moving fast, rock-steady edges when sitting still).
              for (let i = 0; i < count; i += 1) {
                const g = i * 4
                const luma = guide[g] * 0.299 + guide[g + 1] * 0.587 + guide[g + 2] * 0.114
                const target = rawProb[i]
                if (reset) {
                  smooth[i] = target
                  prevLuma[i] = luma
                } else {
                  const motion = Math.abs(luma - prevLuma[i]) / 255
                  prevLuma[i] = luma
                  const diff = Math.abs(target - smooth[i])
                  const isMoving = motion > 0.065 || diff > 0.36
                  let rate
                  if (isMoving) {
                    rate = target > smooth[i] ? 0.88 : 0.66
                  } else if (target < 0.08 || target > 0.92) {
                    rate = 0.55
                  } else {
                    rate = target > smooth[i] ? 0.38 : 0.24
                  }
                  smooth[i] += (target - smooth[i]) * rate
                }
              }

              // Step 2: edge-aware joint bilateral filter on boundary pixels only.
              for (let y = 0; y < mh; y += 1) {
                const rowOffset = y * mw
                for (let x = 0; x < mw; x += 1) {
                  const idx = rowOffset + x
                  const centerP = smooth[idx]
                  // Skip solid interior/background pixels for high FPS.
                  if (centerP <= 0.04 || centerP >= 0.96) {
                    refined[idx] = centerP
                    continue
                  }
                  const cg = idx * 4
                  const cr = guide[cg]
                  const cgr = guide[cg + 1]
                  const cb = guide[cg + 2]
                  let sumW = 0
                  let sumP = 0
                  for (let dy = -BILATERAL_RADIUS; dy <= BILATERAL_RADIUS; dy += 1) {
                    const ny = y + dy
                    if (ny < 0 || ny >= mh) continue
                    const nRow = ny * mw
                    const wRow = (dy + BILATERAL_RADIUS) * strideSize
                    for (let dx = -BILATERAL_RADIUS; dx <= BILATERAL_RADIUS; dx += 1) {
                      const nx = x + dx
                      if (nx < 0 || nx >= mw) continue
                      const nIdx = nRow + nx
                      const ng = nIdx * 4
                      const dr = guide[ng] - cr
                      const dg = guide[ng + 1] - cgr
                      const db = guide[ng + 2] - cb
                      const colorDist2 = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11
                      const w =
                        SPATIAL_WEIGHTS[wRow + (dx + BILATERAL_RADIUS)] *
                        Math.exp(-colorDist2 * INV_COLOR_2SIGMA2)
                      sumW += w
                      sumP += smooth[nIdx] * w
                    }
                  }
                  refined[idx] = sumW > 0 ? sumP / sumW : centerP
                }
              }

              // Step 3: soft hair-preserving matte ramp (strips bright halos).
              const out = lastData.data
              for (let i = 0; i < count; i += 1) {
                const a = smoothstep(rampLow, rampHigh, refined[i])
                const o = i * 4
                out[o] = 255
                out[o + 1] = 255
                out[o + 2] = 255
                out[o + 3] = Math.round(a * 255)
              }
              maskCtx.putImageData(lastData, 0, 0)
            }
          } catch (e) {
          } finally {
            closeResultMasks(result)
          }
        } else if (result) {
          closeResultMasks(result)
        }
      }

      // Composite crisp full-resolution camera frame against the edge-snapped matte.
      if (hasNewFrame && maskW > 0) {
        ctx.globalCompositeOperation = 'source-over'
        ctx.clearRect(0, 0, width, height)
        ctx.drawImage(video, 0, 0, width, height)
        ctx.globalCompositeOperation = 'destination-in'
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(maskCanvas, 0, 0, width, height)
        ctx.globalCompositeOperation = 'source-over'
      }
    }
    raf = requestAnimationFrame(draw)
  }

  raf = requestAnimationFrame(draw)

  const stream = canvas.captureStream(30)
  rawStream.getAudioTracks().forEach((audioTrack) => {
    try {
      stream.addTrack(audioTrack.clone())
    } catch (e) {}
  })

  const stopProcessed = () => {
    stopped = true
    if (raf != null) cancelAnimationFrame(raf)
    raf = null
    try {
      stream.getTracks().forEach((t) => t.stop())
    } catch (e) {}
    video.srcObject = null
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

import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'

const MODELS = {
  landscape:
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter_landscape/float16/latest/selfie_segmenter_landscape.tflite',
  square:
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
}

const segmenterPromises = {}

async function createSegmenter(modelUrl, delegate) {
  const fileset = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm',
  )
  return ImageSegmenter.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: modelUrl,
      delegate,
    },
    runningMode: 'VIDEO',
    outputCategoryMask: true,
    outputConfidenceMasks: false,
  })
}

function getSegmenter(key) {
  if (!segmenterPromises[key]) {
    const modelUrl = MODELS[key] || MODELS.landscape
    segmenterPromises[key] = (async () => {
      try {
        return await Promise.race([
          createSegmenter(modelUrl, 'GPU'),
          new Promise((_, reject) => setTimeout(() => reject(new Error('gpu-timeout')), 8000)),
        ])
      } catch (e) {
        return await createSegmenter(modelUrl, 'CPU')
      }
    })().catch((err) => {
      delete segmenterPromises[key]
      throw err
    })
  }
  return segmenterPromises[key]
}

function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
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

  let segmenter
  try {
    await Promise.race([
      video.play().then(() => undefined).catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ])
    const onLoaded = new Promise((resolve) => {
      if (video.readyState >= 2) resolve()
      else video.addEventListener('loadeddata', () => resolve(), { once: true })
      setTimeout(resolve, 1500)
    })
    await onLoaded
    const probeW = video.videoWidth || 0
    const probeH = video.videoHeight || 0
    const isLandscape = probeW > 0 && probeH > 0 && probeW / probeH >= 1.2
    segmenter = await getSegmenter(isLandscape ? 'landscape' : 'square')
  } catch (err) {
    stopRaw()
    throw err
  }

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

  let stopped = false
  let raf = null
  let lastTs = 0

  let smooth = null
  let maskW = 0
  let maskH = 0
  let lastData = null

  const draw = () => {
    if (stopped) return
    if (video.readyState >= 2 && video.videoWidth > 0) {
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(video, 0, 0, width, height)

      let ts = Math.round(performance.now())
      if (ts <= lastTs) ts = lastTs + 1
      lastTs = ts

      let result = null
      try {
        result = segmenter.segmentForVideo(video, ts)
      } catch (e) {
        result = null
      }

      const catMask = result?.categoryMask
      if (catMask) {
        try {
          const mw = catMask.width
          const mh = catMask.height
          const raw = catMask.getAsUint8Array()

          if (mw !== maskW || mh !== maskH || !smooth || smooth.length !== raw.length) {
            maskW = mw
            maskH = mh
            smooth = new Float32Array(raw.length)
            for (let i = 0; i < raw.length; i += 1) {
              // Category mask: 0 = person, 255 = background.
              smooth[i] = raw[i] === 0 ? 1 : 0
            }
            if (maskCanvas.width !== mw || maskCanvas.height !== mh) {
              maskCanvas.width = mw
              maskCanvas.height = mh
            }
            lastData = maskCtx.createImageData(mw, mh)
          }

          const data = smooth
          for (let i = 0; i < raw.length; i += 1) {
            const target = raw[i] === 0 ? 1 : 0
            // Temporal smoothing: follow person quickly, fade out slowly.
            data[i] = target > data[i]
              ? data[i] + (target - data[i]) * 0.7
              : data[i] + (target - data[i]) * 0.25
          }

          const image = lastData
          for (let i = 0; i < data.length; i += 1) {
            const a = smoothstep(0.4, 0.6, data[i])
            image.data[i * 4] = 255
            image.data[i * 4 + 1] = 255
            image.data[i * 4 + 2] = 255
            image.data[i * 4 + 3] = Math.round(a * 255)
          }
          maskCtx.putImageData(image, 0, 0)

          ctx.globalCompositeOperation = 'destination-in'
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          ctx.filter = 'blur(1px)'
          ctx.drawImage(maskCanvas, 0, 0, width, height)
          ctx.filter = 'none'
          ctx.globalCompositeOperation = 'source-over'
        } catch (e) {
        } finally {
          try {
            catMask.close()
          } catch (e) {}
        }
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

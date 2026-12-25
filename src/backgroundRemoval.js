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
    outputCategoryMask: false,
    outputConfidenceMasks: true,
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

      const confMask = result?.confidenceMasks?.[0]
      if (confMask) {
        try {
          const mw = confMask.width
          const mh = confMask.height
          const conf = confMask.getAsFloat32Array()

          if (mw !== maskW || mh !== maskH || !smooth || smooth.length !== conf.length) {
            maskW = mw
            maskH = mh
            smooth = new Float32Array(conf.length)
            smooth.set(conf)
            if (maskCanvas.width !== mw || maskCanvas.height !== mh) {
              maskCanvas.width = mw
              maskCanvas.height = mh
            }
            lastData = maskCtx.createImageData(mw, mh)
          }

          // Temporal smoothing: follow the person quickly, fade out slowly to reduce edge flicker.
          const data = smooth
          for (let i = 0; i < conf.length; i += 1) {
            const v = conf[i]
            data[i] = v > data[i] ? data[i] + (v - data[i]) * 0.65 : data[i] + (v - data[i]) * 0.22
          }

          const image = lastData
          for (let i = 0; i < data.length; i += 1) {
            // Soft edge threshold from the confidence value for cleaner, anti-aliased edges.
            const a = smoothstep(0.35, 0.72, data[i])
            image.data[i * 4] = 255
            image.data[i * 4 + 1] = 255
            image.data[i * 4 + 2] = 255
            image.data[i * 4 + 3] = Math.round(a * 255)
          }
          maskCtx.putImageData(image, 0, 0)

          ctx.globalCompositeOperation = 'destination-in'
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          ctx.filter = 'blur(1.2px)'
          ctx.drawImage(maskCanvas, 0, 0, width, height)
          ctx.filter = 'none'
          ctx.globalCompositeOperation = 'source-over'
        } catch (e) {
        } finally {
          try {
            confMask.close()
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
  stream._stopBg = stop
  stream._stopBgProcessed = stopProcessed
  return { stream, stop }
}

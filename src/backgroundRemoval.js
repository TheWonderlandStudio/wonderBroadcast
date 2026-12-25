import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'

let segmenterPromise = null

async function createSegmenter(delegate) {
  const fileset = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm',
  )
  return ImageSegmenter.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
      delegate,
    },
    runningMode: 'VIDEO',
    outputCategoryMask: true,
    outputConfidenceMasks: false,
  })
}

async function getSegmenter() {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      try {
        return await Promise.race([
          createSegmenter('GPU'),
          new Promise((_, reject) => setTimeout(() => reject(new Error('gpu-timeout')), 8000)),
        ])
      } catch (e) {
        return await createSegmenter('CPU')
      }
    })().catch((err) => {
      segmenterPromise = null
      throw err
    })
  }
  return segmenterPromise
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
    segmenter = await getSegmenter()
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

      const mask = result?.categoryMask
      if (mask) {
        try {
          const mw = mask.width
          const mh = mask.height
          const data = mask.getAsUint8Array()
          if (maskCanvas.width !== mw || maskCanvas.height !== mh) {
            maskCanvas.width = mw
            maskCanvas.height = mh
          }
          const image = maskCtx.createImageData(mw, mh)
          for (let i = 0; i < data.length; i += 1) {
            image.data[i * 4] = 255
            image.data[i * 4 + 1] = 255
            image.data[i * 4 + 2] = 255
            image.data[i * 4 + 3] = data[i] === 0 ? 255 : 0
          }
          maskCtx.putImageData(image, 0, 0)
          ctx.globalCompositeOperation = 'destination-in'
          ctx.drawImage(maskCanvas, 0, 0, width, height)
          ctx.globalCompositeOperation = 'source-over'
        } catch (e) {
        } finally {
          try {
            mask.close()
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

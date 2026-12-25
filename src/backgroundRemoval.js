import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'

let segmenterPromise = null

async function getSegmenter() {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const fileset = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm',
      )
      return ImageSegmenter.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        outputCategoryMask: true,
        outputConfidenceMasks: false,
      })
    })()
  }
  return segmenterPromise
}

export async function removeCameraBackground(rawStream) {
  const video = document.createElement('video')
  video.srcObject = rawStream
  video.muted = true
  video.playsInline = true
  await video.play()

  const track = rawStream.getVideoTracks()[0]
  const settings = track?.getSettings?.() || {}
  const width = settings.width || video.videoWidth || 640
  const height = settings.height || video.videoHeight || 480

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: true })

  const segmenter = await getSegmenter()

  let stopped = false
  let raf = null
  let lastTs = 0

  const draw = () => {
    if (stopped) return
    if (video.readyState >= 2 && video.videoWidth > 0) {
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
      if (mask && mask.width === width && mask.height === height) {
        const data = mask.getAsUint8Array()
        const image = ctx.getImageData(0, 0, width, height)
        for (let i = 0; i < data.length; i += 1) {
          if (data[i] === 0) {
            image.data[i * 4 + 3] = 0
          }
        }
        ctx.putImageData(image, 0, 0)
        try {
          mask.close()
        } catch (e) {}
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
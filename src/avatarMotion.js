import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task'

export const DEFAULT_AVATAR_MOTION = {
  enabled: false,
  deviceId: '',
}

export function normalizeAvatarMotion(value) {
  const v = value && typeof value === 'object' ? value : {}
  return {
    enabled: Boolean(v.enabled ?? v.bodyTracking ?? v.tracking ?? false),
    deviceId: typeof v.deviceId === 'string' ? v.deviceId : '',
  }
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n))

const wrapAngle = (angle) => {
  let a = Number(angle) || 0
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

// Converts MediaPipe pose landmarks (normalized image coordinates) into a
// compact set of body controls. Values are relative to the shoulder width so
// they work the same near or far from the webcam.
function computeRawPose(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 25) return null
  const p = (i) => landmarks[i]
  const lSh = p(11)
  const rSh = p(12)
  const nose = p(0)
  if (!lSh || !rSh || !nose) return null
  const span = Math.hypot(rSh.x - lSh.x, rSh.y - lSh.y)
  if (!(span > 0.02)) return null
  const centerX = (lSh.x + rSh.x) / 2
  const centerY = (lSh.y + rSh.y) / 2

  const arm = (shoulder, elbow, wrist, outSign) => {
    if (!shoulder || !elbow) return { out: 0, down: 0.6, bend: 0 }
    const out = ((elbow.x - shoulder.x) / span) * outSign
    const down = (elbow.y - shoulder.y) / span
    let bend = 0
    if (wrist) {
      const fOut = ((wrist.x - elbow.x) / span) * outSign
      const fDown = (wrist.y - elbow.y) / span
      const forearmAngle = Math.atan2(fOut, fDown)
      const upperAngle = Math.atan2(out, down)
      bend = wrapAngle(forearmAngle - upperAngle)
    }
    return { out, down, bend }
  }

  const lEye = p(2)
  const rEye = p(5)
  const headRoll =
    lEye && rEye ? Math.atan2(lEye.y - rEye.y, Math.abs(lEye.x - rEye.x) || 0.001) : 0
  const lean = Math.atan2(lSh.y - rSh.y, Math.abs(lSh.x - rSh.x) || 0.001)

  return {
    headYaw: (nose.x - centerX) / span,
    headPitch: (nose.y - centerY) / span,
    headRoll,
    bodyX: centerX - 0.5,
    bodyY: centerY - 0.5,
    lean,
    span,
    leftArm: arm(lSh, p(13), p(15), 1),
    rightArm: arm(rSh, p(14), p(16), -1),
  }
}

const averageRaw = (frames) => {
  const out = {
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    bodyX: 0,
    bodyY: 0,
    lean: 0,
    span: 0,
    leftArm: { out: 0, down: 0, bend: 0 },
    rightArm: { out: 0, down: 0, bend: 0 },
  }
  const n = frames.length || 1
  for (const f of frames) {
    out.headYaw += f.headYaw / n
    out.headPitch += f.headPitch / n
    out.headRoll += f.headRoll / n
    out.bodyX += f.bodyX / n
    out.bodyY += f.bodyY / n
    out.lean += f.lean / n
    out.span += f.span / n
    for (const side of ['leftArm', 'rightArm']) {
      out[side].out += f[side].out / n
      out[side].down += f[side].down / n
      out[side].bend += f[side].bend / n
    }
  }
  return out
}

const armDelta = (raw, base) => ({
  out: raw.out - base.out,
  down: raw.down - base.down,
  bend: wrapAngle(raw.bend - base.bend),
})

function makeDelta(raw, base) {
  if (!raw || !base) return null
  return {
    headYaw: raw.headYaw - base.headYaw,
    headPitch: raw.headPitch - base.headPitch,
    headRoll: wrapAngle(raw.headRoll - base.headRoll),
    bodyX: raw.bodyX - base.bodyX,
    bodyY: raw.bodyY - base.bodyY,
    lean: wrapAngle(raw.lean - base.lean),
    spanRatio: base.span > 0 ? raw.span / base.span : 1,
    leftArm: armDelta(raw.leftArm, base.leftArm),
    rightArm: armDelta(raw.rightArm, base.rightArm),
  }
}

// ----- Pose model (shared, created lazily) -----

let landmarkerPromise = null

async function createLandmarker(fileset, delegate) {
  return PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputSegmentationMasks: false,
  })
}

function getLandmarker() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL)
      try {
        return await Promise.race([
          createLandmarker(fileset, 'GPU'),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('pose-gpu-timeout')), 8000),
          ),
        ])
      } catch (e) {
        return await createLandmarker(fileset, 'CPU')
      }
    })().catch((err) => {
      landmarkerPromise = null
      throw err
    })
  }
  return landmarkerPromise
}

// ----- Shared tracking session -----

const subscribers = new Map()
let subscriberSeq = 0
let session = null
let sessionSeq = 0
let stopTimer = null
let snapshot = { status: 'off', error: '', pose: null }
let testPose = null

function motionErrorMessage(err) {
  const name = err?.name || ''
  const msg = String(err?.message || err || '')
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera permission was denied. Allow camera access to track body movement.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera was found for body tracking.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Camera is already in use by another app or tab.'
  }
  if (/model|wasm|network|fetch|load/i.test(msg)) {
    return 'Body tracking model could not load. Check your connection and try again.'
  }
  return msg || 'Body tracking could not start.'
}

function notifyEnabled() {
  for (const sub of subscribers.values()) {
    if (!sub.options.enabled) continue
    try {
      sub.listener({ ...snapshot, pose: snapshot.pose ? { ...snapshot.pose } : null })
    } catch (e) {}
  }
}

function setSnapshot(patch) {
  const next = { ...snapshot, ...patch }
  const changed =
    next.status !== snapshot.status ||
    next.error !== snapshot.error ||
    next.pose !== snapshot.pose
  snapshot = next
  if (changed) notifyEnabled()
}

function stopSession() {
  sessionSeq += 1
  const s = session
  session = null
  if (!s) return
  try {
    cancelAnimationFrame(s.raf)
  } catch (e) {}
  try {
    s.video.pause()
    s.video.srcObject = null
  } catch (e) {}
  try {
    s.stream?.getTracks().forEach((track) => track.stop())
  } catch (e) {}
}

function currentEnabledSubs() {
  return [...subscribers.values()].filter((s) => s.options.enabled)
}

function cancelPendingStop() {
  if (stopTimer) {
    clearTimeout(stopTimer)
    stopTimer = null
  }
}

function reconcile() {
  const enabled = currentEnabledSubs()
  if (!enabled.length) {
    // Keep the webcam alive briefly while an avatar preview hands off to the
    // main preview (e.g. when saving an avatar source), so tracking does not
    // restart or re-prompt for camera permission.
    if (!session && snapshot.status === 'off') return
    if (!stopTimer) {
      stopTimer = setTimeout(() => {
        stopTimer = null
        if (currentEnabledSubs().length) {
          reconcile()
          return
        }
        stopSession()
        snapshot = { status: 'off', error: '', pose: null }
      }, 1200)
    }
    return
  }
  cancelPendingStop()
  const deviceId = enabled.find((s) => s.options.deviceId)?.options.deviceId || ''
  if (session && session.deviceId === deviceId) return
  if (session) stopSession()
  startSession(deviceId)
}

async function startSession(deviceId) {
  const token = ++sessionSeq
  testPose = null
  snapshot = { status: 'loading', error: '', pose: null }
  notifyEnabled()
  let stream = null
  try {
    const videoConstraints = deviceId
      ? { deviceId: { exact: deviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
      : { width: { ideal: 640 }, height: { ideal: 480 } }
    const [media, landmarker] = await Promise.all([
      navigator.mediaDevices.getUserMedia({ audio: false, video: videoConstraints }),
      getLandmarker(),
    ])
    stream = media
    if (token !== sessionSeq) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    try {
      await Promise.race([
        video.play().catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ])
    } catch (e) {}
    try {
      if (video.readyState < 2) {
        await Promise.race([
          new Promise((resolve) =>
            video.addEventListener('loadeddata', resolve, { once: true }),
          ),
          new Promise((resolve) => setTimeout(resolve, 1500)),
        ])
      }
    } catch (e) {}
    if (token !== sessionSeq) {
      try {
        video.srcObject = null
      } catch (e) {}
      stream.getTracks().forEach((track) => track.stop())
      return
    }

    session = {
      deviceId,
      stream,
      video,
      landmarker,
      raf: 0,
      lastVideoTime: -1,
      lastDetect: 0,
      lastPoseAt: 0,
      baseline: null,
      calibFrames: [],
    }
    snapshot = { status: 'active', error: '', pose: null }
    notifyEnabled()

    const loop = () => {
      if (!session || token !== sessionSeq) return
      const s = session
      s.raf = requestAnimationFrame(loop)
      if (testPose) {
        const changed = snapshot.pose !== testPose
        if (changed) {
          snapshot = { status: 'active', error: '', pose: testPose }
          notifyEnabled()
        }
        return
      }
      const v = s.video
      if (v.readyState < 2 || !v.videoWidth) return
      const now = performance.now()
      if (v.currentTime === s.lastVideoTime || now - s.lastDetect < 33) return
      s.lastVideoTime = v.currentTime
      s.lastDetect = now
      let result = null
      try {
        result = s.landmarker.detectForVideo(v, now)
      } catch (e) {
        return
      }
      const landmarks = result?.landmarks?.[0]
      let pose = null
      if (landmarks) {
        const raw = computeRawPose(landmarks)
        if (raw) {
          if (!s.baseline) {
            s.baseline = raw
            s.calibFrames = [raw]
          } else if (s.calibFrames && s.calibFrames.length < 8) {
            s.calibFrames.push(raw)
            s.baseline = averageRaw(s.calibFrames)
          }
          pose = makeDelta(raw, s.baseline)
          s.lastPoseAt = now
        }
      }
      if (pose) {
        setSnapshot({ status: 'active', error: '', pose })
      } else if (snapshot.pose && now - s.lastPoseAt > 500) {
        setSnapshot({ pose: null })
      }
    }
    session.raf = requestAnimationFrame(loop)
  } catch (err) {
    if (stream) {
      try {
        stream.getTracks().forEach((track) => track.stop())
      } catch (e) {}
    }
    if (token !== sessionSeq) return
    stopSession()
    snapshot = { status: 'error', error: motionErrorMessage(err), pose: null }
    notifyEnabled()
  }
}

export function subscribeAvatarMotion(options, listener) {
  const token = ++subscriberSeq
  const normalized = normalizeAvatarMotion(options)
  subscribers.set(token, { options: normalized, listener })
  if (normalized.enabled) {
    if (snapshot.status === 'off') {
      snapshot = { status: 'loading', error: '', pose: null }
    }
    try {
      listener({ ...snapshot })
    } catch (e) {}
  } else {
    try {
      listener({ status: 'off', error: '', pose: null })
    } catch (e) {}
  }
  reconcile()
  return () => {
    subscribers.delete(token)
    reconcile()
  }
}

export function recenterAvatarMotion() {
  if (!session) return
  session.baseline = null
  session.calibFrames = []
  session.lastPoseAt = 0
  if (snapshot.pose) setSnapshot({ pose: null })
}

export function avatarMotionStatusLabel(status) {
  if (status?.status === 'loading') return 'Starting body tracking…'
  if (status?.status === 'active') return 'Body tracking on'
  if (status?.status === 'error') return status.error || 'Body tracking failed'
  return ''
}

// Test hook: feed a synthetic body delta without a real person in front of the
// camera. Not used by the app UI.
export function __setAvatarMotionPoseForTest(pose) {
  testPose = pose || null
  if (testPose) {
    snapshot = { status: 'active', error: '', pose: testPose }
    notifyEnabled()
  } else if (!session) {
    snapshot = { status: 'off', error: '', pose: null }
  }
}

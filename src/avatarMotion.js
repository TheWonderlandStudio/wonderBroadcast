import {
  FaceLandmarker,
  FilesetResolver,
  HandLandmarker,
  PoseLandmarker,
} from '@mediapipe/tasks-vision'
import { startFrameLoop } from './backgroundTicker.js'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm'
const POSE_MODEL_FULL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task'
const POSE_MODEL_LITE_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task'
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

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

const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1)
  return t * t * (3 - 2 * t)
}

const wrapAngle = (angle) => {
  let a = Number(angle) || 0
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

// ----- One Euro Filter (low jitter when still, snappy when moving fast) -----

class OneEuroFilter {
  constructor(minCutoff = 1.5, beta = 0.4, dCutoff = 1.0) {
    this.minCutoff = minCutoff
    this.beta = beta
    this.dCutoff = dCutoff
    this.xPrev = null
    this.dxPrev = 0
    this.tPrev = null
  }

  alpha(cutoff, dt) {
    const tau = 1 / (2 * Math.PI * cutoff)
    return 1 / (1 + tau / dt)
  }

  reset() {
    this.xPrev = null
    this.dxPrev = 0
    this.tPrev = null
  }

  filter(x, tSec, isAngle = false) {
    if (!Number.isFinite(x)) return this.xPrev ?? 0
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = x
      this.dxPrev = 0
      this.tPrev = tSec
      return x
    }
    const dt = clamp(tSec - this.tPrev, 1 / 240, 0.25)
    this.tPrev = tSec
    const diff = isAngle ? wrapAngle(x - this.xPrev) : x - this.xPrev
    const dx = diff / dt
    const aD = this.alpha(this.dCutoff, dt)
    const edx = this.dxPrev + aD * (dx - this.dxPrev)
    this.dxPrev = edx
    const cutoff = this.minCutoff + this.beta * Math.abs(edx)
    const aX = this.alpha(cutoff, dt)
    const out = this.xPrev + aX * diff
    this.xPrev = isAngle ? wrapAngle(out) : out
    return this.xPrev
  }
}

function createHandFilterBank(f) {
  return {
    present: f(4.0, 0.5),
    wristPitch: f(2.8, 1.4),
    wristRoll: f(2.4, 1.1),
    thumb: [f(3.2, 1.8), f(3.2, 1.8), f(3.2, 1.8)],
    index: [f(3.2, 1.8), f(3.2, 1.8), f(3.2, 1.8)],
    middle: [f(3.2, 1.8), f(3.2, 1.8), f(3.2, 1.8)],
    ring: [f(3.2, 1.8), f(3.2, 1.8), f(3.2, 1.8)],
    little: [f(3.2, 1.8), f(3.2, 1.8), f(3.2, 1.8)],
  }
}

function createPoseFilterBank() {
  const f = (minCutoff, beta) => new OneEuroFilter(minCutoff, beta, 1.0)
  return {
    headYaw: f(1.9, 1.1),
    headPitch: f(1.9, 1.1),
    headRoll: f(1.9, 1.0),
    bodyX: f(1.1, 0.5),
    bodyY: f(1.1, 0.5),
    lean: f(1.2, 0.55),
    spineYaw: f(1.1, 0.55),
    spinePitch: f(1.0, 0.45),
    spanRatio: f(0.8, 0.25),
    leftShoulderLift: f(1.2, 0.4),
    rightShoulderLift: f(1.2, 0.4),
    leftArmOut: f(1.7, 0.85),
    leftArmDown: f(1.7, 0.85),
    leftArmForward: f(1.5, 0.75),
    leftArmBend: f(1.8, 0.9),
    leftArmFlex: f(1.7, 0.85),
    leftArmConf: f(2.2, 0.2),
    rightArmOut: f(1.7, 0.85),
    rightArmDown: f(1.7, 0.85),
    rightArmForward: f(1.5, 0.75),
    rightArmBend: f(1.8, 0.9),
    rightArmFlex: f(1.7, 0.85),
    rightArmConf: f(2.2, 0.2),
    blinkLeft: f(4.5, 2.5),
    blinkRight: f(4.5, 2.5),
    jawOpen: f(3.8, 1.8),
    mouthFunnel: f(3.2, 1.4),
    mouthPucker: f(3.2, 1.4),
    mouthSmile: f(2.6, 1.0),
    browUp: f(2.2, 0.8),
    eyeGazeX: f(3.0, 1.4),
    eyeGazeY: f(3.0, 1.4),
    leftHand: createHandFilterBank(f),
    rightHand: createHandFilterBank(f),
  }
}

function resetFilterBank(bank) {
  if (!bank) return
  for (const val of Object.values(bank)) {
    if (val instanceof OneEuroFilter) val.reset()
    else if (Array.isArray(val)) val.forEach((item) => item?.reset?.())
    else if (val && typeof val === 'object') resetFilterBank(val)
  }
}

// ----- Geometry helpers -----

const ZERO_ARM = { out: 0, down: 0.9, forward: 0, bend: 0, elbowFlex: 0, confidence: 0 }
const ZERO_EXPR = {
  blinkLeft: 0,
  blinkRight: 0,
  jawOpen: 0,
  mouthFunnel: 0,
  mouthPucker: 0,
  mouthSmile: 0,
  browUp: 0,
}

const vecSub = (a, b) => [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)]
const vecLen = (v) => Math.hypot(v[0], v[1], v[2])
const vecDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

const vis = (lm) => {
  if (!lm) return 0
  const v = typeof lm.visibility === 'number' ? lm.visibility : 1
  const p = typeof lm.presence === 'number' ? lm.presence : 1
  return Math.min(v, p)
}

function jointCurl(a, b, c, maxRad = 1.55) {
  if (!a || !b || !c) return 0
  const v1 = vecSub(b, a)
  const v2 = vecSub(c, b)
  const l1 = vecLen(v1)
  const l2 = vecLen(v2)
  if (!(l1 > 1e-4) || !(l2 > 1e-4)) return 0
  const cos = clamp(vecDot(v1, v2) / (l1 * l2), -1, 1)
  return clamp(Math.acos(cos) / maxRad, 0, 1)
}

function computeHandState(handWorld, isLeft) {
  if (!Array.isArray(handWorld) || handWorld.length < 21) return null
  const h = (i) => handWorld[i]
  const w = h(0)
  const iMcp = h(5)
  const mMcp = h(9)
  const pMcp = h(17)
  if (!w || !iMcp || !mMcp || !pMcp) return null

  const fingerCurl = (mcp, pip, dip, tip) => [
    jointCurl(w, mcp, pip, 1.35),
    jointCurl(mcp, pip, dip, 1.55),
    jointCurl(pip, dip, tip, 1.45),
  ]
  const thumbCurl = [
    jointCurl(w, h(1), h(2), 1.0),
    jointCurl(h(1), h(2), h(3), 1.15),
    jointCurl(h(2), h(3), h(4), 1.25),
  ]

  const palmDir = vecSub(mMcp, w)
  const palmAcross = vecSub(pMcp, iMcp)
  const wristPitch = clamp(
    Math.atan2(palmDir[2], Math.hypot(palmDir[0], palmDir[1]) || 0.001),
    -0.85,
    0.85,
  )
  const acrossX = isLeft ? palmAcross[0] : -palmAcross[0]
  const wristRoll = clamp(Math.atan2(palmAcross[2], Math.abs(acrossX) + 0.02), -1.0, 1.0)

  return {
    present: 1,
    wristPitch,
    wristRoll,
    fingers: {
      thumb: thumbCurl,
      index: fingerCurl(h(5), h(6), h(7), h(8)),
      middle: fingerCurl(h(9), h(10), h(11), h(12)),
      ring: fingerCurl(h(13), h(14), h(15), h(16)),
      little: fingerCurl(h(17), h(18), h(19), h(20)),
    },
  }
}

function assignHands(handResult, poseLandmarks) {
  const lms = handResult?.landmarks || []
  const wls = handResult?.worldLandmarks || []
  const handed = handResult?.handednesses || []
  if (!lms.length) return { left: null, right: null }

  const items = lms.slice(0, 2).map((lm, i) => ({
    lm,
    wl: wls[i] || lm,
    wrist: lm?.[0],
    label: handed[i]?.[0]?.categoryName || '',
  }))

  let left = null
  let right = null

  // MediaPipe reports the person's hand label as "Left"/"Right". With the
  // unmirrored raw webcam feed used here, pose indices are mirrored, so labels
  // are translated accordingly when they are available.
  for (const item of items) {
    if (item.label === 'Right' && !left) left = item
    else if (item.label === 'Left' && !right) right = item
  }

  if (Array.isArray(poseLandmarks) && poseLandmarks.length >= 17) {
    const lTarget = vis(poseLandmarks[15]) > 0.2 ? poseLandmarks[15] : poseLandmarks[11]
    const rTarget = vis(poseLandmarks[16]) > 0.2 ? poseLandmarks[16] : poseLandmarks[12]
    const dist = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 99)

    if (items.length === 2 && (!left || !right)) {
      const d0L = dist(items[0].wrist, lTarget)
      const d0R = dist(items[0].wrist, rTarget)
      const d1L = dist(items[1].wrist, lTarget)
      const d1R = dist(items[1].wrist, rTarget)
      if (d0L + d1R <= d0R + d1L) {
        if (!left) left = items[0]
        if (!right) right = items[1]
      } else {
        if (!right) right = items[0]
        if (!left) left = items[1]
      }
    } else if (items.length === 1 && !left && !right) {
      const dL = dist(items[0].wrist, lTarget)
      const dR = dist(items[0].wrist, rTarget)
      if (dL <= dR) left = items[0]
      else right = items[0]
    }
  } else if (!left && !right) {
    for (const item of items) {
      if (item.label === 'Right' && !left) left = item
      else if (item.label === 'Left' && !right) right = item
      else if (!left) left = item
      else if (!right) right = item
    }
  }

  return { left, right }
}

function filterHand(rawHand, handBank, tSec) {
  if (!rawHand) {
    return {
      present: handBank.present.filter(0, tSec),
      wristPitch: handBank.wristPitch.filter(0, tSec, true),
      wristRoll: handBank.wristRoll.filter(0, tSec, true),
      fingers: {
        thumb: handBank.thumb.map((fl) => fl.filter(0, tSec)),
        index: handBank.index.map((fl) => fl.filter(0, tSec)),
        middle: handBank.middle.map((fl) => fl.filter(0, tSec)),
        ring: handBank.ring.map((fl) => fl.filter(0, tSec)),
        little: handBank.little.map((fl) => fl.filter(0, tSec)),
      },
    }
  }
  return {
    present: handBank.present.filter(rawHand.present ?? 1, tSec),
    wristPitch: handBank.wristPitch.filter(rawHand.wristPitch, tSec, true),
    wristRoll: handBank.wristRoll.filter(rawHand.wristRoll, tSec, true),
    fingers: {
      thumb: rawHand.fingers.thumb.map((v, i) => handBank.thumb[i].filter(v, tSec)),
      index: rawHand.fingers.index.map((v, i) => handBank.index[i].filter(v, tSec)),
      middle: rawHand.fingers.middle.map((v, i) => handBank.middle[i].filter(v, tSec)),
      ring: rawHand.fingers.ring.map((v, i) => handBank.ring[i].filter(v, tSec)),
      little: rawHand.fingers.little.map((v, i) => handBank.little[i].filter(v, tSec)),
    },
  }
}

function extractHeadFromMatrix(matrix) {
  const m = matrix?.data
  if (!m || m.length < 16) return null
  // Column-major 4x4 rotation matrix for intrinsic YXZ (yaw, pitch, roll).
  const sinPitch = clamp(-m[9], -1, 1)
  const pitch = Math.asin(sinPitch)
  const yaw = Math.atan2(m[8], m[10])
  const roll = Math.abs(sinPitch) < 0.995 ? -Math.atan2(m[1], m[5]) : 0
  return { yaw, pitch, roll }
}

function extractFaceExpressions(blendshapeResult) {
  const cats = blendshapeResult?.categories
  if (!Array.isArray(cats) || !cats.length) return null
  const score = {}
  for (const c of cats) score[c.categoryName] = c.score || 0
  const s = (name) => score[name] || 0

  const remapBlink = (v) => smoothstep(0.18, 0.78, v)
  const jawRaw = Math.max(0, s('jawOpen') - s('mouthClose') * 0.45)
  const smileRaw = (s('mouthSmileLeft') + s('mouthSmileRight')) * 0.5
  const browRaw = (s('browInnerUp') + (s('browOuterUpLeft') + s('browOuterUpRight')) * 0.5) * 0.6

  const gazeX = clamp(
    (s('eyeLookOutLeft') + s('eyeLookInRight') - (s('eyeLookInLeft') + s('eyeLookOutRight'))) * 0.65,
    -1,
    1,
  )
  const gazeY = clamp(
    (s('eyeLookUpLeft') + s('eyeLookUpRight') - (s('eyeLookDownLeft') + s('eyeLookDownRight'))) * 0.65,
    -1,
    1,
  )

  return {
    expressions: {
      blinkLeft: remapBlink(s('eyeBlinkLeft')),
      blinkRight: remapBlink(s('eyeBlinkRight')),
      jawOpen: clamp(smoothstep(0.05, 0.7, jawRaw), 0, 1),
      mouthFunnel: clamp(smoothstep(0.08, 0.65, s('mouthFunnel')), 0, 1),
      mouthPucker: clamp(smoothstep(0.08, 0.65, s('mouthPucker')), 0, 1),
      mouthSmile: clamp(smoothstep(0.1, 0.7, smileRaw), 0, 1),
      browUp: clamp(smoothstep(0.12, 0.75, browRaw), 0, 1),
    },
    eyeGaze: { x: gazeX, y: gazeY },
  }
}

function computeArm3D(
  shoulder,
  elbow,
  wrist,
  shoulder2d,
  elbow2d,
  wrist2d,
  handWrist2d,
  span,
  outSign,
) {
  if (!shoulder || !elbow) return { ...ZERO_ARM }
  let upperConf = smoothstep(0.18, 0.48, Math.min(vis(shoulder2d || shoulder), vis(elbow2d || elbow)))
  if (handWrist2d && shoulder2d && span > 0.02) upperConf = Math.max(upperConf, 0.85)
  if (upperConf <= 0.01) return { ...ZERO_ARM }

  const ux = elbow.x - shoulder.x
  const uy = elbow.y - shoulder.y
  const uz = elbow.z - shoulder.z
  const uLen = Math.hypot(ux, uy, uz)
  const imageUx = elbow2d && shoulder2d ? elbow2d.x - shoulder2d.x : 0
  const imageUy = elbow2d && shoulder2d ? elbow2d.y - shoulder2d.y : 0
  const imageULen = Math.hypot(imageUx, imageUy)
  if (!(uLen > 0.04) && !(imageULen > 0.001)) return { ...ZERO_ARM }

  const unx = imageULen > 0.001 ? imageUx / imageULen : ux / uLen
  const uny = imageULen > 0.001 ? imageUy / imageULen : uy / uLen
  const unz = uLen > 0.04 ? uz / uLen : 0
  let out = unx * outSign
  let down = uny
  let forward = -unz

  let bend = 0
  let elbowFlex = 0
  const useHandAssist = Boolean(handWrist2d && shoulder2d && span > 0.02)
  const trackedWrist2d = handWrist2d || wrist2d
  const wristVis = handWrist2d ? 1 : wrist2d ? smoothstep(0.16, 0.45, vis(wrist2d)) : 0
  if (trackedWrist2d && elbow2d && wristVis > 0.01) {
    const imageFx = trackedWrist2d.x - elbow2d.x
    const imageFy = trackedWrist2d.y - elbow2d.y
    const imageFLen = Math.hypot(imageFx, imageFy)
    if (imageFLen > 0.001) {
      const fOut = (imageFx / imageFLen) * outSign
      const fDown = imageFy / imageFLen
      const forearmAngle = Math.atan2(fOut, fDown)
      const upperAngle = Math.atan2(out, down)
      bend = wrapAngle(forearmAngle - upperAngle) * wristVis
    }
    const fx = wrist ? wrist.x - elbow.x : 0
    const fy = wrist ? wrist.y - elbow.y : 0
    const fz = wrist ? wrist.z - elbow.z : 0
    const fLen = Math.hypot(fx, fy, fz)
    if (!handWrist2d && wrist && fLen > 0.04 && uLen > 0.04) {
      const dot = clamp((ux * fx + uy * fy + uz * fz) / (uLen * fLen), -1, 1)
      elbowFlex = Math.acos(dot) * wristVis
    } else if (imageULen > 0.001 && imageFLen > 0.001) {
      const dot = clamp((imageUx * imageFx + imageUy * imageFy) / (imageULen * imageFLen), -1, 1)
      elbowFlex = Math.acos(dot) * wristVis
    }
  }

  // Hand-guided arm assist: lift and orient the arm toward the detected hand
  // even when Pose loses the elbow/wrist near the chest or camera edge.
  if (useHandAssist) {
    const hx = ((handWrist2d.x - shoulder2d.x) / span) * outSign
    const hy = (handWrist2d.y - shoulder2d.y) / span
    if (upperConf < 0.7 || hy < 0.55) {
      const hDown = clamp(hy / 1.15, -0.75, 0.95)
      const hOut = clamp(hx / 1.15, -0.35, 1.0)
      down = down * 0.55 + hDown * 0.45
      out = out * 0.55 + hOut * 0.45
      forward = Math.max(forward, clamp(0.45 - Math.abs(hx) * 0.35, 0.05, 0.65))
      if (hy < 0.45 && Math.abs(bend) < 0.35) {
        elbowFlex = Math.max(elbowFlex, clamp((0.65 - hy) * 1.1, 0.25, 1.25))
      }
    }
  }

  return { out, down, forward, bend, elbowFlex, confidence: upperConf }
}

function computeRawPose(landmarks, worldLandmarks, faceHead, hands) {
  if (!Array.isArray(landmarks) || landmarks.length < 25) return null
  const p2 = (i) => landmarks[i]
  const lSh2 = p2(11)
  const rSh2 = p2(12)
  const nose2 = p2(0)
  if (!lSh2 || !rSh2 || !nose2) return null
  const span = Math.hypot(rSh2.x - lSh2.x, rSh2.y - lSh2.y)
  if (!(span > 0.02)) return null
  const centerX = (lSh2.x + rSh2.x) / 2
  const centerY = (lSh2.y + rSh2.y) / 2
  const lHip2 = p2(23)
  const rHip2 = p2(24)
  const hipsVisible = vis(lHip2) > 0.35 && vis(rHip2) > 0.35
  const bodyCenterX = hipsVisible ? (centerX + (lHip2.x + rHip2.x) / 2) / 2 : centerX
  const bodyCenterY = hipsVisible ? (centerY + (lHip2.y + rHip2.y) / 2) / 2 : centerY

  const hasWorld = Array.isArray(worldLandmarks) && worldLandmarks.length >= 25
  const pw = (i) => (hasWorld ? worldLandmarks[i] : landmarks[i])
  const lSh = pw(11)
  const rSh = pw(12)
  const lHip = pw(23)
  const rHip = pw(24)

  const lEye = p2(2)
  const rEye = p2(5)
  const poseHeadYaw = clamp(((nose2.x - centerX) / span) * 1.15, -1.1, 1.1)
  const poseHeadPitch = clamp(((nose2.y - centerY) / span + 0.55) * 0.9, -0.9, 0.9)
  const poseHeadRoll =
    lEye && rEye ? Math.atan2(lEye.y - rEye.y, Math.abs(lEye.x - rEye.x) || 0.001) : 0

  const headYaw = faceHead ? faceHead.yaw : poseHeadYaw
  const headPitch = faceHead ? faceHead.pitch : poseHeadPitch
  const headRoll = faceHead ? faceHead.roll : poseHeadRoll

  const lean = Math.atan2(lSh2.y - rSh2.y, Math.abs(lSh2.x - rSh2.x) || 0.001)
  const wSpanXY = Math.abs(lSh.x - rSh.x) || 0.001
  const spineYaw = hasWorld ? clamp(Math.atan2(rSh.z - lSh.z, wSpanXY), -0.85, 0.85) : 0

  let spinePitch = 0
  if (hasWorld && lHip && rHip && vis(p2(23)) > 0.4 && vis(p2(24)) > 0.4) {
    const hipY = (lHip.y + rHip.y) / 2
    const hipZ = (lHip.z + rHip.z) / 2
    const shY = (lSh.y + rSh.y) / 2
    const shZ = (lSh.z + rSh.z) / 2
    const torsoUp = Math.max(0.1, hipY - shY)
    spinePitch = clamp(Math.atan2(hipZ - shZ, torsoUp), -0.6, 0.6)
  }

  return {
    headYaw,
    headPitch,
    headRoll,
    hasFaceHead: Boolean(faceHead),
    bodyX: bodyCenterX - 0.5,
    bodyY: bodyCenterY - 0.5,
    lean,
    spineYaw,
    spinePitch,
    span,
    leftShoulderLift: (centerY - lSh2.y) / span,
    rightShoulderLift: (centerY - rSh2.y) / span,
    leftArm: computeArm3D(
      pw(11),
      pw(13),
      pw(15),
      p2(11),
      p2(13),
      p2(15),
      hands?.left?.wrist || null,
      span,
      1,
    ),
    rightArm: computeArm3D(
      pw(12),
      pw(14),
      pw(16),
      p2(12),
      p2(14),
      p2(16),
      hands?.right?.wrist || null,
      span,
      -1,
    ),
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
    spineYaw: 0,
    spinePitch: 0,
    span: 0,
    leftShoulderLift: 0,
    rightShoulderLift: 0,
    leftArm: { out: 0, down: 0, forward: 0, bend: 0, elbowFlex: 0, confidence: 0 },
    rightArm: { out: 0, down: 0, forward: 0, bend: 0, elbowFlex: 0, confidence: 0 },
  }
  const n = frames.length || 1
  for (const f of frames) {
    out.headYaw += f.headYaw / n
    out.headPitch += f.headPitch / n
    out.headRoll += f.headRoll / n
    out.bodyX += f.bodyX / n
    out.bodyY += f.bodyY / n
    out.lean += f.lean / n
    out.spineYaw += f.spineYaw / n
    out.spinePitch += f.spinePitch / n
    out.span += f.span / n
    out.leftShoulderLift += f.leftShoulderLift / n
    out.rightShoulderLift += f.rightShoulderLift / n
    for (const side of ['leftArm', 'rightArm']) {
      out[side].out += f[side].out / n
      out[side].down += f[side].down / n
      out[side].forward += f[side].forward / n
      out[side].bend += f[side].bend / n
      out[side].elbowFlex += f[side].elbowFlex / n
      out[side].confidence += f[side].confidence / n
    }
  }
  return out
}

const armDelta = (raw, base) => {
  const conf = raw.confidence ?? 1
  const useBase = (base?.confidence ?? 0) > 0.35
  const b = useBase ? base : { out: 0.1, down: 0.92, forward: 0, bend: 0, elbowFlex: 0 }
  return {
    out: (raw.out - b.out) * conf,
    down: (raw.down - b.down) * conf,
    forward: (raw.forward - b.forward) * conf,
    bend: wrapAngle(raw.bend - b.bend) * conf,
    elbowFlex: Math.max(0, raw.elbowFlex - b.elbowFlex) * conf,
    confidence: conf,
  }
}

function makeDelta(raw, base, faceData, handStates, filterBank, tSec) {
  if (!raw || !base) return null
  const f = filterBank
  const dSpan = base.span > 0 ? clamp(raw.span / base.span, 0.72, 1.38) : 1
  const pitchRaw =
    raw.spinePitch !== 0
      ? wrapAngle(raw.spinePitch - base.spinePitch)
      : clamp((dSpan - 1) * 0.65, -0.25, 0.32)

  const la = armDelta(raw.leftArm, base.leftArm)
  const ra = armDelta(raw.rightArm, base.rightArm)

  return {
    headYaw: f.headYaw.filter(wrapAngle(raw.headYaw - base.headYaw), tSec, true),
    headPitch: f.headPitch.filter(wrapAngle(raw.headPitch - base.headPitch), tSec, true),
    headRoll: f.headRoll.filter(wrapAngle(raw.headRoll - base.headRoll), tSec, true),
    bodyX: f.bodyX.filter(raw.bodyX - base.bodyX, tSec),
    bodyY: f.bodyY.filter(raw.bodyY - base.bodyY, tSec),
    lean: f.lean.filter(wrapAngle(raw.lean - base.lean), tSec, true),
    spineYaw: f.spineYaw.filter(wrapAngle(raw.spineYaw - base.spineYaw), tSec, true),
    spinePitch: f.spinePitch.filter(pitchRaw, tSec, true),
    spanRatio: f.spanRatio.filter(dSpan, tSec),
    leftShoulderLift: f.leftShoulderLift.filter(
      raw.leftShoulderLift - base.leftShoulderLift,
      tSec,
    ),
    rightShoulderLift: f.rightShoulderLift.filter(
      raw.rightShoulderLift - base.rightShoulderLift,
      tSec,
    ),
    leftArm: {
      out: f.leftArmOut.filter(la.out, tSec),
      down: f.leftArmDown.filter(la.down, tSec),
      forward: f.leftArmForward.filter(la.forward, tSec),
      bend: f.leftArmBend.filter(la.bend, tSec, true),
      elbowFlex: f.leftArmFlex.filter(la.elbowFlex, tSec),
      confidence: f.leftArmConf.filter(la.confidence, tSec),
    },
    rightArm: {
      out: f.rightArmOut.filter(ra.out, tSec),
      down: f.rightArmDown.filter(ra.down, tSec),
      forward: f.rightArmForward.filter(ra.forward, tSec),
      bend: f.rightArmBend.filter(ra.bend, tSec, true),
      elbowFlex: f.rightArmFlex.filter(ra.elbowFlex, tSec),
      confidence: f.rightArmConf.filter(ra.confidence, tSec),
    },
    hasFace: Boolean(faceData?.expressions),
    expressions: faceData?.expressions
      ? {
          blinkLeft: f.blinkLeft.filter(faceData.expressions.blinkLeft, tSec),
          blinkRight: f.blinkRight.filter(faceData.expressions.blinkRight, tSec),
          jawOpen: f.jawOpen.filter(faceData.expressions.jawOpen, tSec),
          mouthFunnel: f.mouthFunnel.filter(faceData.expressions.mouthFunnel, tSec),
          mouthPucker: f.mouthPucker.filter(faceData.expressions.mouthPucker, tSec),
          mouthSmile: f.mouthSmile.filter(faceData.expressions.mouthSmile, tSec),
          browUp: f.browUp.filter(faceData.expressions.browUp, tSec),
        }
      : { ...ZERO_EXPR },
    eyeGaze: faceData?.eyeGaze
      ? {
          x: f.eyeGazeX.filter(faceData.eyeGaze.x, tSec),
          y: f.eyeGazeY.filter(faceData.eyeGaze.y, tSec),
        }
      : { x: 0, y: 0 },
    leftHand: filterHand(handStates?.left || null, f.leftHand, tSec),
    rightHand: filterHand(handStates?.right || null, f.rightHand, tSec),
  }
}

// ----- Models (shared, created lazily) -----

let filesetPromise = null
let poseLandmarkerPromise = null
let faceLandmarkerPromise = null
let handLandmarkerPromise = null

function getFileset() {
  if (!filesetPromise) {
    filesetPromise = FilesetResolver.forVisionTasks(WASM_URL).catch((err) => {
      filesetPromise = null
      throw err
    })
  }
  return filesetPromise
}

async function createPoseLandmarker(fileset, modelAssetPath, delegate) {
  return PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath, delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputSegmentationMasks: false,
  })
}

async function createFaceLandmarker(fileset, delegate) {
  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate },
    runningMode: 'VIDEO',
    numFaces: 1,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  })
}

async function createHandLandmarker(fileset, delegate) {
  return HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.25,
    minHandPresenceConfidence: 0.25,
    minTrackingConfidence: 0.3,
  })
}

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(label)), ms)),
  ])
}

function getPoseLandmarker() {
  if (!poseLandmarkerPromise) {
    poseLandmarkerPromise = (async () => {
      const fileset = await getFileset()
      try {
        return await withTimeout(
          createPoseLandmarker(fileset, POSE_MODEL_FULL_URL, 'GPU'),
          7000,
          'pose-full-gpu-timeout',
        )
      } catch (e) {
        try {
          return await createPoseLandmarker(fileset, POSE_MODEL_FULL_URL, 'CPU')
        } catch (err2) {
          return await createPoseLandmarker(fileset, POSE_MODEL_LITE_URL, 'CPU')
        }
      }
    })().catch((err) => {
      poseLandmarkerPromise = null
      throw err
    })
  }
  return poseLandmarkerPromise
}

function getFaceLandmarker() {
  if (!faceLandmarkerPromise) {
    faceLandmarkerPromise = (async () => {
      const fileset = await getFileset()
      try {
        return await withTimeout(createFaceLandmarker(fileset, 'GPU'), 7000, 'face-gpu-timeout')
      } catch (e) {
        return await createFaceLandmarker(fileset, 'CPU')
      }
    })().catch(() => {
      faceLandmarkerPromise = null
      return null
    })
  }
  return faceLandmarkerPromise
}

function getHandLandmarker() {
  if (!handLandmarkerPromise) {
    handLandmarkerPromise = (async () => {
      const fileset = await getFileset()
      try {
        return await withTimeout(createHandLandmarker(fileset, 'GPU'), 7000, 'hand-gpu-timeout')
      } catch (e) {
        return await createHandLandmarker(fileset, 'CPU')
      }
    })().catch((err) => {
      handLandmarkerPromise = null
      throw err
    })
  }
  return handLandmarkerPromise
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
    s.loop?.stop()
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
      ? {
          deviceId: { exact: deviceId },
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 },
        }
      : {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 },
        }
    const [media, poseLandmarker, faceLandmarker, handLandmarker] = await Promise.all([
      navigator.mediaDevices.getUserMedia({ audio: false, video: videoConstraints }),
      getPoseLandmarker(),
      getFaceLandmarker(),
      getHandLandmarker(),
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
      poseLandmarker,
      faceLandmarker,
      handLandmarker,
      loop: null,
      lastVideoTime: -1,
      lastDetect: 0,
      lastHandDetect: 0,
      handResult: null,
      handError: '',
      lastPoseAt: 0,
      baseline: null,
      baselineHasFaceHead: false,
      calibFrames: [],
      filters: createPoseFilterBank(),
    }
    snapshot = { status: 'active', error: '', pose: null }
    notifyEnabled()

    const loop = () => {
      if (!session || token !== sessionSeq) return
      const s = session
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
      if (v.currentTime === s.lastVideoTime || now - s.lastDetect < 28) return
      s.lastVideoTime = v.currentTime
      s.lastDetect = now
      const tSec = now / 1000

      let poseResult = null
      try {
        poseResult = s.poseLandmarker.detectForVideo(v, now)
      } catch (e) {}

      let faceResult = null
      if (s.faceLandmarker) {
        try {
          faceResult = s.faceLandmarker.detectForVideo(v, now)
        } catch (e) {}
      }

      if (s.handLandmarker && now - s.lastHandDetect >= 45) {
        s.lastHandDetect = now
        try {
          s.handResult = s.handLandmarker.detectForVideo(v, now)
          if (s.handError) {
            s.handError = ''
            setSnapshot({ error: '' })
          }
        } catch (err) {
          if (!s.handError) {
            s.handError = motionErrorMessage(err)
            setSnapshot({ status: 'active', error: `Hand tracking: ${s.handError}` })
          }
        }
      }

      const faceHead = extractHeadFromMatrix(faceResult?.facialTransformationMatrixes?.[0])
      const faceData = extractFaceExpressions(faceResult?.faceBlendshapes?.[0])
      const landmarks = poseResult?.landmarks?.[0]
      const worldLandmarks = poseResult?.worldLandmarks?.[0]
      const assignedHands = assignHands(s.handResult, landmarks)
      const handStates = {
        left: assignedHands.left
          ? computeHandState(assignedHands.left.wl, true)
          : null,
        right: assignedHands.right
          ? computeHandState(assignedHands.right.wl, false)
          : null,
      }

      let pose = null
      if (landmarks) {
        const raw = computeRawPose(landmarks, worldLandmarks, faceHead, assignedHands)
        if (raw) {
          if (raw.hasFaceHead && !s.baselineHasFaceHead && s.baseline) {
            s.baseline.headYaw = raw.headYaw
            s.baseline.headPitch = raw.headPitch
            s.baseline.headRoll = raw.headRoll
            s.baselineHasFaceHead = true
            s.filters.headYaw.reset()
            s.filters.headPitch.reset()
            s.filters.headRoll.reset()
          }
          if (!s.baseline) {
            s.baseline = raw
            s.baselineHasFaceHead = raw.hasFaceHead
            s.calibFrames = [raw]
          } else if (s.calibFrames && s.calibFrames.length < 12) {
            s.calibFrames.push(raw)
            s.baseline = averageRaw(s.calibFrames)
            s.baselineHasFaceHead = raw.hasFaceHead
          }
          pose = makeDelta(raw, s.baseline, faceData, handStates, s.filters, tSec)
          s.lastPoseAt = now
        }
      } else if (faceHead || faceData || handStates.left || handStates.right) {
        const head = faceHead || { yaw: 0, pitch: 0, roll: 0 }
        const fakeRaw = {
          headYaw: head.yaw,
          headPitch: head.pitch,
          headRoll: head.roll,
          hasFaceHead: Boolean(faceHead),
          bodyX: 0,
          bodyY: 0,
          lean: 0,
          spineYaw: 0,
          spinePitch: 0,
          span: 1,
          leftShoulderLift: 0,
          rightShoulderLift: 0,
          leftArm: { ...ZERO_ARM },
          rightArm: { ...ZERO_ARM },
        }
        if (!s.baseline) {
          s.baseline = fakeRaw
          s.baselineHasFaceHead = Boolean(faceHead)
          s.calibFrames = [fakeRaw]
        }
        pose = makeDelta(fakeRaw, s.baseline, faceData, handStates, s.filters, tSec)
        s.lastPoseAt = now
      }

      if (pose) {
        setSnapshot({
          status: 'active',
          error: s.handError ? `Hand tracking: ${s.handError}` : '',
          pose,
        })
      } else if (snapshot.pose && now - s.lastPoseAt > 500) {
        setSnapshot({ pose: null })
      }
    }
    // Keep tracking body motion in hidden tabs so avatars stay live on stream.
    session.loop = startFrameLoop(loop, { fps: 30 })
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
  session.baselineHasFaceHead = false
  session.calibFrames = []
  session.lastPoseAt = 0
  resetFilterBank(session.filters)
  if (snapshot.pose) setSnapshot({ pose: null })
}

export function avatarMotionStatusLabel(status) {
  if (status?.status === 'loading') return 'Starting body tracking…'
  if (status?.status === 'active') return status.error || 'Body tracking on'
  if (status?.status === 'error') return status.error || 'Body tracking failed'
  return ''
}

export function __setAvatarMotionPoseForTest(pose) {
  testPose = pose || null
  if (testPose) {
    snapshot = { status: 'active', error: '', pose: testPose }
    notifyEnabled()
  } else if (!session) {
    snapshot = { status: 'off', error: '', pose: null }
  }
}

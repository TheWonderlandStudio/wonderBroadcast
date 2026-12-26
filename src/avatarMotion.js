import { FaceLandmarker, FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
const POSE_MODEL_FULL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task'
const POSE_MODEL_LITE_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task'
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'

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
          }
        }

      function resetFilterBank(bank) {
        if (!bank) return
        for (const filter of Object.values(bank)) filter.reset()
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

      const vis = (lm) => {
        if (!lm) return 0
        const v = typeof lm.visibility === 'number' ? lm.visibility : 1
        const p = typeof lm.presence === 'number' ? lm.presence : 1
        return Math.min(v, p)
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

        // Map raw ARKit blendshapes into natural VRM-friendly ranges.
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

      function computeArm3D(shoulder, elbow, wrist, shoulder2d, elbow2d, wrist2d, outSign) {
        if (!shoulder || !elbow) return { ...ZERO_ARM }
        const upperConf = smoothstep(0.32, 0.65, Math.min(vis(shoulder2d || shoulder), vis(elbow2d || elbow)))
        if (upperConf <= 0.01) return { ...ZERO_ARM }

        const ux = elbow.x - shoulder.x
        const uy = elbow.y - shoulder.y
        const uz = elbow.z - shoulder.z
        const uLen = Math.hypot(ux, uy, uz)
        if (!(uLen > 0.04)) return { ...ZERO_ARM }

        const unx = ux / uLen
        const uny = uy / uLen
        const unz = uz / uLen
        // In MediaPipe coordinates, +x is viewer-right, +y is down, -z is toward camera.
        const out = unx * outSign
        const down = uny
        const forward = -unz

        let bend = 0
        let elbowFlex = 0
        if (wrist) {
          const wristConf = smoothstep(0.3, 0.65, vis(wrist2d || wrist))
          if (wristConf > 0.01) {
            const fx = wrist.x - elbow.x
            const fy = wrist.y - elbow.y
            const fz = wrist.z - elbow.z
            const fLen = Math.hypot(fx, fy, fz)
            if (fLen > 0.04) {
              const fOut = (fx / fLen) * outSign
              const fDown = fy / fLen
              const forearmAngle = Math.atan2(fOut, fDown)
              const upperAngle = Math.atan2(out, down)
              bend = wrapAngle(forearmAngle - upperAngle) * wristConf
              const dot = clamp((ux * fx + uy * fy + uz * fz) / (uLen * fLen), -1, 1)
              elbowFlex = Math.acos(dot) * wristConf
            }
          }
        }
        return { out, down, forward, bend, elbowFlex, confidence: upperConf }
      }

      // Converts MediaPipe pose landmarks (2D image + 3D world) and optional face
      // matrix into body controls. Values are scale-invariant so tracking stays
      // consistent near or far from the webcam.
      function computeRawPose(landmarks, worldLandmarks, faceHead) {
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
          bodyX: centerX - 0.5,
          bodyY: centerY - 0.5,
          lean,
          spineYaw,
          spinePitch,
          span,
          leftShoulderLift: (centerY - lSh2.y) / span,
          rightShoulderLift: (centerY - rSh2.y) / span,
          leftArm: computeArm3D(pw(11), pw(13), pw(15), p2(11), p2(13), p2(15), 1),
          rightArm: computeArm3D(pw(12), pw(14), pw(16), p2(12), p2(14), p2(16), -1),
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

        function makeDelta(raw, base, faceData, filterBank, tSec) {
          if (!raw || !base) return null
            const f = filterBank
  const dSpan = base.span > 0 ? clamp(raw.span / base.span, 0.72, 1.38) : 1
  // Subtle forward-lean cue when seated without hips visible.
  const pitchRaw =
              raw.spinePitch !== 0
                ? wrapAngle(raw.spinePitch - base.spinePitch)
                : clamp((dSpan - 1) * 0.65, -0.25, 0.32)

  const la = armDelta(raw.leftArm, base.leftArm)
  const ra = armDelta(raw.rightArm, base.rightArm)

  const out = {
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
            }
  return out
          }

          // ----- Models (shared, created lazily) -----

          let filesetPromise = null
          let poseLandmarkerPromise = null
          let faceLandmarkerPromise = null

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
                            9000,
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
                          return await withTimeout(
                            createFaceLandmarker(fileset, 'GPU'),
                            9000,
                            'face-gpu-timeout',
                          )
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
                      } catch (e) { }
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
                    } catch (e) { }
                    try {
                      s.video.pause()
                      s.video.srcObject = null
                    } catch (e) { }
                    try {
                      s.stream?.getTracks().forEach((track) => track.stop())
                    } catch (e) { }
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
    const [media, poseLandmarker, faceLandmarker] = await Promise.all([
                          navigator.mediaDevices.getUserMedia({ audio: false, video: videoConstraints }),
                          getPoseLandmarker(),
                          // Face tracking enriches head rotation, blinks, gaze, and lip-sync, but
                          // pose tracking keeps working even if the face model fails to load.
                          getFaceLandmarker(),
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
                      } catch (e) { }
                      try {
                        if (video.readyState < 2) {
                          await Promise.race([
                            new Promise((resolve) =>
                              video.addEventListener('loadeddata', resolve, { once: true }),
                            ),
                            new Promise((resolve) => setTimeout(resolve, 1500)),
                          ])
                        }
                      } catch (e) { }
                      if (token !== sessionSeq) {
                        try {
                          video.srcObject = null
                        } catch (e) { }
                        stream.getTracks().forEach((track) => track.stop())
                        return
                      }

                      session = {
                        deviceId,
                        stream,
                        video,
                        poseLandmarker,
                        faceLandmarker,
                        raf: 0,
                        lastVideoTime: -1,
                        lastDetect: 0,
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
                        if (v.currentTime === s.lastVideoTime || now - s.lastDetect < 28) return
                        s.lastVideoTime = v.currentTime
                        s.lastDetect = now
                        const tSec = now / 1000

                        let poseResult = null
                        try {
                          poseResult = s.poseLandmarker.detectForVideo(v, now)
                        } catch (e) { }

                        let faceResult = null
                        if (s.faceLandmarker) {
                          try {
                            faceResult = s.faceLandmarker.detectForVideo(v, now)
                          } catch (e) { }
                        }

                        const faceHead = extractHeadFromMatrix(faceResult?.facialTransformationMatrixes?.[0])
                        const faceData = extractFaceExpressions(faceResult?.faceBlendshapes?.[0])
                        const landmarks = poseResult?.landmarks?.[0]
                        const worldLandmarks = poseResult?.worldLandmarks?.[0]

                        let pose = null
                        if (landmarks) {
                          const raw = computeRawPose(landmarks, worldLandmarks, faceHead)
                          if (raw) {
                            // If face tracking just came online after a pose-only calibration,
                            // re-seed the head baseline so the avatar stays centered naturally.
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
                            pose = makeDelta(raw, s.baseline, faceData, s.filters, tSec)
                            s.lastPoseAt = now
                          }
                        } else if (faceHead || faceData) {
                          // Face-only close-up fallback when shoulders are out of frame.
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
                          pose = makeDelta(fakeRaw, s.baseline, faceData, s.filters, tSec)
                          s.lastPoseAt = now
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
                        } catch (e) { }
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
                      } catch (e) { }
                    } else {
                      try {
                        listener({ status: 'off', error: '', pose: null })
                      } catch (e) { }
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
                    if (status?.status === 'active') return 'Body tracking on'
                    if (status?.status === 'error') return status.error || 'Body tracking failed'
                    return ''
                  }

                  // Test hook: feed a synthetic body/face delta without a real person in front of
                  // the camera. Not used by the app UI.
                  export function __setAvatarMotionPoseForTest(pose) {
                    testPose = pose || null
                    if (testPose) {
                      snapshot = { status: 'active', error: '', pose: testPose }
                      notifyEnabled()
                    } else if (!session) {
                      snapshot = { status: 'off', error: '', pose: null }
                    }
                  }

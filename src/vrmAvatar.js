import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'
import { normalizeAvatarMotion, subscribeAvatarMotion } from './avatarMotion.js'
import { startFrameLoop } from './backgroundTicker.js'
import thumbA from './assets/avatars/vroid-preset-a.png'
import thumbB from './assets/avatars/vroid-preset-b.png'
import thumbC from './assets/avatars/vroid-preset-c.png'

// VRoid preset sample models (VRoidPreset_A-Z page). A-C are the presets that
// pixiv publishes as downloadable VRM files on VRoid Hub. These URLs serve the
// same sample models from a public mirror so the browser can fetch them via CORS.
export const VRM_MIRROR_COMMIT = 'e16eb187100149a315ad92c3c9968f1d5baa6c7d'

const mirrorUrl = (file) =>
  `https://cdn.jsdelivr.net/gh/madjin/vrm-samples@${VRM_MIRROR_COMMIT}/vroid/stable/${file}`
const mirrorFallback = (file) =>
  `https://raw.githubusercontent.com/madjin/vrm-samples/${VRM_MIRROR_COMMIT}/vroid/stable/${file}`

export const AVATAR_PRESETS = [
  {
    id: 'vroid-preset-a',
    name: 'VRoid Preset A',
    subtitle: 'AvatarSample_A',
    modelFile: 'AvatarSample_A.vrm',
    url: mirrorUrl('AvatarSample_A.vrm'),
    fallbackUrl: mirrorFallback('AvatarSample_A.vrm'),
    thumb: thumbA,
    aliases: ['a', 'preseta'],
  },
  {
    id: 'vroid-preset-b',
    name: 'VRoid Preset B',
    subtitle: 'AvatarSample_B',
    modelFile: 'AvatarSample_B.vrm',
    url: mirrorUrl('AvatarSample_B.vrm'),
    fallbackUrl: mirrorFallback('AvatarSample_B.vrm'),
    thumb: thumbB,
    aliases: ['b', 'presetb'],
  },
  {
    id: 'vroid-preset-c',
    name: 'VRoid Preset C',
    subtitle: 'AvatarSample_C',
    modelFile: 'AvatarSample_C.vrm',
    url: mirrorUrl('AvatarSample_C.vrm'),
    fallbackUrl: mirrorFallback('AvatarSample_C.vrm'),
    thumb: thumbC,
    aliases: ['c', 'presetc'],
  },
]

const norm = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '')

export function normalizeAvatarAlias(value) {
  return norm(value)
}

export function findAvatarPreset(value) {
  const q = norm(value)
  if (!q) return null
  return (
    AVATAR_PRESETS.find((p) => {
      const keys = [p.id, p.name, p.subtitle, p.modelFile, p.modelFile.replace(/\.vrm$/, ''), ...(p.aliases || [])]
      return keys.some((k) => norm(k) === q)
    }) || null
  )
}

export function getAvatarPreset(idOrUrl) {
  const q = String(idOrUrl || '').trim()
  if (!q) return null
  const byId = AVATAR_PRESETS.find((p) => p.id === q)
  if (byId) return byId
  return AVATAR_PRESETS.find((p) => p.url === q || p.fallbackUrl === q) || null
}

export const avatarPresetForSource = (source) => {
  if (!source) return null
  return getAvatarPreset(source.avatarId) || getAvatarPreset(source.avatarUrl) || null
}

// Camera framing presets. `focus` and `visible` are fractions of the model's
// height, measured from the bottom of the model bounds.
export const AVATAR_FRAMINGS = [
  { id: 'full', label: 'Full body', focus: 0.5, visible: 1.04 },
  { id: 'upper', label: 'Upper body', focus: 0.74, visible: 0.6 },
  { id: 'bust', label: 'Bust', focus: 0.845, visible: 0.47 },
  { id: 'head', label: 'Head', focus: 0.91, visible: 0.3 },
]

export const DEFAULT_AVATAR_VIEW = {
  framing: 'bust',
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  turn: 0,
}

export function normalizeAvatarView(view) {
  const v = view && typeof view === 'object' ? view : {}
  const clamp = (n, min, max, fallback) => {
    const x = Number(n)
    return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : fallback
  }
  const rawFraming = String(v.framing || '').toLowerCase().replace(/[\s_-]+/g, '')
  const framingAliases = {
    full: 'full',
    fullbody: 'full',
    body: 'full',
    upper: 'upper',
    upperbody: 'upper',
    half: 'upper',
    bust: 'bust',
    chest: 'bust',
    head: 'head',
    face: 'head',
    headshot: 'head',
  }
  const framing = framingAliases[rawFraming] || DEFAULT_AVATAR_VIEW.framing
  return {
    framing,
    zoom: Math.round(clamp(v.zoom, 0.5, 3, 1) * 100) / 100,
    offsetX: Math.round(clamp(v.offsetX, -100, 100, 0)),
    offsetY: Math.round(clamp(v.offsetY, -100, 100, 0)),
    turn: Math.round(clamp(v.turn, -180, 180, 0)),
  }
}

const bufferCache = new Map()

async function downloadVrm(url) {
  const res = await fetch(url, { mode: 'cors' })
  if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`)
  return res.arrayBuffer()
}

function fetchVrmBuffer(url, fallbackUrl) {
  const key = `${url}::${fallbackUrl || ''}`
  if (!bufferCache.has(key)) {
    const pending = (async () => {
      try {
        return await downloadVrm(url)
      } catch (err) {
        if (!fallbackUrl) throw err
        return downloadVrm(fallbackUrl)
      }
    })()
    pending.catch(() => bufferCache.delete(key))
    bufferCache.set(key, pending)
  }
  return bufferCache.get(key)
}

function parseVrm(buffer) {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader()
    loader.register((parser) => new VRMLoaderPlugin(parser))
    try {
      loader.parse(
        buffer,
        '',
        (gltf) => {
          const vrm = gltf.userData?.vrm
          if (!vrm) {
            reject(new Error('This file does not contain a VRM avatar.'))
            return
          }
          resolve(vrm)
        },
        (err) => reject(err instanceof Error ? err : new Error('Could not parse the VRM file.')),
      )
    } catch (err) {
      reject(err)
    }
  })
}

const HEAD_BONE_NAMES = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head']
const makeHandBones = (side) => [
  `${side}Hand`,
  `${side}ThumbMetacarpal`,
  `${side}ThumbProximal`,
  `${side}ThumbDistal`,
  `${side}IndexProximal`,
  `${side}IndexIntermediate`,
  `${side}IndexDistal`,
  `${side}MiddleProximal`,
  `${side}MiddleIntermediate`,
  `${side}MiddleDistal`,
  `${side}RingProximal`,
  `${side}RingIntermediate`,
  `${side}RingDistal`,
  `${side}LittleProximal`,
  `${side}LittleIntermediate`,
  `${side}LittleDistal`,
]
const LEFT_ARM_BONES = ['leftShoulder', 'leftUpperArm', 'leftLowerArm', ...makeHandBones('left')]
const RIGHT_ARM_BONES = ['rightShoulder', 'rightUpperArm', 'rightLowerArm', ...makeHandBones('right')]
const FINGER_GROUPS = [
  ['Thumb', ['Metacarpal', 'Proximal', 'Distal'], [0.55, 0.78, 0.85]],
  ['Index', ['Proximal', 'Intermediate', 'Distal'], [1.18, 1.35, 1.05]],
  ['Middle', ['Proximal', 'Intermediate', 'Distal'], [1.22, 1.38, 1.08]],
  ['Ring', ['Proximal', 'Intermediate', 'Distal'], [1.22, 1.38, 1.05]],
  ['Little', ['Proximal', 'Intermediate', 'Distal'], [1.18, 1.32, 1.02]],
]

// Smooth easing helper for idle motion
const smooth = (t) => t * t * (3 - 2 * t)

/**
 * Mounts a live 3D VRM avatar onto a canvas.
 * The canvas is transparent and keeps its drawing buffer so the broadcast
 * stream renderer can copy it with drawImage while the preview is on screen.
 */
export function mountVrmAvatar({
  canvas,
  container,
  url,
  fallbackUrl,
  view,
  motion,
  interactive = true,
  speaking: initialSpeaking = false,
  getVoiceLevel = null,
  onFirstFrame,
  onMotionStatus,
}) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(24, 0.8, 0.05, 40)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(1)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping

  const keyLight = new THREE.DirectionalLight(0xffffff, Math.PI * 0.55)
  keyLight.position.set(0.8, 2.4, 3.2)
  scene.add(keyLight)
  const fillLight = new THREE.DirectionalLight(0xffe9f2, Math.PI * 0.18)
  fillLight.position.set(-2, 1.2, 2.4)
  scene.add(fillLight)
  const rimLight = new THREE.DirectionalLight(0xdcecff, Math.PI * 0.28)
  rimLight.position.set(-0.6, 2.0, -2.5)
  scene.add(rimLight)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a4a5a, Math.PI * 0.3))

  const lookTarget = new THREE.Object3D()
  scene.add(lookTarget)

  // Wrapper so body turn applies around the model origin without disturbing
  // the VRM0 orientation fix that rotateVRM0 writes onto the model scene.
  const avatarRoot = new THREE.Group()
  scene.add(avatarRoot)

  let disposed = false
  let vrm = null
  let bones = null
  let frame = null
  let currentView = normalizeAvatarView(view)
  let speaking = Boolean(initialSpeaking)
  let lastTime = performance.now()
  let elapsed = 0
  let firstFrameSent = false
  let pointerX = 0
  let pointerY = 0
  let lookX = 0
  let lookY = 0
  let aspect = 0.8
  let motionPose = null
  let motionUnsub = null
  let motionStatusKey = ''
  let motionConfigKey = ''
  let motionBlend = 0
  let faceBlend = 0
  let armBlendL = 0
  let armBlendR = 0
  let speechBlend = 0
  let voiceLevel = 0
  const exprState = {
    blinkLeft: 0,
    blinkRight: 0,
    aa: 0,
    oh: 0,
    happy: 0,
    surprised: 0,
  }
  const tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ')
  const tmpOffset = new THREE.Quaternion()
  const tmpTarget = new THREE.Quaternion()
  let hasSplitBlink = false
  let rootScale = 1

  const emitMotionStatus = (snap) => {
    const next = { status: snap?.status || 'off', error: snap?.error || '' }
    const key = `${next.status}:${next.error}`
    if (key === motionStatusKey) return
    motionStatusKey = key
    try {
      onMotionStatus?.(next)
    } catch (e) { }
  }

  const applyMotion = (nextMotion) => {
    const config = normalizeAvatarMotion(nextMotion)
    const key = `${config.enabled ? 1 : 0}:${config.deviceId}`
    if (key === motionConfigKey) return
    motionConfigKey = key
    try {
      motionUnsub?.()
    } catch (e) { }
    motionUnsub = null
    motionPose = null
    if (!config.enabled) {
      emitMotionStatus({ status: 'off', error: '' })
      return
    }
    motionUnsub = subscribeAvatarMotion(config, (snap) => {
      motionPose = snap.pose || null
      emitMotionStatus(snap)
    })
  }
  applyMotion(motion)

  const resize = () => {
    if (disposed) return
    const rect = container?.getBoundingClientRect?.() || {}
    const rectW = rect.width || canvas.clientWidth || 0
    const rectH = rect.height || canvas.clientHeight || 0
    if (rectW > 0 && rectH > 0) aspect = Math.max(0.15, Math.min(6, rectW / rectH))
    let pixelW
    let pixelH
    if (aspect >= 1) {
      pixelW = 960
      pixelH = Math.max(64, Math.round(pixelW / aspect))
    } else {
      pixelH = 640
      pixelW = Math.max(64, Math.round(pixelH * aspect))
    }
    renderer.setSize(pixelW, pixelH, false)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    applyView(currentView)
  }
  resize()

  const onPointerMove = (e) => {
    const w = window.innerWidth || 1
    const h = window.innerHeight || 1
    pointerX = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1))
    pointerY = Math.max(-1, Math.min(1, (e.clientY / h) * 2 - 1))
  }
  if (interactive) window.addEventListener('pointermove', onPointerMove, { passive: true })

  let resizeObserver = null
  if (typeof ResizeObserver !== 'undefined' && container) {
    resizeObserver = new ResizeObserver(() => resize())
    resizeObserver.observe(container)
  } else {
    window.addEventListener('resize', resize)
  }

  const setupPose = (loaded) => {
    // Measure the model bounds so camera framing is independent of model size.
    loaded.scene.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(loaded.scene)
    const size = new THREE.Vector3()
    box.getSize(size)
    frame = {
      modelHeight: size.y > 0.2 ? size.y : 1.55,
      minY: Number.isFinite(box.min.y) ? box.min.y : 0,
    }

    const humanoid = loaded.humanoid
    if (!humanoid?.getNormalizedBoneNode) return null
    const nodes = {}
    for (const name of [...HEAD_BONE_NAMES, ...LEFT_ARM_BONES, ...RIGHT_ARM_BONES]) {
      const node = humanoid.getNormalizedBoneNode(name)
      if (node) nodes[name] = node
    }
    const base = {}
    for (const [name, node] of Object.entries(nodes)) {
      base[name] = node.quaternion.clone()
    }
    // Relax the T-pose arms into a neutral idle stance.
    const setRest = (name, x, y, z) => {
      const node = nodes[name]
      if (!node) return
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z))
      node.quaternion.copy(base[name]).multiply(q)
    }
    setRest('leftShoulder', 0, 0, 0.05)
    setRest('leftUpperArm', 0.03, 0, 1.22)
    setRest('leftLowerArm', 0, 0, 0.1)
    setRest('rightShoulder', 0, 0, -0.05)
    setRest('rightUpperArm', 0.03, 0, -1.22)
    setRest('rightLowerArm', 0, 0, -0.1)
    // Capture the rest pose of the relaxed arms too, so idle motion builds on it.
    const restQuat = {}
    for (const [name, node] of Object.entries(nodes)) restQuat[name] = node.quaternion.clone()
    return { nodes, rest: restQuat }
  }

  // Applies a framing/position view without reloading the model.
  function applyView(nextView) {
    currentView = normalizeAvatarView(nextView)
    avatarRoot.rotation.set(0, THREE.MathUtils.degToRad(currentView.turn), 0)
    if (!frame) return
    const framing = AVATAR_FRAMINGS.find((f) => f.id === currentView.framing) || AVATAR_FRAMINGS[0]
    const { modelHeight, minY } = frame
    const visibleH = (modelHeight * framing.visible) / currentView.zoom
    const focusY = minY + modelHeight * framing.focus
    const halfFov = (camera.fov * Math.PI) / 360
    const distance = visibleH / 2 / Math.tan(halfFov)
    const camX = -(currentView.offsetX / 100) * visibleH
    const camY = focusY - (currentView.offsetY / 100) * visibleH
    camera.position.set(camX, camY, distance)
    camera.lookAt(camX, camY, 0)
    camera.near = Math.max(0.05, distance * 0.05)
    camera.far = Math.max(10, distance * 8)
    camera.updateProjectionMatrix()
    if (bones) {
      bones.focusY = camY
      bones.camX = camX
      bones.camY = camY
      bones.distance = distance
      bones.visibleH = visibleH
      bones.aspect = aspect
    }
  }

  const applyIdle = (dt) => {
    if (!vrm || !bones) return
    elapsed += dt
    const t = elapsed
    const { nodes, rest } = bones
      const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
      const damp = (rate) => 1 - Math.exp(-rate * dt)

      const applySlerp = (name, rx, ry, rz, rate) => {
        const node = nodes[name]
        if (!node || !rest[name]) return
        tmpEuler.set(rx, ry, rz, 'YXZ')
        tmpOffset.setFromEuler(tmpEuler)
        tmpTarget.copy(rest[name]).multiply(tmpOffset)
        node.quaternion.slerp(tmpTarget, damp(rate))
      }

      motionBlend += ((motionPose ? 1 : 0) - motionBlend) * damp(7.5)
      const m = motionBlend > 0.01 ? motionPose : null
      const hasFace = Boolean(m?.hasFace && m?.expressions)
      faceBlend += ((hasFace ? 1 : 0) - faceBlend) * damp(9)
      // Keep subtle breathing alive even while tracked so the avatar never looks stiff.
      const is = 1 - 0.68 * motionBlend
      const breathScale = 1 - 0.45 * motionBlend

      const breathe = Math.sin(t * 1.45) * breathScale
      const sway = Math.sin(t * 0.62) * is
      const sway2 = Math.sin(t * 0.62 + 0.9) * is

      let spineX = breathe * 0.012
      let spineY = sway * 0.028
      let spineZ = Math.sin(t * 0.5 + 0.4) * 0.01 * is
      let chestX = breathe * 0.016
      let chestY = sway * 0.024
      let chestZ = 0
      let neckX = Math.sin(t * 0.8) * 0.016 * is
      let neckY = sway * 0.042
      let neckZ = Math.sin(t * 0.55 + 0.6) * 0.02 * is
      let headX = Math.sin(t * 0.72 + 0.5) * 0.02 * is
      let headY = sway2 * 0.07
      let headZ = Math.sin(t * 0.5) * 0.028 * is
      let leftShZ = 0
      let rightShZ = 0
      let leftArmX = 0
      let leftArmY = Math.sin(t * 0.6) * 0.022 * is
      let leftArmZ = Math.sin(t * 0.9) * 0.018 * is
      let rightArmX = 0
      let rightArmY = -Math.sin(t * 0.6) * 0.022 * is
      let rightArmZ = -Math.sin(t * 0.9 + 0.7) * 0.018 * is
      let leftForeY = Math.sin(t * 0.75 + 0.4) * 0.03 * is
      let leftForeZ = 0
      let rightForeY = -Math.sin(t * 0.75 + 1.0) * 0.03 * is
      let rightForeZ = 0

      let rootTargetX = 0
      let rootTargetY = 0
      let rootTargetScale = 1
      if (m) {
        const yaw = clamp((m.headYaw || 0) * 1.05, -0.78, 0.78)
        const pitch = clamp((m.headPitch || 0) * 0.98, -0.52, 0.52)
        const roll = clamp((m.headRoll || 0) * 0.92, -0.58, 0.58)
        const lean = clamp(m.lean || 0, -0.42, 0.42)
        const spineYaw = clamp(m.spineYaw || 0, -0.52, 0.52)
        const spinePitch = clamp(m.spinePitch || 0, -0.35, 0.38)

        // Distribute torso movement naturally between spine and upper chest.
        spineZ += lean * 0.45
        chestZ += lean * 0.38
        spineY += spineYaw * 0.42
        chestY += spineYaw * 0.58
        spineX += spinePitch * 0.45
        chestX += spinePitch * 0.55

        // Neck follows slightly behind head for a natural organic arc.
        neckY += yaw * 0.36
        neckX += pitch * 0.32
        neckZ += roll * 0.3
        headY += yaw * 0.64
        headX += pitch * 0.68
        headZ += roll * 0.62

        const la = m.leftArm || {}
        const ra = m.rightArm || {}
        const lConf = typeof la.confidence === 'number' ? la.confidence : 1
        const rConf = typeof ra.confidence === 'number' ? ra.confidence : 1
        armBlendL += (lConf - armBlendL) * damp(9)
        armBlendR += (rConf - armBlendR) * damp(9)

        const lRaise = clamp(-(la.down || 0) * 1.25 + (la.out || 0) * 0.25, -0.25, 1.55) * armBlendL
        const rRaise = clamp(-(ra.down || 0) * 1.25 + (ra.out || 0) * 0.25, -0.25, 1.55) * armBlendR
        leftArmZ += -lRaise * 1.15
        rightArmZ += rRaise * 1.15

        // Forward/backward reach swings the lowered upper arm around local Y.
        const lFwd = clamp((la.forward || 0) * 0.95, -0.55, 0.95) * armBlendL
        const rFwd = clamp((ra.forward || 0) * 0.95, -0.55, 0.95) * armBlendR
        leftArmY += -lFwd
        rightArmY += rFwd
        leftArmX += clamp((la.out || 0) * 0.18, -0.18, 0.18) * armBlendL
        rightArmX += clamp((ra.out || 0) * 0.18, -0.18, 0.18) * armBlendR

        // Subtle clavicle shrug when lifting arms or raising shoulders.
        const lLift = clamp((m.leftShoulderLift || 0) * 0.45 + Math.max(0, lRaise - 0.35) * 0.22, -0.06, 0.2)
        const rLift = clamp((m.rightShoulderLift || 0) * 0.45 + Math.max(0, rRaise - 0.35) * 0.22, -0.06, 0.2)
        leftShZ += -lLift
        rightShZ += rLift

        // In-plane wave bend (Z) + gentle forward curl when elbow flexes toward face (Y).
        const lBend = clamp((la.bend || 0) * 1.15, -0.28, 1.5) * armBlendL
        const rBend = clamp((ra.bend || 0) * 1.15, -0.28, 1.5) * armBlendR
        leftForeZ += -lBend
        rightForeZ += rBend
        const lCurl = clamp((la.elbowFlex || 0) * 0.5 * (1 - Math.min(0.65, Math.abs(lBend) * 0.65)), 0, 1.0) * armBlendL
        const rCurl = clamp((ra.elbowFlex || 0) * 0.5 * (1 - Math.min(0.65, Math.abs(rBend) * 0.65)), 0, 1.0) * armBlendR
        leftForeY += -lCurl
        rightForeY += rCurl

        const visibleH = bones.visibleH || 1
        const frameW = visibleH * (bones.aspect || 1)
        rootTargetX = clamp((m.bodyX || 0) * frameW * 0.92, -frameW * 0.28, frameW * 0.28)
        rootTargetY = clamp(-(m.bodyY || 0) * visibleH * 1.35, -visibleH * 0.22, visibleH * 0.22)
        if (typeof m.spanRatio === 'number' && Number.isFinite(m.spanRatio)) {
          rootTargetScale = clamp(1 + (m.spanRatio - 1) * 0.38, 0.94, 1.09)
        }
      } else {
        armBlendL += (0 - armBlendL) * damp(6)
        armBlendR += (0 - armBlendR) * damp(6)
      }

      // Speech animation: the mouth follows the real reply audio level, and the
      // head, body and hands move a little so the avatar looks alive while talking.
      speechBlend += ((speaking ? 1 : 0) - speechBlend) * damp(8)
      let rawLevel = 0
      if (speaking) {
        const meter =
          typeof getVoiceLevel === 'function' ? Number(getVoiceLevel()) : Number.NaN
        if (Number.isFinite(meter)) {
          rawLevel = meter
        } else {
          // Fallback syllable pattern when no audio meter is available.
          rawLevel =
            0.42 +
            0.28 * Math.sin(t * 9.7) +
            0.2 * Math.sin(t * 15.3 + 0.8) +
            0.12 * Math.sin(t * 24.1 + 0.3)
        }
      }
      const targetLevel = clamp(rawLevel, 0, 1)
      voiceLevel += (targetLevel - voiceLevel) * damp(targetLevel > voiceLevel ? 28 : 14)

      if (speechBlend > 0.001) {
        const sBlend = speechBlend * (1 - 0.6 * motionBlend)
        const energy = clamp(voiceLevel, 0, 1)
        const nod = Math.sin(t * 3.1) * 0.022 + Math.sin(t * 5.7 + 0.6) * 0.012
        headX += nod * (0.5 + energy * 0.9) * sBlend
        headY += Math.sin(t * 1.3 + 1.1) * 0.035 * sBlend
        headZ += Math.sin(t * 1.9 + 0.4) * 0.04 * sBlend
        neckX += nod * 0.35 * sBlend
        chestX += Math.sin(t * 2.2) * (0.008 + energy * 0.012) * sBlend
        // Small conversational hand gestures that rise with speech energy.
        const gestureL = Math.max(0, Math.sin(t * 2.4 + 0.2)) * (0.05 + energy * 0.14)
        const gestureR = Math.max(0, Math.sin(t * 1.8 + 1.7)) * (0.05 + energy * 0.16)
        leftForeZ += -gestureL * sBlend
        rightForeZ += gestureR * sBlend
        leftForeY += -gestureL * 0.55 * sBlend
        rightForeY += gestureR * 0.45 * sBlend
        leftArmZ += -gestureL * 0.3 * sBlend
        rightArmZ += gestureR * 0.3 * sBlend
      }

      const chestNode = nodes.upperChest ? 'upperChest' : 'chest'
      applySlerp('spine', spineX, spineY, spineZ, 7)
      applySlerp(chestNode, chestX, chestY, chestZ, 8.5)
      applySlerp('neck', neckX, neckY, neckZ, 12)
      applySlerp('head', headX, headY, headZ, 14)
      applySlerp('leftShoulder', 0, 0, leftShZ, 9)
      applySlerp('rightShoulder', 0, 0, rightShZ, 9)
      applySlerp('leftUpperArm', leftArmX, leftArmY, leftArmZ, 11.5)
      applySlerp('rightUpperArm', rightArmX, rightArmY, rightArmZ, 11.5)
      applySlerp('leftLowerArm', 0, leftForeY, leftForeZ, 13.5)
      applySlerp('rightLowerArm', 0, rightForeY, rightForeZ, 13.5)

      // Wrists and fingers (driven by HandLandmarker when visible, relaxed open otherwise).
      const applyHand = (side, handData) => {
        const isLeft = side === 'left'
        const sign = isLeft ? 1 : -1
        const present = handData && typeof handData.present === 'number' ? clamp(handData.present, 0, 1) : 0
        const wPitch = handData ? clamp((handData.wristPitch || 0) * present, -0.75, 0.75) : 0
        const wRoll = handData ? clamp((handData.wristRoll || 0) * present, -0.85, 0.85) : 0
        applySlerp(`${side}Hand`, wRoll * sign * 0.65, 0, wPitch * sign * 0.75, 16)

        const fingers = handData?.fingers
        for (const [label, segs, maxAngles] of FINGER_GROUPS) {
          const key = label.toLowerCase()
          const vals = fingers?.[key]
          const isThumb = key === 'thumb'
          for (let i = 0; i < segs.length; i += 1) {
            const curl = vals ? clamp((vals[i] || 0) * present, 0, 1) : 0
            const ang = curl * maxAngles[i]
            if (isThumb) {
              // Thumb folds diagonally inward across the palm (Y + Z).
              applySlerp(`${side}${label}${segs[i]}`, 0, -sign * ang * 0.75, sign * ang * 0.65, 18)
            } else {
              applySlerp(`${side}${label}${segs[i]}`, 0, 0, sign * ang, 18)
            }
          }
        }
      }
      applyHand('left', m?.leftHand)
      applyHand('right', m?.rightHand)

      const rootK = damp(6.8)
      avatarRoot.position.x += (rootTargetX - avatarRoot.position.x) * rootK
      avatarRoot.position.y += (rootTargetY - avatarRoot.position.y) * rootK
      rootScale += (rootTargetScale - rootScale) * damp(5.2)
      avatarRoot.scale.setScalar(rootScale)

      // Facial expressions: live face blendshapes when FaceLandmarker is active,
      // otherwise graceful procedural blinking.
      const blinkCycle = 4.4
      const phase = t % blinkCycle
      const autoBlink = phase < 0.14 ? Math.sin((phase / 0.14) * Math.PI) : 0
      const ex = hasFace ? m.expressions : null
      const targetBlinkL = ex ? clamp(ex.blinkLeft, 0, 1) : autoBlink
      const targetBlinkR = ex ? clamp(ex.blinkRight, 0, 1) : autoBlink
      const speechAa =
        voiceLevel * (0.62 + 0.28 * (0.5 + 0.5 * Math.sin(t * 5.3 + 0.7)))
      const speechOh =
        voiceLevel * (0.14 + 0.22 * (0.5 + 0.5 * Math.sin(t * 4.1 + 2.1))) * voiceLevel
      const speakingNow = speechBlend > 0.02
      const targetAa = speakingNow
        ? clamp(speechAa, 0, 1)
        : ex
          ? clamp(ex.jawOpen * (1 - ex.mouthPucker * 0.45), 0, 1)
          : 0
      const targetOh = speakingNow
        ? clamp(speechOh, 0, 1)
        : ex
          ? clamp(Math.max(ex.mouthFunnel, ex.mouthPucker * 0.85), 0, 1)
          : 0
      const targetHappy = clamp((ex ? ex.mouthSmile * 0.85 : 0) + speechBlend * 0.1, 0, 1)
      const targetSurprised = ex ? clamp(ex.browUp * 0.65, 0, 1) : 0

      const blinkK = damp(26)
      const mouthK = damp(speakingNow ? 26 : 18)
      const moodK = damp(10)
      exprState.blinkLeft += (targetBlinkL - exprState.blinkLeft) * blinkK
      exprState.blinkRight += (targetBlinkR - exprState.blinkRight) * blinkK
      exprState.aa += (targetAa - exprState.aa) * mouthK
      exprState.oh += (targetOh - exprState.oh) * mouthK
      exprState.happy += (targetHappy - exprState.happy) * moodK
      exprState.surprised += (targetSurprised - exprState.surprised) * moodK

      const em = vrm.expressionManager
      if (em) {
        const setExpr = (name, val) => {
          try {
            em.setValue(name, val)
          } catch (e) { }
        }
        if (hasSplitBlink) {
          setExpr('blinkLeft', exprState.blinkLeft)
          setExpr('blinkRight', exprState.blinkRight)
        } else {
          setExpr('blink', (exprState.blinkLeft + exprState.blinkRight) * 0.5)
        }
        setExpr('aa', exprState.aa)
        setExpr('oh', exprState.oh)
        setExpr('happy', exprState.happy)
        setExpr('surprised', exprState.surprised)
      }

      // Look toward real eye gaze when face tracking is active, or gentle cursor follow.
      lookX += (pointerX - lookX) * damp(3.5)
      lookY += (pointerY - lookY) * damp(3.5)
      const gazeX = hasFace && m.eyeGaze ? m.eyeGaze.x : 0
      const gazeY = hasFace && m.eyeGaze ? m.eyeGaze.y : 0
      const lookScale = 1 - motionBlend * 0.8
      const targetLookX = gazeX * faceBlend + lookX * lookScale * (1 - faceBlend)
      const targetLookY = -gazeY * faceBlend + lookY * lookScale * (1 - faceBlend)
      lookTarget.position.set(
        (bones.camX ?? 0) + targetLookX * bones.distance * 0.72,
        (bones.camY ?? bones.focusY) - targetLookY * bones.distance * 0.36,
        Math.max(0.4, bones.distance * 0.55),
      )
    }

    const animate = (now) => {
      if (disposed) return
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now
      if (vrm) {
        applyIdle(dt)
        try {
          vrm.update(dt)
        } catch (e) { }
      }
      renderer.render(scene, camera)
      if (vrm && !firstFrameSent) {
        firstFrameSent = true
        try {
          onFirstFrame?.()
        } catch (e) { }
      }
    }
    // Keep rendering in hidden tabs so VTuber canvas captureStream() never freezes.
    const loop = startFrameLoop(animate, { fps: 60 })

    const ready = (async () => {
      const buffer = await fetchVrmBuffer(url, fallbackUrl)
      if (disposed) return
      const loaded = await parseVrm(buffer)
      if (disposed) {
        try {
          VRMUtils.deepDispose?.(loaded.scene)
        } catch (e) { }
        return
      }
      try {
        VRMUtils.removeUnnecessaryVertices?.(loaded.scene)
        VRMUtils.combineSkeletons?.(loaded.scene)
      } catch (e) { }
      VRMUtils.rotateVRM0(loaded)
      loaded.scene.traverse((obj) => {
        obj.frustumCulled = false
        if (obj.isMesh) {
          obj.castShadow = false
          obj.receiveShadow = false
        }
      })
      avatarRoot.add(loaded.scene)
      vrm = loaded
      if (vrm.lookAt) {
        vrm.lookAt.target = lookTarget
        vrm.lookAt.autoUpdate = true
      }
      loaded.update?.(0)
      bones = setupPose(loaded)
      applyView(currentView)
      // Initial blink state & detect split eye blink support
      try {
        hasSplitBlink = Boolean(
          vrm.expressionManager?.getExpression?.('blinkLeft') &&
          vrm.expressionManager?.getExpression?.('blinkRight'),
        )
        vrm.expressionManager?.setValue('blink', 0)
      } catch (e) { }
    })()

    const dispose = () => {
      if (disposed) return
      disposed = true
      loop.stop()
      if (interactive) window.removeEventListener('pointermove', onPointerMove)
      if (resizeObserver) resizeObserver.disconnect()
      else window.removeEventListener('resize', resize)
      try {
        motionUnsub?.()
      } catch (e) { }
      motionUnsub = null
      motionPose = null
      if (vrm) {
        try {
          VRMUtils.deepDispose(vrm.scene)
        } catch (e) { }
      }
      try {
        renderer.dispose()
      } catch (e) { }
      vrm = null
      bones = null
    }

    const setView = (nextView) => {
      if (disposed) return
      applyView(nextView)
    }

    const setMotion = (nextMotion) => {
      if (disposed) return
      applyMotion(nextMotion)
    }

    const setSpeaking = (nextSpeaking) => {
      if (disposed) return
      speaking = Boolean(nextSpeaking)
    }

    return { ready, dispose, setView, setMotion, setSpeaking }
  }

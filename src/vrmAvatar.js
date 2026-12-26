import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'
import { normalizeAvatarMotion, subscribeAvatarMotion } from './avatarMotion.js'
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
const LEFT_ARM_BONES = ['leftShoulder', 'leftUpperArm', 'leftLowerArm']
const RIGHT_ARM_BONES = ['rightShoulder', 'rightUpperArm', 'rightLowerArm']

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
  let raf = null
  let vrm = null
  let bones = null
  let frame = null
  let currentView = normalizeAvatarView(view)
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

  const emitMotionStatus = (snap) => {
    const next = { status: snap?.status || 'off', error: snap?.error || '' }
    const key = `${next.status}:${next.error}`
    if (key === motionStatusKey) return
    motionStatusKey = key
    try {
      onMotionStatus?.(next)
    } catch (e) {}
  }

  const applyMotion = (nextMotion) => {
    const config = normalizeAvatarMotion(nextMotion)
    const key = `${config.enabled ? 1 : 0}:${config.deviceId}`
    if (key === motionConfigKey) return
    motionConfigKey = key
    try {
      motionUnsub?.()
    } catch (e) {}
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
    const offset = new THREE.Quaternion()
    const apply = (name, rx, ry, rz) => {
      const node = nodes[name]
      if (!node || !rest[name]) return
      offset.setFromEuler(new THREE.Euler(rx, ry, rz))
      node.quaternion.copy(rest[name]).multiply(offset)
    }
    const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
    motionBlend += ((motionPose ? 1 : 0) - motionBlend) * Math.min(1, dt * 7)
    const m = motionBlend > 0.01 ? motionPose : null
    const is = 1 - 0.55 * motionBlend

    const breathe = Math.sin(t * 1.45) * is
    const sway = Math.sin(t * 0.62) * is
    const sway2 = Math.sin(t * 0.62 + 0.9) * is

    let spineX = breathe * 0.012
    let spineY = sway * 0.03
    let spineZ = Math.sin(t * 0.5 + 0.4) * 0.012 * is
    const chestX = breathe * 0.016
    const chestY = sway * 0.025
    let neckX = Math.sin(t * 0.8) * 0.018 * is
    let neckY = sway * 0.045
    let neckZ = Math.sin(t * 0.55 + 0.6) * 0.022 * is
    let headX = Math.sin(t * 0.72 + 0.5) * 0.022 * is
    let headY = sway2 * 0.075
    let headZ = Math.sin(t * 0.5) * 0.03 * is
    let leftArmX = 0
    let leftArmY = Math.sin(t * 0.6) * 0.025 * is
    let leftArmZ = Math.sin(t * 0.9) * 0.02 * is
    let rightArmX = 0
    let rightArmY = -Math.sin(t * 0.6) * 0.025 * is
    let rightArmZ = -Math.sin(t * 0.9 + 0.7) * 0.02 * is
    const leftForeY = Math.sin(t * 0.75 + 0.4) * 0.035 * is
    let leftForeZ = 0
    const rightForeY = -Math.sin(t * 0.75 + 1.0) * 0.035 * is
    let rightForeZ = 0

    let rootTargetX = 0
    let rootTargetY = 0
    if (m) {
      const yaw = clamp(m.headYaw * 1.05, -0.7, 0.7)
      const pitch = clamp(m.headPitch * 0.95, -0.45, 0.45)
      const roll = clamp(m.headRoll * 0.9, -0.55, 0.55)
      neckY += yaw * 0.35
      neckX += pitch * 0.3
      neckZ += roll * 0.3
      headY += yaw * 0.65
      headX += pitch * 0.7
      headZ += roll * 0.7
      spineZ += m.lean * 0.9

      const lRaise = clamp(-m.leftArm.down * 1.25 + m.leftArm.out * 0.25, -0.3, 1.6)
      const rRaise = clamp(-m.rightArm.down * 1.25 + m.rightArm.out * 0.25, -0.3, 1.6)
      leftArmZ += -lRaise * 1.15
      rightArmZ += rRaise * 1.15
      leftArmX += clamp(m.leftArm.out * 0.25, -0.2, 0.2)
      rightArmX += clamp(m.rightArm.out * 0.25, -0.2, 0.2)
      leftForeZ += -clamp(m.leftArm.bend * 1.15, -0.25, 1.5)
      rightForeZ += clamp(m.rightArm.bend * 1.15, -0.25, 1.5)

      const visibleH = bones.visibleH || 1
      const frameW = visibleH * (bones.aspect || 1)
      rootTargetX = clamp(m.bodyX * frameW * 0.9, -frameW * 0.28, frameW * 0.28)
      rootTargetY = clamp(-m.bodyY * visibleH * 1.4, -visibleH * 0.22, visibleH * 0.22)
    }

    apply('spine', spineX, spineY, spineZ)
    apply('upperChest', chestX, chestY, 0)
    apply('neck', neckX, neckY, neckZ)
    apply('head', headX, headY, headZ)
    apply('leftUpperArm', leftArmX, leftArmY, leftArmZ)
    apply('rightUpperArm', rightArmX, rightArmY, rightArmZ)
    apply('leftLowerArm', 0, leftForeY, leftForeZ)
    apply('rightLowerArm', 0, rightForeY, rightForeZ)
    avatarRoot.position.x += (rootTargetX - avatarRoot.position.x) * Math.min(1, dt * 7)
    avatarRoot.position.y += (rootTargetY - avatarRoot.position.y) * Math.min(1, dt * 7)

    // Blink periodically
    const blinkCycle = 4.4
    const phase = t % blinkCycle
    const blink = phase < 0.14 ? Math.sin((phase / 0.14) * Math.PI) : 0
    try {
      vrm.expressionManager?.setValue('blink', blink)
    } catch (e) {}

    // Look toward the viewer with a gentle cursor-follow offset
    lookX += (pointerX - lookX) * Math.min(1, dt * 3.5)
    lookY += (pointerY - lookY) * Math.min(1, dt * 3.5)
    const lookScale = 1 - motionBlend * 0.8
    lookTarget.position.set(
      (bones.camX ?? 0) + lookX * bones.distance * 0.75 * lookScale,
      (bones.camY ?? bones.focusY) - lookY * bones.distance * 0.35 * lookScale,
      Math.max(0.4, bones.distance * 0.55),
    )
  }

  const animate = (now) => {
    if (disposed) return
    raf = requestAnimationFrame(animate)
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
    lastTime = now
    if (vrm) {
      applyIdle(dt)
      try {
        vrm.update(dt)
      } catch (e) {}
    }
    renderer.render(scene, camera)
    if (vrm && !firstFrameSent) {
      firstFrameSent = true
      try {
        onFirstFrame?.()
      } catch (e) {}
    }
  }
  raf = requestAnimationFrame(animate)

  const ready = (async () => {
    const buffer = await fetchVrmBuffer(url, fallbackUrl)
    if (disposed) return
    const loaded = await parseVrm(buffer)
    if (disposed) {
      try {
        VRMUtils.deepDispose?.(loaded.scene)
      } catch (e) {}
      return
    }
    try {
      VRMUtils.removeUnnecessaryVertices?.(loaded.scene)
      VRMUtils.combineSkeletons?.(loaded.scene)
    } catch (e) {}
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
    // Initial blink state
    try {
      vrm.expressionManager?.setValue('blink', 0)
    } catch (e) {}
  })()

  const dispose = () => {
    if (disposed) return
    disposed = true
    if (raf != null) cancelAnimationFrame(raf)
    raf = null
    if (interactive) window.removeEventListener('pointermove', onPointerMove)
    if (resizeObserver) resizeObserver.disconnect()
    else window.removeEventListener('resize', resize)
    try {
      motionUnsub?.()
    } catch (e) {}
    motionUnsub = null
    motionPose = null
    if (vrm) {
      try {
        VRMUtils.deepDispose(vrm.scene)
      } catch (e) {}
    }
    try {
      renderer.dispose()
    } catch (e) {}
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

  return { ready, dispose, setView, setMotion }
}

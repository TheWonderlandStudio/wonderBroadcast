import { readPsd } from 'ag-psd'

export const DEFAULT_ADJUSTMENTS = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
  blur: 0,
}

export const DEFAULT_TINT = {
  color: '#ffffff',
  strength: 0,
  blend: 'multiply',
}

export const TINT_BLENDS = [
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'soft-light', label: 'Soft light' },
  { value: 'color', label: 'Color' },
  { value: 'hue', label: 'Hue' },
  { value: 'saturation', label: 'Saturation' },
  { value: 'luminosity', label: 'Luminosity' },
]

export const ASSET_FONTS = [
  { label: 'Comfortaa', value: '"Comfortaa", sans-serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Courier New', value: '"Courier New", monospace' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Impact', value: 'Impact, sans-serif' },
  { label: 'Segoe UI', value: '"Segoe UI", sans-serif' },
  { label: 'Tahoma', value: 'Tahoma, sans-serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
  { label: 'Trebuchet MS', value: '"Trebuchet MS", sans-serif' },
  { label: 'Verdana', value: 'Verdana, sans-serif' },
]

const imageCacheGlobal = new Map()

export function loadImage(url) {
  if (!url) return Promise.reject(new Error('Image URL is missing.'))
  if (imageCacheGlobal.has(url)) return imageCacheGlobal.get(url)
  const promise = new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => {
      imageCacheGlobal.delete(url)
      reject(new Error('Could not load image.'))
    }
    img.src = url
  })
  imageCacheGlobal.set(url, promise)
  return promise
}

export function loadImageSize(url) {
  return loadImage(url)
    .then((img) => ({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height }))
    .catch(() => ({ width: 0, height: 0 }))
}

export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read the file.'))
    reader.readAsDataURL(file)
  })
}

export function isPsdFile(file) {
  return /\.psd$/i.test(file?.name || '') || file?.type === 'image/vnd.adobe.photoshop'
}

export function isImageFile(file) {
  const type = String(file?.type || '').toLowerCase()
  return (
    (type.startsWith('image/') && type !== 'image/vnd.adobe.photoshop') ||
    /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(file?.name || '')
  )
}

export function filterCss(adjustments) {
  const a = { ...DEFAULT_ADJUSTMENTS, ...(adjustments || {}) }
  const parts = []
  if (Number(a.brightness) !== 100) parts.push(`brightness(${Number(a.brightness)}%)`)
  if (Number(a.contrast) !== 100) parts.push(`contrast(${Number(a.contrast)}%)`)
  if (Number(a.saturation) !== 100) parts.push(`saturate(${Number(a.saturation)}%)`)
  if (Number(a.hue) !== 0) parts.push(`hue-rotate(${Number(a.hue)}deg)`)
  if (Number(a.blur) > 0) parts.push(`blur(${Number(a.blur)}px)`)
  return parts.length ? parts.join(' ') : 'none'
}

function colorToHex(color) {
  if (!color) return null
  if (typeof color === 'string') return color
  const ch = [color.r, color.g, color.b].map((v) => {
    const n = Number.isFinite(Number(v)) ? Number(v) : 0
    return Math.max(0, Math.min(255, Math.round(n)))
  })
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

function cleanFontName(name) {
  const raw = String(name || '').trim()
  if (!raw) return ''
  return raw
    .replace(/[-_]/g, ' ')
    .replace(/\b(BoldMT|BoldItalic|Bold|Italic|Regular|Semibold|Medium|Light|Black|Condensed|MT|PSMT)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function paragraphAlign(value) {
  const v = String(value || '').toLowerCase()
  if (v.includes('center')) return 'center'
  if (v.includes('right')) return 'right'
  return 'left'
}

/**
 * Parse a PSD file into an editable flat layer list.
 * Layers are returned top-to-bottom (index 0 = top-most), like the Photoshop layers panel.
 */
export async function parsePsdBuffer(buffer) {
  let psd
  try {
    psd = readPsd(buffer, { skipThumbnail: true })
  } catch (e) {
    throw new Error('Could not read this PSD file. It may be damaged or unsupported.')
  }
  if (!psd || !psd.width || !psd.height) throw new Error('Invalid PSD file.')

  const layers = []
  let seq = 0

  const pushLeaf = (layer, inherited) => {
    if (!layer) return
    const hidden = inherited.hidden || layer.hidden === true
    const opacity = Math.max(0, Math.min(1, (layer.opacity == null ? 1 : layer.opacity) * inherited.opacity))
    if (Array.isArray(layer.children)) {
      layer.children.forEach((child) => pushLeaf(child, { hidden, opacity }))
      return
    }
    if (layer.sectionDivider) return

    const hasText = layer.text && typeof layer.text.text === 'string'
    let src = null
    if (layer.canvas && typeof layer.canvas.toDataURL === 'function') {
      try {
        src = layer.canvas.toDataURL('image/png')
      } catch (e) {
        src = null
      }
    }
    if (!hasText && !src) return

    const left = Number.isFinite(layer.left) ? layer.left : 0
    const top = Number.isFinite(layer.top) ? layer.top : 0
    let width = Number.isFinite(layer.right) && Number.isFinite(layer.left) ? layer.right - layer.left : 0
    let height = Number.isFinite(layer.bottom) && Number.isFinite(layer.top) ? layer.bottom - layer.top : 0
    if (!width || width <= 0) width = layer.canvas?.width || 0
    if (!height || height <= 0) height = layer.canvas?.height || 0
    if (!width || !height) return

    const entry = {
      id: `psd-${seq++}`,
      name: layer.name || (hasText ? 'Text' : 'Layer'),
      type: hasText ? 'text' : 'image',
      x: Math.round(left),
      y: Math.round(top),
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
      rotation: 0,
      visible: !hidden,
      opacity: Math.round(opacity * 100),
      src,
      isBase: false,
      removable: true,
    }

    if (hasText) {
      const text = layer.text
      const style = text.style || {}
      const transform = Array.isArray(text.transform) ? text.transform : [1, 0, 0, 1, 0, 0]
      const [a = 1, b = 0, c = 0, d = 1] = transform
      const scale = Math.sqrt(Math.abs(a * d - b * c)) || 1
      const angle = (Math.atan2(b, a) * 180) / Math.PI
      const fontName = style.font?.name || ''
      const family = cleanFontName(fontName)
      const parsedSize = Number(style.fontSize)
      const fontSize = Math.max(6, Math.round((Number.isFinite(parsedSize) ? parsedSize : 16) * scale))
      entry.text = text.text
      entry.originalText = text.text
      entry.fontFamily = family ? `"${family}", "Comfortaa", sans-serif` : '"Comfortaa", sans-serif'
      entry.fontName = family || 'Comfortaa'
      entry.fontSize = fontSize
      entry.fontWeight = style.fauxBold || /bold|black|heavy/i.test(fontName) ? 700 : 400
      entry.fontStyle = style.fauxItalic || /italic|oblique/i.test(fontName) ? 'italic' : 'normal'
      entry.color = colorToHex(style.fillColor) || '#ffffff'
      entry.align = paragraphAlign(text.paragraphStyle?.justification)
      entry.lineHeight = 1.2
      entry.rotation = Math.round(angle * 10) / 10
      entry.originalColor = entry.color
      entry.originalFontSize = entry.fontSize
      entry.originalFontFamily = entry.fontFamily
      entry.originalFontWeight = entry.fontWeight
      entry.originalFontStyle = entry.fontStyle
      entry.originalAlign = entry.align
      entry.originalLineHeight = entry.lineHeight
      entry.originalRotation = entry.rotation
    }

    layers.push(entry)
  }

  // ag-psd returns layers bottom-to-top; the editor uses top-to-bottom (index 0 = top layer).
  ;(psd.children || []).forEach((child) => pushLeaf(child, { hidden: false, opacity: 1 }))
  layers.reverse()

  if (!layers.length) {
    const canvas = psd.canvas
    if (canvas && typeof canvas.toDataURL === 'function') {
      layers.push({
        id: 'psd-0',
        name: 'Image',
        type: 'image',
        x: 0,
        y: 0,
        width: psd.width,
        height: psd.height,
        rotation: 0,
        visible: true,
        opacity: 100,
        src: canvas.toDataURL('image/png'),
        isBase: true,
        removable: false,
      })
    } else {
      throw new Error('No layers or image data found in this PSD file.')
    }
  }

  return { width: psd.width, height: psd.height, layers }
}

const parsedPsdCache = new Map()

export function loadPsdFromUrl(url) {
  if (!url) return Promise.reject(new Error('PSD URL is missing.'))
  if (parsedPsdCache.has(url)) return parsedPsdCache.get(url)
  const promise = (async () => {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Could not load PSD (${res.status}).`)
    return parsePsdBuffer(await res.arrayBuffer())
  })()
  parsedPsdCache.set(url, promise)
  promise.catch(() => parsedPsdCache.delete(url))
  return promise
}

export function buildImageAsset({ name, url, width, height }) {
  const w = Math.max(1, Math.round(width || 512))
  const h = Math.max(1, Math.round(height || 512))
  return {
    name: name || 'Asset',
    width: w,
    height: h,
    layers: [
      {
        id: 'base-image',
        name: 'Image',
        type: 'image',
        x: 0,
        y: 0,
        width: w,
        height: h,
        rotation: 0,
        visible: true,
        opacity: 100,
        src: url,
        isBase: true,
        removable: false,
      },
    ],
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    tint: { ...DEFAULT_TINT },
  }
}

export function buildPsdAsset({ name, width, height, layers, initialText, textColor }) {
  const cloned = (layers || []).map((l) => ({ ...l }))
  if ((initialText !== undefined || textColor !== undefined) && cloned.length) {
    const firstText = cloned.find((l) => l.type === 'text')
    if (firstText) {
      if (initialText !== undefined) firstText.text = String(initialText)
      if (textColor) {
        const hex = colorToHex(textColor)
        if (hex) firstText.color = hex
      }
    }
  }
  return {
    name: name || 'Asset',
    width: Math.max(1, Math.round(width || 512)),
    height: Math.max(1, Math.round(height || 512)),
    layers: cloned,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    tint: { ...DEFAULT_TINT },
  }
}

export async function fileToImageAsset(file, name) {
  const src = await readFileAsDataURL(file)
  const size = await loadImageSize(src)
  const width = size.width || 800
  const height = size.height || 600
  return buildImageAsset({
    name: name || String(file.name || 'Image').replace(/\.[^.]+$/, ''),
    url: src,
    width,
    height,
  })
}

let measureCanvas = null
function getMeasureCtx() {
  if (!measureCanvas) measureCanvas = document.createElement('canvas')
  return measureCanvas.getContext('2d')
}

export function getTextFit(layer) {
  const text = String(layer?.text ?? '')
  const lines = text.split('\n')
  const weight = Number(layer?.fontWeight) >= 600 ? 700 : 400
  const style = layer?.fontStyle === 'italic' ? 'italic' : 'normal'
  const family = layer?.fontFamily || '"Comfortaa", sans-serif'
  let fontSize = Math.max(4, Number(layer?.fontSize) || 24)
  const maxWidth = Math.max(1, Number(layer?.width) || 1)
  try {
    const ctx = getMeasureCtx()
    ctx.font = `${style} ${weight} ${fontSize}px ${family}`
    let widest = 0
    lines.forEach((line) => {
      widest = Math.max(widest, ctx.measureText(line).width)
    })
    if (widest > maxWidth) {
      fontSize = Math.max(4, fontSize * (maxWidth / widest))
    }
  } catch (e) {}
  const lineHeight = fontSize * (Number(layer?.lineHeight) || 1.2)
  return { fontSize, lineHeight, lines }
}

function drawTextLayer(ctx, layer) {
  const fit = getTextFit(layer)
  const weight = Number(layer.fontWeight) >= 600 ? 700 : 400
  const style = layer.fontStyle === 'italic' ? 'italic' : 'normal'
  const family = layer.fontFamily || '"Comfortaa", sans-serif'
  ctx.font = `${style} ${weight} ${fit.fontSize}px ${family}`
  ctx.fillStyle = layer.color || '#ffffff'
  ctx.textAlign = layer.align === 'center' ? 'center' : layer.align === 'right' ? 'right' : 'left'
  ctx.textBaseline = 'middle'
  const startY = -((fit.lines.length - 1) * fit.lineHeight) / 2
  const x = layer.align === 'center' ? 0 : layer.align === 'right' ? layer.width / 2 : -layer.width / 2
  fit.lines.forEach((line, i) => {
    ctx.fillText(line, x, startY + i * fit.lineHeight)
  })
}

function makeCanvas(width, height) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(width))
  c.height = Math.max(1, Math.round(height))
  return c
}

function isOriginalTextLayer(layer) {
  if (!layer || layer.src == null) return false
  const sameNum = (a, b) => Math.abs(Number(a) - Number(b)) < 0.01
  const sameColor = String(layer.color || '').toLowerCase() === String(layer.originalColor || layer.color || '').toLowerCase()
  return (
    String(layer.text ?? '') === String(layer.originalText ?? '') &&
    sameColor &&
    sameNum(layer.fontSize, layer.originalFontSize ?? layer.fontSize) &&
    String(layer.fontFamily || '') === String(layer.originalFontFamily || layer.fontFamily || '') &&
    (Number(layer.fontWeight) >= 600) === (Number(layer.originalFontWeight ?? layer.fontWeight) >= 600) &&
    String(layer.fontStyle || 'normal') === String(layer.originalFontStyle || layer.fontStyle || 'normal') &&
    String(layer.align || 'left') === String(layer.originalAlign || layer.align || 'left') &&
    sameNum(layer.lineHeight ?? 1.2, layer.originalLineHeight ?? layer.lineHeight ?? 1.2) &&
    sameNum(layer.rotation ?? 0, layer.originalRotation ?? layer.rotation ?? 0)
  )
}

/**
 * Draw the composed asset (layers + color adjustments + tint) to a canvas.
 * Images are read from the provided cache; missing images are loaded if possible.
 */
export async function drawAssetToCanvas(targetCanvas, asset, imageCache = new Map()) {
  const width = Math.max(1, Math.round(asset.width || 1))
  const height = Math.max(1, Math.round(asset.height || 1))
  if (targetCanvas.width !== width) targetCanvas.width = width
  if (targetCanvas.height !== height) targetCanvas.height = height

  const layers = asset.layers || []
  const stage = makeCanvas(width, height)
  const sctx = stage.getContext('2d')

  const getLayerImage = async (src) => {
    if (!src) return null
    let img = imageCache.get(src) || null
    if (!img) {
      try {
        img = await loadImage(src)
        imageCache.set(src, img)
      } catch (e) {
        img = null
      }
    }
    return img
  }

  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const layer = layers[i]
    if (!layer || layer.visible === false || (layer.opacity ?? 100) <= 0) continue
    const opacity = Math.max(0, Math.min(1, (layer.opacity ?? 100) / 100))
    const lw = Number(layer.width || 0)
    const lh = Number(layer.height || 0)
    const cx = Number(layer.x || 0) + lw / 2
    const cy = Number(layer.y || 0) + lh / 2
    sctx.save()
    sctx.globalAlpha = opacity
    sctx.translate(cx, cy)
    if (layer.rotation) sctx.rotate((Number(layer.rotation) * Math.PI) / 180)
    if (layer.type === 'text') {
      // Keep the original Photoshop text bitmap (gradients, shadows, stroke) until the text is edited.
      const original = !!layer.src && isOriginalTextLayer(layer)
      const img = original ? await getLayerImage(layer.src) : null
      if (img) {
        sctx.drawImage(img, -lw / 2, -lh / 2, lw, lh)
      } else {
        drawTextLayer(sctx, layer)
      }
    } else {
      const img = await getLayerImage(layer.src)
      if (img) {
        sctx.drawImage(img, -lw / 2, -lh / 2, lw, lh)
      }
    }
    sctx.restore()
  }

  const ctx = targetCanvas.getContext('2d')
  ctx.clearRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  ctx.filter = filterCss(asset.adjustments)
  ctx.drawImage(stage, 0, 0)
  ctx.filter = 'none'

  const tint = asset.tint || DEFAULT_TINT
  const strength = Math.max(0, Math.min(100, Number(tint.strength) || 0))
  if (strength > 0) {
    const tintCanvas = makeCanvas(width, height)
    const tctx = tintCanvas.getContext('2d')
    tctx.drawImage(targetCanvas, 0, 0)
    tctx.globalCompositeOperation = 'source-in'
    tctx.fillStyle = tint.color || '#ffffff'
    tctx.fillRect(0, 0, width, height)
    ctx.save()
    ctx.globalAlpha = strength / 100
    ctx.globalCompositeOperation = TINT_BLENDS.some((b) => b.value === tint.blend) ? tint.blend : 'multiply'
    ctx.drawImage(tintCanvas, 0, 0)
    ctx.restore()
  }
}

export async function assetToDataURL(asset, imageCache = new Map()) {
  const canvas = makeCanvas(asset.width, asset.height)
  await drawAssetToCanvas(canvas, asset, imageCache)
  return canvas.toDataURL('image/png')
}

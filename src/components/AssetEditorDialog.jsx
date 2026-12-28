import { useEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Slider from '@mui/material/Slider'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import DeleteIcon from '@mui/icons-material/Delete'
import FormatAlignCenterIcon from '@mui/icons-material/FormatAlignCenter'
import FormatAlignLeftIcon from '@mui/icons-material/FormatAlignLeft'
import FormatAlignRightIcon from '@mui/icons-material/FormatAlignRight'
import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import ImageIcon from '@mui/icons-material/Image'
import TextFieldsIcon from '@mui/icons-material/TextFields'
import VisibilityIcon from '@mui/icons-material/Visibility'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import {
  ASSET_FONTS,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_TINT,
  TINT_BLENDS,
  assetToDataURL,
  drawAssetToCanvas,
  loadImage,
  loadImageSize,
  readFileAsDataURL,
} from '../assetStudio.js'

const sectionSx = {
  fontSize: 9.5,
  fontWeight: 700,
  letterSpacing: 0.7,
  textTransform: 'uppercase',
  color: 'rgba(255,255,255,0.48)',
  mb: 0.5,
}

const compactInputSx = {
  width: '100%',
  height: 28,
  px: 0.75,
  bgcolor: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.16)',
  borderRadius: 1,
  color: '#ffffff',
  fontSize: 10.5,
  fontFamily: 'inherit',
  outline: 'none',
  '&:focus': { borderColor: '#90caf9' },
}

function NumField({ label, value, onChange, min, max, step = 1 }) {
  const num = Number(value)
  return (
    <Box sx={{ minWidth: 0 }}>
      <Box component="span" sx={{ display: 'block', fontSize: 8.5, color: 'rgba(255,255,255,0.5)', mb: 0.2 }}>
        {label}
      </Box>
      <Box
        component="input"
        type="number"
        value={Number.isFinite(num) ? Math.round(num * 100) / 100 : 0}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        sx={compactInputSx}
      />
    </Box>
  )
}

function AdjustSlider({ label, value, onChange, min = 0, max = 100, suffix = '' }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '74px minmax(0,1fr) 40px', alignItems: 'center', gap: 0.75 }}>
      <Typography sx={{ fontSize: 10, color: 'rgba(255,255,255,0.65)' }}>{label}</Typography>
      <Slider
        size="small"
        min={min}
        max={max}
        value={value}
        onChange={(_, v) => onChange(v)}
        sx={{ py: 0.5 }}
      />
      <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.5)', textAlign: 'right' }}>
        {Math.round(value)}
        {suffix}
      </Typography>
    </Box>
  )
}

export default function AssetEditorDialog({ asset, canvas, notice, onClose, onAdd, onFileDrop }) {
  const cw = canvas?.width || 1920
  const ch = canvas?.height || 1080
  const [name, setName] = useState(asset.name || 'Asset')
  const [layers, setLayers] = useState(() => (asset.layers || []).map((l) => ({ ...l })))
  const [adjustments, setAdjustments] = useState(() => ({
    ...DEFAULT_ADJUSTMENTS,
    ...(asset.adjustments || {}),
  }))
  const [tint, setTint] = useState(() => ({ ...DEFAULT_TINT, ...(asset.tint || {}) }))
  const [selectedId, setSelectedId] = useState(() => {
    const list = asset.layers || []
    const firstText = list.find((l) => l.type === 'text')
    return (firstText || list[0] || {}).id || null
  })
  const [transform, setTransform] = useState(() => {
    const scale = Math.min(1, cw / Math.max(1, asset.width || 1), ch / Math.max(1, asset.height || 1))
    const width = Math.max(10, Math.round((asset.width || cw) * scale))
    const height = Math.max(10, Math.round((asset.height || ch) * scale))
    return {
      x: Math.round((cw - width) / 2),
      y: Math.round((ch - height) / 2),
      width,
      height,
      rotation: 0,
      opacity: 100,
      flipH: false,
      flipV: false,
    }
  })
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dropActive, setDropActive] = useState(false)
  const previewBoxRef = useRef(null)
  const assetBoxRef = useRef(null)
  const canvasElRef = useRef(null)
  const imageCacheRef = useRef(new Map())
  const imageInputRef = useRef(null)
  const imageModeRef = useRef('add')
  const layerSeqRef = useRef(1)

  const selectedLayer = layers.find((l) => l.id === selectedId) || null

  useEffect(() => {
    let cancelled = false
    const cache = imageCacheRef.current
    const missing = layers.filter((l) => l.type === 'image' && l.src && !cache.has(l.src))
    if (!missing.length) return
    Promise.all(
      missing.map(async (l) => {
        try {
          const img = await loadImage(l.src)
          if (!cancelled) cache.set(l.src, img)
        } catch (e) {}
      }),
    ).then(() => {
      if (!cancelled) setRevision((r) => r + 1)
    })
    return () => {
      cancelled = true
    }
  }, [layers])

  useEffect(() => {
    const el = canvasElRef.current
    if (!el) return
    drawAssetToCanvas(
      el,
      { width: asset.width, height: asset.height, layers, adjustments, tint },
      imageCacheRef.current,
    ).catch(() => {})
  }, [layers, adjustments, tint, revision, asset.width, asset.height])

  const updateLayer = (id, patch) => {
    setLayers((list) => list.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  }

  const moveLayer = (id, dir) => {
    setLayers((list) => {
      const from = list.findIndex((l) => l.id === id)
      const to = from + dir
      if (from < 0 || to < 0 || to >= list.length) return list
      const next = [...list]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      return next
    })
  }

  const removeLayer = (id) => {
    setLayers((list) => list.filter((l) => l.id !== id))
    setSelectedId((cur) => {
      if (cur !== id) return cur
      const next = layers.find((l) => l.id !== id)
      return next?.id || null
    })
  }

  const addTextLayer = () => {
    const id = `text-${Date.now()}-${layerSeqRef.current++}`
    const fontSize = Math.max(24, Math.round(asset.height * 0.18))
    const layer = {
      id,
      name: 'Text',
      type: 'text',
      text: 'Your text',
      originalText: '',
      fontFamily: '"Comfortaa", sans-serif',
      fontName: 'Comfortaa',
      fontSize,
      fontWeight: 700,
      fontStyle: 'normal',
      color: '#ffffff',
      align: 'center',
      lineHeight: 1.2,
      x: Math.round(asset.width * 0.1),
      y: Math.round((asset.height - fontSize * 1.6) / 2),
      width: Math.round(asset.width * 0.8),
      height: Math.round(fontSize * 1.6),
      rotation: 0,
      visible: true,
      opacity: 100,
      isBase: false,
      removable: true,
    }
    setLayers((list) => [layer, ...list])
    setSelectedId(id)
  }

  const pickImage = (mode) => {
    imageModeRef.current = mode
    imageInputRef.current?.click()
  }

  const handleImageInput = async (file) => {
    if (!file) return
    try {
      const src = await readFileAsDataURL(file)
      const size = await loadImageSize(src)
      const iw = size.width || 512
      const ih = size.height || 512
      if (imageModeRef.current === 'replace' && selectedLayer && selectedLayer.type === 'image') {
        const patch = { src, name: file.name.replace(/\.[^.]+$/, '') || selectedLayer.name }
        if (!selectedLayer.isBase) {
          const fit = Math.min(1, selectedLayer.width / iw, selectedLayer.height / ih)
          patch.height = Math.max(1, Math.round(ih * fit))
          patch.width = Math.max(1, Math.round(iw * fit))
          patch.x = Math.round(selectedLayer.x + (selectedLayer.width - patch.width) / 2)
          patch.y = Math.round(selectedLayer.y + (selectedLayer.height - patch.height) / 2)
        }
        updateLayer(selectedLayer.id, patch)
      } else {
        const scale = Math.min(1, (asset.width * 0.65) / iw, (asset.height * 0.65) / ih)
        const width = Math.max(1, Math.round(iw * scale))
        const height = Math.max(1, Math.round(ih * scale))
        const id = `image-${Date.now()}-${layerSeqRef.current++}`
        const layer = {
          id,
          name: file.name.replace(/\.[^.]+$/, '') || 'Image',
          type: 'image',
          src,
          x: Math.round((asset.width - width) / 2),
          y: Math.round((asset.height - height) / 2),
          width,
          height,
          rotation: 0,
          visible: true,
          opacity: 100,
          isBase: false,
          removable: true,
        }
        setLayers((list) => [layer, ...list])
        setSelectedId(id)
      }
      imageCacheRef.current.delete(src)
      setRevision((r) => r + 1)
    } catch (e) {
      setError(e?.message || 'Could not load that image.')
    }
  }

  const trackPointer = (onMove, onUp) => {
    const move = (ev) => onMove(ev)
    const up = (ev) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (onUp) onUp(ev)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const beginPlacementDrag = (e, mode) => {
    if (e.button !== 0) return
    const box = previewBoxRef.current
    if (!box) return
    const rect = box.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const startX = e.clientX
    const startY = e.clientY
    const start = { ...transform }
    const aspect = (asset.width || 1) / (asset.height || 1)
    if (mode === 'move') {
      trackPointer((ev) => {
        const dx = ((ev.clientX - startX) / rect.width) * cw
        const dy = ((ev.clientY - startY) / rect.height) * ch
        setTransform((t) => ({
          ...t,
          x: Math.round(start.x + dx),
          y: Math.round(start.y + dy),
        }))
      })
    } else {
      trackPointer((ev) => {
        const dx = ((ev.clientX - startX) / rect.width) * cw
        const width = Math.max(20, start.width + dx)
        const height = Math.max(10, Math.round(width / aspect))
        setTransform((t) => ({ ...t, width: Math.round(width), height }))
      })
    }
  }

  const beginLayerDrag = (e, layer) => {
    if (e.button !== 0) return
    const box = assetBoxRef.current
    if (!box) return
    const rect = box.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const startX = e.clientX
    const startY = e.clientY
    const start = { x: layer.x, y: layer.y }
    trackPointer((ev) => {
      const dx = ((ev.clientX - startX) / rect.width) * asset.width
      const dy = ((ev.clientY - startY) / rect.height) * asset.height
      updateLayer(layer.id, { x: Math.round(start.x + dx), y: Math.round(start.y + dy) })
    })
  }

  const handleDialogDragOver = (e) => {
    const types = Array.from(e.dataTransfer?.types || [])
    if (!types.includes('Files')) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setDropActive(true)
  }

  const handleDialogDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setDropActive(false)
  }

  const handleDialogDrop = async (e) => {
    const files = e.dataTransfer?.files
    if (!files?.length) return
    e.preventDefault()
    e.stopPropagation()
    setDropActive(false)
    const file = files[0]
    if (!onFileDrop) return
    setBusy(true)
    setError('')
    try {
      const result = await onFileDrop(file)
      if (result && result.ok === false) setError(result.error || 'Could not load that file.')
    } catch (err) {
      setError(err?.message || 'Could not load that file.')
    } finally {
      setBusy(false)
    }
  }

  const buildAssetState = () => ({
    width: asset.width,
    height: asset.height,
    layers,
    adjustments,
    tint,
  })

  const apply = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const url = await assetToDataURL(buildAssetState(), imageCacheRef.current)
      const result = await onAdd?.({
        url,
        name: name.trim() || asset.name || 'Asset',
        transform,
        naturalWidth: asset.width,
        naturalHeight: asset.height,
      })
      if (result && result.ok === false) {
        throw new Error(result.error || 'Could not add the customized asset to the scene.')
      }
    } catch (e) {
      setError(e?.message || 'Could not build the customized asset.')
    } finally {
      setBusy(false)
    }
  }

  const download = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const url = await assetToDataURL(buildAssetState(), imageCacheRef.current)
      const a = document.createElement('a')
      a.href = url
      a.download = `${(name.trim() || asset.name || 'asset').replace(/[\\/:*?"<>|]+/g, '_')}.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
    } catch (e) {
      setError(e?.message || 'Could not download the asset.')
    } finally {
      setBusy(false)
    }
  }

  const fontOptions = useMemo(() => {
    const list = [...ASSET_FONTS]
    if (selectedLayer?.type === 'text' && selectedLayer.fontFamily) {
      if (!list.some((f) => f.value === selectedLayer.fontFamily)) {
        list.unshift({ label: selectedLayer.fontName || 'PSD font', value: selectedLayer.fontFamily })
      }
    }
    return list
  }, [selectedLayer?.type, selectedLayer?.fontFamily, selectedLayer?.fontName])

  const isBackdropLayer = (layer) =>
    layer.type === 'image' && layer.width * layer.height >= asset.width * asset.height * 0.5

  const setAdjust = (key, value) => setAdjustments((a) => ({ ...a, [key]: value }))

  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose?.()
      }}
      fullWidth
      maxWidth="lg"
    >
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>Customize asset: {name || asset.name}</DialogTitle>
      <DialogContent
        onDragOver={handleDialogDragOver}
        onDragLeave={handleDialogDragLeave}
        onDrop={handleDialogDrop}
        sx={{
          position: 'relative',
          outline: dropActive ? '2px dashed #90caf9' : '2px dashed transparent',
          outlineOffset: -6,
        }}
      >
        {dropActive && (
          <Box
            sx={{
              position: 'absolute',
              inset: 8,
              zIndex: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'rgba(13, 27, 42, 0.88)',
              borderRadius: 1.5,
              color: '#ffffff',
              fontSize: 13,
              pointerEvents: 'none',
            }}
          >
            Drop a PSD or image file to load it
          </Box>
        )}
        {notice && (
          <Typography sx={{ fontSize: 10.5, color: 'rgba(255,205,86,0.92)', mb: 1, lineHeight: 1.4 }}>
            {notice}
          </Typography>
        )}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.15fr) minmax(0, 1fr)' },
            gap: 1.5,
            alignItems: 'start',
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.6)', mb: 0.75 }}>
              Click a layer to select it. Drag smaller layers to move them. Drag the asset frame to move the
              whole asset, or the corner handle to resize.
            </Typography>
            <Box
              ref={previewBoxRef}
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) beginPlacementDrag(e, 'move')
              }}
              sx={{
                position: 'relative',
                width: '100%',
                paddingBottom: `${(ch / cw) * 100}%`,
                bgcolor: '#000000',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: 1,
                overflow: 'hidden',
                touchAction: 'none',
              }}
            >
              <Box
                ref={assetBoxRef}
                onPointerDown={(e) => beginPlacementDrag(e, 'move')}
                sx={{
                  position: 'absolute',
                  left: `${(transform.x / cw) * 100}%`,
                  top: `${(transform.y / ch) * 100}%`,
                  width: `${(transform.width / cw) * 100}%`,
                  height: `${(transform.height / ch) * 100}%`,
                  outline: '1px dashed rgba(144,202,249,0.55)',
                  cursor: 'move',
                  touchAction: 'none',
                  opacity: Math.max(0, Math.min(1, (transform.opacity ?? 100) / 100)),
                  transform: `rotate(${transform.rotation || 0}deg) scale(${transform.flipH ? -1 : 1}, ${
                    transform.flipV ? -1 : 1
                  })`,
                  transformOrigin: 'center',
                }}
              >
                <canvas
                  ref={canvasElRef}
                  width={asset.width}
                  height={asset.height}
                  style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
                />
                {layers.map((layer) => {
                  if (layer.visible === false) return null
                  const selected = layer.id === selectedId
                  const backdrop = isBackdropLayer(layer)
                  return (
                    <Box
                      key={layer.id}
                      data-layer-hit={layer.id}
                      onPointerDown={(e) => {
                        if (backdrop) return
                        e.preventDefault()
                        e.stopPropagation()
                        setSelectedId(layer.id)
                        beginLayerDrag(e, layer)
                      }}
                      sx={{
                        position: 'absolute',
                        left: `${(layer.x / asset.width) * 100}%`,
                        top: `${(layer.y / asset.height) * 100}%`,
                        width: `${(layer.width / asset.width) * 100}%`,
                        height: `${(layer.height / asset.height) * 100}%`,
                        transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined,
                        border: '1px solid',
                        borderColor: selected ? '#90caf9' : 'transparent',
                        bgcolor: selected && !backdrop ? 'rgba(144,202,249,0.10)' : 'transparent',
                        cursor: backdrop ? 'inherit' : 'move',
                        pointerEvents: backdrop ? 'none' : 'auto',
                        touchAction: 'none',
                        zIndex: 2,
                        '&:hover': { borderColor: selected ? '#90caf9' : backdrop ? 'transparent' : 'rgba(255,255,255,0.35)' },
                      }}
                    />
                  )
                })}
                <Box
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    e.preventDefault()
                    beginPlacementDrag(e, 'resize')
                  }}
                  sx={{
                    position: 'absolute',
                    right: -1,
                    bottom: -1,
                    width: 14,
                    height: 14,
                    bgcolor: '#ffffff',
                    border: '2px solid #2196f3',
                    cursor: 'nwse-resize',
                    zIndex: 4,
                    touchAction: 'none',
                  }}
                />
              </Box>
            </Box>
            <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography sx={{ flex: 1, fontSize: 10, color: 'rgba(255,255,255,0.45)' }}>
                Layers are edited in the asset. When you click Add to scene, the result is flattened into an
                image source so it works in the preview and stream.
              </Typography>
            </Box>
          </Box>

          <Box
            sx={{
              minWidth: 0,
              maxHeight: '58vh',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
              pt: 0.75,
              pr: 0.5,
            }}
          >
            <TextField
              size="small"
              fullWidth
              label="Asset name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              sx={{ flexShrink: 0 }}
            />

            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                <Box sx={sectionSx}>Layers (top first)</Box>
                <Box sx={{ flex: 1 }} />
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<TextFieldsIcon sx={{ fontSize: 14 }} />}
                  onClick={addTextLayer}
                  sx={{ textTransform: 'none', fontSize: 10, py: 0.15, px: 0.75, minWidth: 0 }}
                >
                  Add text
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<ImageIcon sx={{ fontSize: 14 }} />}
                  onClick={() => pickImage('add')}
                  sx={{ textTransform: 'none', fontSize: 10, py: 0.15, px: 0.75, minWidth: 0 }}
                >
                  Add image
                </Button>
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0.25,
                  p: 0.5,
                  bgcolor: 'rgba(0,0,0,0.28)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 1,
                  maxHeight: 145,
                  overflowY: 'auto',
                }}
              >
                {layers.map((layer, index) => {
                  const selected = layer.id === selectedId
                  return (
                    <Box
                      key={layer.id}
                      onClick={() => setSelectedId(layer.id)}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.35,
                        px: 0.4,
                        py: 0.2,
                        borderRadius: 0.75,
                        cursor: 'pointer',
                        bgcolor: selected ? 'rgba(144,202,249,0.16)' : 'transparent',
                        border: '1px solid',
                        borderColor: selected ? 'rgba(144,202,249,0.5)' : 'transparent',
                        opacity: layer.visible === false ? 0.5 : 1,
                      }}
                    >
                      <IconButton
                        size="small"
                        aria-label={layer.visible === false ? `Show ${layer.name}` : `Hide ${layer.name}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          updateLayer(layer.id, { visible: layer.visible === false })
                        }}
                        sx={{ p: 0.15 }}
                      >
                        {layer.visible === false ? (
                          <VisibilityOffIcon sx={{ fontSize: 14 }} />
                        ) : (
                          <VisibilityIcon sx={{ fontSize: 14 }} />
                        )}
                      </IconButton>
                      {layer.type === 'text' ? (
                        <TextFieldsIcon sx={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }} />
                      ) : (
                        <ImageIcon sx={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }} />
                      )}
                      <Typography
                        sx={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: 10.5,
                          color: 'rgba(255,255,255,0.82)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {layer.name}
                      </Typography>
                      <IconButton
                        size="small"
                        aria-label={`Move ${layer.name} up`}
                        disabled={index === 0}
                        onClick={(e) => {
                          e.stopPropagation()
                          moveLayer(layer.id, -1)
                        }}
                        sx={{ p: 0.1 }}
                      >
                        <ArrowUpwardIcon sx={{ fontSize: 13 }} />
                      </IconButton>
                      <IconButton
                        size="small"
                        aria-label={`Move ${layer.name} down`}
                        disabled={index === layers.length - 1}
                        onClick={(e) => {
                          e.stopPropagation()
                          moveLayer(layer.id, 1)
                        }}
                        sx={{ p: 0.1 }}
                      >
                        <ArrowDownwardIcon sx={{ fontSize: 13 }} />
                      </IconButton>
                      {layer.removable && (
                        <IconButton
                          size="small"
                          aria-label={`Remove ${layer.name}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            removeLayer(layer.id)
                          }}
                          sx={{ p: 0.1 }}
                        >
                          <DeleteIcon sx={{ fontSize: 13 }} />
                        </IconButton>
                      )}
                    </Box>
                  )
                })}
              </Box>
            </Box>

            {selectedLayer && (
              <Box
                sx={{
                  p: 1,
                  borderRadius: 1,
                  bgcolor: 'rgba(255,255,255,0.035)',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <Box sx={sectionSx}>Selected layer: {selectedLayer.name}</Box>
                {selectedLayer.type === 'text' && (
                  <>
                    <TextField
                      size="small"
                      fullWidth
                      multiline
                      minRows={1}
                      maxRows={3}
                      label="Text"
                      value={selectedLayer.text || ''}
                      onChange={(e) => updateLayer(selectedLayer.id, { text: e.target.value })}
                      sx={{ mb: 0.75 }}
                    />
                    <Box sx={{ display: 'grid', gridTemplateColumns: '32px 1fr 82px', gap: 0.75, alignItems: 'end' }}>
                      <Box
                        component="input"
                        type="color"
                        aria-label="Text color"
                        value={selectedLayer.color || '#ffffff'}
                        onChange={(e) => updateLayer(selectedLayer.id, { color: e.target.value })}
                        sx={{
                          width: 32,
                          height: 28,
                          p: 0,
                          border: '1px solid rgba(255,255,255,0.2)',
                          borderRadius: 1,
                          bgcolor: 'transparent',
                          cursor: 'pointer',
                        }}
                      />
                      <Box
                        component="input"
                        aria-label="Text color hex"
                        value={selectedLayer.color || '#ffffff'}
                        onChange={(e) => updateLayer(selectedLayer.id, { color: e.target.value })}
                        sx={compactInputSx}
                      />
                      <NumField
                        label="Font size"
                        min={4}
                        value={selectedLayer.fontSize}
                        onChange={(v) => updateLayer(selectedLayer.id, { fontSize: Math.max(4, v || 4) })}
                      />
                    </Box>
                    <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', mt: 0.75 }}>
                      <Select
                        size="small"
                        value={selectedLayer.fontFamily || ASSET_FONTS[0].value}
                        onChange={(e) => updateLayer(selectedLayer.id, { fontFamily: e.target.value })}
                        sx={{ flex: 1, fontSize: 10.5, height: 30 }}
                      >
                        {fontOptions.map((f) => (
                          <MenuItem key={f.value} value={f.value} sx={{ fontSize: 11, fontFamily: f.value }}>
                            {f.label}
                          </MenuItem>
                        ))}
                      </Select>
                      <ToggleButtonGroup size="small" exclusive value={selectedLayer.align || 'left'}>
                        <ToggleButton
                          value="left"
                          aria-label="Align left"
                          onClick={() => updateLayer(selectedLayer.id, { align: 'left' })}
                          sx={{ p: 0.4 }}
                        >
                          <FormatAlignLeftIcon sx={{ fontSize: 15 }} />
                        </ToggleButton>
                        <ToggleButton
                          value="center"
                          aria-label="Align center"
                          onClick={() => updateLayer(selectedLayer.id, { align: 'center' })}
                          sx={{ p: 0.4 }}
                        >
                          <FormatAlignCenterIcon sx={{ fontSize: 15 }} />
                        </ToggleButton>
                        <ToggleButton
                          value="right"
                          aria-label="Align right"
                          onClick={() => updateLayer(selectedLayer.id, { align: 'right' })}
                          sx={{ p: 0.4 }}
                        >
                          <FormatAlignRightIcon sx={{ fontSize: 15 }} />
                        </ToggleButton>
                      </ToggleButtonGroup>
                      <ToggleButton
                        size="small"
                        value="bold"
                        selected={Number(selectedLayer.fontWeight) >= 600}
                        aria-label="Bold"
                        onClick={() =>
                          updateLayer(selectedLayer.id, {
                            fontWeight: Number(selectedLayer.fontWeight) >= 600 ? 400 : 700,
                          })
                        }
                        sx={{ p: 0.4 }}
                      >
                        <FormatBoldIcon sx={{ fontSize: 15 }} />
                      </ToggleButton>
                      <ToggleButton
                        size="small"
                        value="italic"
                        selected={selectedLayer.fontStyle === 'italic'}
                        aria-label="Italic"
                        onClick={() =>
                          updateLayer(selectedLayer.id, {
                            fontStyle: selectedLayer.fontStyle === 'italic' ? 'normal' : 'italic',
                          })
                        }
                        sx={{ p: 0.4 }}
                      >
                        <FormatItalicIcon sx={{ fontSize: 15 }} />
                      </ToggleButton>
                    </Box>
                  </>
                )}
                {selectedLayer.type === 'image' && (
                  <Box sx={{ display: 'flex', gap: 0.5, mb: 0.75 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => pickImage('replace')}
                      sx={{ textTransform: 'none', fontSize: 10, py: 0.2 }}
                    >
                      Replace image
                    </Button>
                  </Box>
                )}
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 0.5, mt: 0.75 }}>
                  <NumField label="X" value={selectedLayer.x} onChange={(v) => updateLayer(selectedLayer.id, { x: v })} />
                  <NumField label="Y" value={selectedLayer.y} onChange={(v) => updateLayer(selectedLayer.id, { y: v })} />
                  <NumField
                    label="Width"
                    min={1}
                    value={selectedLayer.width}
                    onChange={(v) => updateLayer(selectedLayer.id, { width: Math.max(1, v) })}
                  />
                  <NumField
                    label="Height"
                    min={1}
                    value={selectedLayer.height}
                    onChange={(v) => updateLayer(selectedLayer.id, { height: Math.max(1, v) })}
                  />
                  <NumField
                    label="Rotate"
                    value={selectedLayer.rotation || 0}
                    onChange={(v) => updateLayer(selectedLayer.id, { rotation: v })}
                  />
                </Box>
                <Box sx={{ mt: 0.5 }}>
                  <AdjustSlider
                    label="Layer opacity"
                    min={0}
                    max={100}
                    suffix="%"
                    value={selectedLayer.opacity ?? 100}
                    onChange={(v) => updateLayer(selectedLayer.id, { opacity: v })}
                  />
                </Box>
              </Box>
            )}

            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={sectionSx}>Color & light</Box>
                <Box sx={{ flex: 1 }} />
                <Button
                  size="small"
                  color="inherit"
                  onClick={() => {
                    setAdjustments({ ...DEFAULT_ADJUSTMENTS })
                    setTint({ ...DEFAULT_TINT })
                  }}
                  sx={{ textTransform: 'none', fontSize: 9.5, minWidth: 0, px: 0.5, py: 0, mb: 0.5 }}
                >
                  Reset
                </Button>
              </Box>
              <AdjustSlider
                label="Brightness"
                min={40}
                max={200}
                suffix="%"
                value={adjustments.brightness}
                onChange={(v) => setAdjust('brightness', v)}
              />
              <AdjustSlider
                label="Contrast"
                min={40}
                max={200}
                suffix="%"
                value={adjustments.contrast}
                onChange={(v) => setAdjust('contrast', v)}
              />
              <AdjustSlider
                label="Saturation"
                min={0}
                max={200}
                suffix="%"
                value={adjustments.saturation}
                onChange={(v) => setAdjust('saturation', v)}
              />
              <AdjustSlider
                label="Hue"
                min={-180}
                max={180}
                suffix="°"
                value={adjustments.hue}
                onChange={(v) => setAdjust('hue', v)}
              />
              <AdjustSlider
                label="Blur"
                min={0}
                max={10}
                suffix="px"
                value={adjustments.blur}
                onChange={(v) => setAdjust('blur', v)}
              />
              <Box sx={{ display: 'grid', gridTemplateColumns: '74px 32px minmax(0,1fr) minmax(78px, 0.8fr)', alignItems: 'center', gap: 0.75, mt: 0.5 }}>
                <Typography sx={{ fontSize: 10, color: 'rgba(255,255,255,0.65)' }}>Tint</Typography>
                <Box
                  component="input"
                  type="color"
                  aria-label="Tint color"
                  value={tint.color || '#ffffff'}
                  onChange={(e) => setTint((t) => ({ ...t, color: e.target.value }))}
                  sx={{
                    width: 32,
                    height: 26,
                    p: 0,
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: 1,
                    bgcolor: 'transparent',
                    cursor: 'pointer',
                  }}
                />
                <Select
                  size="small"
                  value={tint.blend || 'multiply'}
                  onChange={(e) => setTint((t) => ({ ...t, blend: e.target.value }))}
                  sx={{ fontSize: 10.5, height: 28 }}
                >
                  {TINT_BLENDS.map((b) => (
                    <MenuItem key={b.value} value={b.value} sx={{ fontSize: 11 }}>
                      {b.label}
                    </MenuItem>
                  ))}
                </Select>
                <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.5)', textAlign: 'right' }}>
                  {Math.round(tint.strength || 0)}%
                </Typography>
              </Box>
              <AdjustSlider
                label="Tint strength"
                min={0}
                max={100}
                suffix="%"
                value={tint.strength ?? 0}
                onChange={(v) => setTint((t) => ({ ...t, strength: v }))}
              />
            </Box>

            <Box>
              <Box sx={sectionSx}>Placement in scene</Box>
              <AdjustSlider
                label="Opacity"
                min={0}
                max={100}
                suffix="%"
                value={transform.opacity ?? 100}
                onChange={(v) => setTransform((t) => ({ ...t, opacity: v }))}
              />
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr)) 1fr 1fr', gap: 0.5, alignItems: 'end' }}>
                <NumField label="X" value={transform.x} onChange={(v) => setTransform((t) => ({ ...t, x: v }))} />
                <NumField label="Y" value={transform.y} onChange={(v) => setTransform((t) => ({ ...t, y: v }))} />
                <NumField
                  label="Width"
                  min={10}
                  value={transform.width}
                  onChange={(v) => {
                    const width = Math.max(10, v || 10)
                    const aspect = (asset.width || 1) / (asset.height || 1)
                    setTransform((t) => ({ ...t, width, height: Math.max(10, Math.round(width / aspect)) }))
                  }}
                />
                <NumField
                  label="Height"
                  min={10}
                  value={transform.height}
                  onChange={(v) => {
                    const height = Math.max(10, v || 10)
                    const aspect = (asset.width || 1) / (asset.height || 1)
                    setTransform((t) => ({ ...t, height, width: Math.max(10, Math.round(height * aspect)) }))
                  }}
                />
                <NumField
                  label="Rotate"
                  value={transform.rotation || 0}
                  onChange={(v) => setTransform((t) => ({ ...t, rotation: v }))}
                />
                <Box sx={{ display: 'flex', gap: 0.4 }}>
                  <Button
                    size="small"
                    variant={transform.flipH ? 'contained' : 'outlined'}
                    onClick={() => setTransform((t) => ({ ...t, flipH: !t.flipH }))}
                    sx={{ textTransform: 'none', fontSize: 9.5, px: 0.5, minWidth: 0, flex: 1, py: 0.25 }}
                  >
                    Flip H
                  </Button>
                  <Button
                    size="small"
                    variant={transform.flipV ? 'contained' : 'outlined'}
                    onClick={() => setTransform((t) => ({ ...t, flipV: !t.flipV }))}
                    sx={{ textTransform: 'none', fontSize: 9.5, px: 0.5, minWidth: 0, flex: 1, py: 0.25 }}
                  >
                    Flip V
                  </Button>
                </Box>
              </Box>
            </Box>
          </Box>
        </Box>
        {error && (
          <Typography role="alert" sx={{ fontSize: 11, color: '#f44336', mt: 1 }}>
            {error}
          </Typography>
        )}
        <Box
          component="input"
          ref={imageInputRef}
          type="file"
          accept="image/*"
          sx={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) handleImageInput(f)
            e.target.value = ''
          }}
        />
      </DialogContent>
      <DialogActions>
        <Button color="inherit" size="small" onClick={onClose} disabled={busy} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          size="small"
          variant="outlined"
          onClick={download}
          disabled={busy}
          sx={{ textTransform: 'none' }}
        >
          Download PNG
        </Button>
        <Button
          size="small"
          variant="contained"
          onClick={apply}
          disabled={busy || !layers.length}
          sx={{ textTransform: 'none' }}
        >
          {busy ? 'Working…' : 'Add to scene'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

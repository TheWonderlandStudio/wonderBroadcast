import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import Hint from './Hint.jsx'

const READY_MADE = [
  {
    id: 'rm-screen-camera',
    name: 'Screen capture with camera',
    sources: [
      {
        type: 'camera',
        name: 'Camera',
        stream: null,
        muted: false,
        volume: 1,
        transform: { x: 1580, y: 880, width: 320, height: 180, rotation: 0, opacity: 100 },
      },
      {
        type: 'screen',
        name: 'Screen',
        stream: null,
        muted: false,
        volume: 1,
        transform: { x: 0, y: 0, width: 1920, height: 1080, rotation: 0, opacity: 100 },
      },
    ],
  },
]

export default function PresetsPanel({ canvas, onApply, onConnect, panelRef }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState([])
  const [presetName, setPresetName] = useState('')
  const [selected, setSelected] = useState(null)
  const containerRef = useRef(null)
  const dragRef = useRef(null)
  const appliedRef = useRef(false)

  useEffect(() => {
    if (panelRef) {
      panelRef.current = {
        updateSource: (index, source) => {
          setDraft((d) =>
            d.map((s, i) =>
              i === index
                ? {
                    ...s,
                    stream: source.stream || s.stream,
                    type: source.type || s.type,
                  }
                : s,
            ),
          )
        },
      }
    }
    return () => {
      if (panelRef) panelRef.current = null
    }
  }, [panelRef])

  const cw = canvas?.width || 1920
  const ch = canvas?.height || 1080

  const openPreview = (p) => {
    setDraft(JSON.parse(JSON.stringify(p.sources || [])))
    setPresetName(p.name)
    setSelected(null)
    appliedRef.current = false
    setOpen(true)
  }

  const apply = () => {
    appliedRef.current = true
    onApply?.(draft, presetName)
    setOpen(false)
  }

  const close = () => {
    if (!appliedRef.current) {
      draft.forEach((s) => s.stream?.getTracks().forEach((t) => t.stop()))
    }
    setOpen(false)
  }

  const updateTransform = (index, patch) => {
    setDraft((d) =>
      d.map((s, i) =>
        i === index
          ? { ...s, transform: { ...s.transform, ...patch } }
          : s,
      ),
    )
  }

  const connectSource = async (index, type) => {
    try {
      const s =
        type === 'camera'
          ? await navigator.mediaDevices.getUserMedia({ video: true })
          : await navigator.mediaDevices.getDisplayMedia({ video: true })
      setDraft((d) =>
        d.map((src, i) =>
          i === index
            ? {
                ...src,
                stream: s,
              }
            : src,
        ),
      )
    } catch (e) {}
  }

  useEffect(() => {
    if (!open) return
    const onMove = (e) => {
      const drag = dragRef.current
      if (!drag || !containerRef.current) return
      const r = containerRef.current.getBoundingClientRect()
      const dx = ((e.clientX - drag.startClientX) / r.width) * cw
      const dy = ((e.clientY - drag.startClientY) / r.height) * ch
      if (drag.type === 'move') {
        updateTransform(drag.index, {
          x: Math.round(drag.start.x + dx),
          y: Math.round(drag.start.y + dy),
        })
      } else if (drag.type === 'resize') {
        updateTransform(drag.index, {
          width: Math.max(10, Math.round(drag.start.w + dx)),
          height: Math.max(10, Math.round(drag.start.h + dy)),
        })
      }
    }
    const onUp = () => {
      dragRef.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [open, cw, ch])

  const startDrag = (index, type, e) => {
    e.preventDefault()
    e.stopPropagation()
    setSelected(index)
    const s = draft[index]
    const t = s.transform || {}
    dragRef.current = {
      type,
      index,
      startClientX: e.clientX,
      startClientY: e.clientY,
      start: { x: t.x || 0, y: t.y || 0, w: t.width || 100, h: t.height || 100 },
    }
  }

  return (
    <Box data-tour="presets" sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, p: 1, gap: 1, bgcolor: '#141414' }}>
      <Typography sx={{ fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>
        Presets
      </Typography>
      {READY_MADE.map((p) => (
        <Box
          key={p.id}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
            p: 0.75,
            bgcolor: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 1.5,
          }}
        >
          <Typography sx={{ flex: 1, fontSize: 11.5, color: 'rgba(255,255,255,0.85)' }}>
            {p.name}
          </Typography>
          <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.45)' }}>
            {(p.sources || []).length} sources
          </Typography>
          <Hint title="Preview and apply preset">
            <Button size="small" onClick={() => openPreview(p)} startIcon={<PlayArrowIcon />} sx={{ textTransform: 'none', minWidth: 0, px: 1 }}>
              Apply
            </Button>
          </Hint>
        </Box>
      ))}

      <Dialog open={open} onClose={close} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>Preview preset</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.7)' }}>
            Preview
          </Typography>
          <Box
            ref={containerRef}
            sx={{
              position: 'relative',
              width: '100%',
              paddingBottom: `${(ch / cw) * 100}%`,
              bgcolor: '#000',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: 1,
              overflow: 'hidden',
              touchAction: 'none',
            }}
          >
            {[...draft].reverse().map((s, revIdx) => {
              const i = draft.length - 1 - revIdx
              const t = s.transform || {}
              const left = ((t.x || 0) / cw) * 100
              const top = ((t.y || 0) / ch) * 100
              const width = ((t.width || 100) / cw) * 100
              const height = ((t.height || 100) / ch) * 100
              const isCamera = s.type === 'camera'
              return (
                <Box
                  key={i}
                  onPointerDown={(e) => startDrag(i, 'move', e)}
                  sx={{
                    position: 'absolute',
                    left: `${left}%`,
                    top: `${top}%`,
                    width: `${width}%`,
                    height: `${height}%`,
                    border: 2,
                    borderColor: selected === i ? '#ffffff' : (isCamera ? '#4caf50' : '#2196f3'),
                    bgcolor: s.stream ? 'transparent' : (isCamera ? 'rgba(76,175,80,0.35)' : 'rgba(33,150,243,0.25)'),
                    cursor: 'move',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    fontSize: 10,
                  }}
                >
                  {s.stream ? (
                    <Box
                      component="video"
                      autoPlay
                      muted
                      playsInline
                      ref={(el) => {
                        if (el) el.srcObject = s.stream
                      }}
                      sx={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        pointerEvents: 'none',
                        display: 'block',
                      }}
                    />
                  ) : (
                    s.name || s.type
                  )}
                </Box>
              )
            })}
          </Box>

          {draft.map((s, i) => (
            <Box key={i} sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography sx={{ flex: 1, fontSize: 11, color: 'rgba(255,255,255,0.7)' }}>
                {s.name || s.type}
              </Typography>
              {s.stream ? (
                <Typography sx={{ fontSize: 10, color: '#4caf50' }}>Connected</Typography>
              ) : (
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => onConnect?.(s.type, i)}
                  sx={{ textTransform: 'none' }}
                >
                  Connect {s.type}
                </Button>
              )}
            </Box>
          ))}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" size="small" onClick={close}>
            Cancel
          </Button>
          <Button variant="contained" size="small" onClick={apply}>
            Apply
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
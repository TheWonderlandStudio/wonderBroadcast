import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import TextField from '@mui/material/TextField'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import SmartToyIcon from '@mui/icons-material/SmartToy'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import Hint from './Hint.jsx'

const TABS = [
  { id: 'presets', label: 'Presets' },
  { id: 'assits', label: 'Assits' },
]

const AI_KEY_STORAGE = 'broadcast.aiKey'

const humanize = (name) =>
  name
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim()

const loadImageSize = (url) =>
  new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight })
    img.onerror = () => resolve({ width: 0, height: 0 })
    img.src = url
  })

const ASSET_URLS = import.meta.glob('/src/assits/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

const ASSET_PACKS = (() => {
  const packs = new Map()
  Object.entries(ASSET_URLS).forEach(([path, url]) => {
    const parts = path.replace(/^\/src\/assits\//, '').split('/')
    if (parts.length < 3) return
    const pack = parts[0]
    const file = parts[parts.length - 1]
    const dir = parts[parts.length - 2]
    const group = /alert/i.test(dir) ? 'Alerts' : /panel/i.test(dir) ? 'Panels' : humanize(dir)
    if (!packs.has(pack)) packs.set(pack, { name: humanize(pack), items: [] })
    packs.get(pack).items.push({
      id: path,
      url,
      name: humanize(file),
      group,
    })
  })
  return [...packs.values()]
    .map((pack) => {
      const items = pack.items.sort((a, b) =>
        a.group === b.group ? a.name.localeCompare(b.name) : a.group === 'Alerts' ? -1 : 1,
      )
      return { ...pack, items, groups: [...new Set(items.map((i) => i.group))] }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
})()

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

const AI_GREETING =
  'Hi! Tell me what kind of stream you want to set up. For example: "gaming stream with facecam and a starting soon screen", or ask "How do I add Twitch chat?" I will give you steps for this app.'

const AI_SYSTEM_PROMPT = `You are the setup assistant inside Wonder Broadcast, a browser-based live streaming studio.
Answer with short, clear setup steps using the exact panel and button names of this app.
App layout: top row has Presets panel, Preview, and Live chat. Bottom row has Scenes, Sources, Audio mixer, and Controls.
- Presets panel has an "AI Setup Chat" button, a content area, and two tabs at the bottom: Presets and Assits.
- Presets: ready-made layouts. Click Apply to preview, drag and resize sources on the canvas, then click Apply again to create a new scene.
- Assits: overlay packs (${ASSET_PACKS.map((p) => p.name).join(', ')}). Open a pack, click an Alert or Panel asset to edit its position and size, then click "Add to scene". The image is added as an editable image source.
- Sources: the + button in the Sources panel adds Captions (Sarvam), Camera, Screen capture, Window capture, Image, Video, Audio file, Microphone, Text, or Browser. Image, video, and audio files can also be dragged into the add dialog.
- Preview: click a source to select it. Drag to move, drag the handles to resize, and use the handles to rotate. Right-click for more actions. The gear button in the Sources panel opens source settings (position, size, rotation, opacity, crop).
- Live chat: click + in the Live chat panel to pick a platform, paste a YouTube, Twitch, Facebook, Kick, or other chat link, then click Load. Use the edit icon to change the link and the pop-out icon to open chat in a separate window.
- Controls: connect YouTube, Twitch, Facebook, Instagram, X, TikTok, Kick, LinkedIn, or Custom RTMP, then click Start stream. Stream keys are set in each platform's connection box.
- Captions (Sarvam): add the Captions source, paste a Sarvam API key, pick a language, set the caption window in seconds, and style the text. Captions use the microphone.
You cannot click the app for the user. Give practical instructions and mention which panel to use. If the user writes in Hindi or Hinglish, reply in the same style.`

export default function PresetsPanel({ canvas, onApply, onConnect, onAddAsset, panelRef }) {
  const [open, setOpen] = useState(false)
  const [dialogMode, setDialogMode] = useState('preset')
  const [tab, setTab] = useState('presets')
  const [openPack, setOpenPack] = useState(null)
  const [draft, setDraft] = useState([])
  const [presetName, setPresetName] = useState('')
  const [selected, setSelected] = useState(null)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiKey, setAiKey] = useState(() => {
    try {
      return sessionStorage.getItem(AI_KEY_STORAGE) || ''
    } catch (e) {
      return ''
    }
  })
  const [aiMessages, setAiMessages] = useState([{ role: 'assistant', content: AI_GREETING }])
  const [aiInput, setAiInput] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const containerRef = useRef(null)
  const dragRef = useRef(null)
  const appliedRef = useRef(false)
  const aiScrollRef = useRef(null)

  useEffect(() => {
    if (aiScrollRef.current) aiScrollRef.current.scrollTop = aiScrollRef.current.scrollHeight
  }, [aiMessages, aiLoading])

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

  const aiKeyChange = (value) => {
    setAiKey(value)
    try {
      sessionStorage.setItem(AI_KEY_STORAGE, value)
    } catch (e) {}
  }

  const sendAi = async () => {
    const text = aiInput.trim()
    if (!text || aiLoading) return
    const key = aiKey.trim()
    if (!key) {
      setAiError('Enter your Sarvam API key to use AI chat.')
      return
    }
    const history = [...aiMessages, { role: 'user', content: text }]
    setAiMessages(history)
    setAiInput('')
    setAiError('')
    setAiLoading(true)
    try {
      const res = await fetch('https://api.sarvam.ai/v2/chat/completions', {
        method: 'POST',
        headers: {
          'api-subscription-key': key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'sarvam-105b-conversations',
          messages: [{ role: 'system', content: AI_SYSTEM_PROMPT }, ...history],
        }),
      })
      if (!res.ok) {
        let detail = ''
        try {
          const j = await res.json()
          detail = j?.error?.message || j?.detail || ''
        } catch (e) {}
        throw new Error(`AI request failed (${res.status})${detail ? `: ${detail}` : ''}`)
      }
      const data = await res.json()
      const reply = data?.choices?.[0]?.message?.content || 'No reply from AI.'
      setAiMessages((m) => [...m, { role: 'assistant', content: reply }])
    } catch (e) {
      setAiError(e?.message || 'AI request failed. Check your network and API key.')
    } finally {
      setAiLoading(false)
    }
  }

  const openPreview = (p) => {
    setDialogMode('preset')
    setDraft(JSON.parse(JSON.stringify(p.sources || [])))
    setPresetName(p.name)
    setSelected(null)
    appliedRef.current = false
    setOpen(true)
  }

  const openAssetEditor = async (item) => {
    const natural = await loadImageSize(item.url)
    const iw = natural.width || cw
    const ih = natural.height || ch
    const scale = Math.min(1, cw / iw, ch / ih)
    const width = Math.round(iw * scale)
    const height = Math.round(ih * scale)
    setDialogMode('asset')
    setDraft([
      {
        type: 'image',
        name: item.name,
        url: item.url,
        transform: {
          x: Math.round((cw - width) / 2),
          y: Math.round((ch - height) / 2),
          width,
          height,
          rotation: 0,
          opacity: 100,
        },
      },
    ])
    setPresetName(item.name)
    setSelected(0)
    appliedRef.current = false
    setOpen(true)
  }

  const apply = () => {
    if (!draft.length) return
    appliedRef.current = true
    if (dialogMode === 'asset') {
      onAddAsset?.({
        url: draft[0].url,
        name: draft[0].name,
        transform: draft[0].transform,
      })
      setOpen(false)
      return
    }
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
      <Button
        variant="contained"
        fullWidth
        startIcon={<SmartToyIcon />}
        onClick={() => {
          setAiOpen((v) => !v)
          setAiError('')
        }}
        aria-expanded={aiOpen}
        sx={{
          flexShrink: 0,
          textTransform: 'none',
          fontSize: 12,
          fontWeight: 600,
          borderRadius: 2,
          py: 0.75,
          color: '#ffffff',
          background: aiOpen
            ? 'linear-gradient(90deg, #1f3fbf 0%, #6329bf 100%)'
            : 'linear-gradient(90deg, #2b5cff 0%, #8b3dff 100%)',
          '&:hover': {
            background: 'linear-gradient(90deg, #3b6bff 0%, #9b4dff 100%)',
          },
        }}
      >
        {aiOpen ? 'Close AI Setup Chat' : 'AI Setup Chat'}
      </Button>

      {aiOpen && (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <TextField
            size="small"
            fullWidth
            type="password"
            label="Sarvam API key"
            value={aiKey}
            onChange={(e) => aiKeyChange(e.target.value)}
            sx={{ flexShrink: 0 }}
          />
          <Box
            ref={aiScrollRef}
            sx={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
              p: 1,
              bgcolor: 'rgba(0,0,0,0.3)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 1.5,
            }}
          >
            {aiMessages.map((m, i) => (
              <Box
                key={i}
                sx={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '92%',
                  px: 1,
                  py: 0.6,
                  borderRadius: 2,
                  bgcolor: m.role === 'user' ? '#2b5cff' : 'rgba(255,255,255,0.08)',
                  color: '#ffffff',
                  fontSize: 11.5,
                  lineHeight: 1.45,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {m.content}
              </Box>
            ))}
            {aiLoading && (
              <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>Thinking…</Typography>
            )}
          </Box>
          {aiError && (
            <Typography role="alert" sx={{ fontSize: 11, color: '#f44336', flexShrink: 0 }}>
              {aiError}
            </Typography>
          )}
          <Box sx={{ display: 'flex', gap: 0.75, flexShrink: 0 }}>
            <TextField
              size="small"
              fullWidth
              multiline
              maxRows={3}
              placeholder="Tell AI what to set up..."
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  sendAi()
                }
              }}
              sx={{ flex: 1, minWidth: 0 }}
            />
            <Button
              variant="contained"
              size="small"
              onClick={sendAi}
              disabled={aiLoading || !aiInput.trim()}
              sx={{ textTransform: 'none', alignSelf: 'flex-end', minWidth: 0, px: 1.25 }}
            >
              Send
            </Button>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
            <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.45)' }}>
              Key is kept for this browser session only.
            </Typography>
            <Button
              size="small"
              color="inherit"
              disabled={aiLoading}
              onClick={() => {
                setAiMessages([{ role: 'assistant', content: AI_GREETING }])
                setAiError('')
              }}
              sx={{ textTransform: 'none', fontSize: 10, minWidth: 0, px: 0.75 }}
            >
              Clear chat
            </Button>
          </Box>
        </Box>
      )}

      {!aiOpen && tab === 'presets' && (
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1, pr: 0.25 }}>
          {READY_MADE.map((p) => (
            <Box
              key={p.id}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                p: 0.75,
                flexShrink: 0,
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
        </Box>
      )}

      {!aiOpen && tab === 'assits' && (
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 0.75, pr: 0.25 }}>
          <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.5)', flexShrink: 0 }}>
            Click an asset to edit and add it to the current scene.
          </Typography>
          {ASSET_PACKS.map((pack) => {
            const isOpen = openPack === pack.name
            return (
              <Box
                key={pack.name}
                sx={{
                  flexShrink: 0,
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 1.5,
                  bgcolor: 'rgba(255,255,255,0.04)',
                  overflow: 'hidden',
                }}
              >
                <Box
                  component="button"
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenPack(isOpen ? null : pack.name)}
                  sx={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.75,
                    p: 0.75,
                    bgcolor: 'transparent',
                    border: 0,
                    color: 'rgba(255,255,255,0.88)',
                    font: 'inherit',
                    cursor: 'pointer',
                    textAlign: 'left',
                    '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' },
                  }}
                >
                  {isOpen ? (
                    <ExpandMoreIcon sx={{ fontSize: 16 }} />
                  ) : (
                    <ChevronRightIcon sx={{ fontSize: 16 }} />
                  )}
                  <Typography sx={{ flex: 1, fontSize: 11.5, fontWeight: 600 }}>{pack.name}</Typography>
                  <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.45)' }}>
                    {pack.items.length} files
                  </Typography>
                </Box>
                {isOpen && (
                  <Box sx={{ px: 0.75, pb: 0.75, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                    {pack.groups.map((group) => (
                      <Box key={group}>
                        <Typography
                          sx={{
                            fontSize: 9.5,
                            textTransform: 'uppercase',
                            letterSpacing: 0.6,
                            color: 'rgba(255,255,255,0.45)',
                            mb: 0.5,
                          }}
                        >
                          {group}
                        </Typography>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))', gap: 0.75 }}>
                          {pack.items
                            .filter((item) => item.group === group)
                            .map((item) => (
                              <Hint key={item.id} title={`Edit and add ${item.name} to scene`}>
                                <Box
                                  component="button"
                                  type="button"
                                  onClick={() => openAssetEditor(item)}
                                  sx={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 0.4,
                                    p: 0.4,
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    borderRadius: 1,
                                    bgcolor: 'rgba(0,0,0,0.25)',
                                    cursor: 'pointer',
                                    font: 'inherit',
                                    color: 'inherit',
                                    '&:hover': {
                                      borderColor: 'rgba(255,255,255,0.35)',
                                      bgcolor: 'rgba(255,255,255,0.08)',
                                    },
                                  }}
                                >
                                  <Box
                                    component="img"
                                    src={item.url}
                                    alt={item.name}
                                    loading="lazy"
                                    sx={{
                                      width: '100%',
                                      height: 44,
                                      objectFit: 'contain',
                                      display: 'block',
                                      pointerEvents: 'none',
                                    }}
                                  />
                                  <Typography
                                    sx={{
                                      fontSize: 8.5,
                                      lineHeight: 1.15,
                                      color: 'rgba(255,255,255,0.65)',
                                      width: '100%',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                      textAlign: 'center',
                                    }}
                                  >
                                    {item.name}
                                  </Typography>
                                </Box>
                              </Hint>
                            ))}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            )
          })}
        </Box>
      )}

      <Box
        role="tablist"
        aria-label="Presets and assets"
        sx={{
          display: 'flex',
          gap: 0.4,
          p: 0.4,
          bgcolor: 'rgba(255,255,255,0.05)',
          borderRadius: 2,
          flexShrink: 0,
        }}
      >
        {TABS.map((t) => (
          <Box
            key={t.id}
            component="button"
            type="button"
            role="tab"
            aria-selected={tab === t.id && !aiOpen}
            onClick={() => {
              setTab(t.id)
              setAiOpen(false)
            }}
            sx={{
              flex: 1,
              py: 0.6,
              px: 1,
              border: 0,
              borderRadius: 1.5,
              font: 'inherit',
              fontSize: 11.5,
              fontWeight: 600,
              cursor: 'pointer',
              bgcolor: tab === t.id ? 'rgba(255,255,255,0.14)' : 'transparent',
              color: tab === t.id ? '#ffffff' : 'rgba(255,255,255,0.6)',
              transition: 'background-color 120ms',
            }}
          >
            {t.label}
          </Box>
        ))}
      </Box>

      <Dialog open={open} onClose={close} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>
          {dialogMode === 'asset' ? `Edit asset: ${presetName}` : 'Preview preset'}
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.7)' }}>
            {dialogMode === 'asset' ? 'Drag to move. Drag the corner handle to resize.' : 'Preview'}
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
              const isImage = s.type === 'image' && Boolean(s.url)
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
                    bgcolor: s.stream || isImage ? 'transparent' : (isCamera ? 'rgba(76,175,80,0.35)' : 'rgba(33,150,243,0.25)'),
                    cursor: 'move',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    fontSize: 10,
                    touchAction: 'none',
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
                  ) : isImage ? (
                    <Box
                      component="img"
                      src={s.url}
                      alt=""
                      sx={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'fill',
                        pointerEvents: 'none',
                        display: 'block',
                      }}
                    />
                  ) : (
                    s.name || s.type
                  )}
                  {selected === i && (
                    <Box
                      role="button"
                      aria-label="Resize"
                      onPointerDown={(e) => startDrag(i, 'resize', e)}
                      sx={{
                        position: 'absolute',
                        right: 0,
                        bottom: 0,
                        width: 14,
                        height: 14,
                        bgcolor: '#ffffff',
                        border: '2px solid #2196f3',
                        cursor: 'nwse-resize',
                        zIndex: 2,
                        touchAction: 'none',
                      }}
                    />
                  )}
                </Box>
              )
            })}
          </Box>

          {dialogMode === 'asset' ? (
            <Typography sx={{ mt: 1, fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>
              {draft[0]?.name} · {draft[0]?.transform?.width || 0} × {draft[0]?.transform?.height || 0} px
            </Typography>
          ) : (
            draft.map((s, i) => (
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
            ))
          )}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" size="small" onClick={close}>
            Cancel
          </Button>
          <Button variant="contained" size="small" onClick={apply} sx={{ textTransform: 'none' }}>
            {dialogMode === 'asset' ? 'Add to scene' : 'Apply'}
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  )
}

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Badge from '@mui/material/Badge'
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Typography from '@mui/material/Typography'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import AddIcon from '@mui/icons-material/Add'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import AudiotrackIcon from '@mui/icons-material/Audiotrack'
import MicIcon from '@mui/icons-material/Mic'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import DeleteIcon from '@mui/icons-material/Delete'
import FacebookIcon from '@mui/icons-material/Facebook'
import InstagramIcon from '@mui/icons-material/Instagram'
import LinkedInIcon from '@mui/icons-material/LinkedIn'
import XIcon from '@mui/icons-material/X'
import YouTubeIcon from '@mui/icons-material/YouTube'
import FormatAlignCenterIcon from '@mui/icons-material/FormatAlignCenter'
import FormatAlignLeftIcon from '@mui/icons-material/FormatAlignLeft'
import FormatAlignRightIcon from '@mui/icons-material/FormatAlignRight'
import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import ImageIcon from '@mui/icons-material/Image'
import FaceIcon from '@mui/icons-material/Face'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import LanguageIcon from '@mui/icons-material/Language'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import MonitorIcon from '@mui/icons-material/Monitor'
import MovieIcon from '@mui/icons-material/Movie'
import PaidOutlinedIcon from '@mui/icons-material/PaidOutlined'
import SettingsIcon from '@mui/icons-material/Settings'
import TextFieldsIcon from '@mui/icons-material/TextFields'
import ChatBubbleIcon from '@mui/icons-material/ChatBubble'
import VideocamIcon from '@mui/icons-material/Videocam'
import FileCopyIcon from '@mui/icons-material/FileCopy'
import WindowIcon from '@mui/icons-material/Window'
import VisibilityIcon from '@mui/icons-material/Visibility'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import VolumeOffIcon from '@mui/icons-material/VolumeOff'
import VolumeUpIcon from '@mui/icons-material/VolumeUp'
import HearingIcon from '@mui/icons-material/Hearing'
import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import FormControlLabel from '@mui/material/FormControlLabel'
import Select from '@mui/material/Select'
import Slider from '@mui/material/Slider'
import Snackbar from '@mui/material/Snackbar'
import Switch from '@mui/material/Switch'
import Frame from './components/Frame.jsx'
import LiveChatPanel from './components/LiveChatPanel.jsx'
import SuperChatReader from './components/SuperChatReader.jsx'
import GuestVtuberDialog, { GuestVoiceFields, GuestVoicePicker, useGuestVoice } from './components/GuestVtuberDialog.jsx'
import { normalizeGuestVoice } from './guestVoice.js'
import { createStudioHistory, restoreSceneLayout, studioHistoryShortcut } from './studioHistory.js'
import PresetsPanel from './components/PresetsPanel.jsx'
import Hint from './components/Hint.jsx'
import Navbar from './components/Navbar.jsx'
import LandingPage from './components/LandingPage.jsx'
import LoginGate from './components/LoginGate.jsx'
import DesktopAuthBridge from './components/DesktopAuthBridge.jsx'
import AppTour from './components/AppTour.jsx'
import AvatarCanvas from './components/AvatarCanvas.jsx'
import RemoteCameraJoin from './components/RemoteCameraJoin.jsx'
import RemoteCameraView from './components/RemoteCameraView.jsx'
import {
  AVATAR_FRAMINGS,
  AVATAR_PRESETS,
  DEFAULT_AVATAR_VIEW,
  avatarPresetForSource,
  findAvatarPreset,
  normalizeAvatarView,
} from './vrmAvatar.js'
import {
  DEFAULT_AVATAR_MOTION,
  normalizeAvatarMotion,
  recenterAvatarMotion,
} from './avatarMotion.js'
import { loadSession, signOut, verifySession, wakeAuthBackend } from './auth.js'
import { removeCameraBackground } from './backgroundRemoval.js'
import { createHostCameraSession } from './peerCamera.js'
import { startSarvamCaptions, SARVAM_LANGUAGES } from './sarvamCaptions.js'
import ClosedCaptionIcon from '@mui/icons-material/ClosedCaption'

import {
  checkServerReachable,
  createPreviewStream,
  startRelayStream,
  startWhipStream,
} from './stream.js'

const MIN_HEIGHT = 80
const DEFAULT_HEIGHT = 300
const TOP_PANEL_COUNT = 4
const BOTTOM_PANEL_COUNT = 4
const MIN_PANEL_WIDTH = 48
const TRANSITION_TYPES = ['cut', 'fade', 'slide', 'dip', 'wipe']
const TRANSITION_DURATIONS = [150, 300, 500, 1000, 2000]

const clonePlain = (value) => {
  if (Array.isArray(value)) return value.map(clonePlain)
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out = {}
    for (const [key, item] of Object.entries(value)) out[key] = clonePlain(item)
    return out
  }
  return value
}

// Studio Mode keeps a snapshot of the Program scene so edits made in Preview
// only go live after the Transition button is pressed.
const cloneSceneForProgram = (scene) =>
  scene
    ? { ...scene, sources: (scene.sources || []).map((source) => clonePlain(source)) }
    : null
const SELECTED_BG = '#3b5875'

const tileSx = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 44,
  p: 0.25,
  bgcolor: '#232323',
  border: 1,
  borderColor: 'rgba(255, 255, 255, 0.14)',
  borderRadius: 2,
  color: 'rgba(255, 255, 255, 0.85)',
  font: 'inherit',
  fontSize: 9.5,
  lineHeight: 1.2,
  textAlign: 'center',
  whiteSpace: 'normal',
  overflow: 'hidden',
}

const selectedSx = {
  bgcolor: SELECTED_BG,
  borderColor: 'rgba(255, 255, 255, 0.14)',
  color: '#ffffff',
  fontWeight: 600,
}

const toolbarBtnSx = {
  color: 'rgba(255, 255, 255, 0.75)',
  '&:hover': { color: '#ffffff', bgcolor: 'rgba(255, 255, 255, 0.08)' },
}

const menuItemSx = {
  display: 'flex',
  alignItems: 'center',
  width: '100%',
  px: 1.5,
  py: 0.75,
  bgcolor: 'transparent',
  border: 0,
  color: 'inherit',
  font: 'inherit',
  fontSize: 12.5,
  textAlign: 'left',
  cursor: 'pointer',
  '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.1)' },
}

function SceneGrid({
  scenes,
  selectedId,
  onSelect,
  onAdd,
  onRename,
  onDelete,
  active,
  onActivate,
  studioMode = false,
  programId = null,
}) {
  const [menu, setMenu] = useState(null)
  const menuRef = useRef(null)
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState('')

  useEffect(() => {
    if (!menu) return
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenu(null)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenu(null)
    }
    const onClose = () => setMenu(null)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onClose)
    window.addEventListener('wheel', onClose, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onClose)
      window.removeEventListener('wheel', onClose)
    }
  }, [menu])

  const openRename = (id) => {
    const scene = scenes.find((s) => s.id === id)
    if (!scene) return
    setDraft(scene.name)
    setEditingId(id)
    setMenu(null)
  }

  const saveRename = () => {
    if (editingId == null) return
    const scene = scenes.find((s) => s.id === editingId)
    if (scene) onRename(editingId, draft.trim() || scene.name)
    setEditingId(null)
  }

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!active || editingId != null || selectedId == null) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        onDelete(selectedId)
      } else if (e.key === 'F2') {
        e.preventDefault()
        openRename(selectedId)
      } else if (e.key === 'Escape') {
        onSelect(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const handleContextMenu = (e) => {
    e.preventDefault()
    const tile = e.target.closest?.('[data-scene-id]')
    const sceneId = tile ? Number(tile.dataset.sceneId) : null
    if (sceneId != null) onSelect(sceneId)
    setMenu({
      x: Math.max(8, Math.min(e.clientX, window.innerWidth - 160)),
      y: Math.max(8, Math.min(e.clientY, window.innerHeight - 110)),
      sceneId,
    })
  }

  return (
    <>
      <Box
        data-tour="scenes"
        onPointerDown={() => onActivate?.()}
        onContextMenu={handleContextMenu}
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gridAutoRows: 'minmax(44px, 1fr)',
          gap: 1,
          p: 1.5,
          bgcolor: '#141414',
          height: '100%',
          minHeight: 0,
          overflowY: 'auto',
        }}
      >
        {scenes.map((scene) => (
          <Hint key={scene.id} title="Click to select, right-click for options">
            <Box
              data-scene-id={scene.id}
              data-selected={selectedId === scene.id || undefined}
              onClick={() => onSelect(scene.id)}
              sx={{
                ...tileSx,
                cursor: 'context-menu',
                ...(selectedId === scene.id && selectedSx),
              }}
            >
              <Box
                component="span"
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 0.25,
                  minWidth: 0,
                  maxWidth: '100%',
                }}
              >
                <Box
                  component="span"
                  sx={{
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {scene.name}
                </Box>
                {studioMode && (programId === scene.id || selectedId === scene.id) && (
                  <Box
                    component="span"
                    sx={{
                      fontSize: 7.5,
                      fontWeight: 700,
                      letterSpacing: 0.6,
                      lineHeight: 1,
                      color: programId === scene.id ? '#90caf9' : 'rgba(255, 255, 255, 0.55)',
                    }}
                  >
                    {programId === scene.id ? 'LIVE' : 'PREVIEW'}
                  </Box>
                )}
              </Box>
            </Box>
          </Hint>
        ))}
        <Hint title="Add scene">
          <Box
            component="button"
            type="button"
            aria-label="Add scene"
            onClick={onAdd}
            sx={{
              ...tileSx,
              cursor: 'pointer',
              borderStyle: 'dashed',
              bgcolor: 'transparent',
              color: 'rgba(255, 255, 255, 0.7)',
              '&:hover': {
                color: '#ffffff',
                borderColor: 'rgba(255, 255, 255, 0.5)',
              },
            }}
          >
            <AddIcon aria-hidden sx={{ fontSize: 18 }} />
          </Box>
        </Hint>
      </Box>
      {menu && (
        <Box
          ref={menuRef}
          role="menu"
          sx={{
            position: 'fixed',
            top: menu.y,
            left: menu.x,
            zIndex: 1300,
            minWidth: 150,
            py: 0.5,
            bgcolor: '#1e1e1e',
            color: 'rgba(255, 255, 255, 0.92)',
            borderRadius: 2,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
          }}
        >
          <Box
            component="button"
            type="button"
            role="menuitem"
            onClick={() => {
              onAdd()
              setMenu(null)
            }}
            sx={menuItemSx}
          >
            Add scene
          </Box>
          {menu.sceneId != null && (
            <>
              <Box
                component="button"
                type="button"
                role="menuitem"
                onClick={() => openRename(menu.sceneId)}
                sx={menuItemSx}
              >
                Rename
              </Box>
              <Box
                component="button"
                type="button"
                role="menuitem"
                onClick={() => {
                  onDelete(menu.sceneId)
                  setMenu(null)
                }}
                sx={{
                  ...menuItemSx,
                  color: '#f44336',
                  '&:hover': { bgcolor: 'rgba(244, 67, 54, 0.15)' },
                }}
              >
                Delete
              </Box>
            </>
          )}
        </Box>
      )}
      <Dialog open={editingId != null} onClose={() => setEditingId(null)}>
        <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>
          Rename scene
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            size="small"
            label="Scene name"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveRename()
              if (e.key === 'Escape') setEditingId(null)
            }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button color="inherit" size="small" onClick={() => setEditingId(null)}>
            Cancel
          </Button>
          <Button variant="contained" size="small" onClick={saveRename}>
            Rename
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

const VIDEO_STREAM_TYPES = ['camera', 'screen', 'window']

const SOURCE_ICONS = {
  captions: <ClosedCaptionIcon fontSize="small" />,
  camera: <VideocamIcon fontSize="small" />,
  'remote-camera': <VideocamIcon fontSize="small" />,
  'remote-vtuber': <FaceIcon fontSize="small" />,
  'guest-vtuber': <FaceIcon fontSize="small" />,
  screen: <MonitorIcon fontSize="small" />,
  window: <WindowIcon fontSize="small" />,
  image: <ImageIcon fontSize="small" />,
  avatar: <FaceIcon fontSize="small" />,
  video: <MovieIcon fontSize="small" />,
  text: <TextFieldsIcon fontSize="small" />,
  mic: <MicIcon fontSize="small" />,
  audio: <AudiotrackIcon fontSize="small" />,
  browser: <LanguageIcon fontSize="small" />,
  chat: <ChatBubbleIcon fontSize="small" />,
}

const SOURCE_OPTIONS = [
  { type: 'captions', label: 'Captions (Sarvam)' },
  { type: 'camera', label: 'Camera' },
  { type: 'remote-camera', label: 'Guest camera (P2P)' },
  { type: 'screen', label: 'Screen capture' },
  { type: 'window', label: 'Window capture' },
  { type: 'avatar', label: 'VTuber avatar' },
  { type: 'image', label: 'Image' },
  { type: 'video', label: 'Video' },
  { type: 'audio', label: 'Audio file' },
  { type: 'mic', label: 'Microphone' },
  { type: 'text', label: 'Text' },
  { type: 'browser', label: 'Browser' },
  { type: 'chat', label: 'Chat' },
]

// Extra VTuber sources live in the VTuber submenu, but the AI source form can
// request them too.
const SOURCE_PICKER_OPTIONS = [
  ...SOURCE_OPTIONS,
  { type: 'guest-vtuber', label: 'AI Guest VTuber' },
  { type: 'remote-vtuber', label: 'Guest VTuber (P2P)' },
]

const STUDIO_TOUR_STEPS = [
  {
    target: '[data-tour="add-source"]',
    title: 'Add a source',
    text: 'Click + to add a Camera, Screen, Image or Video, Text, Captions, VTuber or AI Guest VTuber. The + menu is open now.',
    placement: 'right',
    gap: 204,
  },
  {
    target: '[data-tour="preview"]',
    title: 'Arrange it in the preview',
    text: 'Click a source to select it. Drag to move, drag a corner to resize, and use the round handle to rotate. You can also drop images or videos straight here.',
    placement: 'bottom',
  },
  {
    target: '[data-tour="presets"]',
    title: 'Presets, assets & AI',
    text: 'Presets gives quick layouts, Assets has alert and panel overlays, AI VTuber replies to live chat, and AI Setup Chat builds your scene from a prompt.',
    placement: 'right',
  },
  {
    target: '[data-tour="scenes"]',
    title: 'Use scenes for layouts',
    text: 'Add scenes with +, click to switch, and right-click a scene to rename or delete it. Use separate scenes for Starting Soon, Live and Ending.',
    placement: 'top',
  },
  {
    target: '[data-tour="audio"]',
    title: 'Balance the audio',
    text: 'Set volume and mute Master Audio, any source, or Mic/Aux. Right-click a media row for playback options.',
    placement: 'top',
  },
  {
    target: '[data-tour="controls"]',
    title: 'Go live or record',
    text: 'Open Setup Broadcast to connect a platform, then use Start Streaming or Start Recording. Recording saves locally and keeps running in the background.',
    placement: 'top',
  },
]

const CHAT_TOUR_STEPS = [
  {
    target: '[data-tour="livechat"]',
    title: 'Show live chat',
    text: 'Paste your stream, channel or chat URL here and click Load to display live chat in your stream.',
  },
]

const sourceRowSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  width: '100%',
  px: 0.75,
  py: 0.5,
  bgcolor: '#232323',
  border: 1,
  borderColor: 'rgba(255, 255, 255, 0.14)',
  borderRadius: 2,
  color: 'rgba(255, 255, 255, 0.85)',
  font: 'inherit',
  fontSize: 10,
  lineHeight: 1.2,
  textAlign: 'left',
  cursor: 'pointer',
  overflow: 'hidden',
  '&:hover': { borderColor: 'rgba(255, 255, 255, 0.4)' },
}

const thumbSx = {
  width: 40,
  height: 24,
  flexShrink: 0,
  objectFit: 'cover',
  borderRadius: 1,
  bgcolor: '#000000',
  display: 'block',
}

function SourcePreview({ source }) {
  const videoRef = useRef(null)

  useEffect(() => {
    if (videoRef.current && source.stream) {
      videoRef.current.srcObject = source.stream
    }
  }, [source.stream])

  if (source.type === 'remote-camera') {
    return (
      <Box sx={{ ...thumbSx, overflow: 'hidden' }}>
        <RemoteCameraView
          stream={source.stream}
          label={source.name || 'Guest camera'}
          compact
        />
      </Box>
    )
  }

  if (source.stream && source.type !== 'avatar') {
    return (
      <Box
        component="video"
        ref={videoRef}
        autoPlay
        muted
        playsInline
        sx={thumbSx}
      />
    )
  }
  if (source.url && source.type === 'video') {
    return (
      <Box component="video" src={source.url} muted playsInline sx={thumbSx} />
    )
  }
  if (source.url && source.type === 'image') {
    return <Box component="img" src={source.url} alt="" sx={thumbSx} />
  }
  if (source.type === 'avatar') {
    const preset = avatarPresetForSource(source)
    if (preset?.thumb) {
      return (
        <Box
          component="img"
          src={preset.thumb}
          alt=""
          sx={{ ...thumbSx, objectFit: 'cover', objectPosition: 'center top', bgcolor: '#20222b' }}
        />
      )
    }
  }
  return null
}

const SOURCE_TITLES = {
  captions: 'Add captions (Sarvam)',
  camera: 'Add camera',
  'remote-camera': 'Invite a guest camera',
  'remote-vtuber': 'Invite a guest VTuber',
  'guest-vtuber': 'Add AI Guest VTuber',
  screen: 'Add screen capture',
  window: 'Add window capture',
  avatar: 'Add VTuber avatar',
  image: 'Add image',
  video: 'Add video',
  audio: 'Add audio file',
  mic: 'Add microphone',
  text: 'Add text',
  browser: 'Add browser',
  chat: 'Add chat',
}

const previewBoxSx = {
  height: 180,
  bgcolor: '#000000',
  borderRadius: 1,
  overflow: 'hidden',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  mt: 1,
}

const BASE_FONTS = [
  'Comfortaa',
  'Arial',
  'Arial Black',
  'Bahnschrift',
  'Calibri',
  'Cambria',
  'Cambria Math',
  'Candara',
  'Comic Sans MS',
  'Consolas',
  'Constantia',
  'Corbel',
  'Courier New',
  'Franklin Gothic Medium',
  'Gabriola',
  'Georgia',
  'Impact',
  'Ink Free',
  'Lucida Console',
  'Lucida Sans Unicode',
  'Palatino Linotype',
  'Segoe Print',
  'Segoe Script',
  'Segoe UI',
  'Tahoma',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
].map((name) => ({ label: name, value: `"${name}", sans-serif` }))

const TEXT_FONTS = BASE_FONTS

function fontStack(name) {
  const escaped = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  return `"${escaped}", sans-serif`
}

const TEXT_SIZES = [12, 16, 20, 24, 32, 40, 48, 64, 96]

const TEXT_COLORS = ['#ffffff', '#000000', '#f44336', '#ff9800', '#ffeb3b', '#4caf50', '#2196f3', '#9c27b0']

const DEFAULT_TEXT_STYLE = {
  fontFamily: TEXT_FONTS[0].value,
  fontSize: 24,
  fontWeight: 400,
  fontStyle: 'normal',
  color: '#ffffff',
  textAlign: 'left',
}

const CAPTION_TEXT_STYLE = {
  ...DEFAULT_TEXT_STYLE,
  fontSize: 32,
  fontWeight: 700,
  textAlign: 'center',
}

const TEXT_FONT_MAP = new Map(TEXT_FONTS.map((f) => [f.label.toLowerCase(), f.value]))

function resolveTextFont(input) {
  if (typeof input !== 'string' || !input.trim()) return null
  const key = input
    .trim()
    .toLowerCase()
    .replace(/^["']|["']$/g, '')
  return TEXT_FONT_MAP.get(key) || null
}

function applyAiTextStyle(base, args = {}) {
  const style = { ...DEFAULT_TEXT_STYLE, ...(base || {}) }
  if (args.fontSize !== undefined && args.fontSize !== null && Number.isFinite(Number(args.fontSize))) {
    style.fontSize = Math.min(400, Math.max(8, Math.round(Number(args.fontSize))))
  }
  if (typeof args.color === 'string' && args.color.trim()) style.color = args.color.trim()
  if (args.fontFamily !== undefined) {
    const font = resolveTextFont(args.fontFamily)
    if (font) style.fontFamily = font
  }
  if (args.bold !== undefined) style.fontWeight = args.bold ? 700 : 400
  if (args.fontWeight !== undefined && Number.isFinite(Number(args.fontWeight))) {
    style.fontWeight = Math.min(900, Math.max(100, Math.round(Number(args.fontWeight))))
  }
  if (args.italic !== undefined) style.fontStyle = args.italic ? 'italic' : 'normal'
  if (args.fontStyle !== undefined) {
    const fs = String(args.fontStyle).toLowerCase()
    if (fs === 'normal' || fs === 'italic') style.fontStyle = fs
  }
  if (args.textAlign !== undefined) {
    const align = String(args.textAlign).toLowerCase()
    if (['left', 'center', 'right', 'justify'].includes(align)) style.textAlign = align
  }
  return style
}

function measureTextSize(text, style) {
  const ctx = document.createElement('canvas').getContext('2d')
  const weight = style.fontWeight >= 600 ? 700 : 400
  ctx.font = `${style.fontStyle} ${weight} ${style.fontSize}px ${style.fontFamily}`
  const lines = String(text ?? '').split('\n')
  let width = 1
  lines.forEach((line) => {
    width = Math.max(width, ctx.measureText(line).width)
  })
  return {
    width: Math.max(1, Math.ceil(width)),
    height: Math.max(1, Math.ceil(lines.length * style.fontSize * 1.25)),
  }
}

function measureWrappedTextHeight(text, style, maxWidth) {
  const value = String(text ?? '')
  const width = Math.max(1, Number(maxWidth) || 1)
  if (typeof document === 'undefined' || !document.body) {
    const lines = value.split('\n')
    return Math.max(1, Math.ceil(lines.length * style.fontSize * 1.25))
  }
  const weight = style.fontWeight >= 600 ? 700 : 400
  const el = document.createElement('div')
  el.style.position = 'fixed'
  el.style.left = '-99999px'
  el.style.top = '0'
  el.style.visibility = 'hidden'
  el.style.pointerEvents = 'none'
  el.style.boxSizing = 'border-box'
  el.style.width = `${width}px`
  el.style.margin = '0'
  el.style.padding = '0'
  el.style.whiteSpace = 'pre-wrap'
  el.style.overflowWrap = 'anywhere'
  el.style.wordBreak = 'break-word'
  el.style.lineHeight = '1.25'
  el.style.fontFamily = style.fontFamily
  el.style.fontSize = `${style.fontSize}px`
  el.style.fontWeight = String(weight)
  el.style.fontStyle = style.fontStyle || 'normal'
  el.textContent = value || ' '
  document.body.appendChild(el)
  const height = el.scrollHeight || el.getBoundingClientRect().height
  el.remove()
  return Math.max(1, Math.ceil(height))
}

function fitFontSizeToBox(text, style, width, height, preferredSize) {
  const value = String(text ?? '')
  const w = Math.max(1, Number(width) || 1)
  const h = Math.max(1, Number(height) || 1)
  const upper = Math.floor(Math.min(400, Math.max(8, Number(preferredSize) || 24)))
  const fits = (size) =>
    measureWrappedTextHeight(value, { ...style, fontSize: size }, w) <= h + 0.5
  let lo = 8
  let hi = upper
  let best = 8
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (fits(mid)) {
      best = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return best
}

function fitTextLayer(source, text, canvas) {
  const style = { ...DEFAULT_TEXT_STYLE, ...(source?.style || {}) }
  const cur = { ...DEFAULT_TRANSFORM, ...(source?.transform || {}) }
  const cw = Math.max(1, canvas?.width || DEFAULT_CANVAS.width)
  const ch = Math.max(1, canvas?.height || DEFAULT_CANVAS.height)
  const value = text && String(text).trim() ? String(text) : ' '
  const auto = source?.type === 'text' && source?.autoSize === true
  const natural = measureTextSize(value, style)
  let width = Math.max(MIN_SOURCE_SIZE, Math.round(cur.width || natural.width))
  let height = Math.max(MIN_SOURCE_SIZE, Math.round(cur.height || natural.height))
  let x = cur.x
  let y = cur.y

  if (auto) {
    const targetW = Math.max(
      MIN_SOURCE_SIZE,
      Math.min(cw, Math.ceil(natural.width)),
    )
    const centerX = cur.x + (cur.width || 0) / 2
    x = centerX - targetW / 2
    if (x < 0) x = 0
    if (x + targetW > cw) x = Math.max(0, cw - targetW)
    const neededH =
      natural.width > targetW
        ? measureWrappedTextHeight(value, style, targetW)
        : natural.height
    width = targetW
    height = Math.max(MIN_SOURCE_SIZE, Math.ceil(neededH))
  } else {
    const neededH = measureWrappedTextHeight(value, style, width)
    if (neededH > height + 0.5) {
      height = Math.max(
        MIN_SOURCE_SIZE,
        Math.ceil(Math.max(neededH, style.fontSize * 1.25)),
      )
    }
  }

  if (height > cur.height && y + height > ch) {
    y = Math.max(0, ch - height)
  }

  return {
    autoSize: auto,
    transform: {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    },
  }
}

function TextFormatControls({ value, onChange }) {
  const [localFonts, setLocalFonts] = useState([])

  useEffect(() => {
    if (typeof window.queryLocalFonts !== 'function') return
    let alive = true
    window
      .queryLocalFonts()
      .then((list) => {
        if (!alive) return
        const names = [...new Set(list.map((f) => f.family))].sort((a, b) =>
          a.localeCompare(b),
        )
        setLocalFonts(names)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const fontOptions = useMemo(() => {
    const seen = new Set(BASE_FONTS.map((f) => f.label.toLowerCase()))
    const list = [...BASE_FONTS]
    localFonts.forEach((name) => {
      const key = name.toLowerCase()
      if (seen.has(key)) return
      seen.add(key)
      list.push({ label: name, value: fontStack(name) })
    })
    return list
  }, [localFonts])

  const bold = value.fontWeight >= 600
  const italic = value.fontStyle === 'italic'

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1, mt: 1.5 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box
            component="label"
            htmlFor="text-font"
            sx={{
              display: 'block',
              fontSize: 10.5,
              color: 'rgba(255, 255, 255, 0.6)',
              mb: 0.5,
              ml: 0.25,
            }}
          >
            Font ({fontOptions.length})
          </Box>
          <Hint title="Choose font">
            <Box
              component="select"
              id="text-font"
              value={value.fontFamily}
              onChange={(e) => onChange({ fontFamily: e.target.value })}
              sx={{
                width: '100%',
                height: 40,
                px: 1,
                bgcolor: 'rgba(255, 255, 255, 0.04)',
                color: '#ffffff',
                border: 1,
                borderColor: 'rgba(255, 255, 255, 0.23)',
                borderRadius: 1,
                fontFamily: value.fontFamily,
                fontSize: 12.5,
                outline: 'none',
                cursor: 'pointer',
                '&:focus': { borderColor: '#90caf9' },
                '& option': { bgcolor: '#1e1e1e', color: '#ffffff' },
              }}
            >
              {fontOptions.map((f) => (
                <option key={f.value} value={f.value} style={{ fontFamily: f.value }}>
                  {f.label}
                </option>
              ))}
            </Box>
          </Hint>
        </Box>
        <Hint title="Font size">
          <TextField
            select
            size="small"
            label="Size"
            value={value.fontSize}
            onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
            sx={{ width: 92, flexShrink: 0 }}
          >
            {TEXT_SIZES.map((s) => (
              <MenuItem key={s} value={s}>
                {s} px
              </MenuItem>
            ))}
          </TextField>
        </Hint>
      </Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1,
          mt: 1.5,
        }}
      >
        <Hint title="Bold">
          <ToggleButton
            size="small"
            value="bold"
            selected={bold}
            aria-label="Bold"
            onChange={(_, v) => onChange({ fontWeight: v ? 700 : 400 })}
            sx={{ p: 0.5 }}
          >
            <FormatBoldIcon fontSize="small" />
          </ToggleButton>
        </Hint>
        <Hint title="Italic">
          <ToggleButton
            size="small"
            value="italic"
            selected={italic}
            aria-label="Italic"
            onChange={(_, v) => onChange({ fontStyle: v ? 'italic' : 'normal' })}
            sx={{ p: 0.5 }}
          >
            <FormatItalicIcon fontSize="small" />
          </ToggleButton>
        </Hint>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={value.textAlign}
          onChange={(_, v) => {
            if (v) onChange({ textAlign: v })
          }}
        >
          <Hint title="Align left">
            <ToggleButton value="left" aria-label="Align left" sx={{ p: 0.5 }}>
              <FormatAlignLeftIcon fontSize="small" />
            </ToggleButton>
          </Hint>
          <Hint title="Align center">
            <ToggleButton value="center" aria-label="Align center" sx={{ p: 0.5 }}>
              <FormatAlignCenterIcon fontSize="small" />
            </ToggleButton>
          </Hint>
          <Hint title="Align right">
            <ToggleButton value="right" aria-label="Align right" sx={{ p: 0.5 }}>
              <FormatAlignRightIcon fontSize="small" />
            </ToggleButton>
          </Hint>
        </ToggleButtonGroup>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, ml: 'auto' }}>
          {TEXT_COLORS.map((c) => (
            <Hint key={c} title={`Set text color ${c}`}>
              <Box
                component="button"
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => onChange({ color: c })}
                sx={{
                  width: 18,
                  height: 18,
                  p: 0,
                  borderRadius: '50%',
                  bgcolor: c,
                  border: 2,
                  borderColor:
                    value.color.toLowerCase() === c ? '#ffffff' : 'rgba(255, 255, 255, 0.25)',
                  cursor: 'pointer',
                }}
              />
            </Hint>
          ))}
          <Hint title="Custom text color">
            <Box
              component="input"
              type="color"
              aria-label="Custom color"
              value={value.color}
              onChange={(e) => onChange({ color: e.target.value })}
              sx={{
                width: 26,
                height: 26,
                p: 0,
                border: 0,
                borderRadius: 1,
                bgcolor: 'transparent',
                cursor: 'pointer',
              }}
            />
          </Hint>
        </Box>
      </Box>
    </>
  )
}

function SourcePickerDialog({ initialTypes = [], onCancel, onConfirm }) {
  const [picked, setPicked] = useState(() => new Set(initialTypes))

  const toggle = (type) => {
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(type)) next.delete(type)
      else next.add(type)
      return next
    })
  }

  return (
    <Dialog open onClose={onCancel} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>What do you want to add?</DialogTitle>
      <DialogContent>
        <Typography sx={{ fontSize: 11.5, color: 'rgba(255, 255, 255, 0.65)', mb: 1.5 }}>
          Tick the sources to add. Each ticked source opens its connect dialog to allow permissions
          and pick files.
        </Typography>
        <Box
          role="group"
          aria-label="Source types"
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
            gap: 1,
          }}
        >
          {SOURCE_PICKER_OPTIONS.map((opt) => {
            const on = picked.has(opt.type)
            return (
              <Box
                key={opt.type}
                role="checkbox"
                tabIndex={0}
                aria-checked={on}
                aria-label={opt.label}
                onClick={() => toggle(opt.type)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    toggle(opt.type)
                  }
                }}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.75,
                  p: 1,
                  bgcolor: on ? 'rgba(59, 88, 117, 0.55)' : 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid',
                  borderColor: on ? '#90caf9' : 'rgba(255, 255, 255, 0.12)',
                  borderRadius: 1.5,
                  color: '#ffffff',
                  fontSize: 11,
                  lineHeight: 1.2,
                  cursor: 'pointer',
                  userSelect: 'none',
                  outline: 'none',
                  '&:hover': { borderColor: 'rgba(255, 255, 255, 0.4)' },
                  '&:focus-visible': { borderColor: '#90caf9' },
                }}
              >
                <Checkbox
                  checked={on}
                  size="small"
                  tabIndex={-1}
                  disableRipple
                  sx={{
                    p: 0,
                    pointerEvents: 'none',
                    color: 'rgba(255, 255, 255, 0.5)',
                    '&.Mui-checked': { color: '#90caf9' },
                  }}
                />
                {SOURCE_ICONS[opt.type]}
                <Box component="span" sx={{ flex: 1 }}>
                  {opt.label}
                </Box>
              </Box>
            )
          })}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" size="small" onClick={onCancel} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          size="small"
          disabled={!picked.size}
          onClick={() => onConfirm([...picked])}
          sx={{ textTransform: 'none' }}
        >
          {picked.size ? `Continue (${picked.size})` : 'Continue'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

function detectChatUrl(input) {
  const value = String(input || '').trim()
  if (!value) return null
  let url
  try {
    url = new URL(value.startsWith('http') ? value : `https://${value}`)
  } catch (e) {
    return null
  }
  const host = url.hostname.toLowerCase()
  const domain = typeof window !== 'undefined' ? window.location.hostname : 'localhost'

  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    let videoId = url.searchParams.get('v')
    if (!videoId && host.includes('youtu.be')) videoId = url.pathname.replace(/^\/+/, '').split('/')[0]
    if (!videoId) {
      const m = url.pathname.match(/\/(?:live|shorts|embed)\/([^/?]+)/)
      if (m) videoId = m[1]
    }
    if (videoId) {
      return { url: `https://www.youtube.com/live_chat?v=${videoId}&embed_domain=${domain}`, embed: true }
    }
    return null
  }

  if (host.includes('twitch.tv')) {
    const parts = url.pathname.replace(/^\/+/, '').split('/').filter(Boolean)
    if (parts[0] === 'embed' || parts[0] === 'popout') {
      const channel = parts[1]
      if (channel) return { url: `https://www.twitch.tv/embed/${channel}/chat?parent=${domain}`, embed: true }
    }
    const channel = parts[0]
    if (channel) return { url: `https://www.twitch.tv/embed/${channel}/chat?parent=${domain}`, embed: true }
    return null
  }

  if (host.includes('kick.com')) {
    const parts = url.pathname.replace(/^\/+/, '').split('/').filter(Boolean)
    const channel = parts[0] === 'popout' ? parts[1] : parts[0]
    if (channel) return { url: `https://kick.com/popout/${channel}/chat`, embed: true }
    return null
  }

  if (host.includes('facebook.com') || host.includes('fb.watch')) {
    if (url.pathname.includes('/plugins/')) return { url: url.href, embed: true }
    if (host.includes('fb.watch') || /\/videos?\//.test(url.pathname) || url.pathname.includes('/live') || url.searchParams.has('v')) {
      return {
        url: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url.href)}&show_text=true&width=400`,
        embed: true,
      }
    }
    return { url: url.href, embed: false }
  }

  return { url: url.href, embed: true }
}

function applyChatTheme(url, theme) {
  try {
    const u = new URL(url)
    if (u.hostname.includes('youtube.com')) {
      if (theme === 'dark') u.searchParams.set('dark_theme', '1')
      else u.searchParams.delete('dark_theme')
    } else if (u.hostname.includes('twitch.tv')) {
      u.searchParams.delete('darkpopout')
      if (theme === 'dark') u.searchParams.set('darkpopout', '')
    }
    return u.toString()
  } catch (e) {
    return url
  }
}

function AvatarPicker({ value, onChange, compact = false }) {
  const [urlDraft, setUrlDraft] = useState(value?.id === 'custom' ? value.url || '' : '')

  const pickPreset = (preset) =>
    onChange({
      id: preset.id,
      name: preset.name,
      url: preset.url,
      fallbackUrl: preset.fallbackUrl,
    })

  const customUrl = urlDraft.trim()
  const urlOk = /^https?:\/\/\S+$/i.test(customUrl)
  const applyCustom = () => {
    if (!urlOk) return
    let name = 'Custom avatar'
    try {
      const u = new URL(customUrl)
      const file = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '')
      if (file) name = file.replace(/\.(vrm|glb)$/i, '') || name
    } catch (e) {}
    onChange({ id: 'custom', name, url: customUrl })
  }

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 1,
          mt: 1,
        }}
      >
        {AVATAR_PRESETS.map((preset) => {
          const selected = value?.id === preset.id
          return (
            <Box
              key={preset.id}
              component="button"
              type="button"
              aria-pressed={selected}
              aria-label={`${preset.name} (${preset.subtitle})`}
              data-avatar-preset={preset.id}
              onClick={() => pickPreset(preset)}
              sx={{
                p: 0,
                border: '1px solid',
                borderColor: selected ? '#90caf9' : 'rgba(255, 255, 255, 0.14)',
                borderRadius: 1.5,
                bgcolor: selected ? 'rgba(59, 88, 117, 0.55)' : 'rgba(255, 255, 255, 0.04)',
                color: '#ffffff',
                cursor: 'pointer',
                overflow: 'hidden',
                font: 'inherit',
                textAlign: 'left',
                '&:hover': { borderColor: selected ? '#90caf9' : 'rgba(255, 255, 255, 0.45)' },
                '&:focus-visible': { outline: '2px solid #90caf9', outlineOffset: 1 },
              }}
            >
              <Box
                component="img"
                src={preset.thumb}
                alt=""
                draggable={false}
                sx={{
                  width: '100%',
                  height: compact ? 72 : 108,
                  display: 'block',
                  objectFit: 'cover',
                  objectPosition: 'center top',
                  bgcolor: '#191b24',
                }}
              />
              <Box sx={{ px: 0.75, py: 0.5 }}>
                <Box sx={{ fontSize: compact ? 10 : 11, fontWeight: 600, lineHeight: 1.2 }}>
                  {preset.name}
                </Box>
                <Box
                  sx={{
                    fontSize: compact ? 8.5 : 9.5,
                    color: 'rgba(255, 255, 255, 0.55)',
                    lineHeight: 1.25,
                  }}
                >
                  {preset.subtitle}
                </Box>
              </Box>
            </Box>
          )
        })}
      </Box>
      <Box sx={{ display: 'flex', gap: 0.75, mt: 1.25, alignItems: 'flex-start' }}>
        <TextField
          size="small"
          fullWidth
          label="Custom VRM URL"
          placeholder="https://example.com/avatar.vrm"
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              applyCustom()
            }
          }}
          sx={{ '& .MuiInputBase-input': { fontSize: 11.5 } }}
        />
        <Button
          variant={value?.id === 'custom' ? 'contained' : 'outlined'}
          size="small"
          disabled={!urlOk}
          onClick={applyCustom}
          sx={{ mt: 0.25, flexShrink: 0, textTransform: 'none', fontSize: 11, minWidth: 62 }}
        >
          {value?.id === 'custom' ? 'Use' : 'Load'}
        </Button>
      </Box>
      {value?.id === 'custom' && value?.url && (
        <Box sx={{ fontSize: 10, color: '#90caf9', mt: 0.5, wordBreak: 'break-all' }}>
          Using custom model: {value.name}
        </Box>
      )}
    </>
  )
}

function AvatarViewControls({ value, onChange, compact = false }) {
  const v = normalizeAvatarView(value)
  const set = (patch) => onChange(normalizeAvatarView({ ...v, ...patch }))
  const changed =
    v.framing !== DEFAULT_AVATAR_VIEW.framing ||
    v.zoom !== DEFAULT_AVATAR_VIEW.zoom ||
    v.offsetX !== DEFAULT_AVATAR_VIEW.offsetX ||
    v.offsetY !== DEFAULT_AVATAR_VIEW.offsetY ||
    v.turn !== DEFAULT_AVATAR_VIEW.turn
  const labelSx = {
    fontSize: compact ? 10 : 10.5,
    color: 'rgba(255, 255, 255, 0.65)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }
  const valueSx = {
    fontSize: compact ? 10 : 10.5,
    textAlign: 'right',
    color: 'rgba(255, 255, 255, 0.85)',
    fontVariantNumeric: 'tabular-nums',
  }
  const rows = [
    {
      key: 'zoom',
      label: 'Zoom',
      min: 0.5,
      max: 3,
      step: 0.05,
      value: v.zoom,
      display: `${Math.round(v.zoom * 100)}%`,
      aria: 'Avatar zoom',
    },
    {
      key: 'offsetX',
      label: 'Horizontal',
      min: -100,
      max: 100,
      step: 5,
      value: v.offsetX,
      display: `${v.offsetX}%`,
      aria: 'Avatar horizontal position',
    },
    {
      key: 'offsetY',
      label: 'Vertical',
      min: -100,
      max: 100,
      step: 5,
      value: v.offsetY,
      display: `${v.offsetY}%`,
      aria: 'Avatar vertical position',
    },
    {
      key: 'turn',
      label: 'Turn',
      min: -180,
      max: 180,
      step: 5,
      value: v.turn,
      display: `${v.turn}°`,
      aria: 'Avatar turn',
    },
  ]

  return (
    <Box data-avatar-view-controls="" sx={{ mt: 1 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          mb: 0.5,
        }}
      >
        <Box sx={{ fontSize: compact ? 9.5 : 10, color: 'rgba(255, 255, 255, 0.5)' }}>
          Positive Horizontal moves the avatar right; positive Vertical moves it up.
        </Box>
        {changed && (
          <Button
            size="small"
            onClick={() => onChange({ ...DEFAULT_AVATAR_VIEW })}
            data-avatar-view-reset=""
            sx={{
              minWidth: 0,
              px: 0.5,
              py: 0,
              ml: 1,
              textTransform: 'none',
              fontSize: 10,
              flexShrink: 0,
            }}
          >
            Reset
          </Button>
        )}
      </Box>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        value={v.framing}
        onChange={(_, next) => {
          if (next) set({ framing: next })
        }}
        aria-label="Avatar framing"
        sx={{
          '& .MuiToggleButton-root': {
            textTransform: 'none',
            fontSize: compact ? 9.5 : 10,
            lineHeight: 1.2,
            py: 0.375,
            px: 0.25,
            borderColor: 'rgba(255, 255, 255, 0.16)',
            color: 'rgba(255, 255, 255, 0.72)',
            '&.Mui-selected': {
              color: '#ffffff',
              bgcolor: 'rgba(59, 88, 117, 0.75)',
              borderColor: '#90caf9',
            },
            '&.Mui-selected:hover': { bgcolor: 'rgba(59, 88, 117, 0.9)' },
          },
        }}
      >
        {AVATAR_FRAMINGS.map((f) => (
          <ToggleButton
            key={f.id}
            value={f.id}
            data-avatar-framing={f.id}
            aria-label={`${f.label} framing`}
          >
            {f.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Box sx={{ display: 'grid', rowGap: 0.25, mt: 0.75 }}>
        {rows.map((row) => (
          <Box
            key={row.key}
            sx={{
              display: 'grid',
              gridTemplateColumns: '64px minmax(0, 1fr) 42px',
              alignItems: 'center',
              columnGap: 1,
            }}
          >
            <Box component="span" sx={labelSx}>
              {row.label}
            </Box>
            <Slider
              size="small"
              min={row.min}
              max={row.max}
              step={row.step}
              value={row.value}
              onChange={(_, next) => set({ [row.key]: next })}
              aria-label={row.aria}
              data-avatar-slider={row.key}
              sx={{ py: 0.5 }}
            />
            <Box component="span" sx={valueSx}>
              {row.display}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

function AvatarMotionControls({ value, onChange, compact = false }) {
  const motion = normalizeAvatarMotion(value)
  const set = (patch) => onChange(normalizeAvatarMotion({ ...motion, ...patch }))
  const [devices, setDevices] = useState([])

  const refreshDevices = () => {
    if (!navigator.mediaDevices?.enumerateDevices) return
    navigator.mediaDevices
      .enumerateDevices()
      .then((list) => {
        const cams = list.filter((d) => d.kind === 'videoinput' && d.deviceId)
        const hasReal = cams.some((d) => d.deviceId !== 'default')
        const next = hasReal ? cams.filter((d) => d.deviceId !== 'default') : cams
        setDevices((cur) => {
          const curKey = cur.map((d) => `${d.deviceId}:${d.label}`).join('|')
          const nextKey = next.map((d) => `${d.deviceId}:${d.label}`).join('|')
          return curKey === nextKey ? cur : next
        })
      })
      .catch(() => {})
  }

  useEffect(() => {
    refreshDevices()
    const md = navigator.mediaDevices
    if (!md?.addEventListener) return undefined
    const onDevicesChanged = () => refreshDevices()
    md.addEventListener('devicechange', onDevicesChanged)
    return () => md.removeEventListener('devicechange', onDevicesChanged)
  }, [motion.enabled])

  const selectedMissing =
    Boolean(motion.deviceId) && !devices.some((d) => d.deviceId === motion.deviceId)
  const noteSx = {
    fontSize: compact ? 9.5 : 10,
    color: 'rgba(255, 255, 255, 0.55)',
    lineHeight: 1.4,
  }

  return (
    <Box data-avatar-motion-controls="" sx={{ mt: 0.75 }}>
      <FormControlLabel
        sx={{ m: 0, alignItems: 'center' }}
        control={
          <Switch
            size="small"
            checked={motion.enabled}
            onChange={(e) => {
              const enabled = e.target.checked
              set({ enabled })
              if (enabled) {
                setTimeout(refreshDevices, 500)
                setTimeout(refreshDevices, 1600)
              }
            }}
          />
        }
        label={
          <Box component="span" sx={{ fontSize: compact ? 10.5 : 11.5, fontWeight: 600 }}>
            Move with my body (webcam)
          </Box>
        }
      />
      <Box sx={{ ...noteSx, mt: 0.25 }}>
        Tracks head, body, and arm movement from a separate webcam feed. Your Camera sources
        stay independent.
      </Box>
      {motion.enabled && (
        <>
          <FormControl size="small" fullWidth sx={{ mt: 1 }}>
            <InputLabel id="avatar-motion-camera-label">Tracking camera</InputLabel>
            <Select
              labelId="avatar-motion-camera-label"
              label="Tracking camera"
              value={motion.deviceId}
              onOpen={refreshDevices}
              onChange={(e) => set({ deviceId: e.target.value })}
              sx={{ fontSize: 11.5 }}
            >
              <MenuItem value="">Default camera</MenuItem>
              {selectedMissing && (
                <MenuItem value={motion.deviceId}>Saved camera (unavailable)</MenuItem>
              )}
              {devices.map((d, i) => (
                <MenuItem key={d.deviceId || i} value={d.deviceId}>
                  {d.label || `Camera ${i + 1}`}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              mt: 0.5,
            }}
          >
            <Box sx={noteSx}>
              Allow camera access when prompted, then move naturally. Recenter if the pose
              drifts.
            </Box>
            <Button
              size="small"
              onClick={() => recenterAvatarMotion()}
              sx={{ minWidth: 0, px: 0.75, py: 0.25, fontSize: 10, flexShrink: 0 }}
            >
              Recenter
            </Button>
          </Box>
        </>
      )}
    </Box>
  )
}

const avatarPreviewBoxSx = {
  ...previewBoxSx,
  background: 'radial-gradient(circle at 50% 35%, #2b2f3d 0%, #14161c 72%)',
}

function SourceSetupDialog({ type, defaultTextName, onClose, onAdd, onGuestVoiceEnd }) {
  const isGuestVoice = type === 'guest-vtuber'
  const isAvatar = type === 'avatar' || isGuestVoice
  const voice = useGuestVoice()
  const [stream, setStream] = useState(null)
  const [error, setError] = useState('')
  const [file, setFile] = useState(null)
  const [url, setUrl] = useState('')
  const [chatTheme, setChatTheme] = useState('dark')
  const [dropActive, setDropActive] = useState(false)
  const [text, setText] = useState('')
  const [textStyle, setTextStyle] = useState(() => ({ ...(type === 'captions' ? CAPTION_TEXT_STYLE : DEFAULT_TEXT_STYLE) }))
  const [avatar, setAvatar] = useState(() => {
    const preset = AVATAR_PRESETS[0]
    return { id: preset.id, name: preset.name, url: preset.url, fallbackUrl: preset.fallbackUrl }
  })
  const [avatarView, setAvatarView] = useState(() => ({ ...DEFAULT_AVATAR_VIEW }))
  const [avatarMotion, setAvatarMotion] = useState(() => ({ ...DEFAULT_AVATAR_MOTION }))
  const [naturalSize, setNaturalSize] = useState(null)
  const [sizeTouched, setSizeTouched] = useState(false)
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [mediaLoop, setMediaLoop] = useState(true)
  const [mediaMuted, setMediaMuted] = useState(false)
  const [mediaControls, setMediaControls] = useState(false)
  const [mediaAutoplay, setMediaAutoplay] = useState(true)
  const [mediaVolume, setMediaVolume] = useState(1)
  // Ask for system/tab audio by default so screen and window captures reach
  // viewers. The browser picker still lets the user opt out per capture.
  const [captureAudio, setCaptureAudio] = useState(true)
  const [videoDevices, setVideoDevices] = useState([])
  const [selectedCameraId, setSelectedCameraId] = useState('')
  const [remoteSession, setRemoteSession] = useState(null)
  const [remoteStatus, setRemoteStatus] = useState('starting')
  const [inviteUrl, setInviteUrl] = useState('')
  const [inviteCopied, setInviteCopied] = useState(false)
  const [removeBg, setRemoveBg] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [captionLanguage, setCaptionLanguage] = useState('auto')
  const [captionWindow, setCaptionWindow] = useState('5')
  const streamRef = useRef(null)
  const urlRef = useRef('')
  const committed = useRef(false)
  const addedRef = useRef(false)

  useEffect(() => {
    if (sizeTouched) return
    if (naturalSize?.width && naturalSize?.height) {
      setWidth(String(naturalSize.width))
      setHeight(String(naturalSize.height))
    } else if (type === 'captions') {
      setWidth('840')
      setHeight('200')
    } else if (isAvatar) {
      setWidth('480')
      setHeight('640')
    } else if (type === 'browser' || type === 'chat') {
      setWidth('800')
      setHeight('600')
    } else {
      setWidth('640')
      setHeight('360')
    }
  }, [naturalSize, type, sizeTouched, isAvatar])
  const videoRef = useRef(null)
  const fileRef = useRef(null)

  const isStream = VIDEO_STREAM_TYPES.includes(type)
  const isMic = type === 'mic'
  const isAudio = type === 'audio'
  const isMedia = type === 'image' || type === 'video' || type === 'audio'
  const isRemoteCamera = type === 'remote-camera' || type === 'remote-vtuber'
  const isRemoteVtuber = type === 'remote-vtuber'

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream
  }, [stream])

  useEffect(() => {
    if (!isRemoteCamera) return undefined
    let active = true
    let session
    try {
      session = createHostCameraSession(
        (status, message) => {
          if (!active) return
          setRemoteStatus(status)
          if (status === 'ready') setError('')
          if (status === 'error') setError(message || 'Could not start the peer-to-peer camera.')
        },
        (size) => {
          if (!active || !size) return
          setNaturalSize(size)
        },
      )
      setRemoteSession(session)
      session.ready
        .then((peerId) => {
          if (!active) return
          setInviteUrl(
            `${window.location.origin}${window.location.pathname}#${isRemoteVtuber ? 'guest-vtuber' : 'guest-camera'}=${encodeURIComponent(peerId)}`,
          )
        })
        .catch((err) => {
          if (!active) return
          setRemoteStatus('error')
          setError(err?.message || 'Could not prepare the camera invite.')
        })
    } catch (err) {
      setRemoteStatus('error')
      setError(err?.message || 'Peer-to-peer camera is not supported in this browser.')
    }
    return () => {
      active = false
      if (!committed.current) session?.close()
    }
  }, [type, isRemoteCamera, isRemoteVtuber])

  const stopStream = (s) => {
    if (!s) return
    try {
      s._stopBg?.()
    } catch (e) {}
    try {
      s.getTracks().forEach((t) => t.stop())
    } catch (e) {}
  }

  const captureIdRef = useRef(0)

  const startCapture = async (deviceId, removeBackground = removeBg) => {
    const id = ++captureIdRef.current
    setError('')
    if (streamRef.current) {
      stopStream(streamRef.current)
      streamRef.current = null
      setStream(null)
    }
    let raw = null
    try {
      raw =
        type === 'camera'
          ? await navigator.mediaDevices.getUserMedia({
              video: deviceId ? { deviceId: { exact: deviceId } } : true,
            })
          : type === 'mic'
            ? await navigator.mediaDevices.getUserMedia({ audio: true })
            : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: captureAudio })
      if (id !== captureIdRef.current) {
        stopStream(raw)
        return
      }
      const settings = raw.getVideoTracks()[0]?.getSettings?.() || {}
      if (settings.width && settings.height) {
        setNaturalSize({ width: settings.width, height: settings.height })
      }
      let nextStream = raw
      if (type === 'camera' && removeBackground) {
        const { stream: processed } = await removeCameraBackground(raw)
        if (id !== captureIdRef.current) {
          stopStream(processed)
          return
        }
        nextStream = processed
      }
      if (id !== captureIdRef.current) {
        stopStream(nextStream)
        return
      }
      streamRef.current = nextStream
      setStream(nextStream)
      if (type === 'camera') {
        const devices = await navigator.mediaDevices.enumerateDevices()
        if (id !== captureIdRef.current) return
        const cams = devices.filter((d) => d.kind === 'videoinput')
        setVideoDevices(cams)
        if (settings.deviceId) setSelectedCameraId(settings.deviceId)
        else if (deviceId) setSelectedCameraId(deviceId)
      }
    } catch (e) {
      if (raw) stopStream(raw)
      if (id !== captureIdRef.current) return
      setError(
        type === 'camera'
          ? 'Camera is not available or permission was denied.'
          : type === 'mic'
            ? 'Microphone is not available or permission was denied.'
            : 'Capture was cancelled or is not supported.',
      )
    }
  }

  useEffect(() => {
    if (type === 'camera' || type === 'mic') startCapture()
    return () => {
      captureIdRef.current += 1
      stopStream(streamRef.current)
      streamRef.current = null
      if (urlRef.current && !committed.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [])

  const loadFile = (f) => {
    if (!f) return
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    const u = URL.createObjectURL(f)
    urlRef.current = u
    setFile(f)
    setUrl(u)
    setNaturalSize(null)
    if (type === 'image' || type === 'video') {
      readDroppedMediaSize(type, u).then((size) => {
        if (urlRef.current === u && size?.width > 0 && size?.height > 0) {
          setNaturalSize(size)
        }
      })
    }
  }

  const handleFile = (e) => {
    loadFile(e.target.files?.[0])
  }

  const acceptsDrop = (f) => {
    const kind = String(f?.type || '').toLowerCase()
    const name = String(f?.name || '')
    if (type === 'image') {
      return (
        (kind.startsWith('image/') && !kind.includes('photoshop')) ||
        /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(name)
      )
    }
    if (type === 'video') return kind.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv|mkv)$/i.test(name)
    if (type === 'audio') return kind.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(name)
    return false
  }

  const onDropDragOver = (e) => {
    if (!isMedia || !Array.from(e.dataTransfer?.types || []).includes('Files')) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setDropActive(true)
  }

  const onDropDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setDropActive(false)
  }

  const onDropFile = (e) => {
    if (!isMedia) return
    e.preventDefault()
    setDropActive(false)
    const f = e.dataTransfer?.files?.[0]
    if (!f) return
    if (!acceptsDrop(f)) {
      setError(
        type === 'image'
          ? 'Drop an image file.'
          : type === 'video'
            ? 'Drop a video file.'
            : 'Drop an audio file.',
      )
      return
    }
    setError('')
    loadFile(f)
  }

  const isBrowser = type === 'browser' || type === 'chat'
  const sizeOk =
    width.trim() !== '' &&
    height.trim() !== '' &&
    Number.isFinite(Number(width)) &&
    Number.isFinite(Number(height)) &&
    Number(width) > 0 &&
    Number(height) > 0
  const canAdd =
    isRemoteCamera
      ? Boolean(remoteSession && remoteStatus === 'connected')
      : isStream || isMic
      ? Boolean(stream)
      : type === 'text'
        ? text.trim().length > 0
        : type === 'captions'
          ? apiKey.trim().length > 0
          : isAvatar
            ? Boolean(avatar?.url) && (!isGuestVoice || voice.canStart)
            : isBrowser
              ? url.trim().length > 0 && sizeOk
              : Boolean(file) && sizeOk

  const commit = () => {
    if (!canAdd) return
    const size = naturalSize
      ? { width: naturalSize.width, height: naturalSize.height }
      : {}
    if (isRemoteCamera) {
      committed.current = true
      onAdd({
        type: 'remote-camera',
        name: isRemoteVtuber ? 'Guest VTuber' : 'Guest camera',
        stream: remoteSession.stream,
        peerSession: remoteSession,
        muted: false,
        volume: 1,
        transform: {
          width: Number(width) || 640,
          height: Number(height) || 360,
        },
      })
    } else if (isStream || isMic) {
      const name =
        type === 'camera'
          ? 'Camera'
          : type === 'screen'
            ? 'Screen'
            : type === 'window'
              ? 'Window'
              : 'Microphone'
      const s = streamRef.current
      streamRef.current = null
      committed.current = true
      onAdd({
        type,
        name,
        stream: s,
        removeBg: type === 'camera' ? removeBg : false,
        captureAudio,
        muted: false,
        volume: 1,
        transform: {
          width: Number(width) || size.width || 640,
          height: Number(height) || size.height || 360,
        },
      })
    } else if (isAvatar) {
      const source = {
        type: 'avatar',
        name: isGuestVoice ? 'AI Guest VTuber' : avatar.name || 'VTuber avatar',
        avatarId: avatar.id || 'custom',
        avatarUrl: avatar.url,
        ...(avatar.fallbackUrl ? { avatarFallbackUrl: avatar.fallbackUrl } : {}),
        avatarView: normalizeAvatarView(avatarView),
        avatarMotion: isGuestVoice
          ? { ...DEFAULT_AVATAR_MOTION, enabled: false, deviceId: '' }
          : normalizeAvatarMotion(avatarMotion),
        transform: {
          width: Number(width) || 480,
          height: Number(height) || 640,
        },
      }
      if (isGuestVoice) {
        voice.start({
          onAttach: (controller) => {
            const id = onAdd({
              ...source,
              guestVoice: true,
              aiVtuber: true,
              guestVoiceConfig: voice.voiceConfig,
            }, controller)
            if (id != null) addedRef.current = true
            return id
          },
          onEnd: onGuestVoiceEnd,
          onReady: () => {
            if (!addedRef.current) onClose?.()
          },
        })
      } else {
        committed.current = true
        onAdd(source)
      }
    } else if (type === 'chat') {
      committed.current = true
      const detected = detectChatUrl(url)
      const base = detected ? detected.url : url
      onAdd({
        type,
        name: 'Chat',
        url: applyChatTheme(base, chatTheme),
        theme: chatTheme,
        transform: {
          width: Number(width) || 800,
          height: Number(height) || 600,
        },
      })
    } else if (type === 'browser') {
      committed.current = true
      onAdd({
        type,
        name: 'Browser',
        url,
        transform: {
          width: Number(width) || 800,
          height: Number(height) || 600,
        },
      })
    } else if (type === 'text') {
      onAdd({
        type,
        name: defaultTextName,
        text,
        style: textStyle,
        autoSize: true,
        transform: measureTextSize(text, textStyle),
      })
    } else if (type === 'captions') {
      committed.current = true
      onAdd({
        type,
        name: 'Captions',
        text: '',
        style: textStyle,
        apiKey: apiKey.trim(),
        language: captionLanguage,
        captionWindow: Number(captionWindow) || 5,
        transform: {
          width: Number(width) || 840,
          height: Number(height) || 200,
        },
      })
    } else {
      committed.current = true
      onAdd({
        type,
        name: file.name,
        url,
        transform: {
          width: Number(width) || size.width || 640,
          height: Number(height) || size.height || 360,
        },
        ...(size.width > 0 && size.height > 0 && (type === 'image' || type === 'video')
          ? { naturalWidth: size.width, naturalHeight: size.height }
          : {}),
        ...(type === 'video' || type === 'audio'
          ? {
              loop: mediaLoop,
              muted: mediaMuted,
              controls: mediaControls,
              autoplay: mediaAutoplay,
              volume: mediaVolume,
            }
          : {}),
      })
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>
        {SOURCE_TITLES[type]}
      </DialogTitle>
      <DialogContent onDragOver={onDropDragOver} onDragLeave={onDropDragLeave} onDrop={onDropFile}>
        {isRemoteCamera && (
          <Box sx={{ pt: 0.5 }}>
            <Typography sx={{ fontSize: 12, color: 'rgba(255,255,255,0.72)', mb: 1.25 }}>
              {isRemoteVtuber
                ? 'Send this invite to your guest. They can choose a built-in avatar, preview it with face and hand tracking, and share the rendered VTuber here.'
                : 'Send this short invite link to your guest. They can preview their camera and approve access before sharing.'}{' '}
              Keep this dialog open while they connect.
            </Typography>
            <TextField
              fullWidth
              size="small"
              label="Guest invite link"
              value={inviteUrl}
              InputProps={{
                readOnly: true,
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="Copy guest invite link"
                      edge="end"
                      disabled={!inviteUrl}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(inviteUrl)
                          setInviteCopied(true)
                          setError('')
                        } catch {
                          setError('Could not copy the invite link. Select and copy it manually.')
                        }
                      }}
                    >
                      <FileCopyIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <Typography aria-live="polite" sx={{ fontSize: 11, mt: 1, color: '#90caf9' }}>
              {remoteStatus === 'starting'
                ? 'Connecting to PeerJS to create a short invite…'
                : remoteStatus === 'ready'
                  ? inviteCopied
                    ? 'Invite copied. Waiting for your guest to connect.'
                    : 'Invite ready — send it to your guest.'
                  : remoteStatus === 'connected'
                    ? isRemoteVtuber
                      ? 'Guest VTuber connected.'
                      : 'Guest camera connected.'
                    : remoteStatus === 'connecting'
                      ? isRemoteVtuber
                        ? 'Connecting to guest VTuber…'
                        : 'Connecting to guest camera…'
                      : remoteStatus === 'disconnected'
                        ? 'Connection interrupted. Your guest can try connecting again.'
                        : ''}
            </Typography>
            <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.48)', mt: 1 }}>
              PeerJS helps exchange connection setup; video stays direct between browsers. Google
              STUN is used. HTTPS is required; very restrictive networks can still block P2P.
            </Typography>
            {error && (
              <Box role="alert" sx={{ color: '#ff8a80', fontSize: 11.5, mt: 1 }}>
                {error}
              </Box>
            )}
          </Box>
        )}
        {(isStream || isMic) && (
          <>
            <Box sx={previewBoxSx}>
              {isMic ? (
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 0.5,
                    color: stream ? '#4caf50' : 'rgba(255, 255, 255, 0.4)',
                    fontSize: 12,
                  }}
                >
                  <MicIcon />
                  {stream ? 'Microphone is live.' : 'No audio yet.'}
                </Box>
              ) : stream ? (
                <Box
                  component="video"
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  sx={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              ) : (
                <Box sx={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 12 }}>
                  No preview yet.
                </Box>
              )}
            </Box>
            {!stream && (
              <Button
                variant="contained"
                size="small"
                onClick={() => startCapture()}
                sx={{ mt: 1.5 }}
              >
                {type === 'camera' || type === 'mic' ? 'Try again' : 'Start capture'}
              </Button>
            )}
            {type === 'camera' && (
              <FormControlLabel
                sx={{ mt: 1, display: 'block' }}
                control={
                  <Switch
                    checked={removeBg}
                    onChange={(e) => {
                      const next = e.target.checked
                      setRemoveBg(next)
                      startCapture(selectedCameraId || undefined, next)
                    }}
                  />
                }
                label="Remove background (client-side)"
              />
            )}
            {type === 'camera' && videoDevices.length > 1 && (
              <FormControl size="small" sx={{ mt: 1.5, minWidth: 220 }}>
                <InputLabel>Camera</InputLabel>
                <Select
                  value={selectedCameraId}
                  label="Camera"
                                      onChange={(e) => {
                    setSelectedCameraId(e.target.value)
                    startCapture(e.target.value, removeBg)
                  }}
                >
                  {videoDevices.map((d) => (
                    <MenuItem key={d.deviceId} value={d.deviceId}>
                      {d.label || 'Camera'}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {(type === 'screen' || type === 'window') && (
              <FormControlLabel
                sx={{ mt: 1 }}
                control={
                  <Switch
                    checked={captureAudio}
                    onChange={(e) => setCaptureAudio(e.target.checked)}
                  />
                }
                label="Capture audio"
              />
            )}
            {error && (
              <Box role="alert" sx={{ color: '#f44336', fontSize: 11.5, mt: 1 }}>
                {error}
              </Box>
            )}
          </>
        )}
        {(type === 'image' || type === 'video' || isAudio) && (
          <Box
            sx={{
              borderRadius: 1,
              outline: dropActive ? '2px dashed rgba(255, 255, 255, 0.6)' : '2px dashed transparent',
              outlineOffset: 4,
              transition: 'outline-color 120ms',
            }}
          >
            <Box sx={previewBoxSx}>
              {url ? (
                type === 'image' ? (
                  <Box
                    component="img"
                    src={url}
                    alt=""
                    sx={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      objectFit: 'contain',
                      display: 'block',
                    }}
                  />
                ) : type === 'video' ? (
                  <Box
                    component="video"
                    src={url}
                    controls
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget
                      if (v.videoWidth && v.videoHeight) {
                        setNaturalSize({ width: v.videoWidth, height: v.videoHeight })
                      }
                    }}
                    sx={{ maxWidth: '100%', maxHeight: '100%', display: 'block' }}
                  />
                ) : (
                  <Box component="audio" src={url} controls sx={{ maxWidth: '100%' }} />
                )
              ) : (
                <Box sx={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 12 }}>
                  {type === 'image'
                    ? 'No image loaded.'
                    : type === 'video'
                      ? 'No video loaded.'
                      : 'No audio loaded.'}
                </Box>
              )}
            </Box>
            <Button
              variant="outlined"
              size="small"
              onClick={() => fileRef.current?.click()}
              sx={{ mt: 1.5 }}
            >
              {type === 'image'
                ? 'Choose image'
                : type === 'video'
                  ? 'Choose video'
                  : 'Choose audio file'}
            </Button>
            <Box
              sx={{
                fontSize: 11.5,
                mt: 1,
                color: dropActive ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.55)',
              }}
            >
              {dropActive
                ? 'Drop the file to load it.'
                : `or drag and drop ${
                    type === 'image' ? 'an image' : type === 'video' ? 'a video' : 'an audio file'
                  } here`}
            </Box>
            {error && (
              <Box role="alert" sx={{ color: '#f44336', fontSize: 11.5, mt: 1 }}>
                {error}
              </Box>
            )}
            {file && (
              <Box
                sx={{
                  fontSize: 11.5,
                  mt: 1,
                  color: 'rgba(255, 255, 255, 0.6)',
                  wordBreak: 'break-all',
                }}
              >
                {file.name}
              </Box>
            )}
            <Box
              component="input"
              ref={fileRef}
              type="file"
              accept={
                type === 'image' ? 'image/*' : type === 'video' ? 'video/*' : 'audio/*'
              }
              onChange={handleFile}
              sx={{ display: 'none' }}
            />
            {(type === 'video' || type === 'audio') && (
              <>
                <Box sx={{ mt: 1.5 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={mediaAutoplay}
                        onChange={(e) => setMediaAutoplay(e.target.checked)}
                      />
                    }
                    label="Autoplay"
                  />
                  <FormControlLabel
                    control={
                      <Switch checked={mediaLoop} onChange={(e) => setMediaLoop(e.target.checked)} />
                    }
                    label="Loop"
                  />
                  <FormControlLabel
                    control={
                      <Switch checked={mediaMuted} onChange={(e) => setMediaMuted(e.target.checked)} />
                    }
                    label="Muted"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={mediaControls}
                        onChange={(e) => setMediaControls(e.target.checked)}
                      />
                    }
                    label="Show controls"
                  />
                </Box>
                <Box sx={{ mt: 1 }}>
                  <Box sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.6)', mb: 0.5 }}>
                    Volume
                  </Box>
                  <Slider
                    value={mediaVolume}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(_, v) => setMediaVolume(v)}
                  />
                </Box>
              </>
            )}
          </Box>
        )}
        {(type === 'browser' || type === 'chat') && (
          <>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="URL"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              sx={{ mt: 1.5 }}
            />
            {type === 'chat' && (
              <Select
                size="small"
                value={chatTheme}
                onChange={(e) => setChatTheme(e.target.value)}
                sx={{ mt: 1.5, minWidth: 120 }}
                label="Theme"
              >
                <MenuItem value="dark">Dark</MenuItem>
                <MenuItem value="light">Light</MenuItem>
              </Select>
            )}
          </>
        )}
        {type === 'text' && (
          <>
            <Box sx={{ ...previewBoxSx, height: 110, px: 1.5 }}
            >
              {text.trim() ? (
                <Box
                  component="span"
                  sx={{
                    width: '100%',
                    ...textStyle,
                    lineHeight: 1.25,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {text}
                </Box>
              ) : (
                <Box sx={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 12 }}>
                  No text yet.
                </Box>
              )}
            </Box>
            <TextField
              autoFocus
              fullWidth
              multiline
              rows={3}
              label="Text content"
              value={text}
              onChange={(e) => setText(e.target.value)}
              sx={{ mt: 1.5 }}
            />
            <TextFormatControls
              value={textStyle}
              onChange={(patch) => setTextStyle((s) => ({ ...s, ...patch }))}
            />
          </>
        )}
        {type === 'captions' && (
          <>
            <Box sx={{ ...previewBoxSx, height: 90, px: 1.5, mt: 1 }}>
              <Box
                component="span"
                sx={{
                  width: '100%',
                  ...textStyle,
                  lineHeight: 1.25,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  textAlign: 'center',
                }}
              >
                Captions will appear here.
              </Box>
            </Box>
            <TextField
              fullWidth
              size="small"
              label="Sarvam API key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              sx={{ mt: 1.5 }}
            />
            <FormControl size="small" sx={{ mt: 1.5, minWidth: 220 }}>
              <InputLabel>Language</InputLabel>
              <Select
                value={captionLanguage}
                label="Language"
                onChange={(e) => setCaptionLanguage(e.target.value)}
              >
                {SARVAM_LANGUAGES.map((lang) => (
                  <MenuItem key={lang.code} value={lang.code}>
                    {lang.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              type="number"
              label="Caption window (seconds)"
              value={captionWindow}
              onChange={(e) => setCaptionWindow(e.target.value)}
              sx={{ mt: 1.5, width: 220 }}
            />
            <TextFormatControls
              value={textStyle}
              onChange={(patch) => setTextStyle((s) => ({ ...s, ...patch }))}
            />
          </>
        )}
        {isAvatar && (
          <>
            <Box sx={sectionLabelSx}>Preview</Box>
            <Box sx={{ ...avatarPreviewBoxSx, height: 200 }}>
              {avatar?.url ? (
                <AvatarCanvas
                  url={avatar.url}
                  fallbackUrl={avatar.fallbackUrl}
                  view={avatarView}
                  motion={avatarMotion}
                  compact
                />
              ) : (
                <Box sx={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 12 }}>
                  Pick an avatar model below.
                </Box>
              )}
            </Box>
            <Box sx={sectionLabelSx}>VRoid presets</Box>
            <AvatarPicker value={avatar} onChange={setAvatar} />
            {isGuestVoice && (
              <>
                <Box sx={sectionLabelSx}>Sarvam voice conversation</Box>
                <GuestVoiceFields voice={voice} />
              </>
            )}
            <Box sx={sectionLabelSx}>Framing &amp; position</Box>
            <AvatarViewControls value={avatarView} onChange={setAvatarView} />
            {!isGuestVoice && (
              <>
                <Box sx={sectionLabelSx}>Body tracking</Box>
                <AvatarMotionControls value={avatarMotion} onChange={setAvatarMotion} />
              </>
            )}
            <Box
              sx={{
                fontSize: 10.5,
                color: 'rgba(255, 255, 255, 0.55)',
                mt: 1,
                lineHeight: 1.45,
              }}
            >
              VRoidPreset A–C are the sample models pixiv publishes as downloadable VRM
              files. The avatar renders live in 3D with a transparent background, idle
              motion, blinking, and cursor look-at. Pick full body, upper body, bust, or
              head framing and fine-tune position, zoom, and turn.
              {isGuestVoice
                ? ' This AI VTuber answers chat and talks with the selected Sarvam voice.'
                : ' Turn on body tracking to make the avatar follow your head, arms, and body through a separate webcam.'}{' '}
              You can also load any custom VRM URL.
            </Box>
          </>
        )}
        {type !== 'text' && (
          <>
            <Box sx={sectionLabelSx}>Size</Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mt: 1 }}>
              <TextField
                size="small"
                type="number"
                label="Width (px)"
                value={width}
                onChange={(e) => {
                  setSizeTouched(true)
                  setWidth(e.target.value)
                }}
                error={width.trim() === '' || !Number.isFinite(Number(width)) || Number(width) <= 0}
              />
              <TextField
                size="small"
                type="number"
                label="Height (px)"
                value={height}
                onChange={(e) => {
                  setSizeTouched(true)
                  setHeight(e.target.value)
                }}
                error={height.trim() === '' || !Number.isFinite(Number(height)) || Number(height) <= 0}
              />
            </Box>
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button color="inherit" size="small" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="contained" size="small" disabled={!canAdd} onClick={commit}>
          {isGuestVoice ? voice.starting ? 'Connecting…' : 'Add and start' : 'Add'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

const DEFAULT_TRANSFORM = {
  x: 0,
  y: 0,
  width: 640,
  height: 360,
  rotation: 0,
  opacity: 100,
  flipH: false,
  flipV: false,
}

const sectionLabelSx = {
  mt: 2,
  fontSize: 11.5,
  fontWeight: 600,
  color: 'rgba(255, 255, 255, 0.6)',
  textTransform: 'uppercase',
  letterSpacing: 0.4,
}

function SourceSettingsDialog({ source, onClose, onSave }) {
  const t = { ...DEFAULT_TRANSFORM, ...(source.transform || {}) }
  const [name, setName] = useState(source.name)
  const [values, setValues] = useState({
    x: String(t.x),
    y: String(t.y),
    width: String(t.width),
    height: String(t.height),
    rotation: String(t.rotation),
    opacity: String(t.opacity),
  })
  const [text, setText] = useState(source.text || '')
  const [textStyle, setTextStyle] = useState({
    ...DEFAULT_TEXT_STYLE,
    ...(source.type === 'captions' ? CAPTION_TEXT_STYLE : {}),
    ...(source.style || {}),
  })
  const [newStream, setNewStream] = useState(null)
  const [streamType, setStreamType] = useState(source.type)
  const [newUrl, setNewUrl] = useState('')
  const [naturalSize, setNaturalSize] = useState(() => sourceNaturalSize(source))
  const [browserUrl, setBrowserUrl] = useState(source.url || '')
  const [chatTheme, setChatTheme] = useState(source.theme || 'dark')
  const [error, setError] = useState('')
  const [sizeTouched, setSizeTouched] = useState(false)
  const [mediaLoop, setMediaLoop] = useState(source.loop !== false)
  const [mediaMuted, setMediaMuted] = useState(source.muted === true)
  const [mediaControls, setMediaControls] = useState(source.controls === true)
  const [mediaAutoplay, setMediaAutoplay] = useState(source.autoplay !== false)
  const [mediaVolume, setMediaVolume] = useState(
    typeof source.volume === 'number' ? source.volume : 1,
  )
  const [captureAudio, setCaptureAudio] = useState(
    source.captureAudio === true ||
      (source.stream && source.stream.getAudioTracks().length > 0),
  )
  const [videoDevices, setVideoDevices] = useState([])
  const [selectedCameraId, setSelectedCameraId] = useState('')
  const [removeBg, setRemoveBg] = useState(source.removeBg === true)
  const [apiKey, setApiKey] = useState(source.apiKey || '')
  const [captionLanguage, setCaptionLanguage] = useState(source.language || 'auto')
  const [captionWindow, setCaptionWindow] = useState(String(source.captionWindow || 5))
  const [avatar, setAvatar] = useState(() => {
    const preset = avatarPresetForSource(source)
    if (preset) {
      return {
        id: preset.id,
        name: preset.name,
        url: preset.url,
        fallbackUrl: preset.fallbackUrl,
      }
    }
    return {
      id: source.avatarId || 'custom',
      name: 'Custom avatar',
      url: source.avatarUrl || '',
      fallbackUrl: source.avatarFallbackUrl || '',
    }
  })
  const [avatarView, setAvatarView] = useState(() => normalizeAvatarView(source.avatarView))
  const [avatarMotion, setAvatarMotion] = useState(() =>
    normalizeAvatarMotion(source.avatarMotion),
  )
  const [guestVoiceConfig, setGuestVoiceConfig] = useState(() =>
    normalizeGuestVoice(source.guestVoiceConfig),
  )
  const newStreamRef = useRef(null)
  const newUrlRef = useRef('')
  const savedRef = useRef(false)
  const fileRef = useRef(null)
  const streamVideoRef = useRef(null)

  const isStream = VIDEO_STREAM_TYPES.includes(source.type)
  const isMic = source.type === 'mic'
  const isFile =
    source.type === 'image' || source.type === 'video' || source.type === 'audio'
  const isCaption = source.type === 'captions'
  const isAvatar = source.type === 'avatar'
  const isAiVtuber = Boolean(
    source.aiVtuber ||
      source.aiVtuberController ||
      source.guestVoice ||
      source.guestVoiceController ||
      /^AI VTuber\b/i.test(String(source.name || '')),
  )
  const isText = source.type === 'text' || isCaption
  const activeStream = newStream || source.stream || null
  const activeHasVideo = Boolean(
    activeStream && activeStream.getVideoTracks().length > 0,
  )
  const activeUrl = newUrl || source.url || ''

  useEffect(() => {
    if (streamVideoRef.current) streamVideoRef.current.srcObject = activeStream
  }, [activeStream])

  useEffect(
    () => () => {
      if (savedRef.current) return
      newStreamRef.current?.getTracks().forEach((track) => track.stop())
      if (newUrlRef.current) URL.revokeObjectURL(newUrlRef.current)
    },
    [],
  )

  const keys = ['x', 'y', 'width', 'height', 'rotation', 'opacity']
  const nums = Object.fromEntries(keys.map((k) => [k, Number(values[k])]))
  const fieldsOk =
    keys.every((k) => values[k].trim() !== '' && Number.isFinite(nums[k])) &&
    nums.width > 0 &&
    nums.height > 0
  const valid =
    name.trim().length > 0 &&
    fieldsOk &&
    (source.type !== 'text' || text.trim().length > 0) &&
    (!isAvatar || Boolean(avatar?.url))

  const setField = (key) => (e) => {
    if (key === 'width' || key === 'height') setSizeTouched(true)
    setValues((v) => ({ ...v, [key]: e.target.value }))
  }

  const applyTextSize = (nextText, nextStyle) => {
    if (isCaption || sizeTouched || !nextText.trim()) return
    const m = measureTextSize(nextText, nextStyle)
    setValues((v) => ({ ...v, width: String(m.width), height: String(m.height) }))
  }

  const changeCapture = async (nextType, deviceId = null) => {
    setError('')
    try {
      const s =
        nextType === 'camera'
          ? await navigator.mediaDevices.getUserMedia({
              video: deviceId ? { deviceId: { exact: deviceId } } : true,
            })
          : nextType === 'mic'
            ? await navigator.mediaDevices.getUserMedia({ audio: true })
            : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: captureAudio })
      if (newStreamRef.current) {
        newStreamRef.current.getTracks().forEach((track) => track.stop())
      }
      newStreamRef.current = s
      setNewStream(s)
      setStreamType(nextType)
      if (nextType === 'camera') {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const cams = devices.filter((d) => d.kind === 'videoinput')
        setVideoDevices(cams)
        const settings = s.getVideoTracks()[0]?.getSettings?.() || {}
        if (settings.deviceId) setSelectedCameraId(settings.deviceId)
        else if (deviceId) setSelectedCameraId(deviceId)
      }
      setName((n) => {
        if (!['Camera', 'Screen', 'Window', 'Microphone'].includes(n)) return n
        return nextType === 'camera'
          ? 'Camera'
          : nextType === 'screen'
            ? 'Screen'
            : nextType === 'window'
              ? 'Window'
              : 'Microphone'
      })
      const settings = s.getVideoTracks()[0]?.getSettings?.() || {}
      if (settings.width && settings.height) {
        setValues((v) => ({
          ...v,
          width: String(settings.width),
          height: String(settings.height),
        }))
      }
    } catch {
      setError(
        nextType === 'camera'
          ? 'Camera is not available or permission was denied.'
          : nextType === 'mic'
            ? 'Microphone is not available or permission was denied.'
            : 'Capture was cancelled or is not supported.',
      )
    }
  }

  const handleFile = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (newUrlRef.current) URL.revokeObjectURL(newUrlRef.current)
    const u = URL.createObjectURL(f)
    newUrlRef.current = u
    setNewUrl(u)
    setName((n) => (n === source.name ? f.name : n))
    if (source.type === 'image' || source.type === 'video') {
      setNaturalSize(null)
      readDroppedMediaSize(source.type, u).then((size) => {
        if (newUrlRef.current !== u || !(size?.width > 0 && size?.height > 0)) return
        setNaturalSize({ width: Math.round(size.width), height: Math.round(size.height) })
        setValues((v) => ({
          ...v,
          width: String(Math.round(size.width)),
          height: String(Math.round(size.height)),
        }))
      })
    }
  }

  const save = async () => {
    if (!valid) return
    const patch = {
      name: name.trim(),
      transform: {
        x: nums.x,
        y: nums.y,
        width: nums.width,
        height: nums.height,
        rotation: nums.rotation,
        opacity: Math.min(100, Math.max(0, nums.opacity)),
        flipH: Boolean(t.flipH),
        flipV: Boolean(t.flipV),
        crop: { left: 0, right: 0, top: 0, bottom: 0, ...(t.crop || {}) },
      },
    }
    if (isText) {
      patch.text = text
      patch.style = textStyle
      if (sizeTouched) patch.autoSize = false
    }
    if (isCaption) {
      patch.apiKey = apiKey.trim()
      patch.language = captionLanguage
      patch.captionWindow = Number(captionWindow) || 5
    }
    if (isAvatar && avatar?.url) {
      patch.avatarId = avatar.id || 'custom'
      patch.avatarUrl = avatar.url
      patch.avatarFallbackUrl = avatar.fallbackUrl || ''
      patch.avatarView = normalizeAvatarView(avatarView)
      patch.avatarMotion = isAiVtuber
        ? { ...normalizeAvatarMotion(avatarMotion), enabled: false, deviceId: '' }
        : normalizeAvatarMotion(avatarMotion)
    }
    if (source.guestVoice) {
      patch.guestVoiceConfig = normalizeGuestVoice(guestVoiceConfig)
    }
    if (source.type === 'video' || source.type === 'audio') {
      patch.loop = mediaLoop
      patch.muted = mediaMuted
      patch.controls = mediaControls
      patch.autoplay = mediaAutoplay
      patch.volume = mediaVolume
    }
    if (source.type === 'screen' || source.type === 'window') {
      patch.muted = mediaMuted
      patch.volume = mediaVolume
      patch.captureAudio = captureAudio
    }
    if (newStream) {
      if (source.stream?._stopBg) source.stream._stopBg()
      else source.stream?.getTracks().forEach((track) => track.stop())
      patch.stream = newStream
      patch.type = streamType
      newStreamRef.current = null
    }
    if (source.type === 'camera') {
      patch.removeBg = removeBg
      const baseStream = newStream || source.stream
      const rawStream = baseStream?._rawStream || baseStream
      if (removeBg) {
        if (!baseStream?._stopBg) {
          const { stream: processed } = await removeCameraBackground(rawStream)
          if (baseStream && baseStream !== rawStream) {
            baseStream._stopBgProcessed?.()
          }
          patch.stream = processed
        }
      } else if (baseStream?._stopBg) {
        baseStream._stopBgProcessed?.()
        patch.stream = rawStream
      }
    }
    if (newUrl) {
      patch.url = newUrl
      newUrlRef.current = ''
    }
    if (naturalSize && (source.type === 'image' || source.type === 'video')) {
      patch.naturalWidth = naturalSize.width
      patch.naturalHeight = naturalSize.height
    }
    if (source.type === 'browser' || source.type === 'chat') {
      const base =
        source.type === 'chat'
          ? detectChatUrl(browserUrl)?.url || browserUrl
          : browserUrl
      patch.url = source.type === 'chat' ? applyChatTheme(base, chatTheme) : base
      if (source.type === 'chat') patch.theme = chatTheme
    }
    savedRef.current = true
    onSave(patch)
  }

  const numField = (key, label) => (
    <TextField
      size="small"
      type="number"
      label={label}
      value={values[key]}
      onChange={setField(key)}
      error={values[key].trim() === '' || !Number.isFinite(nums[key])}
    />
  )

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>Source settings</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          size="small"
          label="Source name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save()
          }}
          sx={{ mt: 1 }}
        />
        <Box sx={sectionLabelSx}>Content</Box>
        {isText && (
          <>
            <Box sx={{ ...previewBoxSx, height: 70, px: 1.5, mt: 1 }}>
              {text.trim() ? (
                <Box
                  component="span"
                  sx={{
                    width: '100%',
                    ...textStyle,
                    lineHeight: 1.25,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {text}
                </Box>
              ) : (
                <Box sx={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 12 }}>
                  {isCaption ? 'Captions will appear here.' : 'No text yet.'}
                </Box>
              )}
            </Box>
            {isCaption ? (
              <>
                <TextField
                  fullWidth
                  size="small"
                  label="Sarvam API key"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  sx={{ mt: 1.5 }}
                />
                <FormControl size="small" sx={{ mt: 1.5, minWidth: 220 }}>
                  <InputLabel>Language</InputLabel>
                  <Select
                    value={captionLanguage}
                    label="Language"
                    onChange={(e) => setCaptionLanguage(e.target.value)}
                  >
                    {SARVAM_LANGUAGES.map((lang) => (
                      <MenuItem key={lang.code} value={lang.code}>
                        {lang.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  type="number"
                  label="Caption window (seconds)"
                  value={captionWindow}
                  onChange={(e) => setCaptionWindow(e.target.value)}
                  sx={{ mt: 1.5, width: 220 }}
                />
              </>
            ) : (
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Text content"
                value={text}
                onChange={(e) => {
                  const next = e.target.value
                  setText(next)
                  applyTextSize(next, textStyle)
                }}
                sx={{ mt: 1.5 }}
              />
            )}
            <TextFormatControls
              value={textStyle}
              onChange={(patch) => {
                const next = { ...textStyle, ...patch }
                setTextStyle(next)
                applyTextSize(text, next)
              }}
            />
          </>
        )}
        {(isStream || isMic) && (
          <>
            <Box sx={{ ...previewBoxSx, height: 120, mt: 1 }}>
              {activeStream && activeHasVideo ? (
                <Box
                  component="video"
                  ref={streamVideoRef}
                  autoPlay
                  muted
                  playsInline
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget
                    if (
                      newStreamRef.current &&
                      newStreamRef.current === activeStream &&
                      v.videoWidth &&
                      v.videoHeight
                    ) {
                      setValues((val) => ({
                        ...val,
                        width: String(v.videoWidth),
                        height: String(v.videoHeight),
                      }))
                    }
                  }}
                  sx={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              ) : activeStream ? (
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 0.5,
                    color: '#4caf50',
                    fontSize: 12,
                  }}
                >
                  <MicIcon />
                  Microphone is live.
                </Box>
              ) : (
                <Box sx={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 12 }}>
                  No preview yet.
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
              {SOURCE_OPTIONS.filter((o) =>
                [...VIDEO_STREAM_TYPES, 'mic'].includes(o.type),
              ).map((o) => (
                <Button
                  key={o.type}
                  size="small"
                  variant={streamType === o.type ? 'contained' : 'outlined'}
                  onClick={() => changeCapture(o.type)}
                >
                  {o.label}
                </Button>
              ))}
            </Box>
            {streamType === 'camera' && (
              <FormControlLabel
                sx={{ mt: 1, display: 'block' }}
                control={
                  <Switch
                    checked={removeBg}
                    onChange={(e) => setRemoveBg(e.target.checked)}
                  />
                }
                label="Remove background (client-side)"
              />
            )}
            {streamType === 'camera' && videoDevices.length > 1 && (
              <FormControl size="small" sx={{ mt: 1.5, minWidth: 220 }}>
                <InputLabel>Camera</InputLabel>
                <Select
                  value={selectedCameraId}
                  label="Camera"
                  onChange={(e) => {
                    setSelectedCameraId(e.target.value)
                    changeCapture('camera', e.target.value)
                  }}
                >
                  {videoDevices.map((d) => (
                    <MenuItem key={d.deviceId} value={d.deviceId}>
                      {d.label || 'Camera'}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {error && (
              <Box role="alert" sx={{ color: '#f44336', fontSize: 11.5, mt: 1 }}>
                {error}
              </Box>
            )}
          </>
        )}
        {isFile && (
          <>
            <Box sx={{ ...previewBoxSx, height: 120, mt: 1 }}>
              {activeUrl ? (
                source.type === 'image' ? (
                  <Box
                    component="img"
                    src={activeUrl}
                    alt=""
                    sx={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      objectFit: 'contain',
                      display: 'block',
                    }}
                  />
                ) : source.type === 'video' ? (
                  <Box
                    component="video"
                    src={activeUrl}
                    controls
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget
                      if (v.videoWidth && v.videoHeight) {
                        setNaturalSize({ width: v.videoWidth, height: v.videoHeight })
                        if (newUrlRef.current) {
                          setValues((val) => ({
                            ...val,
                            width: String(v.videoWidth),
                            height: String(v.videoHeight),
                          }))
                        }
                      }
                    }}
                    sx={{ maxWidth: '100%', maxHeight: '100%', display: 'block' }}
                  />
                ) : (
                  <Box
                    component="audio"
                    src={activeUrl}
                    controls
                    sx={{ maxWidth: '100%' }}
                  />
                )
              ) : (
                <Box sx={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 12 }}>
                  No file loaded.
                </Box>
              )}
            </Box>
            <Button
              variant="outlined"
              size="small"
              onClick={() => fileRef.current?.click()}
              sx={{ mt: 1.5 }}
            >
              {source.type === 'image'
                ? 'Choose new image'
                : source.type === 'video'
                  ? 'Choose new video'
                  : 'Choose new audio'}
            </Button>
            <Box
              component="input"
              ref={fileRef}
              type="file"
              accept={
                source.type === 'image'
                  ? 'image/*'
                  : source.type === 'video'
                    ? 'video/*'
                    : 'audio/*'
              }
              onChange={handleFile}
              sx={{ display: 'none' }}
            />
          </>
        )}
        {(source.type === 'video' || source.type === 'audio') && (
          <>
            <Box sx={sectionLabelSx}>Playback</Box>
            <FormControlLabel
              control={
                <Switch
                  checked={mediaAutoplay}
                  onChange={(e) => setMediaAutoplay(e.target.checked)}
                />
              }
              label="Autoplay"
            />
            <FormControlLabel
              control={
                <Switch checked={mediaLoop} onChange={(e) => setMediaLoop(e.target.checked)} />
              }
              label="Loop"
            />
            <FormControlLabel
              control={
                <Switch checked={mediaMuted} onChange={(e) => setMediaMuted(e.target.checked)} />
              }
              label="Muted"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={mediaControls}
                  onChange={(e) => setMediaControls(e.target.checked)}
                />
              }
              label="Show controls"
            />
            <Box sx={{ mt: 1.5 }}>
              <Box sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.6)', mb: 0.5 }}>
                Volume
              </Box>
              <Slider
                value={mediaVolume}
                min={0}
                max={1}
                step={0.01}
                onChange={(_, v) => setMediaVolume(v)}
              />
            </Box>
          </>
        )}
        {(streamType === 'screen' || streamType === 'window') && (
          <>
            <Box sx={sectionLabelSx}>Audio</Box>
            <FormControlLabel
              control={
                <Switch
                  checked={captureAudio}
                  onChange={(e) => setCaptureAudio(e.target.checked)}
                />
              }
              label="Capture audio"
            />
            <FormControlLabel
              control={
                <Switch checked={mediaMuted} onChange={(e) => setMediaMuted(e.target.checked)} />
              }
              label="Muted"
            />
            <Box sx={{ mt: 1.5 }}>
              <Box sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.6)', mb: 0.5 }}>
                Volume
              </Box>
              <Slider
                value={mediaVolume}
                min={0}
                max={1}
                step={0.01}
                onChange={(_, v) => setMediaVolume(v)}
              />
            </Box>
          </>
        )}
        {(source.type === 'browser' || source.type === 'chat') && (
          <>
            <TextField
              fullWidth
              size="small"
              label="URL"
              value={browserUrl}
              onChange={(e) => setBrowserUrl(e.target.value)}
              sx={{ mt: 1.5 }}
            />
            {source.type === 'chat' && (
              <Select
                size="small"
                value={chatTheme}
                onChange={(e) => setChatTheme(e.target.value)}
                sx={{ mt: 1.5, minWidth: 120 }}
                label="Theme"
              >
                <MenuItem value="dark">Dark</MenuItem>
                <MenuItem value="light">Light</MenuItem>
              </Select>
            )}
          </>
        )}
        {isAvatar && (
          <>
            <Box sx={sectionLabelSx}>Avatar</Box>
            <Box sx={{ ...avatarPreviewBoxSx, height: 160 }}>
              {avatar?.url ? (
                <AvatarCanvas
                  url={avatar.url}
                  fallbackUrl={avatar.fallbackUrl}
                  view={avatarView}
                  motion={avatarMotion}
                  compact
                />
              ) : (
                <Box sx={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 12 }}>
                  No avatar model selected.
                </Box>
              )}
            </Box>
            <AvatarPicker value={avatar} onChange={setAvatar} compact />
            <Box sx={sectionLabelSx}>Framing &amp; position</Box>
            <AvatarViewControls value={avatarView} onChange={setAvatarView} compact />
            {!isAiVtuber && (
              <>
                <Box sx={sectionLabelSx}>Body tracking</Box>
                <AvatarMotionControls
                  value={avatarMotion}
                  onChange={setAvatarMotion}
                  compact
                />
              </>
            )}
            {source.guestVoice && (
              <>
                <Box sx={sectionLabelSx}>Sarvam voice</Box>
                <GuestVoicePicker
                  value={guestVoiceConfig}
                  onChange={setGuestVoiceConfig}
                  compact
                />
              </>
            )}
          </>
        )}
        <Box sx={sectionLabelSx}>Position</Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mt: 1 }}>
          {numField('x', 'X (px)')}
          {numField('y', 'Y (px)')}
        </Box>
        <Box sx={sectionLabelSx}>Size</Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mt: 1 }}>
          {numField('width', 'Width (px)')}
          {numField('height', 'Height (px)')}
        </Box>
        <Box sx={sectionLabelSx}>Transform</Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mt: 1 }}>
          {numField('rotation', 'Rotation (deg)')}
          {numField('opacity', 'Opacity (%)')}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" size="small" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="contained" size="small" disabled={!valid} onClick={save}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  )
}

function AppSettingsDialog({ canvas, onClose, onSave }) {
  const [width, setWidth] = useState(String(canvas.width))
  const [height, setHeight] = useState(String(canvas.height))
  const [bg, setBg] = useState(canvas.bg || '#000000')
  const presetIndex = CANVAS_PRESETS.findIndex(
    (p) => String(p.width) === width.trim() && String(p.height) === height.trim(),
  )
  const presetValue = presetIndex >= 0 ? presetIndex : 'custom'
  const w = Number(width)
  const h = Number(height)
  const widthOk = width.trim() !== '' && Number.isInteger(w) && w > 0
  const heightOk = height.trim() !== '' && Number.isInteger(h) && h > 0
  const valid = widthOk && heightOk

  const save = () => {
    if (!valid) return
    onSave({ width: w, height: h, bg })
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>Settings</DialogTitle>
      <DialogContent>
        <Box sx={sectionLabelSx}>Canvas</Box>
        <TextField
          select
          fullWidth
          size="small"
          label="Preset"
          value={presetValue}
          onChange={(e) => {
            const p = CANVAS_PRESETS[Number(e.target.value)]
            if (!p) return
            setWidth(String(p.width))
            setHeight(String(p.height))
          }}
          sx={{ mt: 1 }}
        >
          {CANVAS_PRESETS.map((p, i) => (
            <MenuItem key={p.label} value={i}>
              {p.label}
            </MenuItem>
          ))}
          <MenuItem value="custom">Custom</MenuItem>
        </TextField>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mt: 1.5 }}>
          <TextField
            size="small"
            type="number"
            label="Width (px)"
            value={width}
            onChange={(e) => setWidth(e.target.value)}
            error={!widthOk}
          />
          <TextField
            size="small"
            type="number"
            label="Height (px)"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            error={!heightOk}
          />
        </Box>
        <Box sx={{ mt: 1.5 }}>
          <Box sx={sectionLabelSx}>Background</Box>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 1 }}>
            <input
              type="color"
              value={bg}
              onChange={(e) => setBg(e.target.value)}
              style={{ width: 40, height: 32, border: 'none', background: 'none', cursor: 'pointer' }}
            />
            <TextField
              size="small"
              label="Color"
              value={bg}
              onChange={(e) => setBg(e.target.value)}
              sx={{ flex: 1 }}
            />
          </Box>
        </Box>
        <Box sx={{ fontSize: 11.5, color: 'rgba(255, 255, 255, 0.55)', mt: 1.5 }}>
          The preview canvas uses this size. All sources are placed on it.
        </Box>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" size="small" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="contained" size="small" disabled={!valid} onClick={save}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  )
}

function PanelToolbar({
  sceneId,
  sources,
  onAddSource,
  onRemoveSource,
  onMoveSource,
  onReorderSource,
  onUpdateSource,
  active,
  onActivate,
  selectedId,
  onSelect,
  forceAddMenu = false,
  openSuperChat,
  unreadSuperChats,
  onAttachGuestVoice,
  onEndGuestVoice,
}) {
  const [drag, setDrag] = useState(null)
  const listRef = useRef(null)
  const [error, setError] = useState('')
  const [addMenu, setAddMenu] = useState(null)
  const [ctxMenu, setCtxMenu] = useState(null)
  const [dialogType, setDialogType] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [guestVoiceDialog, setGuestVoiceDialog] = useState(null)
  const [renameId, setRenameId] = useState(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [cameraSubmenuOpen, setCameraSubmenuOpen] = useState(false)
  const [vtuberSubmenuOpen, setVtuberSubmenuOpen] = useState(false)
  const addMenuRef = useRef(null)
  const addBtnRef = useRef(null)
  const ctxMenuRef = useRef(null)

  useEffect(() => {
    if (!addMenu) return
    const onPointerDown = (e) => {
      if (e.target?.closest?.('[data-tour-tooltip]')) return
      if (addMenuRef.current && !addMenuRef.current.contains(e.target)) {
        setAddMenu(null)
        setCameraSubmenuOpen(false)
        setVtuberSubmenuOpen(false)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setAddMenu(null)
        setCameraSubmenuOpen(false)
        setVtuberSubmenuOpen(false)
      }
    }
    const onClose = () => {
      setAddMenu(null)
      setCameraSubmenuOpen(false)
      setVtuberSubmenuOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onClose)
    window.addEventListener('wheel', onClose, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onClose)
      window.removeEventListener('wheel', onClose)
    }
  }, [addMenu])

  useEffect(() => {
    if (!ctxMenu) return
    const onPointerDown = (e) => {
      if (ctxMenuRef.current && !ctxMenuRef.current.contains(e.target)) {
        setCtxMenu(null)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setCtxMenu(null)
    }
    const onClose = () => setCtxMenu(null)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onClose)
    window.addEventListener('wheel', onClose, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onClose)
      window.removeEventListener('wheel', onClose)
    }
  }, [ctxMenu])

  const addSource = (source) => {
    if (sceneId == null) return
    onAddSource(sceneId, source)
    setError('')
  }

  const handleOption = (type) => {
    setAddMenu(null)
    setCameraSubmenuOpen(false)
    setVtuberSubmenuOpen(false)
    if (sceneId == null) return
    if (type === 'guest-vtuber' && connectedGuest) {
      setGuestVoiceDialog(connectedGuest.id)
      return
    }
    setError('')
    setDialogType(type)
  }

  const handleRemove = () => {
    if (selectedId == null) return
    onRemoveSource(sceneId, selectedId)
    onSelect(null)
  }

  const selectedIndex = sources.findIndex((x) => x.id === selectedId)
  const selectedSource = selectedIndex >= 0 ? sources[selectedIndex] : null
  const connectedGuest = sources.find((source) => source.guestVoiceController)
  const guestSource = connectedGuest || (selectedSource?.guestVoice ? selectedSource : null)

  const openSourceRename = (sourceId) => {
    const source = sources.find((x) => x.id === sourceId)
    if (!source) return
    setRenameDraft(source.name)
    setRenameId(sourceId)
    setCtxMenu(null)
  }

  const saveSourceRename = () => {
    if (renameId == null) return
    const source = sources.find((x) => x.id === renameId)
    if (source) onUpdateSource(sceneId, renameId, { name: renameDraft.trim() || source.name })
    setRenameId(null)
  }

  useEffect(() => {
    if (!active || selectedId == null) return
    if (renameId != null || settingsOpen || dialogType || ctxMenu || addMenu) return
    const onKeyDown = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        handleRemove()
      } else if (e.key === 'F2') {
        e.preventDefault()
        openSourceRename(selectedId)
      } else if (e.key === 'Escape') {
        onSelect(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const handleSourceContextMenu = (e) => {
    e.preventDefault()
    if (sceneId == null) return
    const row = e.target.closest?.('[data-source-id]')
    const sourceId = row ? Number(row.dataset.sourceId) : null
    if (sourceId != null) onSelect(sourceId)
    setAddMenu(null)
    setCameraSubmenuOpen(false)
    setVtuberSubmenuOpen(false)
    setCtxMenu({
      x: Math.max(8, Math.min(e.clientX, window.innerWidth - 160)),
      y: Math.max(8, Math.min(e.clientY, window.innerHeight - 190)),
      sourceId,
    })
  }

  const startRowDrag = (e, sourceId) => {
    if (e.button !== 0 || sceneId == null) return
    const dragged = sources.find((x) => x.id === sourceId)
    if (dragged?.locked) return
    const startY = e.clientY
    let started = false
    let dropIndex = null
    const rowEls = () => [
      ...(listRef.current?.querySelectorAll('[data-source-id]') || []),
    ]
    const computeIndex = (y) => {
      const els = rowEls()
      for (let i = 0; i < els.length; i += 1) {
        const r = els[i].getBoundingClientRect()
        if (y < r.top + r.height / 2) return i
      }
      return els.length
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
    }
    const onMove = (ev) => {
      if (!started) {
        if (Math.abs(ev.clientY - startY) < 4) return
        started = true
      }
      dropIndex = computeIndex(ev.clientY)
      setDrag({ id: sourceId, dropIndex })
    }
    const onUp = () => {
      cleanup()
      setDrag(null)
      if (started && dropIndex != null) {
        onReorderSource(sceneId, sourceId, dropIndex)
        const swallow = (ev) => {
          ev.stopPropagation()
          ev.preventDefault()
        }
        window.addEventListener('click', swallow, true)
        setTimeout(() => window.removeEventListener('click', swallow, true), 0)
      }
    }
    const onCancel = () => {
      cleanup()
      setDrag(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
  }

  const ctxSourceIndex = ctxMenu ? sources.findIndex((x) => x.id === ctxMenu.sourceId) : -1

  const openAddMenu = () => {
    const el = addBtnRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const menuHeight = (sceneId == null ? 1 : SOURCE_OPTIONS.length) * 34 + 8
    setCameraSubmenuOpen(false)
    setVtuberSubmenuOpen(false)
    setAddMenu({
      x: Math.max(8, Math.min(r.left, window.innerWidth - 218)),
      y: Math.max(8, r.top - menuHeight - 4),
    })
  }

  useEffect(() => {
    if (forceAddMenu) {
      const t = setTimeout(openAddMenu, 100)
      return () => clearTimeout(t)
    }
    setAddMenu(null)
    setCameraSubmenuOpen(false)
    setVtuberSubmenuOpen(false)
  }, [forceAddMenu, sceneId])

  const renderSourceRow = (source, index) => {
    const hasThumb =
      source.type === 'remote-camera' ||
      (source.stream && source.type !== 'mic') ||
      (source.url && (source.type === 'image' || source.type === 'video')) ||
      (source.type === 'avatar' && Boolean(avatarPresetForSource(source)?.thumb))
    const dragging = drag?.id === source.id
    const showTop = drag && !dragging && drag.dropIndex === index
    const showBottom =
      drag && !dragging && index === sources.length - 1 && drag.dropIndex === sources.length
    return (
      <Box
        key={source.id}
        component="button"
        type="button"
        data-source-id={source.id}
        data-selected={selectedId === source.id || undefined}
        data-dragging={dragging || undefined}
        onPointerDown={(e) => startRowDrag(e, source.id)}
        onClick={() => onSelect(source.id)}
        onDoubleClick={(e) => {
          e.stopPropagation()
          onSelect(source.id)
          setSettingsOpen(true)
        }}
        sx={{
          ...sourceRowSx,
          ...(selectedId === source.id && selectedSx),
          ...(dragging && { opacity: 0.5 }),
          ...(showTop && { boxShadow: '0 -2px 0 0 #90caf9' }),
          ...(showBottom && { boxShadow: '0 2px 0 0 #90caf9' }),
        }}
      >
        {hasThumb ? <SourcePreview source={source} /> : SOURCE_ICONS[source.type]}
        <Box
          component="span"
          sx={{
            flex: 1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {source.name}
        </Box>
        <Hint title={source.visible === false ? 'Show source' : 'Hide source'}>
          <Box
            component="span"
            role="button"
            tabIndex={-1}
            aria-label={source.visible === false ? 'Show source' : 'Hide source'}
            onPointerDown={(e) => {
              e.stopPropagation()
              e.preventDefault()
              onUpdateSource(sceneId, source.id, { visible: source.visible === false })
            }}
            onClick={(e) => e.stopPropagation()}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              color: 'inherit',
              opacity: 0.7,
              cursor: 'pointer',
              '&:hover': { opacity: 1 },
            }}
          >
            {source.visible === false ? (
              <VisibilityOffIcon sx={{ fontSize: 14 }} />
            ) : (
              <VisibilityIcon sx={{ fontSize: 14 }} />
            )}
          </Box>
        </Hint>
        <Hint title={source.locked ? 'Unlock source' : 'Lock source'}>
          <Box
            component="span"
            role="button"
            tabIndex={-1}
            aria-label={source.locked ? 'Unlock source' : 'Lock source'}
            onPointerDown={(e) => {
              e.stopPropagation()
              e.preventDefault()
              onUpdateSource(sceneId, source.id, { locked: !source.locked })
            }}
            onClick={(e) => e.stopPropagation()}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              color: 'inherit',
              opacity: 0.7,
              cursor: 'pointer',
              '&:hover': { opacity: 1 },
            }}
          >
            {source.locked ? (
              <LockIcon sx={{ fontSize: 14 }} />
            ) : (
              <LockOpenIcon sx={{ fontSize: 14 }} />
            )}
          </Box>
        </Hint>
      </Box>
    )
  }

  return (
    <>
      <Box
        data-tour="sources"
        onPointerDown={() => onActivate?.()}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
        }}
      >
        <Box
          ref={listRef}
          aria-label="Sources"
          onContextMenu={handleSourceContextMenu}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 0.75,
            p: 0.75,
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
          }}
        >
          {sceneId == null && (
            <Box
              sx={{
                color: 'rgba(255, 255, 255, 0.35)',
                fontSize: 10,
                textAlign: 'center',
                mt: 1,
                lineHeight: 1.3,
              }}
            >
              Select a scene to use sources.
            </Box>
          )}
          {sceneId != null && sources.length === 0 && (
            <Box
              sx={{
                color: 'rgba(255, 255, 255, 0.35)',
                fontSize: 10,
                textAlign: 'center',
                mt: 1,
              }}
            >
              No sources yet. Click + to add one.
            </Box>
          )}
          {sceneId != null && sources.map((source, index) => renderSourceRow(source, index))}
        </Box>
        {error && (
          <Box
            role="alert"
            sx={{
              color: '#f44336',
              fontSize: 9.5,
              lineHeight: 1.2,
              px: 1,
              pb: 0.5,
            }}
          >
            {error}
          </Box>
        )}
        <Box
          role="toolbar"
          aria-label="Panel toolbar"
          sx={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'flex-start',
            gap: 0,
            p: 0.75,
          }}
        >
          <Hint title="Add source">
            <Box component="span" sx={{ display: 'inline-flex' }}>
              <IconButton
                ref={addBtnRef}
                size="small"
                aria-label={unreadSuperChats ? `Add, ${unreadSuperChats} new Super Chats` : 'Add'}
                data-tour="add-source"
                aria-haspopup="menu"
                aria-expanded={Boolean(addMenu)}
                onClick={() => openAddMenu()}
                sx={{ ...toolbarBtnSx, p: 0.25 }}
              >
                <Badge color="warning" variant="dot" invisible={!unreadSuperChats}>
                  <AddIcon fontSize="small" />
                </Badge>
              </IconButton>
            </Box>
          </Hint>
          <Hint title="Delete source">
            <Box component="span" sx={{ display: 'inline-flex' }}>
              <IconButton
                size="small"
                aria-label="Delete"
                disabled={selectedId == null}
                onClick={handleRemove}
                sx={{ ...toolbarBtnSx, p: 0.25 }}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Box>
          </Hint>
          <Hint title="Source settings">
            <Box component="span" sx={{ display: 'inline-flex' }}>
              <IconButton
                size="small"
                aria-label="Settings"
                disabled={selectedSource == null}
                onClick={() => setSettingsOpen(true)}
                sx={{ ...toolbarBtnSx, p: 0.25 }}
              >
                <SettingsIcon fontSize="small" />
              </IconButton>
            </Box>
          </Hint>
          <Hint title="Move source up">
            <Box component="span" sx={{ display: 'inline-flex' }}>
              <IconButton
                size="small"
                aria-label="Move up"
                disabled={selectedIndex <= 0 || selectedSource?.locked}
                onClick={() => onMoveSource(sceneId, selectedId, -1)}
                sx={{ ...toolbarBtnSx, p: 0.25 }}
              >
                <ArrowUpwardIcon fontSize="small" />
              </IconButton>
            </Box>
          </Hint>
          <Hint title="Move source down">
            <Box component="span" sx={{ display: 'inline-flex' }}>
              <IconButton
                size="small"
                aria-label="Move down"
                disabled={selectedIndex < 0 || selectedIndex >= sources.length - 1 || selectedSource?.locked}
                onClick={() => onMoveSource(sceneId, selectedId, 1)}
                sx={{ ...toolbarBtnSx, p: 0.25 }}
              >
                <ArrowDownwardIcon fontSize="small" />
              </IconButton>
            </Box>
          </Hint>
          {guestSource && (
            <Hint title="AI Guest VTuber conversation">
              <IconButton
                size="small"
                aria-label={connectedGuest ? 'AI Guest VTuber conversation, connected' : 'AI Guest VTuber conversation'}
                onClick={() => setGuestVoiceDialog(guestSource.id)}
                sx={{ ...toolbarBtnSx, ...(connectedGuest && { color: 'success.light' }) }}
              >
                <MicIcon fontSize="small" />
              </IconButton>
            </Hint>
          )}
        </Box>
      </Box>
      {guestVoiceDialog != null && sources.some((source) => source.id === guestVoiceDialog) && (
        <GuestVtuberDialog
          key={guestVoiceDialog}
          source={sources.find((source) => source.id === guestVoiceDialog)}
          onClose={() => setGuestVoiceDialog(null)}
          onAttach={(controller) => {
            const id = onAttachGuestVoice(sceneId, guestVoiceDialog, controller)
            if (id != null) onSelect(id)
            return id
          }}
          onEnd={(id, controller, message) => onEndGuestVoice(sceneId, id, controller, message)}
          onVoiceChange={(config) =>
            onUpdateSource(sceneId, guestVoiceDialog, { guestVoiceConfig: config }, { record: false })
          }
        />
      )}
      {dialogType && (
        <SourceSetupDialog
          key={`${dialogType}-${sceneId}`}
          type={dialogType}
          defaultTextName={`Text ${sources.filter((s) => s.type === 'text').length + 1}`}
          onClose={() => setDialogType(null)}
          onAdd={(source, controller) => {
            if (controller) {
              const id = onAttachGuestVoice(sceneId, null, controller, source)
              if (id != null) {
                onSelect(id)
                setDialogType(null)
              }
              return id
            }
            addSource(source)
            setDialogType(null)
          }}
          onGuestVoiceEnd={(id, controller, message) => onEndGuestVoice(sceneId, id, controller, message)}
        />
      )}
      {settingsOpen && selectedSource && (
        <SourceSettingsDialog
          key={selectedSource.id}
          source={selectedSource}
          onClose={() => setSettingsOpen(false)}
          onSave={(patch) => {
            onUpdateSource(sceneId, selectedSource.id, patch)
            setSettingsOpen(false)
          }}
        />
      )}
      {renameId != null && (
        <Dialog open onClose={() => setRenameId(null)}>
          <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>Rename source</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="Source name"
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveSourceRename()
                if (e.key === 'Escape') setRenameId(null)
              }}
              sx={{ mt: 1 }}
            />
          </DialogContent>
          <DialogActions>
            <Button color="inherit" size="small" onClick={() => setRenameId(null)}>
              Cancel
            </Button>
            <Button variant="contained" size="small" onClick={saveSourceRename}>
              Rename
            </Button>
          </DialogActions>
        </Dialog>
      )}
      {addMenu && (
        <Box
          ref={addMenuRef}
          role="menu"
          aria-label="Add source"
          sx={{
            position: 'fixed',
            top: addMenu.y,
            left: addMenu.x,
            zIndex: forceAddMenu ? 1405 : 1300,
            width: 210,
            maxWidth: 'calc(100vw - 16px)',
            py: 0.5,
            bgcolor: '#1e1e1e',
            color: 'rgba(255, 255, 255, 0.92)',
            borderRadius: 2,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
          }}
        >
          <Box
            component="button"
            type="button"
            role="menuitem"
            aria-haspopup="dialog"
            onClick={() => {
              setAddMenu(null)
              setCameraSubmenuOpen(false)
              setVtuberSubmenuOpen(false)
              openSuperChat(addBtnRef.current)
            }}
            sx={{ ...menuItemSx, gap: 1 }}
          >
            <PaidOutlinedIcon fontSize="small" />
            Super Chat Reader{unreadSuperChats > 0 && ` · ${unreadSuperChats} new`}
          </Box>
          <Box
            sx={{ position: 'relative', display: sceneId == null ? 'none' : undefined }}
            onMouseEnter={() => {
              setCameraSubmenuOpen(true)
              setVtuberSubmenuOpen(false)
            }}
            onMouseLeave={() => setCameraSubmenuOpen(false)}
          >
            <Box
              component="button"
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={cameraSubmenuOpen}
              onClick={() => setCameraSubmenuOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault()
                  setCameraSubmenuOpen(true)
                  setVtuberSubmenuOpen(false)
                }
                if (e.key === 'ArrowLeft') {
                  setCameraSubmenuOpen(false)
                  setVtuberSubmenuOpen(false)
                }
              }}
              sx={{ ...menuItemSx, gap: 1 }}
            >
              <VideocamIcon fontSize="small" />
              Camera
              <KeyboardArrowRightIcon sx={{ ml: 'auto', fontSize: 17 }} />
            </Box>
            {cameraSubmenuOpen && (
              <Box
                role="menu"
                aria-label="Camera sources"
                sx={{
                  position: 'absolute',
                  top: -4,
                  left: 'calc(100% - 4px)',
                  zIndex: 1,
                  minWidth: 160,
                  py: 0.5,
                  bgcolor: '#1e1e1e',
                  color: 'rgba(255, 255, 255, 0.92)',
                  borderRadius: 2,
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
                }}
              >
                {[
                  { type: 'camera', label: 'Camera' },
                  { type: 'remote-camera', label: 'Guest camera' },
                ].map((o) => (
                  <Box
                    key={o.type}
                    component="button"
                    type="button"
                    role="menuitem"
                    onClick={() => handleOption(o.type)}
                    sx={{ ...menuItemSx, gap: 1 }}
                  >
                    {SOURCE_ICONS[o.type]}
                    {o.label}
                  </Box>
                ))}
              </Box>
            )}
          </Box>
          <Box
            sx={{ position: 'relative', display: sceneId == null ? 'none' : undefined }}
            onMouseEnter={() => {
              setVtuberSubmenuOpen(true)
              setCameraSubmenuOpen(false)
            }}
            onMouseLeave={() => setVtuberSubmenuOpen(false)}
          >
            <Box
              component="button"
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={vtuberSubmenuOpen}
              onClick={() => setVtuberSubmenuOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault()
                  setVtuberSubmenuOpen(true)
                  setCameraSubmenuOpen(false)
                }
                if (e.key === 'ArrowLeft') {
                  setVtuberSubmenuOpen(false)
                  setCameraSubmenuOpen(false)
                }
              }}
              sx={{ ...menuItemSx, gap: 1 }}
            >
              <FaceIcon fontSize="small" />
              VTuber
              <KeyboardArrowRightIcon sx={{ ml: 'auto', fontSize: 17 }} />
            </Box>
            {vtuberSubmenuOpen && (
              <Box
                role="menu"
                aria-label="VTuber sources"
                sx={{
                  position: 'absolute',
                  top: -4,
                  left: 'calc(100% - 4px)',
                  zIndex: 1,
                  minWidth: 160,
                  py: 0.5,
                  bgcolor: '#1e1e1e',
                  color: 'rgba(255, 255, 255, 0.92)',
                  borderRadius: 2,
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
                }}
              >
                {[
                  { type: 'avatar', label: 'VTuber avatar' },
                  { type: 'guest-vtuber', label: 'AI Guest VTuber' },
                  { type: 'remote-vtuber', label: 'Guest VTuber (P2P)' },
                ].map((o) => (
                  <Box
                    key={o.type}
                    component="button"
                    type="button"
                    role="menuitem"
                    onClick={() => handleOption(o.type)}
                    sx={{ ...menuItemSx, gap: 1 }}
                  >
                    {SOURCE_ICONS[o.type]}
                    {o.label}
                  </Box>
                ))}
              </Box>
            )}
          </Box>
          {sceneId != null && SOURCE_OPTIONS.filter(
            (o) => o.type !== 'camera' && o.type !== 'remote-camera' && o.type !== 'avatar',
          ).map((o) => (
            <Box
              key={o.type}
              component="button"
              type="button"
              role="menuitem"
              onClick={() => handleOption(o.type)}
              sx={{ ...menuItemSx, gap: 1 }}
            >
              {SOURCE_ICONS[o.type]}
              {o.label}
            </Box>
          ))}
        </Box>
      )}
      {ctxMenu && (
        <Box
          ref={ctxMenuRef}
          role="menu"
          aria-label="Source actions"
          sx={{
            position: 'fixed',
            top: ctxMenu.y,
            left: ctxMenu.x,
            zIndex: 1300,
            minWidth: 150,
            py: 0.5,
            bgcolor: '#1e1e1e',
            color: 'rgba(255, 255, 255, 0.92)',
            borderRadius: 2,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
          }}
        >
          <Box
            component="button"
            type="button"
            role="menuitem"
            onClick={() => {
              const m = ctxMenu
              setCtxMenu(null)
              setCameraSubmenuOpen(false)
              setVtuberSubmenuOpen(false)
              setAddMenu({ x: m.x, y: m.y })
            }}
            sx={menuItemSx}
          >
            Add source
          </Box>
          {ctxMenu.sourceId != null && (
            <>
              <Box
                component="button"
                type="button"
                role="menuitem"
                onClick={() => openSourceRename(ctxMenu.sourceId)}
                sx={menuItemSx}
              >
                Rename
              </Box>
              <Box
                component="button"
                type="button"
                role="menuitem"
                onClick={() => {
                  if (sources[ctxSourceIndex]?.locked) { setCtxMenu(null); return }
                  if (ctxSourceIndex > 0) onMoveSource(sceneId, ctxMenu.sourceId, -1)
                  setCtxMenu(null)
                }}
                sx={{
                  ...menuItemSx,
                  ...((ctxSourceIndex <= 0 || sources[ctxSourceIndex]?.locked) && { opacity: 0.4, cursor: 'default' }),
                }}
              >
                Move up
              </Box>
              <Box
                component="button"
                type="button"
                role="menuitem"
                onClick={() => {
                  if (sources[ctxSourceIndex]?.locked) { setCtxMenu(null); return }
                  if (ctxSourceIndex >= 0 && ctxSourceIndex < sources.length - 1) {
                    onMoveSource(sceneId, ctxMenu.sourceId, 1)
                  }
                  setCtxMenu(null)
                }}
                sx={{
                  ...menuItemSx,
                  ...((ctxSourceIndex < 0 || ctxSourceIndex >= sources.length - 1 || sources[ctxSourceIndex]?.locked) && {
                    opacity: 0.4,
                    cursor: 'default',
                  }),
                }}
              >
                Move down
              </Box>
              <Box
                component="button"
                type="button"
                role="menuitem"
                onClick={() => {
                  onRemoveSource(sceneId, ctxMenu.sourceId)
                  if (selectedId === ctxMenu.sourceId) onSelect(null)
                  setCtxMenu(null)
                }}
                sx={{
                  ...menuItemSx,
                  color: '#f44336',
                  '&:hover': { bgcolor: 'rgba(244, 67, 54, 0.15)' },
                }}
              >
                Delete
              </Box>
            </>
          )}
        </Box>
      )}
    </>
  )
}

const DEFAULT_CANVAS = { width: 1920, height: 1080, bg: '#000000' }

const CANVAS_PRESETS = [
  { label: 'Landscape 16:9 - 1920 x 1080', width: 1920, height: 1080 },
  { label: 'HD 16:9 - 1280 x 720', width: 1280, height: 720 },
  { label: '4K Landscape 16:9 - 3840 x 2160', width: 3840, height: 2160 },
  { label: '4K Portrait 9:16 - 2160 x 3840', width: 2160, height: 3840 },
  { label: '4K Square 1:1 - 2160 x 2160', width: 2160, height: 2160 },
  { label: 'Portrait 9:16 - 1080 x 1920', width: 1080, height: 1920 },
  { label: 'Square 1:1 - 1080 x 1080', width: 1080, height: 1080 },
]

const MIN_SOURCE_SIZE = 10

const isMediaSource = (s) =>
  Boolean(s) && Boolean(s.url) && (s.type === 'audio' || s.type === 'video')

const getPreviewMediaEl = (sourceId) =>
  document.querySelector(
    `[data-preview="program"] [data-preview-source="${sourceId}"] video, [data-preview="program"] [data-preview-source="${sourceId}"] audio, [data-preview-source="${sourceId}"] video, [data-preview-source="${sourceId}"] audio`,
  )

const formatMediaTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

const togglePreviewMedia = (sourceId) => {
  const el = getPreviewMediaEl(sourceId)
  if (!el) return
  if (el.paused || el.ended) {
    const p = el.play()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } else {
    el.pause()
  }
}

const seekPreviewMedia = (sourceId, time) => {
  const el = getPreviewMediaEl(sourceId)
  if (!el || !Number.isFinite(el.duration)) return
  el.currentTime = Math.max(0, Math.min(el.duration, time))
}

const restartPreviewMedia = (sourceId) => {
  const el = getPreviewMediaEl(sourceId)
  if (!el) return
  try {
    el.currentTime = 0
  } catch (e) {}
  const p = el.play()
  if (p && typeof p.catch === 'function') p.catch(() => {})
}

const PREVIEW_HANDLES = [
  { id: 'nw', sx: -1, sy: -1, hx: 0, hy: 0, cursor: 'nwse-resize' },
  { id: 'n', sx: 0, sy: -1, hx: 0.5, hy: 0, cursor: 'ns-resize' },
  { id: 'ne', sx: 1, sy: -1, hx: 1, hy: 0, cursor: 'nesw-resize' },
  { id: 'e', sx: 1, sy: 0, hx: 1, hy: 0.5, cursor: 'ew-resize' },
  { id: 'se', sx: 1, sy: 1, hx: 1, hy: 1, cursor: 'nwse-resize' },
  { id: 's', sx: 0, sy: 1, hx: 0.5, hy: 1, cursor: 'ns-resize' },
  { id: 'sw', sx: -1, sy: 1, hx: 0, hy: 1, cursor: 'nesw-resize' },
  { id: 'w', sx: -1, sy: 0, hx: 0, hy: 0.5, cursor: 'ew-resize' },
]

function PreviewSource({
  source,
  canvas,
  scale,
  selected,
  zIndex,
  onPointerDown,
  onResizeStart,
  onRotateStart,
  onContextMenu,
  editing,
  onStartEdit,
  onCommitText,
  onCancelEdit,
  onLiveEdit,
  onUpdateSource,
  silent = false,
  runCaptions = true,
}) {
  const onUpdateSourceRef = useRef(onUpdateSource)
  useEffect(() => {
    onUpdateSourceRef.current = onUpdateSource
  }, [onUpdateSource])
  const cancelEditRef = useRef(false)
  useEffect(() => {
    if (editing) cancelEditRef.current = false
  }, [editing])

  useEffect(() => {
    if (source.type !== 'captions') return
    if (!source.apiKey || !runCaptions) return
    const controller = startSarvamCaptions({
      apiKey: source.apiKey,
      language: source.language || 'auto',
      windowSeconds: source.captionWindow,
      onText: (text) => {
        onUpdateSourceRef.current?.({ text })
      },
      onError: (err) => {
        // eslint-disable-next-line no-console
        console.error('Sarvam captions error', err)
      },
    })
    return () => {
      controller.stop()
    }
  }, [source.type, source.apiKey, source.language, source.captionWindow, runCaptions])
  const videoRef = useRef(null)

  useEffect(() => {
    if (videoRef.current && source.stream) {
      videoRef.current.srcObject = source.stream
    }
  }, [source.stream])

  const t = { ...DEFAULT_TRANSFORM, ...(source.transform || {}) }
  const crop = t.crop || { left: 0, right: 0, top: 0, bottom: 0 }
  const contentW = t.width + crop.left + crop.right
  const contentH = t.height + crop.top + crop.bottom
  const textStyle = {
    ...DEFAULT_TEXT_STYLE,
    ...(source.type === 'captions' ? CAPTION_TEXT_STYLE : {}),
    ...(source.style || {}),
  }
  const isCaption = source.type === 'captions'
  const captionEmpty = isCaption && !String(source.text || '').trim()
  const captionInnerRef = useRef(null)
  const [captionScale, setCaptionScale] = useState(1)
  useEffect(() => {
    if (!isCaption) {
      if (captionScale !== 1) setCaptionScale(1)
      return
    }
    if (captionEmpty) {
      if (captionScale !== 1) setCaptionScale(1)
      return
    }
    const inner = captionInnerRef.current
    const box = inner?.parentElement
    if (!inner || !box) return
    const availH = box.clientHeight || t.height || 1
    const contentHeight = inner.offsetHeight || inner.scrollHeight || 1
    const next = Math.min(1, availH / Math.max(1, contentHeight))
    const clamped = Math.max(0.3, Math.round(next * 100) / 100)
    if (Math.abs(clamped - captionScale) > 0.01) setCaptionScale(clamped)
  }, [
    isCaption,
    captionEmpty,
    source.text,
    source.style,
    t.width,
    t.height,
    captionScale,
  ])
  const handleSize = 10 / scale
  const borderW = 2 / scale
  const rotateOffset = 24 / scale

  const mediaLoop = source.loop !== false
  const mediaMuted = source.muted === true || silent === true
  const mediaControls = source.controls === true
  const mediaAutoplay = source.autoplay !== false
  const mediaVolume = typeof source.volume === 'number' ? source.volume : 1

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = mediaVolume
      videoRef.current.muted = mediaMuted
    }
  }, [mediaVolume, mediaMuted])

  const mediaRef = useRef(null)
  useEffect(() => {
    if (mediaRef.current) {
      mediaRef.current.volume = mediaVolume
      mediaRef.current.muted = mediaMuted
    }
  }, [mediaVolume, source.url, mediaMuted])

  const audioBadge = (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.5,
        width: '100%',
        height: '100%',
        px: 1,
        bgcolor: 'rgba(30, 30, 30, 0.85)',
        borderRadius: 1,
        color: '#ffffff',
        fontSize: 12,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
      }}
    >
      {SOURCE_ICONS[source.type]}
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {source.name}
      </Box>
    </Box>
  )

  const bgCanvas = source.stream && source.stream._bgCanvas ? source.stream._bgCanvas : null
  const bgContainerRef = useRef(null)
  useEffect(() => {
    if (!bgCanvas || !bgContainerRef.current) return
    if (!bgContainerRef.current.contains(bgCanvas)) {
      bgContainerRef.current.appendChild(bgCanvas)
    }
    bgCanvas.style.width = '100%'
    bgCanvas.style.height = '100%'
    bgCanvas.style.display = 'block'
  }, [bgCanvas])

  let content = null
  if (bgCanvas) {
    content = <Box ref={bgContainerRef} sx={{ width: '100%', height: '100%', display: 'block' }} />
  } else if ((source.type === 'text' || source.type === 'captions') && editing) {
    content = (
      <Box
        component="textarea"
        data-preview-text-edit
        autoFocus
        defaultValue={source.text || ''}
        onFocus={(e) => {
          const len = e.target.value.length
          e.target.setSelectionRange(len, len)
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onInput={(e) => onLiveEdit?.(e.target.value)}
        onBlur={(e) => {
          if (cancelEditRef.current) {
            cancelEditRef.current = false
            onCancelEdit?.()
            return
          }
          onCommitText(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            cancelEditRef.current = true
            e.target.blur()
            return
          }
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            e.stopPropagation()
            e.target.blur()
          }
        }}
        sx={{
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          display: 'block',
          ...textStyle,
          lineHeight: 1.25,
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          wordBreak: 'break-word',
          p: 0,
          m: 0,
          border: 'none',
          outline: '2px solid #90caf9',
          outlineOffset: 2,
          bgcolor: 'rgba(0, 0, 0, 0.25)',
          caretColor: '#ffffff',
          resize: 'none',
          overflow: 'hidden',
          pointerEvents: 'auto',
        }}
      />
    )
  } else if (isCaption) {
    if (captionEmpty) {
      content = (
        <Box
          data-preview-caption-placeholder
          sx={{
            width: '100%',
            height: '100%',
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            px: 1,
            color: 'rgba(255, 255, 255, 0.45)',
            fontSize: Math.min(16, Math.max(10, textStyle.fontSize * 0.5)),
            fontStyle: 'italic',
            fontFamily: textStyle.fontFamily,
            textAlign: 'center',
            lineHeight: 1.3,
            userSelect: 'none',
          }}
        >
          Subtitle area — captions will appear here
        </Box>
      )
    } else {
      content = (
        <Box
          sx={{
            width: '100%',
            height: '100%',
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          <Box
            ref={captionInnerRef}
            data-preview-text
            data-preview-caption-text
            sx={{
              width: '100%',
              boxSizing: 'border-box',
              ...textStyle,
              lineHeight: 1.25,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
              transform: `scale(${captionScale})`,
              transformOrigin: 'center center',
            }}
          >
            {source.text}
          </Box>
        </Box>
      )
    }
  } else if (source.type === 'text') {
    content = (
      <Box
        data-preview-text
        sx={{
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          display: 'block',
          ...textStyle,
          lineHeight: 1.25,
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          wordBreak: 'break-word',
          overflow: 'hidden',
        }}
      >
        {source.text}
      </Box>
    )
  } else if (source.type === 'remote-camera') {
    content = <RemoteCameraView stream={source.stream} label={source.name || 'Guest camera'} />
  } else if (source.stream && source.type !== 'mic' && source.type !== 'avatar') {
    content = (
      <Box
        component="video"
        ref={videoRef}
        autoPlay
        muted
        playsInline
        sx={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
          bgcolor: '#000000',
        }}
      />
    )
  } else if (source.type === 'mic') {
    content = audioBadge
  } else if (source.type === 'avatar' && source.avatarUrl) {
    content = (
      <AvatarCanvas
        url={source.avatarUrl}
        fallbackUrl={source.avatarFallbackUrl}
        view={source.avatarView}
        motion={source.avatarMotion}
        speaking={source.speaking === true}
        getVoiceLevel={source.guestVoiceController?.getMouthLevel || source.aiVtuberController?.getMouthLevel}
        label={source.name || 'VTuber avatar'}
      />
    )
  } else if (source.url && source.type === 'image') {
    content = (
      <Box
        component="img"
        src={source.url}
        alt=""
        sx={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
      />
    )
  } else if (source.url && source.type === 'video') {
    content = (
      <Box
        component="video"
        ref={mediaRef}
        src={source.url}
        autoPlay={mediaAutoplay}
        loop={mediaLoop}
        muted={mediaMuted}
        controls={mediaControls}
        playsInline
        sx={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
          bgcolor: '#000000',
        }}
      />
    )
  } else if (source.url && source.type === 'audio') {
    if (mediaControls) {
      content = (
        <Box
          component="audio"
          ref={mediaRef}
          src={source.url}
          autoPlay={mediaAutoplay}
          loop={mediaLoop}
          muted={mediaMuted}
          controls
          sx={{ width: '100%', height: '100%' }}
        />
      )
    } else {
      content = (
        <>
          <Box
            component="audio"
            ref={mediaRef}
            src={source.url}
            autoPlay={mediaAutoplay}
            loop={mediaLoop}
            muted={mediaMuted}
            sx={{ display: 'none' }}
          />
          {audioBadge}
        </>
      )
    }
  } else if ((source.type === 'browser' || source.type === 'chat') && source.url) {
    content = (
      <Box
        component="iframe"
        src={source.url}
        title={source.name}
        sx={{
          width: '100%',
          height: '100%',
          border: 'none',
          bgcolor: '#ffffff',
        }}
      />
    )
  }

  return (
    <Box
      data-preview-source={source.id}
      data-selected={selected || undefined}
      onPointerDown={onPointerDown}
      onDoubleClick={(e) => {
        if (source.type === 'text' && !source.locked) {
          e.stopPropagation()
          onStartEdit(source.id)
        }
      }}
      onContextMenu={onContextMenu}
      sx={{
        position: 'absolute',
        left: t.x,
        top: t.y,
        width: t.width,
        height: t.height,
        zIndex,
        opacity: Math.min(1, Math.max(0, t.opacity / 100)),
        transform: `rotate(${t.rotation}deg) scale(${t.flipH ? -1 : 1}, ${t.flipV ? -1 : 1})`,
        transformOrigin: 'center',
        cursor: source.locked ? 'default' : 'move',
        touchAction: 'none',
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            left: -crop.left,
            top: -crop.top,
            width: contentW,
            height: contentH,
            overflow: 'hidden',
            pointerEvents: 'none',
          }}
        >
          {content}
        </Box>
      </Box>
      {selected && (
        <>
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              border: `${borderW}px solid #90caf9`,
              pointerEvents: 'none',
            }}
          />
          {(() => {
            const edge = (id, sx) => {
              const h = PREVIEW_HANDLES.find((x) => x.id === id)
              const isVert = id === 'n' || id === 's'
              return (
                <Box
                  key={`edge-${id}`}
                  onPointerDown={(e) => onResizeStart(e, source, h)}
                  sx={{
                    position: 'absolute',
                    ...(id === 'n' && { top: -handleSize / 2, left: handleSize, right: handleSize, height: handleSize }),
                    ...(id === 's' && { bottom: -handleSize / 2, left: handleSize, right: handleSize, height: handleSize }),
                    ...(id === 'w' && { left: -handleSize / 2, top: handleSize, bottom: handleSize, width: handleSize }),
                    ...(id === 'e' && { right: -handleSize / 2, top: handleSize, bottom: handleSize, width: handleSize }),
                    cursor: isVert ? 'ns-resize' : 'ew-resize',
                    touchAction: 'none',
                    zIndex: 2,
                  }}
                />
              )
            }
            return (
              <>
                {edge('n')}
                {edge('s')}
                {edge('w')}
                {edge('e')}
              </>
            )
          })()}
          <Box
            sx={{
              position: 'absolute',
              left: '50%',
              top: -rotateOffset,
              width: borderW,
              height: rotateOffset,
              bgcolor: '#90caf9',
              transform: 'translateX(-50%)',
              pointerEvents: 'none',
            }}
          />
          <Hint title="Drag to rotate · Shift snaps to 15°">
            <Box
              data-handle="rotate"
              onPointerDown={(e) => onRotateStart(e, source)}
              sx={{
                position: 'absolute',
                left: '50%',
                top: -rotateOffset,
                width: handleSize * 1.3,
                height: handleSize * 1.3,
                bgcolor: '#90caf9',
                border: `${1 / scale}px solid #0d1b2a`,
                borderRadius: '50%',
                transform: 'translate(-50%, -50%)',
                cursor: 'grab',
                touchAction: 'none',
                '&:hover': { bgcolor: '#ffffff' },
              }}
            />
          </Hint>
          {PREVIEW_HANDLES.map((h) => (
            <Hint key={h.id} title="Drag to resize · Shift keeps aspect ratio">
              <Box
                data-handle={h.id}
                onPointerDown={(e) => onResizeStart(e, source, h)}
                sx={{
                  position: 'absolute',
                  left: `${h.hx * 100}%`,
                  top: `${h.hy * 100}%`,
                  width: handleSize,
                  height: handleSize,
                  bgcolor: '#90caf9',
                  border: `${1 / scale}px solid #0d1b2a`,
                  borderRadius: '50%',
                  transform: 'translate(-50%, -50%)',
                  cursor: h.cursor,
                  touchAction: 'none',
                  '&:hover': { bgcolor: '#ffffff' },
                }}
              />
            </Hint>
          ))}
        </>
      )}
    </Box>
  )
}

function droppedMediaType(file) {
  const name = String(file?.name || '').toLowerCase()
  const mime = String(file?.type || '').toLowerCase()
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/.test(name)) {
    return 'image'
  }
  if (mime.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv|mkv)$/.test(name)) {
    return 'video'
  }
  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/.test(name)) {
    return 'audio'
  }
  return ''
}

// Fit media inside a box without stretching it (same as CSS object-fit: contain).
function containMediaSize(naturalWidth, naturalHeight, boxWidth, boxHeight) {
  if (!(naturalWidth > 0 && naturalHeight > 0 && boxWidth > 0 && boxHeight > 0)) return null
  const fit = Math.min(boxWidth / naturalWidth, boxHeight / naturalHeight)
  return {
    width: Math.max(10, Math.round(naturalWidth * fit)),
    height: Math.max(10, Math.round(naturalHeight * fit)),
  }
}

function sourceNaturalSize(source) {
  const width = Number(source?.naturalWidth) || 0
  const height = Number(source?.naturalHeight) || 0
  return width > 0 && height > 0 ? { width, height } : null
}

function readDroppedMediaSize(type, url) {
  if (type === 'audio') return Promise.resolve(null)
  return new Promise((resolve) => {
    let media
    let finished = false
    const finish = (size) => {
      if (finished) return
      finished = true
      clearTimeout(timeout)
      resolve(size)
    }
    const timeout = setTimeout(() => finish(null), 5000)
    if (type === 'image') {
      media = new Image()
      media.onload = () => finish({ width: media.naturalWidth, height: media.naturalHeight })
    } else {
      media = document.createElement('video')
      media.preload = 'metadata'
      media.onloadedmetadata = () => finish({ width: media.videoWidth, height: media.videoHeight })
    }
    media.onerror = () => finish(null)
    media.src = url
  })
}

function Preview({
  scene,
  canvas,
  selectedId,
  onSelect,
  onAddSource,
  onUpdateSource,
  onMoveSource,
  onRemoveSource,
  role = '',
  readOnly = false,
  silent = false,
  runCaptions = true,
  transitionFromScene = null,
  transition = null,
}) {
  const ref = useRef(null)
  const canvasRef = useRef(null)
  const dragRef = useRef(null)
  const stopDragRef = useRef(null)
  const menuRef = useRef(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [menu, setMenu] = useState(null)
  const [renameId, setRenameId] = useState(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [editingTextId, setEditingTextId] = useState(null)
  const [draftTransform, setDraftTransform] = useState(null)
  const [fileDropActive, setFileDropActive] = useState(false)
  const [fileDropError, setFileDropError] = useState('')
  const [snapGuides, setSnapGuides] = useState({ x: null, y: null })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const r = el.getBoundingClientRect()
      setSize({ width: r.width, height: r.height })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const scale =
    size.width > 0 && size.height > 0
      ? Math.min(size.width / canvas.width, size.height / canvas.height)
      : 0
  const sources = scene ? scene.sources : []

  useEffect(() => {
    if (!menu) return
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenu(null)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenu(null)
    }
    const onClose = () => setMenu(null)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onClose)
    window.addEventListener('wheel', onClose, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onClose)
      window.removeEventListener('wheel', onClose)
    }
  }, [menu])

  const openMenu = (e, source) => {
    if (!scene) return
    e.preventDefault()
    e.stopPropagation()
    onSelect(source.id)
    setMenu({
      x: Math.max(8, Math.min(e.clientX, window.innerWidth - 190)),
      y: Math.max(8, Math.min(e.clientY, window.innerHeight - 210)),
      sourceId: source.id,
    })
  }

  const menuSource =
    menu && scene ? scene.sources.find((s) => s.id === menu.sourceId) : null
  const menuIndex =
    menu && scene ? scene.sources.findIndex((s) => s.id === menu.sourceId) : -1

  const saveRename = () => {
    if (renameId == null || !scene) return
    const source = scene.sources.find((s) => s.id === renameId)
    if (source) onUpdateSource(scene.id, renameId, { name: renameDraft.trim() || source.name })
    setRenameId(null)
  }

  useEffect(() => () => stopDragRef.current?.(), [])

  const applyTransform = (id, transform, extra = {}) => {
    if (!scene) return
    const source = scene.sources.find((s) => s.id === id)
    const patch = {
      transform: {
        x: Math.round(transform.x),
        y: Math.round(transform.y),
        width: Math.round(transform.width),
        height: Math.round(transform.height),
        rotation: Math.round(transform.rotation * 10) / 10,
        opacity: transform.opacity,
        flipH: Boolean(transform.flipH),
        flipV: Boolean(transform.flipV),
        crop: transform.crop
          ? {
              left: Math.round(transform.crop.left),
              right: Math.round(transform.crop.right),
              top: Math.round(transform.crop.top),
              bottom: Math.round(transform.crop.bottom),
            }
          : { left: 0, right: 0, top: 0, bottom: 0 },
      },
    }
    if (source && (source.type === 'text' || source.type === 'captions')) {
      if (extra.fontSize !== undefined && Number.isFinite(extra.fontSize)) {
        patch.style = {
          ...(source.style || {}),
          fontSize: Math.max(8, Math.round(extra.fontSize)),
        }
      }
      if (extra.manualResize) patch.autoSize = false
    }
    onUpdateSource(scene.id, id, patch, { group: dragRef.current })
  }

  const startDrag = (drag) => {
    stopDragRef.current?.()
    dragRef.current = drag
    const onMove = (ev) => {
      const d = dragRef.current
      if (!d) return
      if (d.mode === 'move') {
        const factor = ev.altKey ? 0.25 : 1
        d.accX = (d.accX || 0) + ((ev.clientX - d.lastX) * factor) / d.scale
        d.accY = (d.accY || 0) + ((ev.clientY - d.lastY) * factor) / d.scale
        d.lastX = ev.clientX
        d.lastY = ev.clientY
        let nx = d.start.x + d.accX
        let ny = d.start.y + d.accY
        if (ev.shiftKey) {
          const dx = nx - d.start.x
          const dy = ny - d.start.y
          if (Math.abs(dx) >= Math.abs(dy)) ny = d.start.y
          else nx = d.start.x
          // Magnet snap: canvas edges/center and other sources' edges/centers.
          const threshold = 8 / (d.scale || 1)
          const targetsX = [0, canvas.width / 2, canvas.width]
          const targetsY = [0, canvas.height / 2, canvas.height]
          for (const other of scene.sources || []) {
            if (!other || other.id === d.id || other.visible === false) continue
            const ot = { ...DEFAULT_TRANSFORM, ...(other.transform || {}) }
            targetsX.push(ot.x, ot.x + ot.width / 2, ot.x + ot.width)
            targetsY.push(ot.y, ot.y + ot.height / 2, ot.y + ot.height)
          }
          const snapAxis = (pos, size, targets) => {
            const edges = [pos, pos + size / 2, pos + size]
            let best = null
            for (const edge of edges) {
              for (const target of targets) {
                const delta = target - edge
                if (Math.abs(delta) <= threshold && (!best || Math.abs(delta) < Math.abs(best.delta))) {
                  best = { delta, target }
                }
              }
            }
            return best ? { pos: pos + best.delta, guide: best.target } : { pos, guide: null }
          }
          const snappedX = snapAxis(nx, d.start.width, targetsX)
          const snappedY = snapAxis(ny, d.start.height, targetsY)
          nx = snappedX.pos
          ny = snappedY.pos
          setSnapGuides((prev) =>
            prev.x === snappedX.guide && prev.y === snappedY.guide
              ? prev
              : { x: snappedX.guide, y: snappedY.guide },
          )
        } else {
          setSnapGuides((prev) => (prev.x === null && prev.y === null ? prev : { x: null, y: null }))
        }
        d.curX = nx
        d.curY = ny
        applyTransform(d.id, { ...d.start, x: nx, y: ny })
      } else if (d.mode === 'resize') {
        const rad = (d.start.rotation * Math.PI) / 180
        const cos = Math.cos(rad)
        const sin = Math.sin(rad)
        const dxc = (ev.clientX - d.startX) / d.scale
        const dyc = (ev.clientY - d.startY) / d.scale
        const du = dxc * cos + dyc * sin
        const dv = -dxc * sin + dyc * cos
        const w0 = d.start.width
        const h0 = d.start.height
        if (ev.altKey) {
          const base = d.start.crop || { left: 0, right: 0, top: 0, bottom: 0 }
          let { left, right, top, bottom } = base
          if (d.handle.sx !== 0) {
            const delta = -d.handle.sx * du
            if (d.handle.sx < 0) {
              left = Math.max(0, Math.min(base.left + delta, base.left + w0 - MIN_SOURCE_SIZE))
            } else {
              right = Math.max(0, Math.min(base.right + delta, base.right + w0 - MIN_SOURCE_SIZE))
            }
          }
          if (d.handle.sy !== 0) {
            const delta = -d.handle.sy * dv
            if (d.handle.sy < 0) {
              top = Math.max(0, Math.min(base.top + delta, base.top + h0 - MIN_SOURCE_SIZE))
            } else {
              bottom = Math.max(0, Math.min(base.bottom + delta, base.bottom + h0 - MIN_SOURCE_SIZE))
            }
          }
          const dL = left - base.left
          const dR = right - base.right
          const dT = top - base.top
          const dB = bottom - base.bottom
          const cw = w0 - dL - dR
          const ch = h0 - dT - dB
          const su = (dL - dR) / 2
          const sv = (dT - dB) / 2
          const cx = d.start.x + w0 / 2 + cos * su - sin * sv
          const cy = d.start.y + h0 / 2 + sin * su + cos * sv
          applyTransform(d.id, {
            ...d.start,
            x: cx - cw / 2,
            y: cy - ch / 2,
            width: cw,
            height: ch,
            crop: { left, right, top, bottom },
          })
          return
        }
        const sx = d.handle.sx
        const sy = d.handle.sy
        let w
        let h
        if (ev.shiftKey) {
          let s
          if (sx !== 0 && sy !== 0) {
            const relU = (sx * du) / w0
            const relV = (sy * dv) / h0
            s = 1 + (Math.abs(relU) >= Math.abs(relV) ? relU : relV)
          } else if (sx !== 0) {
            s = 1 + (sx * du) / w0
          } else {
            s = 1 + (sy * dv) / h0
          }
          s = Math.max(MIN_SOURCE_SIZE / Math.max(1, Math.min(w0, h0)), s)
          w = Math.max(MIN_SOURCE_SIZE, w0 * s)
          h = Math.max(MIN_SOURCE_SIZE, h0 * s)
        } else {
          w = Math.max(MIN_SOURCE_SIZE, w0 + sx * du)
          h = Math.max(MIN_SOURCE_SIZE, h0 + sy * dv)
        }
        const dw = w - w0
        const dh = h - h0
        const cx =
          d.start.x +
          w0 / 2 +
          (cos * sx * dw) / 2 -
          (sin * sy * dh) / 2
        const cy =
          d.start.y +
          h0 / 2 +
          (sin * sx * dw) / 2 +
          (cos * sy * dh) / 2
        let finalH = h
        let fontSize
        if (d.scaleText) {
          const fitStyle = { ...(d.startStyle || {}), fontSize: d.startFontSize || 24 }
          const widthOnly = sx !== 0 && sy === 0 && !ev.shiftKey
          if (widthOnly) {
            const needed = measureWrappedTextHeight(d.text || ' ', fitStyle, w)
            finalH = Math.max(MIN_SOURCE_SIZE, Math.ceil(needed))
          } else {
            const preferred = (d.startFontSize || 24) * (h0 > 0 ? h / h0 : 1)
            fontSize = fitFontSizeToBox(d.text || ' ', fitStyle, w, h, preferred)
          }
        }
        applyTransform(
          d.id,
          {
            ...d.start,
            x: cx - w / 2,
            y: cy - finalH / 2,
            width: w,
            height: finalH,
          },
          { fontSize, manualResize: true },
        )
      } else if (d.mode === 'rotate') {
        const rect = canvasRef.current?.getBoundingClientRect()
        if (!rect) return
        const px = (ev.clientX - rect.left) / d.scale - d.cx
        const py = (ev.clientY - rect.top) / d.scale - d.cy
        const angle = Math.atan2(py, px)
        let deg = d.start.rotation + ((angle - d.startAngle) * 180) / Math.PI
        deg = (((deg + 180) % 360) + 360) % 360 - 180
        if (ev.shiftKey) deg = Math.round(deg / 15) * 15
        applyTransform(d.id, { ...d.start, rotation: deg })
      }
    }
    const onUp = () => {
      dragRef.current = null
      stopDragRef.current = null
      setSnapGuides({ x: null, y: null })
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('blur', onUp)
    }
    stopDragRef.current = onUp
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    window.addEventListener('blur', onUp)
  }

  const beginMove = (e, source) => {
    if (e.button !== 0 || !scene) return
    if (source?.locked) {
      e.stopPropagation()
      onSelect(source.id)
      return
    }
    e.stopPropagation()
    onSelect(source.id)
    const start = { ...DEFAULT_TRANSFORM, ...(source.transform || {}) }
    startDrag({
      mode: 'move',
      id: source.id,
      start,
      startX: e.clientX,
      startY: e.clientY,
      scale,
      lastX: e.clientX,
      lastY: e.clientY,
      accX: 0,
      accY: 0,
    })
  }

  const beginResize = (e, source, handle) => {
    if (e.button !== 0 || !scene) return
    if (source?.locked) {
      e.stopPropagation()
      onSelect(source.id)
      return
    }
    e.stopPropagation()
    onSelect(source.id)
    const start = { ...DEFAULT_TRANSFORM, ...(source.transform || {}) }
    startDrag({
      mode: 'resize',
      id: source.id,
      start,
      handle,
      scaleText: source.type === 'text',
      startFontSize: source.style?.fontSize,
      startStyle: { ...DEFAULT_TEXT_STYLE, ...(source.style || {}) },
      text: source.text || '',
      startX: e.clientX,
      startY: e.clientY,
      scale,
    })
  }

  const beginRotate = (e, source) => {
    if (e.button !== 0 || !scene) return
    if (source?.locked) {
      e.stopPropagation()
      onSelect(source.id)
      return
    }
    e.stopPropagation()
    onSelect(source.id)
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const start = { ...DEFAULT_TRANSFORM, ...(source.transform || {}) }
    const cx = start.x + start.width / 2
    const cy = start.y + start.height / 2
    const px = (e.clientX - rect.left) / scale - cx
    const py = (e.clientY - rect.top) / scale - cy
    startDrag({
      mode: 'rotate',
      id: source.id,
      start,
      startX: e.clientX,
      startY: e.clientY,
      scale,
      cx,
      cy,
      startAngle: Math.atan2(py, px),
    })
  }

  const carriesFiles = (e) =>
    Array.from(e.dataTransfer?.types || []).includes('Files') ||
    Array.from(e.dataTransfer?.items || []).some((item) => item.kind === 'file')

  const handleFileDragEnter = (e) => {
    if (!carriesFiles(e)) return
    e.preventDefault()
    e.stopPropagation()
    setFileDropActive(true)
    setFileDropError('')
  }

  const handleFileDragOver = (e) => {
    if (!carriesFiles(e)) return
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'copy'
    setFileDropActive(true)
  }

  const handleFileDragLeave = (e) => {
    if (!carriesFiles(e) || e.currentTarget.contains(e.relatedTarget)) return
    setFileDropActive(false)
  }

  const handleFileDrop = async (e) => {
    const files = Array.from(e.dataTransfer?.files || [])
    if (!files.length && !carriesFiles(e)) return
    e.preventDefault()
    e.stopPropagation()
    setFileDropActive(false)
    setFileDropError('')
    if (!scene) {
      setFileDropError('Select a scene before dropping media.')
      return
    }

    const supported = files
      .map((file) => ({ file, type: droppedMediaType(file) }))
      .filter((entry) => entry.type)
    const skipped = files.length - supported.length
    if (!supported.length) {
      setFileDropError('Drop a supported image, video, or audio file.')
      return
    }

    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect || !scale) {
      setFileDropError('The preview is not ready to receive files.')
      return
    }
    const centerX = (e.clientX - rect.left) / scale
    const centerY = (e.clientY - rect.top) / scale

    for (const { file, type } of supported) {
      const url = URL.createObjectURL(file)
      try {
        const natural = await readDroppedMediaSize(type, url)
        const initial = natural?.width > 0 && natural?.height > 0
          ? natural
          : type === 'audio'
            ? { width: 360, height: 80 }
            : { width: 640, height: 360 }
        const maxWidth = Math.min(640, canvas.width * 0.72)
        const maxHeight = Math.min(360, canvas.height * 0.72)
        const fit = type === 'audio'
          ? 1
          : Math.min(1, maxWidth / initial.width, maxHeight / initial.height)
        const width = Math.max(80, Math.round(initial.width * fit))
        const height = Math.max(80, Math.round(initial.height * fit))
        const source = {
          type,
          name: file.name || (type === 'image' ? 'Dropped image' : type === 'video' ? 'Dropped video' : 'Dropped audio'),
          url,
          ...(natural?.width > 0 && natural?.height > 0
            ? { naturalWidth: Math.round(natural.width), naturalHeight: Math.round(natural.height) }
            : {}),
          transform: {
            x: Math.round(Math.max(0, Math.min(canvas.width - width, centerX - width / 2))),
            y: Math.round(Math.max(0, Math.min(canvas.height - height, centerY - height / 2))),
            width,
            height,
          },
          ...(type === 'video'
            ? { loop: true, autoplay: true, muted: false, controls: false, volume: 1 }
            : {}),
          ...(type === 'audio'
            ? { loop: false, autoplay: true, muted: false, controls: false, volume: 1 }
            : {}),
        }
        const id = onAddSource(scene.id, source)
        if (id == null) {
          URL.revokeObjectURL(url)
          setFileDropError(`Could not add ${file.name || 'the dropped file'} to the scene.`)
          continue
        }
        onSelect(id)
      } catch (error) {
        URL.revokeObjectURL(url)
        setFileDropError(`Could not load ${file.name || 'the dropped file'}: ${error.message || 'unsupported media file.'}`)
      }
    }
    if (skipped) {
      setFileDropError(`${skipped} unsupported file${skipped === 1 ? '' : 's'} skipped. Images, videos, and audio files are supported.`)
    }
  }

  const renderSourceList = (list, options = {}) => {
    const {
      layerSilent = false,
      layerRunCaptions = true,
      interactive = !readOnly,
    } = options
    return (list || []).map((source, index) => {
      if (source.visible === false) return null
      const selected = interactive && selectedId === source.id
      return (
        <PreviewSource
          key={source.id}
          source={
            interactive && editingTextId === source.id && draftTransform
              ? { ...source, transform: draftTransform }
              : source
          }
          canvas={canvas}
          scale={scale}
          selected={selected}
          zIndex={(list || []).length - index}
          onPointerDown={interactive ? (e) => beginMove(e, source) : undefined}
          onResizeStart={interactive ? beginResize : undefined}
          onRotateStart={interactive ? beginRotate : undefined}
          onContextMenu={
            interactive ? (e) => openMenu(e, source) : (e) => e.preventDefault()
          }
          editing={interactive && editingTextId === source.id}
          onStartEdit={
            interactive
              ? (id) => {
                  onSelect(id)
                  setDraftTransform(null)
                  setEditingTextId(id)
                }
              : () => {}
          }
          onLiveEdit={
            interactive
              ? (text) => {
                  if (!text.trim()) return
                  const target = scene.sources.find((s) => s.id === source.id) || source
                  const fit = fitTextLayer(target, text, canvas)
                  setDraftTransform(fit.transform)
                }
              : undefined
          }
          onCommitText={
            interactive
              ? (text) => {
                  const target = scene.sources.find((s) => s.id === source.id) || source
                  const nextText = text.trim() ? text : target.text || ''
                  const fit = fitTextLayer(target, nextText, canvas)
                  onUpdateSource(scene.id, source.id, {
                    text: nextText,
                    autoSize: fit.autoSize,
                    transform: fit.transform,
                  })
                  setDraftTransform(null)
                  setEditingTextId(null)
                }
              : undefined
          }
          onCancelEdit={
            interactive
              ? () => {
                  setDraftTransform(null)
                  setEditingTextId(null)
                }
              : undefined
          }
          onUpdateSource={(patch) => onUpdateSource(scene.id, source.id, patch)}
          silent={layerSilent}
          runCaptions={layerRunCaptions}
        />
      )
    })
  }

  return (
    <>
    <Box
      ref={ref}
      data-preview={role}
      data-tour="preview"
      onDragEnter={readOnly ? undefined : handleFileDragEnter}
      onDragOver={readOnly ? undefined : handleFileDragOver}
      onDragLeave={readOnly ? undefined : handleFileDragLeave}
      onDrop={readOnly ? undefined : handleFileDrop}
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        bgcolor: '#141414',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {!scene && (
        <Box sx={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 12 }}>
          Select a scene to see the preview.
        </Box>
      )}
      {fileDropActive && (
        <Box
          sx={{
            position: 'absolute',
            inset: 8,
            zIndex: 20,
            display: 'grid',
            placeItems: 'center',
            border: '2px dashed #90caf9',
            borderRadius: 2,
            bgcolor: 'rgba(24, 43, 68, 0.72)',
            color: '#ffffff',
            fontSize: 13,
            fontWeight: 600,
            pointerEvents: 'none',
          }}
        >
          Drop image, video, or audio to add it to the scene
        </Box>
      )}
      {fileDropError && (
        <Box
          role="alert"
          sx={{
            position: 'absolute',
            top: 8,
            left: '50%',
            zIndex: 21,
            px: 1.25,
            py: 0.75,
            maxWidth: '90%',
            transform: 'translateX(-50%)',
            borderRadius: 1,
            bgcolor: 'rgba(82, 30, 30, 0.94)',
            color: '#ffcdd2',
            fontSize: 11,
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          {fileDropError}
        </Box>
      )}
      {scene && scale > 0 && (
        <Box
          ref={canvasRef}
          data-preview-canvas=""
          onPointerDown={(e) => {
            if (!readOnly && e.button === 0) onSelect(null)
          }}
          sx={{
            position: 'relative',
            width: canvas.width * scale,
            height: canvas.height * scale,
            bgcolor: canvas?.bg || '#000000',
            overflow: 'hidden',
            flexShrink: 0,
            touchAction: 'none',
            boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.12)',
          }}
        >
          {transitionFromScene && transition && (
            <style>{`
              @keyframes wbFadeIn { from { opacity: 0 } to { opacity: 1 } }
              @keyframes wbFadeOut { from { opacity: 1 } to { opacity: 0 } }
              @keyframes wbSlideIn { from { transform: translateX(100%) } to { transform: translateX(0) } }
              @keyframes wbSlideOut { from { transform: translateX(0) } to { transform: translateX(-100%) } }
              @keyframes wbDipOut { 0% { opacity: 1 } 50% { opacity: 0 } 100% { opacity: 0 } }
              @keyframes wbDipIn { 0% { opacity: 0 } 50% { opacity: 0 } 100% { opacity: 1 } }
              @keyframes wbWipeIn { from { clip-path: inset(0 100% 0 0) } to { clip-path: inset(0 0 0 0) } }
              @keyframes wbWipeOut { from { clip-path: inset(0 0 0 0) } to { clip-path: inset(0 0 0 100%) } }
            `}</style>
          )}
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: canvas.width,
              height: canvas.height,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            {transitionFromScene && transition && (
              <Box
                data-transition-from=""
                sx={{
                  position: 'absolute',
                  inset: 0,
                  ...(transition.type === 'fade'
                    ? { animation: `wbFadeOut ${transition.duration}ms linear forwards` }
                    : transition.type === 'slide'
                      ? { animation: `wbSlideOut ${transition.duration}ms ease-out forwards` }
                      : transition.type === 'wipe'
                        ? { animation: `wbWipeOut ${transition.duration}ms linear forwards` }
                        : transition.type === 'dip'
                          ? { animation: `wbDipOut ${transition.duration}ms linear forwards` }
                          : {}),
                }}
              >
                {renderSourceList(transitionFromScene.sources, {
                  layerSilent: true,
                  layerRunCaptions: false,
                  interactive: false,
                })}
              </Box>
            )}
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                ...(transitionFromScene && transition
                  ? transition.type === 'slide'
                    ? { animation: `wbSlideIn ${transition.duration}ms ease-out forwards` }
                    : transition.type === 'wipe'
                      ? { animation: `wbWipeIn ${transition.duration}ms linear forwards` }
                      : transition.type === 'dip'
                        ? { animation: `wbDipIn ${transition.duration}ms linear forwards` }
                        : { animation: `wbFadeIn ${transition.duration}ms linear forwards` }
                  : {}),
              }}
            >
              {renderSourceList(sources, {
                layerSilent: silent,
                layerRunCaptions: runCaptions,
                interactive: !readOnly,
              })}
            </Box>
            {snapGuides.x != null && (
              <Box
                data-snap-guide="x"
                sx={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: snapGuides.x,
                  width: 1 / scale,
                  bgcolor: '#90caf9',
                  pointerEvents: 'none',
                  zIndex: 40,
                }}
              />
            )}
            {snapGuides.y != null && (
              <Box
                data-snap-guide="y"
                sx={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: snapGuides.y,
                  height: 1 / scale,
                  bgcolor: '#90caf9',
                  pointerEvents: 'none',
                  zIndex: 40,
                }}
              />
            )}
          </Box>
          {!transitionFromScene && sources.length === 0 && (
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'rgba(255, 255, 255, 0.35)',
                fontSize: 12,
              }}
            >
              This scene has no sources yet.
            </Box>
          )}
        </Box>
      )}
    </Box>
    {menu && scene && menuSource && (
      <Box
        ref={menuRef}
        role="menu"
        aria-label="Preview object actions"
        sx={{
          position: 'fixed',
          top: menu.y,
          left: menu.x,
          zIndex: 1300,
          minWidth: 180,
          py: 0.5,
          bgcolor: '#1e1e1e',
          color: 'rgba(255, 255, 255, 0.92)',
          borderRadius: 2,
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
        }}
      >
        {isMediaSource(menuSource) && (
          <>
            <Box
              component="button"
              type="button"
              role="menuitem"
              onClick={() => {
                togglePreviewMedia(menuSource.id)
                setMenu(null)
              }}
              sx={menuItemSx}
            >
              Play / Pause
            </Box>
            <Box
              component="button"
              type="button"
              role="menuitem"
              onClick={() => {
                restartPreviewMedia(menuSource.id)
                setMenu(null)
              }}
              sx={menuItemSx}
            >
              Restart
            </Box>
          </>
        )}
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            if (menuSource?.locked) { setMenu(null); return }
            if (menuIndex > 0) onMoveSource(scene.id, menu.sourceId, -1)
            setMenu(null)
          }}
          sx={{
            ...menuItemSx,
            ...((menuIndex <= 0 || menuSource?.locked) && { opacity: 0.4, cursor: 'default' }),
          }}
        >
          Move up
        </Box>
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            if (menuSource?.locked) { setMenu(null); return }
            if (menuIndex >= 0 && menuIndex < scene.sources.length - 1) {
              onMoveSource(scene.id, menu.sourceId, 1)
            }
            setMenu(null)
          }}
          sx={{
            ...menuItemSx,
            ...((menuIndex < 0 || menuIndex >= scene.sources.length - 1 || menuSource?.locked) && {
              opacity: 0.4,
              cursor: 'default',
            }),
          }}
        >
          Move down
        </Box>
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            if (menuSource?.locked) { setMenu(null); return }
            const t = { ...DEFAULT_TRANSFORM, ...(menuSource.transform || {}) }
            applyTransform(menu.sourceId, {
              ...t,
              x: 0,
              y: 0,
              rotation: 0,
              opacity: 100,
              crop: { left: 0, right: 0, top: 0, bottom: 0 },
            })
            setMenu(null)
          }}
          sx={menuItemSx}
        >
          Reset position & rotation
        </Box>
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            if (menuSource?.locked) { setMenu(null); return }
            const t = { ...DEFAULT_TRANSFORM, ...(menuSource.transform || {}) }
            const cw = canvas.width
            const ch = canvas.height
            const s = Math.min(cw / Math.max(1, t.width), ch / Math.max(1, t.height))
            const nw = t.width * s
            const nh = t.height * s
            applyTransform(menu.sourceId, {
              ...t,
              x: (cw - nw) / 2,
              y: (ch - nh) / 2,
              width: nw,
              height: nh,
              rotation: 0,
              crop: { left: 0, right: 0, top: 0, bottom: 0 },
            })
            setMenu(null)
          }}
          sx={menuItemSx}
        >
          Fit to screen
        </Box>
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            if (menuSource?.locked) { setMenu(null); return }
            const t = { ...DEFAULT_TRANSFORM, ...(menuSource.transform || {}) }
            applyTransform(menu.sourceId, {
              ...t,
              x: 0,
              y: 0,
              width: canvas.width,
              height: canvas.height,
              rotation: 0,
              crop: { left: 0, right: 0, top: 0, bottom: 0 },
            })
            setMenu(null)
          }}
          sx={menuItemSx}
        >
          Stretch to screen
        </Box>
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            if (menuSource?.locked) { setMenu(null); return }
            const t = { ...DEFAULT_TRANSFORM, ...(menuSource.transform || {}) }
            applyTransform(menu.sourceId, {
              ...t,
              x: (canvas.width - t.width) / 2,
              y: (canvas.height - t.height) / 2,
            })
            setMenu(null)
          }}
          sx={menuItemSx}
        >
          Center to screen
        </Box>
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            if (menuSource?.locked) { setMenu(null); return }
            const t = { ...DEFAULT_TRANSFORM, ...(menuSource.transform || {}) }
            applyTransform(menu.sourceId, { ...t, flipH: !t.flipH })
            setMenu(null)
          }}
          sx={menuItemSx}
        >
          Flip horizontal
        </Box>
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            if (menuSource?.locked) { setMenu(null); return }
            const t = { ...DEFAULT_TRANSFORM, ...(menuSource.transform || {}) }
            applyTransform(menu.sourceId, { ...t, flipV: !t.flipV })
            setMenu(null)
          }}
          sx={menuItemSx}
        >
          Flip vertical
        </Box>
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            setRenameDraft(menuSource.name)
            setRenameId(menu.sourceId)
            setMenu(null)
          }}
          sx={menuItemSx}
        >
          Rename
        </Box>
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            onRemoveSource(scene.id, menu.sourceId)
            onSelect(null)
            setMenu(null)
          }}
          sx={{
            ...menuItemSx,
            color: '#f44336',
            '&:hover': { bgcolor: 'rgba(244, 67, 54, 0.15)' },
          }}
        >
          Delete
        </Box>
      </Box>
    )}
    {renameId != null && (
      <Dialog open onClose={() => setRenameId(null)}>
        <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>Rename source</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            size="small"
            label="Source name"
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveRename()
              if (e.key === 'Escape') setRenameId(null)
            }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button color="inherit" size="small" onClick={() => setRenameId(null)}>
            Cancel
          </Button>
          <Button variant="contained" size="small" onClick={saveRename}>
            Rename
          </Button>
        </DialogActions>
      </Dialog>
    )}
    </>
  )
}

function Parts({
  count,
  label,
  names,
  weights,
  firstPanel,
  secondPanel,
  thirdPanel,
  fourthPanel,
  panelBg = '#000000',
  activeIndex = null,
  onMobilePanelChange,
  hidden = [],
  legends = [],
  legendActions = {},
  betweenPanels = {},
  leadingInset = 1,
}) {
  const panelName = (i) => names?.[i] || `${label} ${i + 1}`
  const panels = [firstPanel, secondPanel, thirdPanel, fourthPanel].slice(0, count)
  const hiddenKey = panels.map((_, i) => (hidden[i] ? '1' : '0')).join('')
  const weightsKey = (weights || Array(count).fill(1)).join(',')
  const [widths, setWidths] = useState(() => {
    const w = weights || Array(count).fill(1)
    const effective = w.map((x, i) => (hidden[i] ? 0 : x))
    const sum = effective.reduce((a, b) => a + b, 0) || 1
    return effective.map((x) => x / sum)
  })
  const [mobileIndex, setMobileIndex] = useState(activeIndex ?? 0)
  const drag = useRef(null)
  const ref = useRef(null)

  useEffect(() => {
    const w = weights || Array(count).fill(1)
    const effective = w.map((x, i) => (hidden[i] ? 0 : x))
    const sum = effective.reduce((a, b) => a + b, 0) || 1
    setWidths(effective.map((x) => x / sum))
  }, [count, weightsKey, hiddenKey])

  useEffect(() => {
    if (activeIndex != null) setMobileIndex(activeIndex)
  }, [activeIndex])

  useEffect(() => {
    if (hidden[mobileIndex]) {
      const first = panels.findIndex((_, i) => !hidden[i])
      if (first >= 0) setMobileIndex(first)
    }
  }, [hiddenKey, count])

  const firstVisible = widths.findIndex((_, i) => !hidden[i])
  const lastVisible = widths.reduce((acc, _, i) => (!hidden[i] ? i : acc), -1)

  const selectMobilePanel = (index) => {
    setMobileIndex(index)
    onMobilePanelChange?.(index)
  }

  const handlePointerDown = (index) => (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      index,
      startX: e.clientX,
      startWidths: widths,
      containerWidth: ref.current?.getBoundingClientRect().width || 1,
    }
  }

  const handlePointerMove = (e) => {
    const d = drag.current
    if (!d) return
    const delta = (e.clientX - d.startX) / d.containerWidth
    const min = Math.max(0.04, MIN_PANEL_WIDTH / d.containerWidth)
    const pairSum = d.startWidths[d.index] + d.startWidths[d.index + 1]
    const left = Math.min(pairSum - min, Math.max(min, d.startWidths[d.index] + delta))
    const right = pairSum - left
    setWidths(
      d.startWidths.map((w, i) => {
        if (i === d.index) return left
        if (i === d.index + 1) return right
        return w
      }),
    )
  }

  const handlePointerUp = (e) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    drag.current = null
  }

  return (
    <Box
      sx={{
        display: 'flex',
        width: '100%',
        height: '100%',
        flex: 1,
        minHeight: 0,
        flexDirection: { xs: 'column', md: 'row' },
        overflow: 'hidden',
      }}
    >
      <Box
        role="tablist"
        aria-label={`${label} panels`}
        sx={{
          display: { xs: 'flex', md: 'none' },
          flexShrink: 0,
          overflowX: 'auto',
          bgcolor: '#222222',
          borderBottom: 1,
          borderColor: 'rgba(255,255,255,0.1)',
        }}
      >
        {panels.map((_, i) => {
          if (hidden[i]) return null
          const selected = mobileIndex === i
          return (
            <Box
              key={i}
              component="button"
              type="button"
              role="tab"
              id={`${label.replace(/\s+/g, '-')}-tab-${i}`}
              aria-controls={`${label.replace(/\s+/g, '-')}-panel-${i}`}
              aria-selected={selected}
              onClick={() => selectMobilePanel(i)}
              sx={{
                flex: '1 1 0',
                minWidth: count > 3 ? 68 : 88,
                minHeight: 44,
                px: 0.75,
                border: 0,
                borderBottom: '2px solid',
                borderBottomColor: selected ? '#90caf9' : 'transparent',
                color: selected ? '#ffffff' : 'rgba(255,255,255,0.62)',
                bgcolor: selected ? 'rgba(59,88,117,0.28)' : 'transparent',
                font: 'inherit',
                fontSize: 11,
                fontWeight: selected ? 600 : 500,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {panelName(i)}
            </Box>
          )
        })}
      </Box>
      <Box
        ref={ref}
        sx={{
          display: 'flex',
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          alignItems: 'stretch',
          overflow: 'hidden',
        }}
      >
        {widths.map((w, i) => {
          if (hidden[i]) return null
          return (
          <Fragment key={i}>
            <Box
              id={`${label.replace(/\s+/g, '-')}-panel-${i}`}
              role="tabpanel"
              aria-labelledby={`${label.replace(/\s+/g, '-')}-tab-${i}`}
              aria-label={panelName(i)}
              data-active={activeIndex === i || undefined}
              sx={{
                position: 'relative',
                display: { xs: mobileIndex === i ? 'flex' : 'none', md: 'flex' },
                flexDirection: 'column',
                flex: { xs: '1 1 auto', md: `${w} 1 0` },
                minWidth: 0,
                my: { xs: 0, md: 1 },
                ml: {
                  xs: i === firstVisible ? leadingInset : 0,
                  md: i === firstVisible ? leadingInset : 0.25,
                },
                mr: { xs: 0, md: i === lastVisible ? 1 : 0.25 },
                bgcolor: panelBg,
                border: { xs: 0, md: 1 },
                borderColor: {
                  xs: 'transparent',
                  md:
                    activeIndex === i
                      ? 'rgba(144, 202, 249, 0.55)'
                      : 'rgba(255, 255, 255, 0.08)',
                },
                borderRadius: { xs: 0, md: 4 },
                overflow: 'visible',
              }}
            >
              {legends[i] && (
                <Box
                  component={legendActions[i] ? 'button' : 'span'}
                  type={legendActions[i] ? 'button' : undefined}
                  onClick={legendActions[i] || undefined}
                  aria-label={legendActions[i] ? `Collapse ${panelName(i)} panel` : undefined}
                  sx={{
                    position: 'absolute',
                    top: -8,
                    left: 12,
                    zIndex: 3,
                    px: 0.75,
                    py: 0,
                    bgcolor: panelBg,
                    color: '#e0e0e0',
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: 0.8,
                    lineHeight: 1,
                    display: { xs: 'none', md: 'block' },
                    pointerEvents: legendActions[i] ? 'auto' : 'none',
                    border: 0,
                    fontFamily: 'inherit',
                    cursor: legendActions[i] ? 'pointer' : 'default',
                    ...(legendActions[i] ? { '&:hover': { color: '#ffffff' } } : {}),
                  }}
                >
                  {legends[i]}
                </Box>
              )}
              <Box
                sx={{
                  flex: 1,
                  minHeight: 0,
                  minWidth: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  borderRadius: 'inherit',
                }}
              >
                {panels[i]}
              </Box>
            </Box>
            {i < count - 1 && !hidden[i + 1] && (
              <Hint title={`Drag to resize ${panelName(i)} and ${panelName(i + 1)} panels`}>
                <Box
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`Resize ${panelName(i)} and ${panelName(i + 1)}`}
                  onPointerDown={handlePointerDown(i)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  sx={{
                    width: 6,
                    flexShrink: 0,
                    display: { xs: 'none', md: 'flex' },
                    cursor: 'ew-resize',
                    touchAction: 'none',
                    alignItems: 'center',
                    justifyContent: 'center',
                    '&::before': {
                      content: '""',
                      width: 3,
                      height: 32,
                      borderRadius: 2,
                      bgcolor: 'rgba(255, 255, 255, 0.2)',
                    },
                    '&:hover::before': {
                      bgcolor: 'rgba(255, 255, 255, 0.45)',
                    },
                  }}
                />
              </Hint>
            )}
            {i < count - 1 && !hidden[i + 1] && betweenPanels[i] && (
              <Box
                sx={{
                  width: betweenPanels[i].width || 150,
                  flexShrink: 0,
                  display: { xs: 'none', md: 'flex' },
                  alignItems: 'center',
                  justifyContent: 'center',
                  my: { md: 1 },
                }}
              >
                {betweenPanels[i].node}
              </Box>
            )}
          </Fragment>
          )
        })}
      </Box>
    </Box>
  )
}

function releaseSource(source) {
  source.guestVoiceController?.stop()
  source.aiVtuberController?.stop?.()
  source.peerSession?.close?.()
  source.stream?._stopBg?.()
  source.stream?.getTracks().forEach((t) => t.stop())
  source.stream?._rawStream?.getTracks().forEach((t) => t.stop())
}

function AudioMixer({ sources = [], sceneId = null, onUpdateSource = () => {}, onAudioStream = () => {} }) {
  const volumeGroups = useRef(new Map())
  const streamDestRef = useRef(null)
  const onAudioStreamRef = useRef(onAudioStream)
  useEffect(() => {
    onAudioStreamRef.current = onAudioStream
  }, [onAudioStream])
  const [tracks, setTracks] = useState([
    { id: 'main', name: 'Main Audio', volume: 80, muted: false },
    { id: 'mic', name: 'Mic/Aux', volume: 60, muted: false },
  ])
  const [levels, setLevels] = useState({ main: 0, mic: 0, bySource: {} })
  const [monitor, setMonitor] = useState(false)
  useEffect(() => {
    // Guest voice has its own AudioContext. Its monitor is only used when the
    // main monitor is off (otherwise it is already heard through mainGain).
    for (const source of sources) {
      source.guestVoiceController?.setMonitor(
        !monitor && !source.muted,
        typeof source.volume === 'number' ? source.volume : 1,
      )
    }
    return () => {
      for (const source of sources) source.guestVoiceController?.setMonitor(false)
    }
  }, [sources, monitor])
  const monitorRef = useRef(false)
  useEffect(() => { monitorRef.current = monitor }, [monitor])
  const [micDevices, setMicDevices] = useState([])
  const [selectedMic, setSelectedMic] = useState('')
  const micStreamRef = useRef(null)
  const tracksRef = useRef(tracks)
  const micAnalyserRef = useRef(null)
  const mainAnalyserRef = useRef(null)
  const micGainRef = useRef(null)
  const mainGainRef = useRef(null)
  const audioContextRef = useRef(null)
  const rafRef = useRef(null)
  const streamsRef = useRef([])
  const mediaNodesRef = useRef(new Map())
  const streamNodesRef = useRef(new Map())
  const sourceNodesRef = useRef(new Map())
  const levelBuffersRef = useRef(new WeakMap())
  const lastLevelsRef = useRef({ main: -1, mic: -1, bySource: {} })
  const sourcesRef = useRef(sources)
  useEffect(() => { sourcesRef.current = sources }, [sources])
  useEffect(() => {
    tracksRef.current = tracks
  }, [tracks])
  useEffect(() => {
    const mainTrack = tracks.find((t) => t.id === 'main')
    const micTrack = tracks.find((t) => t.id === 'mic')
    const mainMul = mainTrack?.muted ? 0 : (mainTrack?.volume ?? 80) / 100
    if (mainGainRef.current) {
      mainGainRef.current.gain.value = mainMul
    }
    if (micGainRef.current) {
      const hasMicSource = (sourcesRef.current || []).some(
        (s) => s?.type === 'mic' && s.stream && s.stream.getAudioTracks?.().length > 0,
      )
      micGainRef.current.gain.value = hasMicSource
        ? 0
        : (micTrack?.muted ? 0 : (micTrack?.volume ?? 60) / 100) * mainMul
    }
  }, [tracks])
  useEffect(() => {
    const ctx = audioContextRef.current
    const gain = mainGainRef.current
    if (!ctx || !gain) return
    if (monitor) {
      try { gain.connect(ctx.destination) } catch (e) {}
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    } else {
      try { gain.disconnect(ctx.destination) } catch (e) {}
    }
  }, [monitor])
  useEffect(() => {
    if (!selectedMic) return
    const ctx = audioContextRef.current
    if (!ctx) return
    const currentTrack = micStreamRef.current?.getAudioTracks?.()[0]
    if (currentTrack && currentTrack.getSettings().deviceId === selectedMic) return
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop())
      micStreamRef.current = null
    }
    if (!navigator.mediaDevices?.getUserMedia) return
    navigator.mediaDevices
      .getUserMedia({ audio: { deviceId: { exact: selectedMic } } })
      .then((stream) => {
        if (audioContextRef.current !== ctx) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const prevGain = micGainRef.current
        if (prevGain) {
          try {
            prevGain.disconnect()
          } catch (e) {}
        }
        micStreamRef.current = stream
        streamsRef.current.push(stream)
        const src = ctx.createMediaStreamSource(stream)
        const gain = ctx.createGain()
        const mt = tracksRef.current.find((t) => t.id === 'mic')
        const mMain = tracksRef.current.find((t) => t.id === 'main')
        gain.gain.value =
          (mt?.muted ? 0 : (mt?.volume ?? 60) / 100) *
          (mMain?.muted ? 0 : (mMain?.volume ?? 80) / 100)
        micGainRef.current = gain
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        src.connect(gain)
        gain.connect(analyser)
        if (streamDestRef.current) {
          try { gain.connect(streamDestRef.current) } catch (e) {}
        }
        micAnalyserRef.current = analyser
      })
      .catch(() => {})
  }, [selectedMic])
  const computeLevel = (analyser) => {
    if (!analyser || typeof analyser.getByteFrequencyData !== 'function') return 0
    if (!(analyser.frequencyBinCount > 0)) return 0
    let data = levelBuffersRef.current.get(analyser)
    if (!data || data.length !== analyser.frequencyBinCount) {
      data = new Uint8Array(analyser.frequencyBinCount)
      levelBuffersRef.current.set(analyser, data)
    }
    analyser.getByteFrequencyData(data)
    let sum = 0
    for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i]
    const rms = Math.sqrt(sum / data.length)
    return Math.min(100, (rms / 255) * 100 * 1.8)
  }
  const ensureSourceChain = (ctx, id, mainGain, kind) => {
    const existing = sourceNodesRef.current.get(id)
    if (existing && existing.kind === kind) return existing
    if (existing) {
      try {
        existing.gain.disconnect()
      } catch (e) {}
      try {
        existing.analyser.disconnect()
      } catch (e) {}
    }
    const gain = ctx.createGain()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    gain.connect(analyser)
    if (mainGain) {
      try {
        gain.connect(mainGain)
      } catch (e) {}
    }
    const chain = { gain, analyser, kind }
    sourceNodesRef.current.set(id, chain)
    return chain
  }
  const connectMediaElements = () => {
    const ctx = audioContextRef.current
    const mainGain = mainGainRef.current
    if (!ctx || !mainGain) return
    // Media elements (video/audio files) are routed through Web Audio so
    // their sound goes to the stream/recording bus. Only the program preview
    // is connected; the studio-mode preview panel stays silent.
    const previewRoot =
      document.querySelector('[data-preview="program"]') || document.querySelector('[data-preview]')
    const sourceEls = previewRoot
      ? Array.from(previewRoot.querySelectorAll('[data-preview-source]'))
      : []
    const activeMediaEls = new Set()
    sourceEls.forEach((sourceEl) => {
      // The outgoing scene during a transition is visual only.
      if (sourceEl.closest('[data-transition-from]')) return
      const sourceId = Number(sourceEl.getAttribute('data-preview-source'))
      const el = sourceEl.querySelector('video, audio')
      if (!el || el.srcObject) return
      activeMediaEls.add(el)
      const existing = mediaNodesRef.current.get(el)
      if (existing) {
        if (existing.connected && existing.sourceId === sourceId) return
        try {
          existing.node.disconnect()
        } catch (e) {}
        try {
          const chain = ensureSourceChain(ctx, sourceId, mainGain, 'media')
          existing.node.connect(chain.gain)
          existing.sourceId = sourceId
          existing.connected = true
        } catch (e) {}
        return
      }
      try {
        const node = ctx.createMediaElementSource(el)
        const chain = ensureSourceChain(ctx, sourceId, mainGain, 'media')
        node.connect(chain.gain)
        mediaNodesRef.current.set(el, { node, sourceId, connected: true })
      } catch (e) {
        // Element already connected or blocked by CORS; leave it as-is.
      }
    })
    for (const [el, entry] of mediaNodesRef.current) {
      if (activeMediaEls.has(el)) continue
      if (entry.connected) {
        try {
          entry.node.disconnect()
        } catch (e) {}
        entry.connected = false
      }
      if (!el.isConnected) {
        mediaNodesRef.current.delete(el)
        try {
          el.pause()
        } catch (e) {}
      }
    }
    // Capture audio from live MediaStream sources (screen/window/camera/mic
    // capture, guest voice, AI VTuber). Track changes are tracked by key so a
    // stream that gains an audio track later is connected as well.
    const currentSources = sourcesRef.current || []
    const activeIds = new Set()
    currentSources.forEach((s) => {
      if (!s) return
      activeIds.add(s.id)
      const stream = s.stream
      let existing = streamNodesRef.current.get(s.id)
      if (existing && existing.stream !== stream) {
        try {
          existing.node.disconnect()
        } catch (e) {}
        streamNodesRef.current.delete(s.id)
        existing = null
      }
      if (!stream) return
      const audioTracks =
        typeof stream.getAudioTracks === 'function'
          ? stream.getAudioTracks().filter((t) => t && t.readyState === 'live')
          : []
      const key = audioTracks.map((t) => t.id).join(',')
      if (!key) {
        if (existing) {
          try {
            existing.node.disconnect()
          } catch (e) {}
          streamNodesRef.current.delete(s.id)
        }
        return
      }
      if (existing && existing.key === key) {
        if (existing.chain?.kind === 'stream') {
          existing.chain.gain.gain.value = s.muted
            ? 0
            : typeof s.volume === 'number'
              ? s.volume
              : 1
        }
        return
      }
      if (existing) {
        try {
          existing.node.disconnect()
        } catch (e) {}
        streamNodesRef.current.delete(s.id)
      }
      try {
        const src = ctx.createMediaStreamSource(stream)
        const chain = ensureSourceChain(ctx, s.id, mainGain, 'stream')
        chain.gain.gain.value = s.muted
          ? 0
          : typeof s.volume === 'number'
            ? s.volume
            : 1
        src.connect(chain.gain)
        streamNodesRef.current.set(s.id, { stream, node: src, key, chain })
      } catch (e) {}
    })
    for (const [id, entry] of streamNodesRef.current) {
      if (activeIds.has(id)) continue
      try {
        entry.node.disconnect()
      } catch (e) {}
      streamNodesRef.current.delete(id)
    }
    for (const [id, chain] of sourceNodesRef.current) {
      if (activeIds.has(id)) continue
      try {
        chain.gain.disconnect()
      } catch (e) {}
      try {
        chain.analyser.disconnect()
      } catch (e) {}
      sourceNodesRef.current.delete(id)
    }
  }
  useEffect(() => {
    let cancelled = false
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    audioContextRef.current = ctx
    const streamDest = ctx.createMediaStreamDestination()
    streamDestRef.current = streamDest
    // Master bus: every source (media files, capture streams, guest/AI
    // voices) feeds mainGain, which always goes to the stream/recording
    // destination. It only goes to the speakers when monitoring is enabled.
    const mainGain = ctx.createGain()
    const mainTrack = tracksRef.current.find((t) => t.id === 'main')
    mainGain.gain.value = mainTrack?.muted ? 0 : (mainTrack?.volume ?? 80) / 100
    mainGain.connect(streamDest)
    const mainAnalyser = ctx.createAnalyser()
    mainAnalyser.fftSize = 256
    mainGain.connect(mainAnalyser)
    mainGainRef.current = mainGain
    mainAnalyserRef.current = mainAnalyser
    if (monitorRef.current) {
      try {
        mainGain.connect(ctx.destination)
      } catch (e) {}
    }
    onAudioStreamRef.current?.(streamDest.stream)
    const resume = () => {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    }
    resume()
    window.addEventListener('pointerdown', resume, true)
    window.addEventListener('keydown', resume, true)
    window.addEventListener('touchstart', resume, true)
    // Mic input (default device). It goes straight to the stream destination
    // (not the monitor) so monitoring never causes speaker feedback.
    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          if (cancelled || audioContextRef.current !== ctx) {
            stream.getTracks().forEach((t) => t.stop())
            return
          }
          streamsRef.current.push(stream)
          micStreamRef.current = stream
          const src = ctx.createMediaStreamSource(stream)
          const gain = ctx.createGain()
          const mt = tracksRef.current.find((t) => t.id === 'mic')
          const mMain = tracksRef.current.find((t) => t.id === 'main')
          gain.gain.value =
            (mt?.muted ? 0 : (mt?.volume ?? 60) / 100) *
            (mMain?.muted ? 0 : (mMain?.volume ?? 80) / 100)
          micGainRef.current = gain
          const analyser = ctx.createAnalyser()
          analyser.fftSize = 256
          src.connect(gain)
          gain.connect(analyser)
          try {
            gain.connect(streamDest)
          } catch (e) {}
          micAnalyserRef.current = analyser
          navigator.mediaDevices
            .enumerateDevices()
            .then((devices) => {
              if (cancelled) return
              const inputs = devices.filter((d) => d.kind === 'audioinput')
              setMicDevices(inputs)
              const track = stream.getAudioTracks()[0]
              const settings = track ? track.getSettings() : {}
              if (settings.deviceId) setSelectedMic(settings.deviceId)
            })
            .catch(() => {})
        })
        .catch(() => {
          // Mic permission denied; leave mic meter at zero.
        })
    }
    const connectInterval = setInterval(connectMediaElements, 150)
    connectMediaElements()
    const mutationObserver = new MutationObserver(() => connectMediaElements())
    mutationObserver.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
    })
    const levelInterval = setInterval(() => {
      const current = tracksRef.current
      if (!current) return
      const mainTrack = current.find((t) => t.id === 'main')
      const micTrack = current.find((t) => t.id === 'mic')
      const currentSources = sourcesRef.current || []
      const hasMicSource = currentSources.some(
        (s) => s?.type === 'mic' && s.stream && typeof s.stream.getAudioTracks === 'function' && s.stream.getAudioTracks().length > 0,
      )
      if (micGainRef.current) {
        const mainMul = mainTrack?.muted ? 0 : (mainTrack?.volume ?? 80) / 100
        micGainRef.current.gain.value = hasMicSource
          ? 0
          : (micTrack?.muted ? 0 : (micTrack?.volume ?? 60) / 100) * mainMul
      }
      const bySource = {}
      currentSources.forEach((s) => {
        const chain = sourceNodesRef.current.get(s.id)
        if (!chain) {
          bySource[s.id] = 0
          return
        }
        if (chain.kind === 'stream') {
          chain.gain.gain.value = s.muted
            ? 0
            : typeof s.volume === 'number'
              ? s.volume
              : 1
        } else {
          chain.gain.gain.value = 1
        }
        bySource[s.id] = s.muted ? 0 : Math.round(computeLevel(chain.analyser))
      })
      const nextLevels = {
        mic: micTrack?.muted || hasMicSource ? 0 : Math.round(computeLevel(micAnalyserRef.current)),
        main: mainTrack?.muted ? 0 : Math.round(computeLevel(mainAnalyserRef.current)),
        bySource,
      }
      const prev = lastLevelsRef.current
      const prevKeys = Object.keys(prev.bySource || {})
      const nextKeys = Object.keys(bySource)
      const same =
        prev.mic === nextLevels.mic &&
        prev.main === nextLevels.main &&
        prevKeys.length === nextKeys.length &&
        nextKeys.every((key) => prev.bySource[key] === bySource[key])
      if (same) return
      lastLevelsRef.current = nextLevels
      setLevels(nextLevels)
    }, 100)
    rafRef.current = levelInterval
    return () => {
      cancelled = true
      clearInterval(connectInterval)
      try {
        mutationObserver.disconnect()
      } catch (e) {}
      window.removeEventListener('pointerdown', resume, true)
      window.removeEventListener('keydown', resume, true)
      window.removeEventListener('touchstart', resume, true)
      if (rafRef.current) clearInterval(rafRef.current)
      rafRef.current = null
      streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()))
      streamsRef.current = []
      for (const entry of mediaNodesRef.current.values()) {
        try {
          entry.node.disconnect()
        } catch (e) {}
      }
      mediaNodesRef.current.clear()
      for (const entry of streamNodesRef.current.values()) {
        try {
          entry.node.disconnect()
        } catch (e) {}
      }
      streamNodesRef.current.clear()
      sourceNodesRef.current.clear()
      if (audioContextRef.current) {
        audioContextRef.current.close()
        audioContextRef.current = null
      }
      micAnalyserRef.current = null
      mainAnalyserRef.current = null
      micGainRef.current = null
      mainGainRef.current = null
    }
  }, [])
  const [mediaInfo, setMediaInfo] = useState({})
  useEffect(() => {
    const sync = () => {
      const next = {}
      ;(sourcesRef.current || []).forEach((s) => {
        if (!isMediaSource(s)) return
        const el = getPreviewMediaEl(s.id)
        next[s.id] = {
          playing: Boolean(el && !el.paused && !el.ended),
          current: el && Number.isFinite(el.currentTime) ? el.currentTime : 0,
          duration: el && Number.isFinite(el.duration) ? el.duration : 0,
        }
      })
      setMediaInfo((prev) => {
        const keys = Object.keys(next)
        if (keys.length !== Object.keys(prev).length) return next
        const same = keys.every((k) => {
          const a = prev[k]
          const b = next[k]
          return (
            a &&
            a.playing === b.playing &&
            a.duration === b.duration &&
            Math.abs(a.current - b.current) < 0.05
          )
        })
        return same ? prev : next
      })
    }
    sync()
    const syncInterval = setInterval(sync, 200)
    return () => clearInterval(syncInterval)
  }, [])
  const [mediaMenu, setMediaMenu] = useState(null)
  const mediaMenuRef = useRef(null)
  useEffect(() => {
    if (!mediaMenu) return
    const onPointerDown = (e) => {
      if (mediaMenuRef.current && !mediaMenuRef.current.contains(e.target)) {
        setMediaMenu(null)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMediaMenu(null)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [mediaMenu])
  const mediaMenuSource = mediaMenu
    ? sources.find((s) => s.id === mediaMenu.sourceId)
    : null
  const updateTrack = (id, patch) =>
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  const mainTrack = tracks.find((t) => t.id === 'main')
  const micTrack = tracks.find((t) => t.id === 'mic')
  const rows = [
    {
      key: 'main',
      name: 'Master Audio',
      volume: mainTrack?.volume ?? 80,
      muted: mainTrack?.muted === true,
      level: levels.main ?? 0,
      icon: AudiotrackIcon,
      onVolume: (v) => updateTrack('main', { volume: v }),
      onMute: () => updateTrack('main', { muted: !(mainTrack?.muted === true) }),
    },
    ...sources.map((s) => ({
      key: s.id,
      sourceId: s.id,
      name: s.name,
      volume: Math.round((typeof s.volume === 'number' ? s.volume : 1) * 100),
      muted: s.muted === true,
      level: levels.bySource?.[s.id] ?? 0,
      icon: AudiotrackIcon,
      isMedia: isMediaSource(s),
      playing: mediaInfo[s.id]?.playing === true,
      mediaCurrent: mediaInfo[s.id]?.current ?? 0,
      mediaDuration: mediaInfo[s.id]?.duration ?? 0,
      onPlayPause: () => togglePreviewMedia(s.id),
      onSeek: (t) => seekPreviewMedia(s.id, t),
      onVolume: (v) => {
        if (!volumeGroups.current.has(s.id)) volumeGroups.current.set(s.id, {})
        onUpdateSource(sceneId, s.id, { volume: v / 100 }, { group: volumeGroups.current.get(s.id) })
      },
      onMute: () => onUpdateSource(sceneId, s.id, { muted: !(s.muted === true) }),
    })),
    {
      key: 'mic',
      name: 'Mic/Aux',
      volume: micTrack?.volume ?? 60,
      muted: micTrack?.muted === true,
      level: levels.mic ?? 0,
      icon: MicIcon,
      onVolume: (v) => updateTrack('mic', { volume: v }),
      onMute: () => updateTrack('mic', { muted: !(micTrack?.muted === true) }),
    },
  ]
  return (
    <>
    <Box
      data-tour="audio"
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
                p: 1,
        gap: 1,
        color: '#ffffff',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', gap: 1, pr: 0.5, pb: 5 }}>
      {rows.map((row) => (
        <Box
          key={row.key}
          onContextMenu={(e) => {
            if (!row.isMedia) return
            e.preventDefault()
            setMediaMenu({
              x: Math.max(8, Math.min(e.clientX, window.innerWidth - 170)),
              y: Math.max(8, Math.min(e.clientY, window.innerHeight - 100)),
              sourceId: row.sourceId,
            })
          }}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 0.75,
            bgcolor: '#232323',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 2,
            p: 1.25,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <row.icon fontSize="small" />
            <Box sx={{ fontSize: 10, lineHeight: 1.2, flex: 1, whiteSpace: 'normal', wordBreak: 'break-word' }}>{row.name}</Box>
            {row.key === 'mic' && (
              <Hint title="Select microphone">
                <Select
                  size="small"
                  value={selectedMic}
                  onChange={(e) => setSelectedMic(e.target.value)}
                  sx={{ fontSize: 10, color: '#fff', width: 90, minWidth: 0, mr: 0.5 }}
                >
                  {micDevices.map((d) => (
                    <MenuItem key={d.deviceId} value={d.deviceId} sx={{ fontSize: 10 }}>
                      {d.label || 'Microphone'}
                    </MenuItem>
                  ))}
                </Select>
              </Hint>
            )}
            <Box sx={{ fontSize: 11, opacity: 0.8, mr: 0.5 }}>{row.volume}%</Box>
            {row.isMedia && (
              <Hint title={row.playing ? 'Pause' : 'Play'}>
                <IconButton
                  size="small"
                  aria-label={row.playing ? `Pause ${row.name}` : `Play ${row.name}`}
                  onClick={row.onPlayPause}
                  sx={{ color: 'rgba(255,255,255,0.75)', p: 0.25, mr: 0.25 }}
                >
                  {row.playing ? <PauseIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
                </IconButton>
              </Hint>
            )}
            <Hint title={row.muted ? 'Unmute' : 'Mute'}>
              <IconButton
                size="small"
                aria-label={row.muted ? `Unmute ${row.name}` : `Mute ${row.name}`}
                onClick={row.onMute}
                sx={{ color: row.muted ? '#f44336' : 'rgba(255,255,255,0.75)', p: 0.25 }}
              >
                {row.muted ? <VolumeOffIcon fontSize="small" /> : <VolumeUpIcon fontSize="small" />}
              </IconButton>
            </Hint>
            {row.key === 'main' && (
              <Hint title={monitor ? 'Stop listening' : 'Listen to master audio'}>
                <IconButton
                  size="small"
                  aria-label={monitor ? 'Stop listening' : 'Listen to master audio'}
                  onClick={() => setMonitor((m) => !m)}
                  sx={{
                    position: 'absolute',
                    bottom: 8,
                    left: 8,
                    zIndex: 5,
                    color: monitor ? '#4caf50' : 'rgba(255,255,255,0.75)',
                    p: 0.5,
                    bgcolor: '#232323',
                    borderRadius: '50%',
                    boxShadow: 'none',
                    '&:hover': { bgcolor: '#2d2d2d' },
                  }}
                >
                  <HearingIcon fontSize="small" />
                </IconButton>
              </Hint>
            )}
          </Box>
          {row.isMedia && (
            <Hint title="Media timeline - drag to seek, right-click for options">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.25, width: '100%' }}>
                <Box sx={{ fontSize: 10, opacity: 0.75, minWidth: 30, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {formatMediaTime(row.mediaCurrent)}
                </Box>
                <Slider
                  size="small"
                  min={0}
                  max={row.mediaDuration > 0 ? row.mediaDuration : 1}
                  step={0.01}
                  value={Math.min(row.mediaCurrent, row.mediaDuration > 0 ? row.mediaDuration : 1)}
                  disabled={!(row.mediaDuration > 0)}
                  onChange={(_, v) => row.onSeek(v)}
                  sx={{ color: '#90caf9', py: 0.5, flex: 1 }}
                />
                <Box sx={{ fontSize: 10, opacity: 0.75, minWidth: 30, fontVariantNumeric: 'tabular-nums' }}>
                  {formatMediaTime(row.mediaDuration)}
                </Box>
              </Box>
            </Hint>
          )}
          <Hint title="Level meter">
            <Box sx={{ width: '100%' }}>
              <Box sx={{ height: 4, mt: 0.5, bgcolor: 'rgba(255,255,255,0.1)', borderRadius: 2, overflow: 'hidden' }}>
                <Box
                  sx={{
                    height: '100%',
                    width: `${row.level}%`,
                    bgcolor: row.muted ? 'rgba(255,255,255,0.2)' : '#4caf50',
                    transition: 'none',
                  }}
                />
              </Box>
            </Box>
          </Hint>
          <Hint title="Volume">
            <Box sx={{ width: '100%' }}>
              <Slider
                size="small"
                value={row.volume}
                onChange={(_, v) => row.onVolume(v)}
                onChangeCommitted={() => volumeGroups.current.delete(row.sourceId)}
                onBlur={() => volumeGroups.current.delete(row.sourceId)}
                sx={{ color: row.muted ? 'rgba(255,255,255,0.3)' : '#90caf9', mt: 0.5 }}
              />
            </Box>
          </Hint>
        </Box>
      ))}
      </Box>
    </Box>
    {mediaMenu && mediaMenuSource && (
      <Box
        ref={mediaMenuRef}
        role="menu"
        aria-label="Media actions"
        sx={{
          position: 'fixed',
          top: mediaMenu.y,
          left: mediaMenu.x,
          zIndex: 1300,
          minWidth: 160,
          py: 0.5,
          bgcolor: '#1e1e1e',
          color: 'rgba(255, 255, 255, 0.92)',
          borderRadius: 2,
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
        }}
      >
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            togglePreviewMedia(mediaMenu.sourceId)
            setMediaMenu(null)
          }}
          sx={menuItemSx}
        >
          {mediaInfo[mediaMenu.sourceId]?.playing ? 'Pause' : 'Play'}
        </Box>
        <Box
          component="button"
          type="button"
          role="menuitem"
          onClick={() => {
            restartPreviewMedia(mediaMenu.sourceId)
            setMediaMenu(null)
          }}
          sx={menuItemSx}
        >
          Restart
        </Box>
      </Box>
    )}
    </>
  )
}

const readStorage = (key, fallback = '') => {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch (e) {
    return fallback
  }
}

// Workspace persistence: scenes, sources, and canvas survive a page refresh.
// Live streams are not saved; camera, mic, screen, and window sources ask for
// permission again after reload.
const WORKSPACE_KEY = 'broadcast.workspace.v1'
const WORKSPACE_SOURCE_KEYS = [
  'id',
  'type',
  'name',
  'visible',
  'locked',
  'transform',
  'text',
  'style',
  'autoSize',
  'apiKey',
  'language',
  'captionWindow',
  'url',
  'loop',
  'muted',
  'controls',
  'autoplay',
  'volume',
  'theme',
  'avatarId',
  'avatarUrl',
  'avatarFallbackUrl',
  'avatarView',
  'avatarMotion',
  'guestVoice',
  'guestVoiceConfig',
  'aiVtuber',
  'assetGroup',
  'naturalWidth',
  'naturalHeight',
  'removeBg',
  'captureAudio',
  'deviceId',
]
const RESTORE_SOURCE_TYPES = ['camera', 'mic', 'screen', 'window']
const RESTORE_SOURCE_LABELS = {
  camera: 'Camera',
  mic: 'Microphone',
  screen: 'Screen capture',
  window: 'Window capture',
}

function sanitizeWorkspaceSource(source) {
  if (!source || typeof source !== 'object' || typeof source.type !== 'string') return null
  // Guest camera needs a fresh invite link, so it cannot come back by itself.
  if (source.type === 'remote-camera' || source.type === 'remote-vtuber') return null
  if (source.type === 'image' || source.type === 'video' || source.type === 'audio') {
    if (!source.url || String(source.url).startsWith('blob:')) return null
  }
  const clean = {}
  for (const key of WORKSPACE_SOURCE_KEYS) {
    const value = source[key]
    if (value === undefined) continue
    if (key === 'url' && typeof value === 'string' && value.startsWith('blob:')) continue
    clean[key] = value
  }
  if (clean.guestVoice && clean.name === 'Guest VTuber') clean.name = 'AI Guest VTuber'
  if (source.type === 'camera' && source.stream) {
    try {
      const settings = source.stream.getVideoTracks?.()[0]?.getSettings?.()
      if (settings?.deviceId) clean.deviceId = settings.deviceId
    } catch (e) {}
  }
  return clean
}

function loadWorkspace() {
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data || !Array.isArray(data.scenes)) return null
    const usedSceneIds = new Set()
    const usedSourceIds = new Set()
    let maxSceneId = 0
    let maxSourceId = 0
    const scenes = []
    for (const rawScene of data.scenes) {
      if (!rawScene || !Array.isArray(rawScene.sources)) continue
      let sceneId = Number(rawScene.id)
      if (!Number.isFinite(sceneId) || sceneId <= 0 || usedSceneIds.has(sceneId)) sceneId = maxSceneId + 1
      usedSceneIds.add(sceneId)
      maxSceneId = Math.max(maxSceneId, sceneId)
      const sources = []
      for (const rawSource of rawScene.sources) {
        const clean = sanitizeWorkspaceSource(rawSource)
        if (!clean) continue
        let sourceId = Number(rawSource.id)
        if (!Number.isFinite(sourceId) || sourceId <= 0 || usedSourceIds.has(sourceId)) {
          sourceId = maxSourceId + 1
        }
        usedSourceIds.add(sourceId)
        maxSourceId = Math.max(maxSourceId, sourceId)
        sources.push({
          ...clean,
          id: sourceId,
          visible: clean.visible !== false,
          locked: clean.locked === true,
          transform: { ...DEFAULT_TRANSFORM, ...(clean.transform || {}) },
        })
      }
      scenes.push({
        id: sceneId,
        name: typeof rawScene.name === 'string' && rawScene.name.trim() ? rawScene.name : `Scene ${sceneId}`,
        sources,
      })
    }
    if (!scenes.length) return null
    const canvasRaw = data.canvas && typeof data.canvas === 'object' ? data.canvas : {}
    const canvas = {
      width:
        Number.isFinite(Number(canvasRaw.width)) && Number(canvasRaw.width) >= 100
          ? Math.round(Number(canvasRaw.width))
          : DEFAULT_CANVAS.width,
      height:
        Number.isFinite(Number(canvasRaw.height)) && Number(canvasRaw.height) >= 100
          ? Math.round(Number(canvasRaw.height))
          : DEFAULT_CANVAS.height,
      bg: typeof canvasRaw.bg === 'string' && canvasRaw.bg.trim() ? canvasRaw.bg : DEFAULT_CANVAS.bg,
    }
    const askedSceneId = Number(data.selectedSceneId)
    const selectedSceneId = scenes.some((s) => s.id === askedSceneId) ? askedSceneId : scenes[0].id
    const savedNextSceneId = Number(data.nextSceneId)
    const savedNextSourceId = Number(data.nextSourceId)
    return {
      scenes,
      canvas,
      selectedSceneId,
      nextSceneId: Number.isFinite(savedNextSceneId) && savedNextSceneId > maxSceneId ? savedNextSceneId : maxSceneId + 1,
      nextSourceId:
        Number.isFinite(savedNextSourceId) && savedNextSourceId > maxSourceId ? savedNextSourceId : maxSourceId + 1,
    }
  } catch (e) {
    return null
  }
}

function collectRestoreItems(scenes) {
  const items = []
  for (const scene of scenes || []) {
    for (const source of scene.sources || []) {
      if (!RESTORE_SOURCE_TYPES.includes(source.type) || source.stream) continue
      items.push({
        key: `${scene.id}:${source.id}`,
        sceneId: scene.id,
        sourceId: source.id,
        type: source.type,
        name: source.name || RESTORE_SOURCE_LABELS[source.type] || 'Source',
      })
    }
  }
  return items
}

const TwitchPlatformIcon = () => (
  <Box
    component="svg"
    viewBox="0 0 24 24"
    sx={{ width: 26, height: 26, fill: 'currentColor' }}
    aria-hidden
  >
    <path d="M11.571 4.819h2.22v6.66h-2.22zm-6.23 0h2.22v6.66h-2.22zM0 0v16.55l4.44 4.44h3.33L11.1 24h3.33l3.33-3.01H23.1L24 13.35V0zm21.33 12.46l-2.22 2.22h-5.55l-3.33 3.33v-3.33H4.44V2.22h16.89z" />
  </Box>
)

const TikTokPlatformIcon = () => (
  <Box
    component="svg"
    viewBox="0 0 24 24"
    sx={{ width: 26, height: 26, fill: 'currentColor' }}
    aria-hidden
  >
    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
  </Box>
)

const KickPlatformIcon = () => (
  <Box component="span" sx={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }} aria-hidden>
    K
  </Box>
)

const BROADCAST_PLATFORMS = [
  { id: 'youtube', name: 'YouTube', color: '#ff4d4d', server: 'rtmp://a.rtmp.youtube.com/live2', Icon: YouTubeIcon },
  { id: 'twitch', name: 'Twitch', color: '#a970ff', server: 'https://g.webrtc.live-video.net:4443/v2/offer', Icon: TwitchPlatformIcon },
  { id: 'facebook', name: 'Facebook', color: '#4a90ff', server: 'rtmps://live-api-s.facebook.com:443/rtmp', Icon: FacebookIcon },
  { id: 'instagram', name: 'Instagram', color: '#ff5a8a', server: 'rtmps://live-upload.instagram.com:443/rtmp', Icon: InstagramIcon },
  { id: 'x', name: 'X', color: '#ffffff', server: 'rtmps://upload.x.com:443/rtmp', Icon: XIcon },
  { id: 'tiktok', name: 'TikTok', color: '#25f4ee', server: 'rtmps://push.tiktok.com/live', Icon: TikTokPlatformIcon },
  { id: 'kick', name: 'Kick', color: '#53fc18', server: 'rtmps://fa723fc1b171.global-contribute.live-video.net/app', Icon: KickPlatformIcon },
  { id: 'linkedin', name: 'LinkedIn', color: '#5aa9ff', server: 'rtmps://livecdn.linkedin.com:443/rtmp', Icon: LinkedInIcon },
  { id: 'custom', name: 'Custom RTMP', color: '#b0bec5', server: '', Icon: LanguageIcon },
]

const LATENCY_OPTIONS = [
  { value: 'normal', label: 'Normal (3-6 sec)' },
  { value: 'low', label: 'Low (1-2 sec)' },
  { value: 'ultra', label: 'Ultra-low (under 1 sec)' },
  { value: 'custom', label: 'Custom' },
]

const PLATFORM_FORMS = {
  youtube: { latency: { custom: true } },
  twitch: {
    latency: {
      custom: false,
      options: [
        { value: 'normal', label: 'Standard' },
        { value: 'low', label: 'Low latency' },
        { value: 'ultra', label: 'Ultra-low latency' },
      ],
    },
  },
  facebook: { latency: { custom: true } },
  instagram: { latency: { custom: true } },
  x: { latency: { custom: true } },
  tiktok: { latency: { custom: true } },
  kick: {
    latency: {
      custom: false,
      options: [
        { value: 'normal', label: 'Standard' },
        { value: 'low', label: 'Low latency' },
      ],
    },
  },
  linkedin: { latency: { custom: true } },
  custom: { latency: { custom: true } },
}

const STREAM_KEY_GUIDES = {
  youtube: {
    url: 'https://studio.youtube.com',
    docs: 'https://support.google.com/youtube/answer/2907883',
    steps: [
      'Open YouTube Studio and sign in.',
      'Click Create and choose Go live.',
      'Open the Stream tab.',
      'Copy the Stream key.',
    ],
  },
  twitch: {
    url: 'https://dashboard.twitch.tv/settings/stream',
    docs: 'https://help.twitch.tv/s/article/twitch-stream-key-faq?language=en_US',
    steps: [
      'Open Twitch Stream settings.',
      'Find Primary Stream key.',
      'Copy the key.',
    ],
  },
  facebook: {
    url: 'https://www.facebook.com/live/create',
    docs: 'https://www.facebook.com/help/587160588142067',
    steps: [
      'Open Facebook Live Producer.',
      'Choose Streaming software.',
      'Copy the Stream key.',
    ],
  },
  instagram: {
    url: 'https://www.instagram.com/',
    docs: 'https://help.instagram.com/292478487812558',
    steps: [
      'On instagram.com, click Create and choose Live.',
      'Choose streaming software and start setup.',
      'Copy the URL and Stream key. The key changes every time.',
    ],
  },
  x: {
    url: 'https://x.com/i/live-studio',
    docs: 'https://help.x.com/en/using-x/live-studio',
    steps: [
      'Open X Live Studio.',
      'Create a livestream and select an RTMP source.',
      'Copy the RTMP URL and Stream key.',
    ],
  },
  tiktok: {
    url: 'https://livecenter.tiktok.com/producer',
    docs: 'https://www.tiktok.com/live/creator-networks/en/blog/how-to-go-live-on-tiktok',
    steps: [
      'Open TikTok LIVE Center. LIVE access is required.',
      'Go to Go LIVE.',
      'Copy the Server URL and Stream key.',
    ],
  },
  kick: {
    url: 'https://dashboard.kick.com/channel/stream',
    docs: 'https://help.kick.com/en/articles/7120642-understanding-your-kick-streamer-dashboard',
    steps: [
      'Open Kick Dashboard and your channel.',
      'Open Stream key settings.',
      'Copy the Stream key.',
    ],
  },
  linkedin: {
    url: 'https://www.linkedin.com/video/golive/now/',
    docs: 'https://www.linkedin.com/help/linkedin/answer/a564446',
    steps: [
      'Open LinkedIn Live Studio or your event Media Studio.',
      'Open Stream settings and find Stream key.',
      'Click Get key and copy it.',
    ],
  },
  custom: {
    url: '',
    docs: '',
    steps: [
      'Open your streaming provider dashboard.',
      'Find the RTMP server URL and stream key.',
      'Copy both values here.',
    ],
  },
}

const latencyText = (value, seconds) => {
  if (value === 'custom') {
    const n = Number(seconds)
    return `Custom (${Number.isFinite(n) && n > 0 ? n : 0} sec)`
  }
  return LATENCY_OPTIONS.find((o) => o.value === value)?.label || value || '-'
}

const splitRtmpUrl = (raw) => {
  try {
    const url = new URL(String(raw).trim())
    if (url.protocol !== 'rtmp:' && url.protocol !== 'rtmps:') return null
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts.length < 2) return null
    const key = parts.pop()
    return { server: `${url.protocol}//${url.host}/${parts.join('/')}`, key }
  } catch (e) {
    return null
  }
}

const normalizeStreamConnection = (server, key) => {
  let nextServer = String(server || '').trim()
  let nextKey = String(key || '').trim()
  // If the whole rtmp://.../key URL was pasted into the key field, split it.
  if (/^rtmps?:\/\//i.test(nextKey)) {
    const split = splitRtmpUrl(nextKey)
    if (split) {
      nextServer = split.server
      nextKey = split.key
    }
  }
  // If the server field also includes the key at the end, strip it.
  if (nextServer && nextKey) {
    const trimmedServer = nextServer.replace(/\/+$/, '')
    if (trimmedServer.endsWith(`/${nextKey}`)) {
      nextServer = trimmedServer.slice(0, -(nextKey.length + 1))
    }
  }
  return { server: nextServer, key: nextKey }
}

const loadBroadcastConnections = () => {
  try {
    const raw = localStorage.getItem('broadcast.connections')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed
          .filter((c) => c && c.id)
          .map((c) => ({ ...c, ...normalizeStreamConnection(c.server, c.key) }))
      }
    }
  } catch (e) {}
  try {
    const id = localStorage.getItem('broadcast.platform')
    const key = localStorage.getItem('broadcast.key')
    if (id && key) {
      return [
        {
          id,
          server: localStorage.getItem('broadcast.server') || '',
          key,
          title: localStorage.getItem('broadcast.title') || '',
          description: localStorage.getItem('broadcast.description') || '',
          latency: localStorage.getItem('broadcast.latency') || 'normal',
          thumbnail: localStorage.getItem('broadcast.thumbnail') || '',
        },
      ]
    }
  } catch (e) {}
  return []
}

const saveBroadcastConnections = (list) => {
  try {
    localStorage.setItem('broadcast.connections', JSON.stringify(list))
  } catch (e) {
    // Saved data can be large because of the thumbnail; retry without images.
    try {
      localStorage.setItem(
        'broadcast.connections',
        JSON.stringify(list.map((c) => ({ ...c, thumbnail: '' }))),
      )
    } catch (e2) {}
  }
  try {
    localStorage.removeItem('broadcast.platform')
    localStorage.removeItem('broadcast.server')
    localStorage.removeItem('broadcast.key')
    localStorage.removeItem('broadcast.title')
    localStorage.removeItem('broadcast.latency')
    localStorage.removeItem('broadcast.thumbnail')
  } catch (e) {}
}

const InfoRow = ({ label, value }) => (
  <Box sx={{ display: 'flex', gap: 0.75, fontSize: 9.5, lineHeight: 1.35 }}>
    <Box component="span" sx={{ opacity: 0.55, flexShrink: 0 }}>
      {label}:
    </Box>
    <Box component="span" sx={{ wordBreak: 'break-all', opacity: 0.9 }}>
      {value}
    </Box>
  </Box>
)

function ControlsPanel({
  scene = null,
  canvas = null,
  audioStream = null,
  onStreamStarted = null,
  getTransition = null,
  onStreamingChange = null,
  studioMode = false,
  onToggleStudioMode = null,
}) {
  const [streaming, setStreaming] = useState(false)
  const [recording, setRecording] = useState(false)
  const recordingRef = useRef(null)
  const startingStreamRef = useRef(false)
  const sceneRef = useRef(scene)
  useEffect(() => {
    sceneRef.current = scene
  }, [scene])
  const getTransitionRef = useRef(getTransition)
  useEffect(() => {
    getTransitionRef.current = getTransition
  }, [getTransition])
  const onStreamingChangeRef = useRef(onStreamingChange)
  useEffect(() => {
    onStreamingChangeRef.current = onStreamingChange
  }, [onStreamingChange])
  useEffect(() => {
    onStreamingChangeRef.current?.(streaming)
  }, [streaming])
  useEffect(() => () => {
    onStreamingChangeRef.current?.(false)
  }, [])
  const audioStreamRef = useRef(audioStream)
  useEffect(() => {
    audioStreamRef.current = audioStream
  }, [audioStream])
  // One shared compositor/encoder source for streaming and recording. Each
  // consumer holds a reference; the preview stops only when the last one
  // releases it, so stopping a stream never interrupts a recording.
  const previewStreamRef = useRef(null)
  const streamPreviewRef = useRef(null)
  const recordingPreviewRef = useRef(null)
  const relayRef = useRef(null)
  const [streamStatus, setStreamStatus] = useState('')
  const [streamError, setStreamError] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState('')
  const [connections, setConnections] = useState(() => loadBroadcastConnections())
  const [selectedConnectionId, setSelectedConnectionId] = useState(
    () => loadBroadcastConnections()[0]?.id || null,
  )
  const [setupOpen, setSetupOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [step, setStep] = useState('platforms')
  const [platformId, setPlatformId] = useState('')
  const [latencyDraft, setLatencyDraft] = useState('normal')
  const [latencySecDraft, setLatencySecDraft] = useState('4')
  const [serverDraft, setServerDraft] = useState('')
  const [keyDraft, setKeyDraft] = useState('')
  const [relayUrlDraft, setRelayUrlDraft] = useState(() => {
    try {
      return localStorage.getItem('broadcast.relayUrl') || ''
    } catch (e) {
      return ''
    }
  })

  const platform = BROADCAST_PLATFORMS.find((p) => p.id === platformId) || null
  const form = PLATFORM_FORMS[platformId] || PLATFORM_FORMS.custom
  const keyGuide = STREAM_KEY_GUIDES[platformId] || STREAM_KEY_GUIDES.custom
  const selectedConnection =
    connections.find((c) => c.id === selectedConnectionId) || connections[0] || null
  const selectedPlatform = selectedConnection
    ? BROADCAST_PLATFORMS.find((p) => p.id === selectedConnection.id) || null
    : null

  const closeSetup = () => {
    setSetupOpen(false)
    setConnectError('')
    setConnecting(false)
  }

  const openSetup = () => {
    setPlatformId('')
    setConnectError('')
    setStep('platforms')
    setSetupOpen(true)
  }

  const choosePlatform = (p) => {
    setConnectError('')
    const existing = connections.find((c) => c.id === p.id)
    const pForm = PLATFORM_FORMS[p.id] || PLATFORM_FORMS.custom
    const latencyOptions =
      pForm.latency?.options ||
      LATENCY_OPTIONS.filter((o) => o.value !== 'custom' || pForm.latency?.custom)
    const savedLatency = existing?.latency || 'normal'
    setPlatformId(p.id)
    setLatencyDraft(latencyOptions.some((o) => o.value === savedLatency) ? savedLatency : 'normal')
    setLatencySecDraft(String(existing?.latencySec || 4))
    setServerDraft(existing?.server || p.server || '')
    setKeyDraft(existing?.key || '')
    setStep('setup')
  }

  const connect = async () => {
    if (!platformId || connecting) return
    const normalized = normalizeStreamConnection(serverDraft, keyDraft)
    const serverValue = normalized.server
    const keyValue = normalized.key
    if (!serverValue) {
      setConnectError('Enter the server URL.')
      return
    }
    if (!keyValue) {
      setConnectError('Enter the stream key.')
      return
    }
    setConnectError('')
    setConnecting(true)
    const result = await checkServerReachable(serverValue)
    setConnecting(false)
    if (!result.ok) {
      setConnectError(result.message || 'Server check failed.')
      return
    }
    const next = {
      id: platformId,
      server: serverValue,
      key: keyValue,
      latency: latencyDraft === 'custom' && !form.latency?.custom ? 'normal' : latencyDraft,
      latencySec:
        latencyDraft === 'custom' && form.latency?.custom
          ? String(Math.max(1, Number(latencySecDraft) || 1))
          : '',
    }
    const nextList = connections.some((c) => c.id === platformId)
      ? connections.map((c) => (c.id === platformId ? next : c))
      : [...connections, next]
    setConnections(nextList)
    saveBroadcastConnections(nextList)
    setSelectedConnectionId(platformId)
    setConnectError('')
    setSetupOpen(false)
  }

  const acquirePreview = () => {
    if (!previewStreamRef.current) {
      const preview = createPreviewStream({
        canvas: canvas || { width: 1280, height: 720, bg: '#000000' },
        getScene: () => sceneRef.current,
        getAudioStream: () => audioStreamRef.current,
        getTransition: () => getTransitionRef.current?.(),
      })
      preview.users = 0
      previewStreamRef.current = preview
    }
    previewStreamRef.current.users += 1
    return previewStreamRef.current
  }

  const releasePreview = (preview) => {
    if (!preview) return
    preview.users = Math.max(0, (preview.users || 1) - 1)
    if (preview.users > 0) return
    if (previewStreamRef.current === preview) previewStreamRef.current = null
    preview.stop()
  }

  const teardownStream = () => {
    if (relayRef.current) {
      relayRef.current.stop()
      relayRef.current = null
    }
    if (streamPreviewRef.current) {
      const preview = streamPreviewRef.current
      streamPreviewRef.current = null
      releasePreview(preview)
    }
  }

  const stopStreaming = () => {
    teardownStream()
    setStreaming(false)
    setStreamStatus('')
  }

  // The audio mixer publishes its stream from an effect. Wait a moment if the
  // user hits Start before that first render finished, so the captured video
  // always starts with a live audio track attached.
  const ensureAudioStream = async (timeoutMs = 1000) => {
    const startedAt = Date.now()
    while (!audioStreamRef.current && Date.now() - startedAt < timeoutMs) {
      await new Promise((resolve) => setTimeout(resolve, 30))
    }
  }

  const startStreaming = async () => {
    const conn = selectedConnection
    if (!conn) {
      setStreamError('Connect a streaming platform first.')
      return
    }
    const normalized = normalizeStreamConnection(conn.server, conn.key)
    const server = normalized.server
    const key = normalized.key
    if (!server || !key) {
      setStreamError('Server or stream key is missing. Run Setup Broadcast again.')
      return
    }
    if (startingStreamRef.current || relayRef.current || previewStreamRef.current) return
    startingStreamRef.current = true
    setStreamError('')
    await ensureAudioStream()
    startingStreamRef.current = false
    try {
      const preview = acquirePreview()
      streamPreviewRef.current = preview
      setStreamStatus('Starting...')
      setStreaming(true)
      const handleStreamEvent = (ev) => {
        if (ev.type === 'recording') setStreamStatus('Starting...')
        if (ev.type === 'started') setStreamStatus('Live')
        if (ev.type === 'ended') {
          teardownStream()
          setStreaming(false)
          setStreamStatus('')
          if (ev.code && ev.code !== 0) {
            setStreamError(ev.message || 'Stream stopped with an error.')
          }
        }
      }
      if (/^https?:\/\//i.test(server)) {
        relayRef.current = startWhipStream({
          endpoint: server,
          key,
          stream: preview.stream,
          onEvent: handleStreamEvent,
        })
      } else {
        relayRef.current = startRelayStream({
          server,
          key,
          stream: preview.stream,
          onEvent: handleStreamEvent,
        })
      }
      onStreamStarted?.()
    } catch (e) {
      teardownStream()
      setStreaming(false)
      setStreamStatus('')
      setStreamError(e.message || 'Could not start streaming.')
    }
  }

  const startRecording = async () => {
    if (recordingRef.current && recordingRef.current.state !== 'inactive') return
    setStreamError('')
    await ensureAudioStream()
    let preview = null
    try {
      preview = acquirePreview()
      recordingPreviewRef.current = preview
      const stream = preview.stream
      // Prefer H.264 when the browser can record it: hardware accelerated, low
      // CPU, and plays in Chrome, Edge, VLC and most editors.
      const mime = ['video/webm;codecs=h264,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus'].find(
        (candidate) => {
          try {
            return MediaRecorder.isTypeSupported(candidate)
          } catch (e) {
            return false
          }
        },
      ) || 'video/webm'
      const chunks = []
      const recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 3000000,
        audioBitsPerSecond: 128000,
      })
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data)
      }
      recorder.onerror = () => {
        if (recordingRef.current === recorder) {
          recordingRef.current = null
          setRecording(false)
        }
        setStreamError('Recording stopped because the browser recorder failed.')
      }
      recorder.onstop = () => {
        if (chunks.length) {
          const blob = new Blob(chunks, { type: mime })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = `recording-${Date.now()}.webm`
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          setTimeout(() => URL.revokeObjectURL(url), 4000)
        }
        if (recordingPreviewRef.current === preview) {
          recordingPreviewRef.current = null
          releasePreview(preview)
        }
        if (recordingRef.current === recorder) recordingRef.current = null
      }
      recorder.start(250)
      recordingRef.current = recorder
      setRecording(true)
    } catch (e) {
      if (preview && recordingPreviewRef.current === preview) {
        recordingPreviewRef.current = null
        releasePreview(preview)
      }
      setStreamError(e?.message || 'Could not start recording.')
    }
  }

  const stopRecording = () => {
    const recorder = recordingRef.current
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop()
      } catch (e) {}
    }
    setRecording(false)
  }

  useEffect(
    () => () => {
      if (relayRef.current) {
        relayRef.current.stop()
        relayRef.current = null
      }
      if (recordingRef.current && recordingRef.current.state !== 'inactive') {
        try {
          recordingRef.current.stop()
        } catch (e) {}
      }
      recordingRef.current = null
      streamPreviewRef.current = null
      recordingPreviewRef.current = null
      if (previewStreamRef.current) {
        previewStreamRef.current.stop()
        previewStreamRef.current = null
      }
    },
    [],
  )

  return (
    <>
    <Box data-tour="controls" sx={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 1, p: 1, bgcolor: '#141414', color: '#fff', overflow: 'hidden' }}>
      <Box sx={{ fontSize: 12, fontWeight: 600, opacity: 0.85 }}>Controls</Box>
      <Button
        variant="contained"
        color={streaming ? 'error' : 'primary'}
        onClick={streaming ? stopStreaming : startStreaming}
        sx={{ textTransform: 'none', border: 'none' }}
      >
        {streaming ? 'Stop Streaming' : 'Start Streaming'}
      </Button>
      <Button
        variant="contained"
        color={recording ? 'error' : 'primary'}
        onClick={recording ? stopRecording : startRecording}
        sx={{ textTransform: 'none', border: 'none' }}
      >
        {recording ? 'Stop Recording' : 'Start Recording'}
      </Button>
      <Button
        variant="contained"
        color="primary"
        onClick={openSetup}
        sx={{ textTransform: 'none', border: 'none' }}
      >
        Setup Broadcast
      </Button>
      {onToggleStudioMode && (
        <Button
          variant="contained"
          color={studioMode ? 'primary' : 'inherit'}
          aria-pressed={studioMode}
          onClick={onToggleStudioMode}
          sx={{
            textTransform: 'none',
            border: 'none',
            boxShadow: 'none',
            ...(studioMode
              ? {}
              : {
                  color: 'rgba(255, 255, 255, 0.85)',
                  bgcolor: 'rgba(255, 255, 255, 0.08)',
                  '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.14)', boxShadow: 'none' },
                }),
          }}
        >
          {studioMode ? 'Exit Studio Mode' : 'Studio Mode'}
        </Button>
      )}
      <Button
        variant="text"
        size="small"
        onClick={() => {
          const current = relayUrlDraft
          const next = window.prompt(
            'Relay WebSocket/HTTP URL (empty = local desktop relay / this site)',
            current,
          )
          if (next === null) return
          try {
            if (next.trim()) {
              localStorage.setItem('broadcast.relayUrl', next.trim())
              setRelayUrlDraft(next.trim())
            } else {
              localStorage.removeItem('broadcast.relayUrl')
              setRelayUrlDraft('')
            }
          } catch (e) {}
        }}
        sx={{ textTransform: 'none', fontSize: 10.5, alignSelf: 'flex-start', px: 0, minWidth: 0 }}
      >
        Relay URL
      </Button>
      {relayUrlDraft ? (
        <Box sx={{ fontSize: 9, lineHeight: 1.3, opacity: 0.55, wordBreak: 'break-all' }}>
          Relay: {relayUrlDraft}
        </Box>
      ) : window.wonderDesktop?.relayUrl ? (
        <Box sx={{ fontSize: 9, lineHeight: 1.3, opacity: 0.55 }}>
          Local desktop relay (ffmpeg on this PC)
        </Box>
      ) : null}
      {streamStatus && (
        <Box sx={{ fontSize: 10, lineHeight: 1.3, opacity: 0.85 }}>
          {streamStatus}
          {selectedConnection ? ` - ${selectedPlatform?.name || selectedConnection.id}` : ''}
        </Box>
      )}
      {streamError && (
        <Box
          role="alert"
          sx={{
            fontSize: 10.5,
            lineHeight: 1.45,
            color: '#ffb4ab',
            bgcolor: 'rgba(244, 67, 54, 0.16)',
            borderRadius: 1.5,
            px: 1,
            py: 0.75,
            overflowWrap: 'anywhere',
          }}
        >
          {streamError}
        </Box>
      )}
      {connections.length === 0 ? (
        <Box sx={{ fontSize: 10, opacity: 0.5, lineHeight: 1.3 }}>
          No platform connected. Click Setup Broadcast to connect one.
        </Box>
      ) : (
        <Box
          sx={{
            mt: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 0.75,
          }}
        >
          <Box sx={{ fontSize: 9.5, opacity: 0.6, textTransform: 'uppercase', letterSpacing: 0.4 }}>
            Connected platforms
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            {connections.map((c) => {
              const p = BROADCAST_PLATFORMS.find((x) => x.id === c.id)
              const active = selectedConnection?.id === c.id
              return (
                <Hint key={c.id} title={p ? `Show ${p.name} details` : 'Show details'}>
                  <Box
                    component="button"
                    type="button"
                    aria-label={p ? `Show ${p.name} details` : 'Show details'}
                    onClick={() => {
                      setSelectedConnectionId(c.id)
                      setDetailsOpen(true)
                    }}
                    sx={{
                      width: 28,
                      height: 28,
                      p: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '50%',
                      bgcolor: active ? 'rgba(144, 202, 249, 0.16)' : '#232323',
                      color: p?.color || '#ffffff',
                      cursor: 'pointer',
                      '&:hover': { bgcolor: '#2b2b2b' },
                    }}
                  >
                    {p ? (
                      <Box sx={{ display: 'inline-flex' }}>
                        <p.Icon sx={{ fontSize: 16 }} />
                      </Box>
                    ) : (
                      <Box component="span" sx={{ fontSize: 11 }}>
                        {String(c.id).slice(0, 1).toUpperCase()}
                      </Box>
                    )}
                  </Box>
                </Hint>
              )
            })}
          </Box>
        </Box>
      )}
    </Box>
    <Dialog open={setupOpen} onClose={closeSetup} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
        {step === 'platforms' || !platform ? (
          'Setup Broadcast'
        ) : (
          <>
            <Box sx={{ display: 'inline-flex', color: platform.color }}>
              <platform.Icon sx={{ fontSize: 22 }} />
            </Box>
            <Box component="span">Connect to {platform.name}</Box>
          </>
        )}
      </DialogTitle>
      <DialogContent>
        {step === 'platforms' && (
          <>
            <Box sx={{ fontSize: 11.5, opacity: 0.65, mb: 1.5 }}>
              Choose a streaming platform to connect.
            </Box>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: 1,
              }}
            >
              {BROADCAST_PLATFORMS.map((p) => (
                <Hint key={p.id} title={`Connect to ${p.name}`}>
                  <Box
                    component="button"
                    type="button"
                    onClick={() => choosePlatform(p)}
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 0.75,
                      py: 1.25,
                      px: 0.5,
                      bgcolor: '#232323',
                      color: '#ffffff',
                      border: '1px solid',
                      borderColor: connections.some((c) => c.id === p.id)
                        ? p.color
                        : 'rgba(255, 255, 255, 0.1)',
                      borderRadius: 2,
                      cursor: 'pointer',
                      '&:hover': { borderColor: p.color, bgcolor: '#2b2b2b' },
                    }}
                  >
                    <Box sx={{ display: 'inline-flex', color: p.color }}>
                      <p.Icon sx={{ fontSize: 26 }} />
                    </Box>
                    <Box component="span" sx={{ fontSize: 10 }}>
                      {p.name}
                    </Box>
                  </Box>
                </Hint>
              ))}
            </Box>
          </>
        )}
        {step === 'setup' && platform && (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 1.5,
              mt: 0.5,
            }}
          >
            <TextField
              select
              fullWidth
              size="small"
              label="Latency"
              value={latencyDraft}
              onChange={(e) => setLatencyDraft(e.target.value)}
            >
              {(form.latency?.options ||
                LATENCY_OPTIONS.filter((o) => o.value !== 'custom' || form.latency?.custom)
              ).map((o) => (
                <MenuItem key={o.value} value={o.value}>
                  {o.label}
                </MenuItem>
              ))}
            </TextField>
            {latencyDraft === 'custom' && form.latency?.custom && (
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Custom latency (seconds)"
                value={latencySecDraft}
                onChange={(e) => setLatencySecDraft(e.target.value)}
                slotProps={{ htmlInput: { min: 1 } }}
              />
            )}
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="Server"
              placeholder="rtmp://... or https://... (WHIP)"
              value={serverDraft}
              onChange={(e) => setServerDraft(e.target.value)}
            />
            {(platformId === 'twitch' || /^https?:\/\//i.test(serverDraft.trim())) && (
              <Box sx={{ gridColumn: '1 / -1', fontSize: 11, lineHeight: 1.5, opacity: 0.65 }}>
                Direct browser streaming (WHIP). No relay server needed.
              </Box>
            )}
            <TextField
              fullWidth
              size="small"
              label="Stream key"
              type="password"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') connect()
                if (e.key === 'Escape') setSetupOpen(false)
              }}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <Hint title="How to get stream key">
                        <IconButton
                          size="small"
                          edge="end"
                          aria-label="How to get stream key"
                          onClick={() => setGuideOpen(true)}
                          sx={{ color: 'rgba(255, 255, 255, 0.7)' }}
                        >
                          <InfoOutlinedIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Hint>
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Box>
        )}
        {connectError && (
          <Box role="alert" sx={{ color: '#f44336', fontSize: 11.5, mt: 1.5 }}>
            {connectError}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        {step === 'platforms' ? (
          <Button color="inherit" size="small" onClick={closeSetup}>
            Cancel
          </Button>
        ) : (
          <>
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                setConnectError('')
                setStep('platforms')
              }}
              sx={{ textTransform: 'none' }}
            >
              Change platform
            </Button>
            <Button
              variant="contained"
              size="small"
              onClick={connect}
              disabled={connecting}
              sx={{ textTransform: 'none' }}
            >
              {connecting ? 'Checking...' : 'Connect'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
    <Dialog
      open={detailsOpen && !!selectedConnection}
      onClose={() => setDetailsOpen(false)}
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle sx={{ fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
        {selectedPlatform && (
          <Box sx={{ display: 'inline-flex', color: selectedPlatform.color }}>
            <selectedPlatform.Icon sx={{ fontSize: 20 }} />
          </Box>
        )}
        <Box component="span">{selectedPlatform?.name || selectedConnection?.id || 'Platform'}</Box>
      </DialogTitle>
      <DialogContent>
        {selectedConnection && (
          <Box
            sx={{
              bgcolor: '#232323',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: 2,
              p: 1.25,
              display: 'flex',
              flexDirection: 'column',
              gap: 0.4,
            }}
          >
            <InfoRow
              label="Latency"
              value={latencyText(
                selectedConnection.latency || 'normal',
                selectedConnection.latencySec,
              )}
            />
            <InfoRow label="Server" value={selectedConnection.server || '-'} />
            <InfoRow
              label="Stream key"
              value={
                selectedConnection.key
                  ? `${'•'.repeat(8)}${selectedConnection.key.slice(-4)}`
                  : '-'
              }
            />
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button size="small" onClick={() => setDetailsOpen(false)} sx={{ textTransform: 'none' }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
    <Dialog open={guideOpen} onClose={() => setGuideOpen(false)} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontSize: 15, fontWeight: 600 }}>
        How to get {platform?.name || 'stream'} stream key
      </DialogTitle>
      <DialogContent>
        <Box
          component="ol"
          sx={{ m: 0, pl: 2.25, display: 'flex', flexDirection: 'column', gap: 0.75, fontSize: 12.5, lineHeight: 1.45 }}
        >
          {keyGuide.steps.map((s) => (
            <Box component="li" key={s}>
              {s}
            </Box>
          ))}
        </Box>
        {(keyGuide.url || keyGuide.docs) && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}>
            {keyGuide.url && (
              <Button
                component="a"
                href={keyGuide.url}
                target="_blank"
                rel="noopener noreferrer"
                variant="outlined"
                size="small"
                sx={{ textTransform: 'none' }}
              >
                Open {platform?.name || 'platform'}
              </Button>
            )}
            {keyGuide.docs && (
              <Button
                component="a"
                href={keyGuide.docs}
                target="_blank"
                rel="noopener noreferrer"
                variant="outlined"
                size="small"
                sx={{ textTransform: 'none' }}
              >
                Official docs
              </Button>
            )}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button size="small" onClick={() => setGuideOpen(false)} sx={{ textTransform: 'none' }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
    </>
  )
}

function TransitionControls({
  vertical = false,
  transitionType,
  transitionDuration,
  onTransitionTypeChange,
  onTransitionDurationChange,
  onTake,
  canTake,
  busy = false,
}) {
  const selectSx = {
    fontSize: 11,
    height: 28,
    color: '#e0e0e0',
    bgcolor: '#222222',
    borderRadius: 1,
    '.MuiOutlinedInput-notchedOutline': { border: 'none' },
    '&:hover .MuiOutlinedInput-notchedOutline': { border: 'none' },
    '&.Mui-focused .MuiOutlinedInput-notchedOutline': { border: 'none' },
    '& .MuiSvgIcon-root': { color: 'rgba(255,255,255,0.6)' },
  }
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: vertical ? 'column' : 'row',
        alignItems: vertical ? 'stretch' : 'center',
        gap: 0.75,
        ...(vertical
          ? {
              width: 148,
              p: 1,
              bgcolor: '#1c1c1c',
              border: 'none',
              borderRadius: 2,
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.45)',
            }
          : { flexWrap: 'wrap' }),
      }}
    >
      {vertical && (
        <Typography
          component="span"
          sx={{
            fontSize: 9,
            fontWeight: 700,
            letterSpacing: 0.8,
            color: '#9a9a9a',
            lineHeight: 1,
          }}
        >
          TRANSITION
        </Typography>
      )}
      <Select
        size="small"
        value={transitionType}
        onChange={(e) => onTransitionTypeChange(e.target.value)}
        inputProps={{ 'aria-label': 'Transition type' }}
        sx={{ ...selectSx, minWidth: vertical ? '100%' : 92 }}
      >
        <MenuItem value="cut" sx={{ fontSize: 12 }}>Cut</MenuItem>
        <MenuItem value="fade" sx={{ fontSize: 12 }}>Fade</MenuItem>
        <MenuItem value="slide" sx={{ fontSize: 12 }}>Slide</MenuItem>
        <MenuItem value="dip" sx={{ fontSize: 12 }}>Dip to Black</MenuItem>
        <MenuItem value="wipe" sx={{ fontSize: 12 }}>Wipe</MenuItem>
      </Select>
      <Select
        size="small"
        value={transitionDuration}
        onChange={(e) => onTransitionDurationChange(Number(e.target.value))}
        disabled={transitionType === 'cut'}
        inputProps={{ 'aria-label': 'Transition duration' }}
        sx={{ ...selectSx, minWidth: vertical ? '100%' : 74 }}
      >
        {TRANSITION_DURATIONS.map((value) => (
          <MenuItem key={value} value={value} sx={{ fontSize: 12 }}>
            {`${value / 1000}s`}
          </MenuItem>
        ))}
      </Select>
      <Button
        size="small"
        variant="contained"
        disabled={!canTake || busy}
        onClick={onTake}
        sx={{
          ...(vertical ? { width: '100%' } : { ml: 'auto' }),
          textTransform: 'none',
          fontWeight: 700,
          fontSize: 11.5,
          height: 28,
          px: 1.5,
          borderRadius: 1,
          bgcolor: '#90caf9',
          color: '#0c0c0c',
          boxShadow: 'none',
          '&:hover': { bgcolor: '#b3d9fb', boxShadow: 'none' },
          '&.Mui-disabled': { bgcolor: 'rgba(144, 202, 249, 0.25)', color: 'rgba(12, 12, 12, 0.6)' },
        }}
      >
        {busy ? 'Transitioning...' : 'Transition'}
      </Button>
    </Box>
  )
}

function ProgramPanel({
  scene,
  fromScene,
  transition,
  canvas,
  onUpdateSource,
  runCaptions,
  transitionType,
  transitionDuration,
  onTransitionTypeChange,
  onTransitionDurationChange,
  onTake,
  canTake,
}) {
  const busy = Boolean(transition)
  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <Preview
          scene={scene}
          canvas={canvas}
          selectedId={null}
          onSelect={() => {}}
          onAddSource={() => {}}
          onUpdateSource={onUpdateSource}
          onMoveSource={() => {}}
          onRemoveSource={() => {}}
          role="program"
          readOnly
          silent={false}
          runCaptions={runCaptions}
          transitionFromScene={fromScene}
          transition={transition}
        />
      </Box>
      <Box
        sx={{
          flexShrink: 0,
          display: { xs: 'flex', md: 'none' },
          alignItems: 'center',
          gap: 0.75,
          px: 1,
          py: 0.75,
          bgcolor: '#101010',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <TransitionControls
          transitionType={transitionType}
          transitionDuration={transitionDuration}
          onTransitionTypeChange={onTransitionTypeChange}
          onTransitionDurationChange={onTransitionDurationChange}
          onTake={onTake}
          canTake={canTake}
          busy={busy}
        />
      </Box>
    </Box>
  )
}

export default function App() {
  // The desktop app opens straight into sign-in / the studio; the marketing
  // landing page is only for the web version.
  const isDesktopApp =
    typeof window !== 'undefined' && Boolean(window.wonderDesktop?.isDesktop)
  const isDesktopAuthBridge =
    typeof window !== 'undefined' && (window.location.hash || '').startsWith('#/desktop-auth')
  if (isDesktopAuthBridge) return <DesktopAuthBridge />
  const [guestPeerId, setGuestPeerId] = useState(() =>
    new URLSearchParams(window.location.hash.slice(1)).get('guest-vtuber') ||
    new URLSearchParams(window.location.hash.slice(1)).get('guest-camera') ||
    '',
  )
  const [guestMode, setGuestMode] = useState(() =>
    new URLSearchParams(window.location.hash.slice(1)).has('guest-vtuber') ? 'vtuber' : 'camera',
  )
  const [session, setSession] = useState(() => loadSession())
  const [showLanding, setShowLanding] = useState(() => !isDesktopApp)
  const [backendWakeStatus, setBackendWakeStatus] = useState('waking')
  const handleSignOut = () => {
    signOut()
    setSession(null)
    setShowLanding(!isDesktopApp)
  }
  useEffect(() => {
    let active = true
    wakeAuthBackend()
      .then(() => {
        if (active) setBackendWakeStatus('ready')
      })
      .catch(() => {
        if (active) setBackendWakeStatus('unavailable')
      })
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    const updateGuestOffer = () => {
      const params = new URLSearchParams(window.location.hash.slice(1))
      const vtuberPeerId = params.get('guest-vtuber') || ''
      setGuestPeerId(vtuberPeerId || params.get('guest-camera') || '')
      setGuestMode(vtuberPeerId ? 'vtuber' : 'camera')
    }
    window.addEventListener('hashchange', updateGuestOffer)
    return () => window.removeEventListener('hashchange', updateGuestOffer)
  }, [])
  useEffect(() => {
    if (!session?.token) return undefined
    let active = true
    verifySession(session)
      .then((next) => {
        if (active) setSession(next)
      })
      .catch((err) => {
        if (!active) return
        if (err?.status === 401 || err?.status === 403) {
          signOut()
          setSession(null)
        }
      })
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files')
    const onDragOver = (e) => {
      if (hasFiles(e)) e.preventDefault()
    }
    const onDrop = (e) => {
      if (hasFiles(e)) e.preventDefault()
    }
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [])
  if (guestPeerId) return <RemoteCameraJoin peerId={guestPeerId} mode={guestMode} />
  if (!session) {
    if (showLanding && !isDesktopApp) {
      return <LandingPage onEnter={() => setShowLanding(false)} />
    }
    return (
      <LoginGate
        onSignIn={setSession}
        backendWakeStatus={backendWakeStatus}
        onBack={isDesktopApp ? undefined : () => setShowLanding(true)}
      />
    )
  }
  return <BroadcastApp session={session} onSignOut={handleSignOut} />
}

function BroadcastApp({ session, onSignOut }) {
  const [height, setHeight] = useState(DEFAULT_HEIGHT)
  const drag = useRef(null)
  const [initialWorkspace] = useState(loadWorkspace)
  const [scenes, setScenes] = useState(() =>
    initialWorkspace?.scenes || [
      { id: 1, name: 'Scene 1', sources: [] },
      { id: 2, name: 'Scene 2', sources: [] },
    ],
  )
  const nextSceneId = useRef(initialWorkspace?.nextSceneId || 3)
  const nextSourceId = useRef(initialWorkspace?.nextSourceId || 1)
  const [selectedSceneId, setSelectedSceneId] = useState(() => initialWorkspace?.selectedSceneId ?? 1)
  const [studioMode, setStudioMode] = useState(() => {
    try {
      return localStorage.getItem('broadcast.studioMode') === '1'
    } catch (e) {
      return false
    }
  })
  const [programSceneId, setProgramSceneId] = useState(() => initialWorkspace?.selectedSceneId ?? 1)
  const programSceneIdRef = useRef(programSceneId)
  programSceneIdRef.current = programSceneId
  const [programSnapshot, setProgramSnapshot] = useState(() => {
    if (!studioMode) return null
    const initialScenes = initialWorkspace?.scenes || []
    const initialId = initialWorkspace?.selectedSceneId ?? 1
    return cloneSceneForProgram(
      initialScenes.find((scene) => scene.id === initialId) || initialScenes[0] || null,
    )
  })
  const programSnapshotRef = useRef(programSnapshot)
  programSnapshotRef.current = programSnapshot
  const [studioPanelOpen, setStudioPanelOpen] = useState(false)
  const [panelsHidden, setPanelsHidden] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const pendingChatTourRef = useRef(false)
  const [transitionType, setTransitionType] = useState(() => {
    try {
      const value = localStorage.getItem('broadcast.transitionType')
      return TRANSITION_TYPES.includes(value) ? value : 'fade'
    } catch (e) {
      return 'fade'
    }
  })
  const [transitionDuration, setTransitionDuration] = useState(() => {
    try {
      const value = Number(localStorage.getItem('broadcast.transitionDuration'))
      return TRANSITION_DURATIONS.includes(value) ? value : 300
    } catch (e) {
      return 300
    }
  })
  const [transition, setTransition] = useState(null)
  const transitionRef = useRef(null)
  const transitionTimerRef = useRef(null)
  const [canvas, setCanvas] = useState(() => initialWorkspace?.canvas || DEFAULT_CANVAS)
  const [restoreItems, setRestoreItems] = useState(() => collectRestoreItems(initialWorkspace?.scenes))
  const [restoreDismissed, setRestoreDismissed] = useState(false)
  const [restoreBusyKey, setRestoreBusyKey] = useState('')
  const [restoreError, setRestoreError] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [presetSetup, setPresetSetup] = useState(null)
  const [sourcePicker, setSourcePicker] = useState(null)
  const [setupQueue, setSetupQueue] = useState(null)
  const setupQueueRef = useRef(null)
  const presetPanelRef = useRef(null)
  const [activePanel, setActivePanel] = useState('scenes')
  const [selectedSourceId, setSelectedSourceId] = useState(null)
  const [audioStream, setAudioStream] = useState(null)
  const [tourOpen, setTourOpen] = useState(false)
  const [tourMode, setTourMode] = useState('full')
  const [tourAddMenuOpen, setTourAddMenuOpen] = useState(false)
  const [history] = useState(createStudioHistory)
  const [historyNotice, setHistoryNotice] = useState('')
  const blobUrlsRef = useRef(new Set())
  const scenesRef = useRef(scenes)
  const selectedSceneIdRef = useRef(selectedSceneId)
  selectedSceneIdRef.current = selectedSceneId
  const canvasRef = useRef(canvas)

  useEffect(() => {
    try {
      localStorage.setItem('broadcast.studioMode', studioMode ? '1' : '0')
    } catch (e) {}
  }, [studioMode])

  useEffect(() => {
    try {
      localStorage.setItem('broadcast.transitionType', transitionType)
    } catch (e) {}
  }, [transitionType])

  useEffect(() => {
    try {
      localStorage.setItem('broadcast.transitionDuration', String(transitionDuration))
    } catch (e) {}
  }, [transitionDuration])

  const clearTransition = () => {
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current)
      transitionTimerRef.current = null
    }
    transitionRef.current = null
    setTransition(null)
  }

  useEffect(
    () => () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current)
    },
    [],
  )

  useEffect(() => {
    if (!studioMode) {
      programSceneIdRef.current = selectedSceneId
      setProgramSceneId(selectedSceneId)
      clearTransition()
    }
  }, [studioMode, selectedSceneId])

  const toggleStudioMode = () => {
    const next = !studioMode
    if (next) {
      const liveId = selectedSceneIdRef.current
      programSceneIdRef.current = liveId
      setProgramSceneId(liveId)
      const liveScene = scenesRef.current.find((scene) => scene.id === liveId) || null
      const snap = cloneSceneForProgram(liveScene)
      programSnapshotRef.current = snap
      setProgramSnapshot(snap)
    } else {
      const liveId = programSceneIdRef.current
      if (liveId != null) {
        selectedSceneIdRef.current = liveId
        setSelectedSceneId(liveId)
      }
      programSnapshotRef.current = null
      setProgramSnapshot(null)
    }
    setStudioPanelOpen(false)
    clearTransition()
    setStudioMode(next)
  }

  const startTransition = () => {
    if (!studioMode) return
    const toId = selectedSceneIdRef.current
    const fromId = programSceneIdRef.current
    if (toId == null || fromId == null) return
    if (transitionRef.current) return
    const previewScene = scenesRef.current.find((scene) => scene.id === toId)
    if (!previewScene) return
    const nextSnapshot = cloneSceneForProgram(previewScene)
    const previousSnapshot =
      programSnapshotRef.current ||
      cloneSceneForProgram(scenesRef.current.find((scene) => scene.id === fromId))
    const type = transitionType
    const duration = type === 'cut' ? 0 : Math.max(0, Number(transitionDuration) || 0)
    if (type === 'cut' || duration <= 0) {
      programSceneIdRef.current = toId
      setProgramSceneId(toId)
      programSnapshotRef.current = nextSnapshot
      setProgramSnapshot(nextSnapshot)
      return
    }
    const next = {
      fromScene: previousSnapshot,
      toScene: nextSnapshot,
      type,
      duration,
      startedAt: performance.now(),
    }
    transitionRef.current = next
    setTransition(next)
    programSceneIdRef.current = toId
    setProgramSceneId(toId)
    programSnapshotRef.current = nextSnapshot
    setProgramSnapshot(nextSnapshot)
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current)
    transitionTimerRef.current = setTimeout(() => {
      transitionTimerRef.current = null
      transitionRef.current = null
      setTransition(null)
    }, duration + 80)
  }

  const getTransition = () => {
    const t = transitionRef.current
    if (!t) return null
    const progress = Math.min(1, Math.max(0, (performance.now() - t.startedAt) / t.duration))
    if (progress >= 1) return null
    if (!t.fromScene || !t.toScene) return null
    return { fromScene: t.fromScene, toScene: t.toScene, type: t.type, progress }
  }

  const snapshot = () => ({
    scenes: scenesRef.current,
    canvas: canvasRef.current,
    selectedSceneId: selectedSceneIdRef.current,
  })

  useEffect(() => () => {
    scenesRef.current.forEach((scene) => scene.sources.forEach(releaseSource))
    for (const url of blobUrlsRef.current) URL.revokeObjectURL(url)
    blobUrlsRef.current.clear()
  }, [])

  const recordHistory = (group) => {
    if (!history.record(snapshot(), group)) return
    const retained = new Set()
    for (const { scenes: layout } of [snapshot(), ...history.snapshots()]) {
      for (const scene of layout) {
        for (const { url } of scene.sources) {
          if (blobUrlsRef.current.has(url)) retained.add(url)
        }
      }
    }
    for (const url of blobUrlsRef.current) {
      if (retained.has(url)) continue
      URL.revokeObjectURL(url)
      blobUrlsRef.current.delete(url)
    }
  }

  const commitScenes = (next, { group, record = true } = {}) => {
    if (next.length === scenesRef.current.length &&
        next.every((scene, index) => scene === scenesRef.current[index])) return
    if (record) recordHistory(group)
    for (const scene of next) {
      for (const { url } of scene.sources) {
        if (url?.startsWith?.('blob:')) blobUrlsRef.current.add(url)
      }
    }
    scenesRef.current = next
    setScenes(next)
  }

  const commitCanvas = (next) => {
    const current = canvasRef.current
    if (next.width === current.width && next.height === current.height && next.bg === current.bg) return
    recordHistory()
    canvasRef.current = next
    setCanvas(next)
  }

  const stepHistory = (direction) => {
    const previous = snapshot()
    const target = history.step(direction, previous)
    if (!target) return
    const currentSources = new Map(previous.scenes.flatMap((scene) => scene.sources.map((source) => [source.id, source])))
    const restored = restoreSceneLayout(target.scenes, previous.scenes)
    const restoredSources = new Map(restored.flatMap((scene) => scene.sources.map((source) => [source.id, source])))
    for (const source of currentSources.values()) {
      const next = restoredSources.get(source.id)
      if (!next || next.captureRevision !== source.captureRevision) releaseSource(source)
    }
    const reconnect = collectRestoreItems(restored)
    const previouslyMissing = new Set(collectRestoreItems(previous.scenes).map((item) => item.key))
    if (reconnect.some((item) => !previouslyMissing.has(item.key))) {
      setRestoreDismissed(false)
      setRestoreError('')
    }
    setRestoreItems(reconnect)
    const needsRestart = target.scenes.some((scene) => scene.sources.some((source) =>
      (source.peerSession || source.aiVtuberController || source.guestVoiceController) &&
      !restoredSources.get(source.id)?.stream,
    ))
    setHistoryNotice(needsRestart ? 'Restart the restored guest or AI VTuber session to use its live feed.' : '')
    commitScenes(restored, { record: false })
    canvasRef.current = target.canvas
    setCanvas(target.canvas)
    const nextSelected = target.selectedSceneId === null || restored.some((scene) => scene.id === target.selectedSceneId)
      ? target.selectedSceneId
      : restored[0]?.id ?? null
    selectedSceneIdRef.current = nextSelected
    setSelectedSceneId(nextSelected)
    const selected = restored.find((scene) => scene.id === nextSelected)
    setSelectedSourceId((id) => selected?.sources.some((source) => source.id === id) ? id : null)
  }

  const stepHistoryRef = useRef(stepHistory)
  stepHistoryRef.current = stepHistory
  useEffect(() => {
    const onKeyDown = (event) => {
      const direction = studioHistoryShortcut(event)
      if (!direction || document.querySelector('[role="dialog"][aria-modal="true"]')) return
      event.preventDefault()
      if (!event.repeat) stepHistoryRef.current(direction)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  useEffect(() => {
    for (const scene of scenesRef.current) {
      if (scene.id === selectedSceneId) continue
      scene.sources.forEach((source) => source.guestVoiceController?.stop())
    }
  }, [selectedSceneId])
  useEffect(() => () => {
    for (const scene of scenesRef.current) {
      scene.sources.forEach((source) => source.guestVoiceController?.stop())
    }
  }, [])
  useEffect(() => {
    if (!session || session.guest) return
    const key = `broadcast.tourSeen.${session.email || 'user'}`
    try {
      if (localStorage.getItem(key) === '1') return
    } catch (e) {}
    setTourMode('full')
    const t = setTimeout(() => setTourOpen(true), 800)
    return () => clearTimeout(t)
  }, [session])

  const openChatTour = () => {
    if (!session || session.guest) return
    const key = `broadcast.chatTourSeen.${session.email || 'user'}`
    try {
      if (localStorage.getItem(key) === '1') return
    } catch (e) {}
    window.dispatchEvent(new CustomEvent('broadcast:chat-tour'))
    setTourAddMenuOpen(false)
    setTourMode('chat')
    setTourOpen(true)
  }

  useEffect(() => {
    if (!streaming || panelsHidden || !pendingChatTourRef.current) return undefined
    pendingChatTourRef.current = false
    const timer = setTimeout(() => openChatTour(), 200)
    return () => clearTimeout(timer)
  }, [streaming, panelsHidden])

  useEffect(() => {
    setSelectedSourceId(null)
  }, [selectedSceneId])

  const addScene = () => {
    const id = nextSceneId.current
    nextSceneId.current += 1
    commitScenes([...scenesRef.current, { id, name: `Scene ${id}`, sources: [] }])
    selectedSceneIdRef.current = id
    setSelectedSceneId(id)
  }

  const renameScene = (id, name) => {
    commitScenes(scenesRef.current.map((scene) =>
      scene.id === id && scene.name !== name ? { ...scene, name } : scene,
    ))
  }

  const deleteScene = (id) => {
    const target = scenesRef.current.find((scene) => scene.id === id)
    if (!target) return
    const remaining = scenesRef.current.filter((scene) => scene.id !== id)
    commitScenes(remaining)
    target.sources.forEach(releaseSource)
    if (selectedSceneIdRef.current === id) {
      selectedSceneIdRef.current = null
      setSelectedSceneId(null)
    }
    if (programSceneIdRef.current === id) {
      const fallback =
        remaining.find((scene) => scene.id === selectedSceneIdRef.current) || remaining[0] || null
      programSceneIdRef.current = fallback?.id ?? null
      setProgramSceneId(fallback?.id ?? null)
      const snap = cloneSceneForProgram(fallback)
      programSnapshotRef.current = snap
      setProgramSnapshot(snap)
      clearTransition()
    }
  }

  const applyPreset = (sources, name) => {
    const id = nextSceneId.current
    nextSceneId.current += 1
    const newSources = (sources || []).map((s) => {
      const sid = nextSourceId.current
      nextSourceId.current += 1
      return {
        ...s,
        id: sid,
        visible: s.visible !== false,
        locked: s.locked === true,
        transform: { ...DEFAULT_TRANSFORM, ...(s.transform || {}) },
      }
    })
    const nextScenes = [...scenesRef.current, { id, name: name || `Scene ${id}`, sources: newSources }]
    commitScenes(nextScenes)
    setSelectedSceneId(id)
    selectedSceneIdRef.current = id
    return id
  }


  const updateSources = (sceneId, updater, options) => {
    const nextScenes = scenesRef.current.map((scene) => {
      if (scene.id !== sceneId) return scene
      const next = updater(scene.sources)
      if (next.length === scene.sources.length &&
          next.every((source, index) => source === scene.sources[index])) return scene
      return { ...scene, sources: next }
    })
    commitScenes(nextScenes, options)
  }

  const addSource = (sceneId, source) => {
    if (!scenesRef.current.some((scene) => scene.id === sceneId)) return null
    const id = nextSourceId.current
    nextSourceId.current += 1
    const c = canvasRef.current || DEFAULT_CANVAS
    const raw = { ...DEFAULT_TRANSFORM, ...(source.transform || {}) }
    const srcTransform = source.transform || {}
    const hasX = srcTransform.x !== undefined && srcTransform.x !== null
    const hasY = srcTransform.y !== undefined && srcTransform.y !== null
    let x = raw.x
    let y = raw.y
    if (!hasX) x = Math.round((c.width - raw.width) / 2)
    if (source.type === 'captions' && !hasY) {
      y = Math.round(c.height - raw.height - Math.max(24, c.height * 0.06))
    } else if (!hasY) {
      y = Math.round((c.height - raw.height) / 2)
    }
    const transform = { ...raw, x: Math.round(x), y: Math.round(y) }
    updateSources(sceneId, (list) => [
      { ...source, id, visible: source.visible !== false, locked: source.locked === true, transform },
      ...list,
    ])
    return id
  }

  const startAiVtuberSource = ({ controller, avatar }) => {
    const targetSceneId = selectedSceneIdRef.current
    if (targetSceneId == null) throw new Error('Select a scene before starting the AI VTuber.')
    const width = Math.min(480, (canvasRef.current || DEFAULT_CANVAS).width * 0.48)
    const height = Math.min(640, (canvasRef.current || DEFAULT_CANVAS).height * 0.8)
    const id = addSource(targetSceneId, {
      type: 'avatar',
      name: `AI VTuber — ${avatar.name}`,
      avatarId: avatar.id,
      avatarUrl: avatar.url,
      avatarFallbackUrl: avatar.fallbackUrl,
      avatarView: { ...DEFAULT_AVATAR_VIEW },
      avatarMotion: { ...DEFAULT_AVATAR_MOTION, enabled: false },
      stream: controller.stream,
      aiVtuber: true,
      aiVtuberController: controller,
      speaking: false,
      muted: false,
      volume: 1,
      transform: { width, height },
    })
    if (id == null) throw new Error('Could not add the AI VTuber to the selected scene.')
    controller.setOnSpeaking?.((speaking) => {
      updateSource(targetSceneId, id, { speaking }, { record: false })
    })
    return id
  }

  const attachGuestVoice = (sceneId, sourceId, controller, sourceSettings) => {
    const scene = scenesRef.current.find((candidate) => candidate.id === sceneId)
    if (!scene || selectedSceneIdRef.current !== sceneId) return null
    if (scene.sources.some((source) => source.guestVoiceController)) return null
    const controllerVoice = controller.getVoice?.()
    let id = sourceId
    if (sourceId == null) {
      id = addSource(sceneId, {
        ...sourceSettings,
        ...(controllerVoice ? { guestVoiceConfig: controllerVoice } : {}),
        stream: controller.stream,
        guestVoiceController: controller,
      })
    } else {
      if (!scene.sources.some((source) => source.id === id && source.guestVoice)) return null
      updateSource(sceneId, id, {
        ...(controllerVoice ? { guestVoiceConfig: controllerVoice } : {}),
        stream: controller.stream,
        guestVoiceController: controller,
        guestVoiceError: '',
      }, { record: false })
    }
    controller.setOnSpeaking((speaking) => updateSource(sceneId, id, { speaking }, { record: false }))
    return id
  }

  const endGuestVoice = (sceneId, sourceId, controller, message) => {
    const source = scenesRef.current.find((scene) => scene.id === sceneId)?.sources.find((item) => item.id === sourceId)
    if (source?.guestVoiceController !== controller) return
    updateSource(sceneId, sourceId, {
      stream: null,
      guestVoiceController: null,
      guestVoiceError: message || '',
      speaking: false,
    }, { record: false })
  }

  const stopAiVtuberSource = (sourceId) => {
    const targetScene = scenesRef.current.find((scene) =>
      scene.sources.some((source) => source.id === sourceId),
    )
    if (targetScene) removeSource(targetScene.id, sourceId)
  }

  const updateSource = (sceneId, sourceId, patch, options) => {
    if (patch?.guestVoiceConfig) {
      const target = scenesRef.current
        ?.find((scene) => scene.id === sceneId)
        ?.sources.find((source) => source.id === sourceId)
      target?.guestVoiceController?.setVoice?.(patch.guestVoiceConfig)
    }
    updateSources(sceneId, (list) => list.map((source) => {
      if (source.id !== sourceId) return source
      const next = { ...source, ...patch }
      if (patch.transform) {
        next.transform = { ...source.transform, ...patch.transform }
      }
      if (options?.record !== false &&
          (next.stream !== source.stream || next.captureAudio !== source.captureAudio || next.removeBg !== source.removeBg)) {
        next.captureRevision = {}
      }
      const changed = Object.keys(next).some((key) => {
        const value = next[key]
        if (value === source[key]) return false
        if (['transform', 'style', 'avatarView', 'avatarMotion', 'guestVoiceConfig'].includes(key)) {
          return JSON.stringify(value) !== JSON.stringify(source[key])
        }
        return true
      })
      return changed ? next : source
    }), options)
  }

  const updateProgramSource = (sceneId, sourceId, patch) => {
    setProgramSnapshot((prev) => {
      if (!prev || prev.id !== sceneId) return prev
      return {
        ...prev,
        sources: prev.sources.map((source) => {
          if (source.id !== sourceId) return source
          const next = { ...source, ...patch }
          if (patch.transform) next.transform = { ...source.transform, ...patch.transform }
          return next
        }),
      }
    })
    // Keep the editable scene in sync for live captions when Preview and
    // Program show the same scene.
    if (selectedSceneIdRef.current === sceneId) {
      updateSource(sceneId, sourceId, patch, { record: false })
    }
  }

  const removeSource = (sceneId, sourceId) => {
    const scene = scenesRef.current.find((s) => s.id === sceneId)
    const target = scene?.sources.find((x) => x.id === sourceId)
    updateSources(sceneId, (list) => list.filter((x) => x.id !== sourceId))
    if (target) releaseSource(target)
    if (selectedSourceId === sourceId) setSelectedSourceId(null)
  }

  const addAssetSource = (asset) => {
    if (!asset?.url) return { ok: false, error: 'Asset URL is missing.' }
    const sceneId = selectedSceneIdRef.current
    if (sceneId == null) return { ok: false, error: 'No scene is selected.' }
    const c = canvasRef.current || DEFAULT_CANVAS
    const cw = c.width || 1920
    const ch = c.height || 1080
    const natural =
      Number(asset.naturalWidth) > 0 && Number(asset.naturalHeight) > 0
        ? { width: Number(asset.naturalWidth), height: Number(asset.naturalHeight) }
        : null
    let transform = asset.transform ? { ...asset.transform } : null
    if (transform && natural) {
      const boxW = Math.max(10, Number(transform.width) || natural.width)
      const boxH = Math.max(10, Number(transform.height) || natural.height)
      const fitted = containMediaSize(natural.width, natural.height, boxW, boxH)
      if (fitted) {
        const x = Number(transform.x) || 0
        const y = Number(transform.y) || 0
        transform = {
          ...transform,
          x: Math.round(x + (boxW - fitted.width) / 2),
          y: Math.round(y + (boxH - fitted.height) / 2),
          width: fitted.width,
          height: fitted.height,
        }
      }
    }
    if (!transform) {
      const iw = natural?.width || cw
      const ih = natural?.height || ch
      const scale = Math.min(1, cw / iw, ch / ih)
      const width = Math.round(iw * scale)
      const height = Math.round(ih * scale)
      transform = {
        x: Math.round((cw - width) / 2),
        y: Math.round((ch - height) / 2),
        width,
        height,
      }
    }
    const id = addSource(sceneId, {
      type: 'image',
      name: asset.name || 'Asset',
      url: asset.url,
      ...(natural ? { naturalWidth: natural.width, naturalHeight: natural.height } : {}),
      ...(asset.group ? { assetGroup: asset.group } : {}),
      transform,
    })
    if (id != null) {
      setSelectedSourceId(id)
      setActivePanel('sources')
    }
    return {
      ok: true,
      id,
      ...(natural ? { naturalWidth: natural.width, naturalHeight: natural.height } : {}),
      x: transform.x,
      y: transform.y,
      width: transform.width,
      height: transform.height,
      message: `Added image "${asset.name || 'Asset'}" (id ${id}) to the selected scene at x=${transform.x}, y=${transform.y}, ${transform.width}x${transform.height}.`,
    }
  }

  const finishSetupQueue = (added) => {
    const q = setupQueueRef.current
    setupQueueRef.current = null
    setSetupQueue(null)
    q?.resolve?.(added)
  }

  const advanceSetupQueue = (source, controller) => {
    const q = setupQueueRef.current
    if (!q) return null
    let added = q.added
    let addedId = null
    if (source) {
      const id =
        source.guestVoice && controller
          ? attachGuestVoice(q.sceneId, null, controller, source)
          : addSource(q.sceneId, source)
      if (id == null) return null
      addedId = id
      setSelectedSourceId(id)
      setActivePanel('sources')
      added = [...added, { id, type: source.type, name: source.name }]
    }
    if (source && q.types.length > 1) {
      const next = { ...q, types: q.types.slice(1), added }
      setupQueueRef.current = next
      setSetupQueue(next)
      return addedId
    }
    finishSetupQueue(added)
    return addedId
  }

  const confirmSourcePicker = (types) => {
    const picker = sourcePicker
    if (!picker) return
    setSourcePicker(null)
    if (!types?.length) {
      picker.resolve({ ok: true, added: [], message: 'No sources were ticked, so nothing was added.' })
      return
    }
    const q = {
      types: [...types],
      added: [],
      sceneId: picker.sceneId,
      resolve: (added) => {
        const list = added.map((a) => `${a.type} "${a.name}" (id ${a.id})`).join(', ')
        picker.resolve(
          added.length
            ? {
                ok: true,
                added,
                message: `Connected and added ${added.length} source(s) to the scene: ${list}.`,
              }
            : { ok: true, added: [], message: 'The user closed the setup dialog. No sources were added.' },
        )
      },
    }
    setupQueueRef.current = q
    setSetupQueue(q)
  }

  const aiPickSources = (args = {}) => {
    const sceneId = selectedSceneIdRef.current
    if (sceneId == null) return Promise.resolve({ ok: false, error: 'No scene is selected.' })
    const validTypes = new Set(SOURCE_PICKER_OPTIONS.map((o) => o.type))
    const initial = Array.isArray(args?.types)
      ? [...new Set(args.types.map((t) => String(t || '').toLowerCase()).filter((t) => validTypes.has(t)))]
      : []
    return new Promise((resolve) => {
      setSourcePicker({ initial, sceneId, resolve })
    })
  }

  const numOr = (v, fallback) =>
    v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? fallback : Number(v)

  const aiGetState = () => {
    const sceneId = selectedSceneIdRef.current
    const allScenes = scenesRef.current || []
    const scene = allScenes.find((s) => s.id === sceneId) || null
    const c = canvasRef.current || DEFAULT_CANVAS
    return {
      ok: true,
      scene: scene ? { id: scene.id, name: scene.name } : null,
      scenes: allScenes.map((s) => ({
        id: s.id,
        name: s.name,
        sourceCount: s.sources.length,
        selected: s.id === sceneId,
      })),
      canvas: { width: c.width, height: c.height, bg: c.bg || '#000000' },
      sources: scene
        ? scene.sources.map((s, index) => {
            const style = { ...DEFAULT_TEXT_STYLE, ...(s.style || {}) }
            const natural = sourceNaturalSize(s)
            return {
              id: s.id,
              layer: index + 1,
              layerCount: scene.sources.length,
              type: s.type,
              name: s.name,
              ...(natural
                ? {
                    naturalWidth: natural.width,
                    naturalHeight: natural.height,
                    aspect: Number((natural.width / natural.height).toFixed(3)),
                  }
                : {}),
              ...(s.assetGroup ? { assetGroup: s.assetGroup } : {}),
              ...(s.url && !String(s.url).startsWith('data:')
                ? { url: String(s.url).slice(0, 500) }
                : {}),
              ...(s.type === 'text' || s.type === 'captions'
                ? {
                    text: s.text || '',
                    style: {
                      fontFamily: style.fontFamily,
                      fontSize: style.fontSize,
                      fontWeight: style.fontWeight,
                      fontStyle: style.fontStyle,
                      color: style.color,
                      textAlign: style.textAlign,
                    },
                  }
                : {}),
              ...(s.type === 'chat' ? { theme: s.theme || 'dark' } : {}),
              ...(s.type === 'avatar'
                ? {
                    avatarView: normalizeAvatarView(s.avatarView),
                    bodyTracking: normalizeAvatarMotion(s.avatarMotion).enabled,
                    ...(s.guestVoice
                      ? { guestVoice: true, guestVoiceConfig: normalizeGuestVoice(s.guestVoiceConfig) }
                      : {}),
                  }
                : {}),
              x: Math.round(s.transform?.x ?? 0),
              y: Math.round(s.transform?.y ?? 0),
              width: Math.round(s.transform?.width ?? 0),
              height: Math.round(s.transform?.height ?? 0),
              rotation: s.transform?.rotation ?? 0,
              opacity: s.transform?.opacity ?? 100,
              flipH: s.transform?.flipH === true,
              flipV: s.transform?.flipV === true,
              visible: s.visible !== false,
              locked: s.locked === true,
            }
          })
        : [],
    }
  }

  const aiListScenes = () => {
    const sceneId = selectedSceneIdRef.current
    const allScenes = scenesRef.current || []
    return {
      ok: true,
      selectedSceneId: sceneId,
      scenes: allScenes.map((s) => ({
        id: s.id,
        name: s.name,
        sourceCount: s.sources.length,
        selected: s.id === sceneId,
      })),
    }
  }

  const aiAddScene = (args = {}) => {
    const id = nextSceneId.current
    nextSceneId.current += 1
    const name = String(args.name || '').trim() || `Scene ${id}`
    const nextScenes = [...(scenesRef.current || []), { id, name, sources: [] }]
    commitScenes(nextScenes)
    setSelectedSceneId(id)
    selectedSceneIdRef.current = id
    setSelectedSourceId(null)
    setActivePanel('scenes')
    return {
      ok: true,
      id,
      message: `Created scene "${name}" (id ${id}) and selected it.`,
    }
  }

  const findSceneByArgs = (args = {}) => {
    const allScenes = scenesRef.current || []
    const rawId = args.id !== undefined && args.id !== null && args.id !== '' ? Number(args.id) : null
    if (rawId !== null && Number.isFinite(rawId)) {
      const byId = allScenes.find((s) => s.id === rawId)
      if (byId) return byId
    }
    const name = String(args.name || '').trim().toLowerCase()
    if (name) {
      return (
        allScenes.find((s) => s.name.trim().toLowerCase() === name) ||
        allScenes.find((s) => s.name.trim().toLowerCase().includes(name)) ||
        null
      )
    }
    return null
  }

  const aiSelectScene = (args = {}) => {
    const target = findSceneByArgs(args)
    if (!target) {
      const list = (scenesRef.current || []).map((s) => `${s.name} (id ${s.id})`).join(', ')
      return { ok: false, error: `Scene not found. Available scenes: ${list}.` }
    }
    setSelectedSceneId(target.id)
    selectedSceneIdRef.current = target.id
    setSelectedSourceId(null)
    setActivePanel('scenes')
    return {
      ok: true,
      id: target.id,
      message: `Selected scene "${target.name}" (id ${target.id}, ${target.sources.length} sources).`,
    }
  }

  const aiRenameScene = (args = {}) => {
    const allScenes = scenesRef.current || []
    const rawId = args.id !== undefined && args.id !== null && args.id !== '' ? Number(args.id) : null
    const target =
      rawId !== null && Number.isFinite(rawId)
        ? allScenes.find((s) => s.id === rawId)
        : allScenes.find((s) => s.id === selectedSceneIdRef.current)
    if (!target) return { ok: false, error: 'Scene not found. Call list_scenes for valid scene ids.' }
    const name = String(args.name || args.newName || '').trim()
    if (!name) return { ok: false, error: 'Provide a new scene name.' }
    renameScene(target.id, name)
    return {
      ok: true,
      id: target.id,
      message: `Renamed scene "${target.name}" to "${name}" (id ${target.id}).`,
    }
  }

  const aiDeleteScene = (args = {}) => {
    const allScenes = scenesRef.current || []
    if (allScenes.length <= 1) {
      return { ok: false, error: 'Cannot delete the only remaining scene.' }
    }
    const rawId = args.id !== undefined && args.id !== null && args.id !== '' ? Number(args.id) : null
    const target =
      rawId !== null && Number.isFinite(rawId)
        ? allScenes.find((s) => s.id === rawId)
        : allScenes.find((s) => s.id === selectedSceneIdRef.current)
    if (!target) return { ok: false, error: 'Scene not found. Call list_scenes for valid scene ids.' }
    const nextScenes = allScenes.filter((s) => s.id !== target.id)
    commitScenes(nextScenes)
    target.sources.forEach(releaseSource)
    let nextSelected = selectedSceneIdRef.current
    if (nextSelected === target.id) {
      nextSelected = nextScenes[0]?.id ?? null
      setSelectedSceneId(nextSelected)
      selectedSceneIdRef.current = nextSelected
      setSelectedSourceId(null)
    }
    const selected = nextScenes.find((s) => s.id === nextSelected)
    return {
      ok: true,
      message: `Deleted scene "${target.name}" (id ${target.id}). Selected scene is now "${
        selected?.name || 'none'
      }".`,
    }
  }

  const aiUpdateCanvas = (args = {}) => {
    const cur = canvasRef.current || DEFAULT_CANVAS
    const next = { ...cur }
    const hasW = args.width !== undefined && args.width !== null && args.width !== ''
    const hasH = args.height !== undefined && args.height !== null && args.height !== ''
    if (hasW) {
      const w = Number(args.width)
      if (!Number.isFinite(w) || w < 100 || w > 7680) {
        return { ok: false, error: 'Canvas width must be a number between 100 and 7680.' }
      }
      next.width = Math.round(w)
    }
    if (hasH) {
      const h = Number(args.height)
      if (!Number.isFinite(h) || h < 100 || h > 7680) {
        return { ok: false, error: 'Canvas height must be a number between 100 and 7680.' }
      }
      next.height = Math.round(h)
    }
    if (typeof args.bg === 'string' && args.bg.trim()) next.bg = args.bg.trim()
    if (!hasW && !hasH && next.bg === cur.bg) {
      return { ok: false, error: 'Provide width, height, or bg to update the canvas.' }
    }
    commitCanvas(next)
    return {
      ok: true,
      message: `Canvas is now ${next.width}x${next.height} with background ${next.bg}.`,
    }
  }

  const aiAddSource = async (args = {}) => {
    const sceneId = selectedSceneIdRef.current
    const scene = scenesRef.current.find((s) => s.id === sceneId)
    if (!scene) return { ok: false, error: 'No scene is selected.' }
    const c = canvasRef.current || DEFAULT_CANVAS
    const cw = c.width || 1920
    const ch = c.height || 1080
    const type = String(args.type || '').toLowerCase()
    if (!['text', 'image', 'video', 'audio', 'browser', 'chat', 'avatar'].includes(type)) {
      return {
        ok: false,
        error: 'Supported source types: text, image, video, audio, browser, chat, avatar.',
      }
    }
    let preset = null
    if (type === 'avatar') {
      preset = findAvatarPreset(args.avatar ?? args.preset ?? args.vroidPreset)
      if (!preset && !String(args.url || '').trim()) {
        preset = findAvatarPreset(args.name)
      }
      if (!preset && !String(args.url || '').trim()) {
        return {
          ok: false,
          error:
            'Unknown avatar preset. Use avatar "A", "B", or "C" (VRoidPreset A-C), or pass a full VRM url.',
        }
      }
    }
    if (type !== 'text' && type !== 'avatar' && !String(args.url || '').trim()) {
      return { ok: false, error: 'The url field is required for this source type.' }
    }
    const source = {
      type,
      name: String(args.name || '').trim() || type.charAt(0).toUpperCase() + type.slice(1),
    }
    if (type === 'text') {
      source.text = String(args.text ?? 'Text')
      source.style = applyAiTextStyle(DEFAULT_TEXT_STYLE, args)
      source.autoSize = !(numOr(args.width, 0) && numOr(args.height, 0))
    } else if (type === 'avatar') {
      const url = String(args.url || '').trim() || preset?.url || ''
      const usingPreset = Boolean(preset && url === preset.url)
      source.name = String(args.name || '').trim() || preset?.name || 'VTuber avatar'
      source.avatarId = usingPreset ? preset.id : 'custom'
      source.avatarUrl = url
      if (usingPreset) source.avatarFallbackUrl = preset.fallbackUrl
      const viewArgs = args.avatarView && typeof args.avatarView === 'object' ? args.avatarView : {}
      source.avatarView = normalizeAvatarView({
        framing: viewArgs.framing ?? args.framing ?? args.avatarFraming,
        zoom: viewArgs.zoom ?? args.zoom,
        offsetX: viewArgs.offsetX ?? args.offsetX,
        offsetY: viewArgs.offsetY ?? args.offsetY,
        turn: viewArgs.turn ?? args.turn,
      })
      const motionArgs =
        args.avatarMotion && typeof args.avatarMotion === 'object' ? args.avatarMotion : {}
      source.avatarMotion = normalizeAvatarMotion({
        enabled: motionArgs.enabled ?? args.bodyTracking ?? args.bodyMotion ?? args.motion ?? false,
        deviceId: motionArgs.deviceId ?? args.motionDeviceId ?? '',
      })
    } else {
      source.url = String(args.url).trim()
    }
    if (type === 'chat') {
      source.theme = String(args.theme || 'dark')
      source.url = applyChatTheme(source.url, source.theme)
    }
    if (type === 'video' || type === 'audio') {
      source.loop = true
      source.muted = false
      source.controls = false
      source.autoplay = true
      source.volume = 1
    }
    let natural = null
    if (type === 'image' || type === 'video') {
      const probed = await readDroppedMediaSize(type, source.url)
      if (probed?.width > 0 && probed?.height > 0) {
        natural = { width: Math.round(probed.width), height: Math.round(probed.height) }
        source.naturalWidth = natural.width
        source.naturalHeight = natural.height
      }
    }
    const boxWidth = numOr(args.width, 0)
    const boxHeight = numOr(args.height, 0)
    let width = boxWidth
    let height = boxHeight
    if (type === 'text') {
      const size = measureTextSize(source.text, source.style)
      if (!width) width = size.width
      if (!height) height = size.height
    } else if (type === 'avatar') {
      if (!width && !height) {
        width = 480
        height = 640
      } else if (!width) {
        width = Math.round((height * 3) / 4)
      } else if (!height) {
        height = Math.round((width * 4) / 3)
      }
    } else if (natural) {
      if (width && height) {
        // Both given: treat them as a box and fit inside without stretching.
        const fitted = containMediaSize(natural.width, natural.height, width, height)
        if (fitted) {
          width = fitted.width
          height = fitted.height
        }
      } else if (width) {
        height = Math.max(10, Math.round((width * natural.height) / natural.width))
      } else if (height) {
        width = Math.max(10, Math.round((height * natural.width) / natural.height))
      } else {
        const maxW = cw * 0.4
        const maxH = ch * 0.6
        const fit = Math.min(1, maxW / natural.width, maxH / natural.height)
        width = Math.max(10, Math.round(natural.width * fit))
        height = Math.max(10, Math.round(natural.height * fit))
      }
    } else {
      if (!width) width = Math.round(cw * 0.4)
      if (!height) height = Math.round((width * 9) / 16)
    }
    width = Math.max(10, Math.round(width))
    height = Math.max(10, Math.round(height))
    const boxW = boxWidth || width
    const boxH = boxHeight || height
    const boxX = numOr(args.x, (cw - boxW) / 2)
    const boxY = numOr(args.y, (ch - boxH) / 2)
    const centeredInBox = Boolean(boxWidth && boxHeight)
    const x = Math.round(boxX + (centeredInBox ? (boxWidth - width) / 2 : 0))
    const y = Math.round(boxY + (centeredInBox ? (boxHeight - height) / 2 : 0))
    const transform = {
      x,
      y,
      width,
      height,
      rotation: numOr(args.rotation, 0),
      opacity: Math.min(100, Math.max(0, numOr(args.opacity, 100))),
    }
    const id = addSource(sceneId, { ...source, transform })
    setSelectedSourceId(id)
    setActivePanel('sources')
    return {
      ok: true,
      id,
      ...(natural ? { naturalWidth: natural.width, naturalHeight: natural.height } : {}),
      x,
      y,
      width,
      height,
      message: `Added ${type} source "${source.name}" (id ${id}) at x=${x}, y=${y}, ${width}x${height}${
        natural ? ` (natural ${natural.width}x${natural.height}, aspect preserved)` : ''
      } in scene "${scene.name}".`,
    }
  }

  const aiUpdateSource = (args = {}) => {
    const sceneId = selectedSceneIdRef.current
    const scene = scenesRef.current.find((s) => s.id === sceneId)
    const id = Number(args.id)
    const target = scene?.sources.find((s) => s.id === id)
    if (!scene || !target) {
      return {
        ok: false,
        error: `Source id ${args.id} was not found in the selected scene. Call get_state for valid ids.`,
      }
    }
    const cur = { ...DEFAULT_TRANSFORM, ...(target.transform || {}) }
    const numGiven = (v) => v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v))
    const hasW = numGiven(args.width)
    const hasH = numGiven(args.height)
    // Images, videos and assets keep their natural aspect ratio. If only one
    // dimension is given, derive the other; if both are given, contain-fit in
    // that box and center, so the artwork is never squashed or stretched.
    const isMedia = target.type === 'image' || target.type === 'video'
    const natural =
      (isMedia && sourceNaturalSize(target)) ||
      (isMedia && cur.width > 0 && cur.height > 0
        ? { width: cur.width, height: cur.height }
        : null)
    let tWidth = Math.max(10, Math.round(numOr(args.width, cur.width)))
    let tHeight = Math.max(10, Math.round(numOr(args.height, cur.height)))
    let offsetX = 0
    let offsetY = 0
    if (natural && hasW && hasH) {
      const reqW = Math.max(10, Number(args.width))
      const reqH = Math.max(10, Number(args.height))
      const fitted = containMediaSize(natural.width, natural.height, reqW, reqH)
      if (fitted) {
        tWidth = fitted.width
        tHeight = fitted.height
        offsetX = (reqW - tWidth) / 2
        offsetY = (reqH - tHeight) / 2
      }
    } else if (natural && hasW) {
      tWidth = Math.max(10, Math.round(Number(args.width)))
      tHeight = Math.max(10, Math.round((tWidth * natural.height) / natural.width))
    } else if (natural && hasH) {
      tHeight = Math.max(10, Math.round(Number(args.height)))
      tWidth = Math.max(10, Math.round((tHeight * natural.width) / natural.height))
    }
    const t = {
      x: Math.round(numOr(args.x, cur.x) + offsetX),
      y: Math.round(numOr(args.y, cur.y) + offsetY),
      width: tWidth,
      height: tHeight,
      rotation: numOr(args.rotation, cur.rotation),
      opacity: Math.min(100, Math.max(0, numOr(args.opacity, cur.opacity))),
      flipH: args.flipH !== undefined ? Boolean(args.flipH) : Boolean(cur.flipH),
      flipV: args.flipV !== undefined ? Boolean(args.flipV) : Boolean(cur.flipV),
    }
    const patch = { transform: t }
    if (target.type === 'text' && (args.width !== undefined || args.height !== undefined)) {
      patch.autoSize = false
    }
    if (args.name !== undefined) patch.name = String(args.name)
    if (args.visible !== undefined) patch.visible = Boolean(args.visible)
    if (args.locked !== undefined) patch.locked = Boolean(args.locked)
    let styleChanged = false
    if (target.type === 'text' || target.type === 'captions') {
      const styleKeys = ['fontSize', 'color', 'fontFamily', 'bold', 'fontWeight', 'italic', 'fontStyle', 'textAlign']
      const hasStyle = styleKeys.some((k) => args[k] !== undefined)
      const curStyle = { ...DEFAULT_TEXT_STYLE, ...(target.style || {}) }
      const nextStyle = hasStyle ? applyAiTextStyle(curStyle, args) : curStyle
      if (args.text !== undefined) patch.text = String(args.text)
      if (hasStyle) {
        patch.style = nextStyle
        styleChanged = true
      }
      if (
        target.type === 'text' &&
        (args.text !== undefined || hasStyle) &&
        args.width === undefined &&
        args.height === undefined
      ) {
        const measured = measureTextSize(
          patch.text !== undefined ? patch.text : target.text || '',
          nextStyle,
        )
        t.width = Math.max(10, Math.ceil(measured.width))
        t.height = Math.max(10, Math.ceil(measured.height))
      }
    }
    if (target.type === 'avatar') {
      const curView = normalizeAvatarView(target.avatarView)
      const viewArgs =
        args.avatarView && typeof args.avatarView === 'object' ? args.avatarView : {}
      const hasView =
        Object.keys(viewArgs).length > 0 ||
        ['framing', 'avatarFraming', 'zoom', 'offsetX', 'offsetY', 'turn'].some(
          (k) => args[k] !== undefined,
        )
      if (hasView) {
        patch.avatarView = normalizeAvatarView({
          framing: viewArgs.framing ?? args.framing ?? args.avatarFraming ?? curView.framing,
          zoom: viewArgs.zoom ?? args.zoom ?? curView.zoom,
          offsetX: viewArgs.offsetX ?? args.offsetX ?? curView.offsetX,
          offsetY: viewArgs.offsetY ?? args.offsetY ?? curView.offsetY,
          turn: viewArgs.turn ?? args.turn ?? curView.turn,
        })
      }
      const curMotion = normalizeAvatarMotion(target.avatarMotion)
      const motionArgs =
        args.avatarMotion && typeof args.avatarMotion === 'object' ? args.avatarMotion : {}
      const hasMotion =
        Object.keys(motionArgs).length > 0 ||
        ['bodyTracking', 'bodyMotion', 'motion', 'motionDeviceId'].some(
          (k) => args[k] !== undefined,
        )
      if (hasMotion) {
        patch.avatarMotion = normalizeAvatarMotion({
          enabled:
            motionArgs.enabled ?? args.bodyTracking ?? args.bodyMotion ?? args.motion ?? curMotion.enabled,
          deviceId: motionArgs.deviceId ?? args.motionDeviceId ?? curMotion.deviceId,
        })
      }
    }
    updateSource(sceneId, id, patch)
    setSelectedSourceId(id)
    setActivePanel('sources')
    return {
      ok: true,
      id,
      x: t.x,
      y: t.y,
      width: t.width,
      height: t.height,
      ...(natural ? { naturalWidth: natural.width, naturalHeight: natural.height } : {}),
      message: `Updated source "${patch.name || target.name}" (id ${id}): x=${t.x}, y=${t.y}, ${t.width}x${t.height}${
        natural && (hasW || hasH) ? ' (aspect preserved)' : ''
      }${styleChanged ? `, style updated` : ''}.`,
    }
  }

  const aiRemoveSource = (args = {}) => {
    const sceneId = selectedSceneIdRef.current
    const scene = scenesRef.current.find((s) => s.id === sceneId)
    const id = Number(args.id)
    const target = scene?.sources.find((s) => s.id === id)
    if (!scene || !target) {
      return {
        ok: false,
        error: `Source id ${args.id} was not found in the selected scene. Call get_state for valid ids.`,
      }
    }
    updateSources(sceneId, (list) => list.filter((x) => x.id !== id))
    releaseSource(target)
    setSelectedSourceId((cur) => (cur === id ? null : cur))
    return { ok: true, message: `Removed source "${target.name}" (id ${id}).` }
  }

  const aiReorderSource = (args = {}) => {
    const sceneId = selectedSceneIdRef.current
    const scene = scenesRef.current.find((s) => s.id === sceneId)
    const id = Number(args.id)
    const from = scene ? scene.sources.findIndex((s) => s.id === id) : -1
    if (!scene || from < 0) {
      return {
        ok: false,
        error: `Source id ${args.id} was not found in the selected scene. Call get_state for valid ids.`,
      }
    }
    const list = scene.sources
    const direction = String(args.direction || '').toLowerCase()
    const hasOrder =
      args.order !== undefined &&
      args.order !== null &&
      args.order !== '' &&
      Number.isFinite(Number(args.order))
    let to = from
    if (hasOrder) {
      to = Math.min(list.length - 1, Math.max(0, Math.round(Number(args.order)) - 1))
    } else if (direction === 'up') {
      to = Math.max(0, from - 1)
    } else if (direction === 'down') {
      to = Math.min(list.length - 1, from + 1)
    } else if (direction === 'top') {
      to = 0
    } else if (direction === 'bottom') {
      to = list.length - 1
    } else {
      return { ok: false, error: 'Provide direction (up, down, top, bottom) or order (1-based slot).' }
    }
    if (to !== from) {
      updateSources(sceneId, (sources) => {
        const next = [...sources]
        const [item] = next.splice(from, 1)
        next.splice(to, 0, item)
        return next
      })
    }
    const target = list[from]
    setSelectedSourceId(id)
    setActivePanel('sources')
    const where =
      to === 0 ? ' (top layer)' : to === list.length - 1 ? ' (bottom layer)' : ''
    return {
      ok: true,
      message: `Moved source "${target.name}" (id ${id}) to layer ${to + 1} of ${list.length}${where} in scene "${scene.name}".`,
    }
  }

  const moveSource = (sceneId, sourceId, dir) => {
    updateSources(sceneId, (list) => {
      const i = list.findIndex((x) => x.id === sourceId)
      const j = i + dir
      if (i < 0 || j < 0 || j >= list.length) return list
      const next = [...list]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  }

  const moveSourceTo = (sceneId, sourceId, slot) => {
    updateSources(sceneId, (list) => {
      const from = list.findIndex((x) => x.id === sourceId)
      if (from < 0) return list
      const next = [...list]
      const [item] = next.splice(from, 1)
      const target = slot > from ? slot - 1 : slot
      next.splice(Math.min(next.length, Math.max(0, target)), 0, item)
      return next
    })
  }

  // Save the workspace after each change. Live streams and permission-only
  // sources are restored separately below.
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          WORKSPACE_KEY,
          JSON.stringify({
            scenes: scenes.map((scene) => ({
              id: scene.id,
              name: scene.name,
              sources: (scene.sources || []).map(sanitizeWorkspaceSource).filter(Boolean),
            })),
            canvas,
            selectedSceneId,
            nextSceneId: nextSceneId.current,
            nextSourceId: nextSourceId.current,
          }),
        )
      } catch (e) {}
    }, 250)
    return () => clearTimeout(timer)
  }, [scenes, canvas, selectedSceneId])

  const restoreSourceStream = async (item) => {
    const targetScene = scenesRef.current.find((scene) => scene.id === item.sceneId)
    const source = targetScene?.sources.find((s) => s.id === item.sourceId)
    if (!source) return
    if (!navigator.mediaDevices) {
      throw new Error('This browser does not support camera or screen access.')
    }
    let stream
    if (item.type === 'camera') {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: source.deviceId ? { deviceId: { exact: source.deviceId } } : true,
        })
      } catch (error) {
        if (!source.deviceId) throw error
        stream = await navigator.mediaDevices.getUserMedia({ video: true })
      }
      if (source.removeBg) {
        try {
          const { stream: processed } = await removeCameraBackground(stream)
          stream = processed
        } catch (error) {}
      }
    } else if (item.type === 'mic') {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: source.deviceId ? { deviceId: { exact: source.deviceId } } : true,
        })
      } catch (error) {
        if (!source.deviceId) throw error
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      }
    } else {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: Boolean(source.captureAudio),
      })
    }
    const latest = scenesRef.current.find((scene) => scene.id === item.sceneId)
      ?.sources.find((candidate) => candidate.id === item.sourceId)
    if (!latest || latest.captureRevision !== source.captureRevision || latest.stream) {
      releaseSource({ stream })
      return
    }
    let settings = {}
    try {
      settings =
        stream.getVideoTracks?.()[0]?.getSettings?.() ||
        stream.getAudioTracks?.()[0]?.getSettings?.() ||
        {}
    } catch (e) {}
    updateSource(item.sceneId, item.sourceId, {
      stream,
      ...(settings.deviceId ? { deviceId: settings.deviceId } : {}),
    }, { record: false })
  }

  const restoreErrorMessage = (item, error) => {
    const label = RESTORE_SOURCE_LABELS[item.type] || 'Source'
    const name = error?.name || ''
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return `${label} permission was denied. Allow it in the browser and try again.`
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return `No ${label.toLowerCase()} was found.`
    }
    if (name === 'AbortError') return `${label} picker was closed.`
    if (name === 'NotReadableError') {
      return `${label} is in use by another app. Close that app and try again.`
    }
    return error?.message || `Could not reconnect ${item.name}.`
  }

  const restoreOneItem = async (item) => {
    if (restoreBusyKey) return
    setRestoreBusyKey(item.key)
    setRestoreError('')
    try {
      await restoreSourceStream(item)
      setRestoreItems((list) => list.filter((x) => x.key !== item.key))
    } catch (error) {
      setRestoreError(restoreErrorMessage(item, error))
    } finally {
      setRestoreBusyKey('')
    }
  }

  const restoreAllItems = async () => {
    if (restoreBusyKey) return
    const pending = [...restoreItems]
    setRestoreError('')
    const succeeded = new Set()
    let firstError = ''
    for (const item of pending) {
      setRestoreBusyKey(item.key)
      try {
        await restoreSourceStream(item)
        succeeded.add(item.key)
      } catch (error) {
        if (!firstError) firstError = restoreErrorMessage(item, error)
      }
    }
    setRestoreBusyKey('')
    if (succeeded.size) setRestoreItems((list) => list.filter((item) => !succeeded.has(item.key)))
    if (firstError) setRestoreError(firstError)
  }

  const selectedScene = scenes.find((s) => s.id === selectedSceneId) || null
  const programScene = studioMode
    ? programSnapshot || selectedScene || scenes[0] || null
    : selectedScene
  const transitionFromScene = transition?.fromScene || null
  const programRunCaptions = true
  const previewRunCaptions = studioMode ? selectedSceneId !== programSceneId : true
  const canTake =
    studioMode && selectedSceneId != null && programSceneId != null && !transition

  useEffect(() => {
    if (!studioMode || programSnapshot) return
    const scene = scenes.find((s) => s.id === programSceneId) || scenes[0] || null
    if (scene) setProgramSnapshot(cloneSceneForProgram(scene))
  }, [studioMode, programSnapshot, programSceneId, scenes])
  const showStudioPanel = !panelsHidden && (!studioMode || studioPanelOpen)
  const topWeights = studioMode
    ? streaming && !panelsHidden
      ? showStudioPanel
        ? [1, 1, 1, 1]
        : [0, 1.5, 1.5, 1]
      : [showStudioPanel ? 1 : 0, 1.5, 1.5, 0]
    : [
        panelsHidden ? 0 : 1,
        panelsHidden ? 1 : streaming ? 2 : 3,
        panelsHidden || !streaming ? 0 : 1,
        0,
      ]
  const topHidden = [
    !showStudioPanel,
    false,
    studioMode ? false : panelsHidden || !streaming,
    !studioMode || panelsHidden || !streaming,
  ]
  const topLegends = [
    'STUDIO',
    'PREVIEW',
    studioMode ? 'PROGRAM' : streaming && !panelsHidden ? 'LIVE CHAT' : '',
    studioMode && streaming && !panelsHidden ? 'LIVE CHAT' : '',
  ]

  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { startY: e.clientY, startHeight: height }
  }

  const handlePointerMove = (e) => {
    if (!drag.current) return
    const minTop = 400
    const maxBottom = Math.max(MIN_HEIGHT, Math.round(window.innerHeight - minTop - 120))
    const next = drag.current.startHeight + (drag.current.startY - e.clientY)
    setHeight(Math.min(maxBottom, Math.max(MIN_HEIGHT, next)))
  }

  const handlePointerUp = (e) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    drag.current = null
  }

  const activeTourSteps = tourMode === 'chat' ? CHAT_TOUR_STEPS : STUDIO_TOUR_STEPS

  return (
    <Frame>
      <Navbar
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onUndo={() => stepHistory('undo')}
        onRedo={() => stepHistory('redo')}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenTour={() => {
          setTourAddMenuOpen(false)
          setTourMode('full')
          setTourOpen(true)
        }}
        session={session}
        onSignOut={onSignOut}
        panelsHidden={panelsHidden}
        onTogglePanels={() => setPanelsHidden((value) => !value)}
      />
      <Snackbar
        open={Boolean(historyNotice)}
        message={historyNotice}
        autoHideDuration={6500}
        onClose={() => setHistoryNotice('')}
      />
      <Box
        component="section"
        aria-label="Top section"
        sx={{
          position: 'relative',
          mt: { xs: 1, md: 2 },
          mx: { xs: 1, md: 2 },
          mb: 0,
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          bgcolor: '#333333',
          border: 1,
          borderColor: 'rgba(255, 255, 255, 0.08)',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        {studioMode && !panelsHidden && !studioPanelOpen && (
          <Box
            component="button"
            type="button"
            onClick={() => setStudioPanelOpen(true)}
            aria-label="Open Studio panel"
            title="Open Studio panel"
            sx={{
              position: 'absolute',
              top: '50%',
              left: 0,
              transform: 'translateY(-50%)',
              zIndex: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'transparent',
              border: 0,
              borderRadius: 0,
              color: '#bdbdbd',
              cursor: 'pointer',
              font: 'inherit',
              p: 0,
              '&:hover': { color: '#ffffff' },
            }}
          >
            <Box
              component="span"
              sx={{
                writingMode: 'vertical-rl',
                transform: 'rotate(180deg)',
                bgcolor: '#333333',
                px: 0.25,
                py: 0.75,
                borderRadius: 0.5,
                fontSize: 9,
                fontWeight: 700,
                letterSpacing: 1,
                lineHeight: 1,
                whiteSpace: 'nowrap',
              }}
            >
              STUDIO
            </Box>
          </Box>
        )}
        <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', alignItems: 'stretch' }}>
          <Parts
            count={TOP_PANEL_COUNT}
            label="Top part"
            names={['Studio', 'Preview', 'Program', 'Live chat']}
            weights={topWeights}
            hidden={topHidden}
            leadingInset={studioMode && !panelsHidden && !studioPanelOpen ? 1.75 : 1}
            legends={topLegends}
            legendActions={studioMode && studioPanelOpen ? { 0: () => setStudioPanelOpen(false) } : {}}
            betweenPanels={
              studioMode
                ? {
                    1: {
                      width: 150,
                      node: (
                        <TransitionControls
                          vertical
                          transitionType={transitionType}
                          transitionDuration={transitionDuration}
                          onTransitionTypeChange={setTransitionType}
                          onTransitionDurationChange={setTransitionDuration}
                          onTake={startTransition}
                          canTake={canTake}
                          busy={Boolean(transition)}
                        />
                      ),
                    },
                  }
                : {}
            }
          panelBg="#141414"
          firstPanel={
            <PresetsPanel
              canvas={canvas}
              onApply={applyPreset}
              onConnect={(type, index) => setPresetSetup({ type, index })}
              onAddAsset={addAssetSource}
              onStartAiVtuber={startAiVtuberSource}
              onStopAiVtuber={stopAiVtuberSource}
              aiBridge={{
                getState: aiGetState,
                listScenes: aiListScenes,
                addScene: aiAddScene,
                selectScene: aiSelectScene,
                renameScene: aiRenameScene,
                deleteScene: aiDeleteScene,
                updateCanvas: aiUpdateCanvas,
                addSource: aiAddSource,
                updateSource: aiUpdateSource,
                removeSource: aiRemoveSource,
                reorderSource: aiReorderSource,
                pickSources: aiPickSources,
              }}
              panelRef={presetPanelRef}
            />
          }
          secondPanel={
            <Preview
              scene={selectedScene}
              canvas={canvas}
              selectedId={selectedSourceId}
              onSelect={(id) => {
                setSelectedSourceId(id)
                if (id != null) setActivePanel('sources')
              }}
              onAddSource={addSource}
              onUpdateSource={updateSource}
              onMoveSource={moveSource}
              onRemoveSource={removeSource}
              role={studioMode ? 'preview' : 'program'}
              silent={studioMode}
              runCaptions={previewRunCaptions}
            />
          }
          thirdPanel={
            studioMode ? (
              <ProgramPanel
                scene={programScene}
                fromScene={transitionFromScene}
                transition={transition}
                canvas={canvas}
                onUpdateSource={updateProgramSource}
                runCaptions={programRunCaptions}
                transitionType={transitionType}
                transitionDuration={transitionDuration}
                onTransitionTypeChange={setTransitionType}
                onTransitionDurationChange={setTransitionDuration}
                onTake={startTransition}
                canTake={canTake}
              />
            ) : streaming && !panelsHidden ? (
              <LiveChatPanel />
            ) : null
          }
          fourthPanel={studioMode && streaming && !panelsHidden ? <LiveChatPanel /> : null}
          />
        </Box>
      </Box>
      <Hint title="Drag to resize top and bottom sections">
      <Box
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize bottom section"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        sx={{
          height: 8,
          mx: { xs: 1, md: 2 },
          flexShrink: 0,
          cursor: 'ns-resize',
          touchAction: 'none',
          display: panelsHidden ? 'none' : { xs: 'none', md: 'flex' },
          alignItems: 'center',
          justifyContent: 'center',
          '&::before': {
            content: '""',
            width: 36,
            height: 3,
            borderRadius: 2,
            bgcolor: 'rgba(255, 255, 255, 0.25)',
          },
          '&:hover::before': {
            bgcolor: 'rgba(255, 255, 255, 0.45)',
          },
        }}
      />
      </Hint>
      <Box
        component="section"
        aria-label="Bottom section"
        sx={{
          display: panelsHidden ? 'none' : 'block',
          mx: { xs: 1, md: 2 },
          mb: { xs: 1, md: 2 },
          mt: 0,
          height: {
            xs: 'clamp(180px, 32vh, 280px)',
            sm: 'clamp(200px, 34vh, 320px)',
            md: height,
          },
          flexShrink: 0,
          bgcolor: '#333333',
          border: 1,
          borderColor: 'rgba(255, 255, 255, 0.08)',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        <Parts
          count={BOTTOM_PANEL_COUNT}
          label="Part"
          weights={[1, 1, 1, 1]}
          names={['Scenes', 'Sources', 'Audio', 'Controls']}
          legends={['SCENES', 'SOURCES', 'AUDIO', 'CONTROLS']}
          panelBg="#141414"
          activeIndex={activePanel === 'scenes' ? 0 : 1}
          onMobilePanelChange={(index) => {
            if (index === 0) setActivePanel('scenes')
            else if (index === 1) setActivePanel('sources')
          }}
          firstPanel={
            <SceneGrid
              scenes={scenes}
              selectedId={selectedSceneId}
              onSelect={setSelectedSceneId}
              onAdd={addScene}
              onRename={renameScene}
              onDelete={deleteScene}
              active={activePanel === 'scenes'}
              onActivate={() => setActivePanel('scenes')}
              studioMode={studioMode}
              programId={programSceneId}
            />
          }
          thirdPanel={
            <AudioMixer
              sources={programScene?.sources || []}
              sceneId={programScene?.id ?? null}
              onUpdateSource={updateSource}
              onAudioStream={setAudioStream}
            />
          }
          fourthPanel={
            <ControlsPanel
              scene={programScene}
              canvas={canvas}
              audioStream={audioStream}
              getTransition={getTransition}
              onStreamingChange={setStreaming}
              studioMode={studioMode}
              onToggleStudioMode={toggleStudioMode}
              onStreamStarted={() => {
                pendingChatTourRef.current = true
                if (panelsHidden) setPanelsHidden(false)
              }}
            />
          }
          secondPanel={
            <SuperChatReader>
              {({ openReader, unread }) => (
                <PanelToolbar
                  key={selectedSceneId ?? 'none'}
                  sceneId={selectedSceneId}
                  sources={selectedScene?.sources || []}
                  onAddSource={addSource}
                  onRemoveSource={removeSource}
                  onMoveSource={moveSource}
                  onReorderSource={moveSourceTo}
                  onUpdateSource={updateSource}
                  active={activePanel === 'sources'}
                  onActivate={() => setActivePanel('sources')}
                  selectedId={selectedSourceId}
                  onSelect={setSelectedSourceId}
                  forceAddMenu={tourAddMenuOpen}
                  openSuperChat={openReader}
                  unreadSuperChats={unread}
                  onAttachGuestVoice={attachGuestVoice}
                  onEndGuestVoice={endGuestVoice}
                />
              )}
            </SuperChatReader>
          }
        />
      </Box>
      {settingsOpen && (
        <AppSettingsDialog
          canvas={canvas}
          onClose={() => setSettingsOpen(false)}
          onSave={(next) => {
            commitCanvas(next)
            setSettingsOpen(false)
          }}
        />
      )}
      {sourcePicker && (
        <SourcePickerDialog
          key={`source-picker-${sourcePicker.sceneId}-${sourcePicker.initial.join('-')}`}
          initialTypes={sourcePicker.initial}
          onCancel={() => {
            const picker = sourcePicker
            setSourcePicker(null)
            picker.resolve({
              ok: true,
              added: [],
              message: 'The user closed the source form. No sources were added.',
            })
          }}
          onConfirm={confirmSourcePicker}
        />
      )}
      {setupQueue && (
        <SourceSetupDialog
          key={`setup-queue-${setupQueue.sceneId}-${setupQueue.types[0]}`}
          type={setupQueue.types[0]}
          defaultTextName={`Text ${
            (scenes.find((s) => s.id === setupQueue.sceneId)?.sources.filter((s) => s.type === 'text')
              .length || 0) + 1
          }`}
          onClose={() => advanceSetupQueue(null)}
          onAdd={advanceSetupQueue}
        />
      )}
      {presetSetup && (
        <SourceSetupDialog
          key={`preset-setup-${presetSetup.index}`}
          type={presetSetup.type}
          defaultTextName="Text"
          onClose={() => setPresetSetup(null)}
          onAdd={(source) => {
            presetPanelRef.current?.updateSource(presetSetup.index, source)
            setPresetSetup(null)
          }}
        />
      )}
      {restoreItems.length > 0 && !restoreDismissed && (
        <Dialog
          open
          onClose={() => setRestoreDismissed(true)}
          fullWidth
          maxWidth="xs"
        >
          <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>Reconnect your sources</DialogTitle>
          <DialogContent>
            <Typography sx={{ fontSize: 12, color: 'rgba(255,255,255,0.7)', mb: 1 }}>
              Your setup is back. Allow access again to reconnect these sources:
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              {restoreItems.map((item) => (
                <Box
                  key={item.key}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    px: 1,
                    py: 0.75,
                    borderRadius: 1.5,
                    bgcolor: 'rgba(255,255,255,0.05)',
                  }}
                >
                  <Typography sx={{ flex: 1, minWidth: 0, fontSize: 12, overflowWrap: 'anywhere' }}>
                    <Box component="span" sx={{ fontWeight: 600 }}>
                      {RESTORE_SOURCE_LABELS[item.type] || item.type}
                    </Box>
                    {' — '}
                    {item.name}
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={Boolean(restoreBusyKey)}
                    onClick={() => void restoreOneItem(item)}
                    sx={{ textTransform: 'none', flexShrink: 0 }}
                  >
                    {restoreBusyKey === item.key ? 'Allowing…' : 'Allow'}
                  </Button>
                </Box>
              ))}
            </Box>
            {restoreError && (
              <Typography role="alert" sx={{ mt: 1, fontSize: 11, color: '#ff8a80' }}>
                {restoreError}
              </Typography>
            )}
            <Typography sx={{ mt: 1.25, fontSize: 10, color: 'rgba(255,255,255,0.45)' }}>
              Guest camera and locally dropped files cannot be restored automatically. Add them again
              from Sources.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button size="small" onClick={() => setRestoreDismissed(true)} sx={{ textTransform: 'none' }}>
              Skip for now
            </Button>
            <Button
              size="small"
              variant="contained"
              disabled={Boolean(restoreBusyKey)}
              onClick={() => void restoreAllItems()}
              sx={{ textTransform: 'none' }}
            >
              {restoreBusyKey ? 'Allowing…' : 'Allow all'}
            </Button>
          </DialogActions>
        </Dialog>
      )}
      <AppTour
        key={tourMode}
        open={tourOpen}
        steps={activeTourSteps}
        onStepChange={(index) => {
          if (tourMode === 'full') setTourAddMenuOpen(index === 0)
        }}
        onClose={() => {
          setTourOpen(false)
          setTourAddMenuOpen(false)
          if (session && !session.guest) {
            const email = session.email || 'user'
            try {
              if (tourMode === 'chat') localStorage.setItem(`broadcast.chatTourSeen.${email}`, '1')
              else localStorage.setItem(`broadcast.tourSeen.${email}`, '1')
            } catch (e) {}
          }
        }}
      />
    </Frame>
  )
}

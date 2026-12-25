import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import FacebookIcon from '@mui/icons-material/Facebook'
import InstagramIcon from '@mui/icons-material/Instagram'
import LanguageIcon from '@mui/icons-material/Language'
import LinkedInIcon from '@mui/icons-material/LinkedIn'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import XIcon from '@mui/icons-material/X'
import YouTubeIcon from '@mui/icons-material/YouTube'
import { useEffect, useRef, useState } from 'react'
import Hint from './Hint.jsx'

const STORAGE_KEY = 'broadcast.connections'

const loadConnections = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed.filter((c) => c && c.id)
    }
  } catch (e) {}
  return []
}

const saveConnections = (list) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch (e) {}
}

const TwitchPlatformIcon = () => (
  <Box component="svg" viewBox="0 0 24 24" sx={{ width: 20, height: 20, fill: 'currentColor' }} aria-hidden>
    <path d="M11.571 4.819h2.22v6.66h-2.22zm-6.23 0h2.22v6.66h-2.22zM0 0v16.55l4.44 4.44h3.33L11.1 24h3.33l3.33-3.01H23.1L24 13.35V0zm21.33 12.46l-2.22 2.22h-5.55l-3.33 3.33v-3.33H4.44V2.22h16.89z" />
  </Box>
)

const TikTokPlatformIcon = () => (
  <Box component="svg" viewBox="0 0 24 24" sx={{ width: 20, height: 20, fill: 'currentColor' }} aria-hidden>
    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
  </Box>
)

const PLATFORM_META = {
  youtube: { name: 'YouTube', color: '#ff4d4d', Icon: YouTubeIcon },
  twitch: { name: 'Twitch', color: '#a970ff', Icon: TwitchPlatformIcon },
  facebook: { name: 'Facebook', color: '#4a90ff', Icon: FacebookIcon },
  instagram: { name: 'Instagram', color: '#ff5a8a', Icon: InstagramIcon },
  x: { name: 'X', color: '#ffffff', Icon: XIcon },
  tiktok: { name: 'TikTok', color: '#25f4ee', Icon: TikTokPlatformIcon },
  kick: { name: 'Kick', color: '#53fc18', Icon: () => <Box component="span" sx={{ fontSize: 16, fontWeight: 800, lineHeight: 1 }}>K</Box> },
  linkedin: { name: 'LinkedIn', color: '#5aa9ff', Icon: LinkedInIcon },
  custom: { name: 'Custom RTMP', color: '#b0bec5', Icon: LanguageIcon },
}

const detectChatUrl = (input) => {
  const value = String(input || '').trim()
  if (!value) return null
  let url
  try {
    url = new URL(value.startsWith('http') ? value : `https://${value}`)
  } catch (e) {
    return null
  }
  const host = url.hostname.toLowerCase()
  const domain = window.location.hostname
  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    let videoId = url.searchParams.get('v')
    if (!videoId && host.includes('youtu.be')) videoId = url.pathname.replace(/^\/+/, '').split('/')[0]
    if (!videoId) {
      const m = url.pathname.match(/\/live\/([^/?]+)/)
      if (m) videoId = m[1]
    }
    if (videoId) return `https://www.youtube.com/live_chat?v=${videoId}&embed_domain=${domain}`
  }
  if (host.includes('twitch.tv')) {
    const channel = url.pathname.replace(/^\/+/, '').split('/')[0]
    if (channel) return `https://www.twitch.tv/embed/${channel}/chat?parent=${domain}`
  }
  if (host.includes('kick.com')) {
    const channel = url.pathname.replace(/^\/+/, '').split('/')[0]
    if (channel) return `https://kick.com/popout/${channel}/chat`
  }
  return null
}

export default function LiveChatPanel() {
  const [connections, setConnections] = useState(() => loadConnections())
  const [selectedId, setSelectedId] = useState(() => loadConnections()[0]?.id || '')
  const [urlInput, setUrlInput] = useState('')
  const [chatUrl, setChatUrl] = useState('')
  const [controlsVisible, setControlsVisible] = useState(() => {
    const first = loadConnections()[0]
    return !(first?.chatUrl)
  })
  const [message, setMessage] = useState('')
  const serializedRef = useRef(JSON.stringify(loadConnections()))

  useEffect(() => {
    const refresh = () => {
      const list = loadConnections()
      const next = JSON.stringify(list)
      if (next === serializedRef.current) return
      serializedRef.current = next
      setConnections(list)
      setSelectedId((cur) => (list.some((c) => c.id === cur) ? cur : list[0]?.id || ''))
    }
    window.addEventListener('storage', refresh)
    const timer = setInterval(refresh, 2000)
    return () => {
      window.removeEventListener('storage', refresh)
      clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    const conn = connections.find((c) => c.id === selectedId)
    const url = conn?.chatUrl || ''
    setChatUrl(url)
    setUrlInput(url)
  }, [connections, selectedId])

  const handleIconClick = (id) => {
    setSelectedId(id)
    const conn = connections.find((c) => c.id === id)
    setUrlInput(conn?.chatUrl || '')
    setControlsVisible(true)
    setMessage('')
  }

  const handleLoad = () => {
    const detected = detectChatUrl(urlInput) || urlInput.trim()
    if (!detected) {
      setMessage('Enter a stream, channel, or chat URL.')
      return
    }
    const list = connections.map((c) =>
      c.id === selectedId ? { ...c, chatUrl: detected } : c,
    )
    saveConnections(list)
    setConnections(list)
    serializedRef.current = JSON.stringify(list)
    setChatUrl(detected)
    setControlsVisible(false)
    setMessage('')
  }

  const handlePopout = () => {
    if (!chatUrl) {
      setMessage('Load a chat first.')
      setControlsVisible(true)
      return
    }
    window.open(chatUrl, 'live-chat-popout', 'width=420,height=720,menubar=no,toolbar=no,location=no,status=no')
  }

  if (connections.length === 0) {
    return (
      <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2, textAlign: 'center', color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>
        Connect a platform in Controls first. Its live chat can then load here.
      </Box>
    )
  }

  const selectedMeta = PLATFORM_META[selectedId] || PLATFORM_META.custom
  const SelectedIcon = selectedMeta.Icon

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, bgcolor: '#141414' }}>
      <Box sx={{ display: 'flex', gap: 0.75, p: 1, alignItems: 'center', flexShrink: 0, flexWrap: 'wrap', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        {connections.map((c) => {
          const meta = PLATFORM_META[c.id] || PLATFORM_META.custom
          const Icon = meta.Icon
          const active = c.id === selectedId
          return (
            <Box
              key={c.id}
              component="button"
              onClick={() => handleIconClick(c.id)}
              title={meta.name}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 34,
                height: 34,
                borderRadius: 2,
                border: active ? `2px solid ${meta.color}` : '1px solid rgba(255,255,255,0.12)',
                bgcolor: active ? 'rgba(255,255,255,0.08)' : 'transparent',
                color: meta.color,
                cursor: 'pointer',
                p: 0,
              }}
            >
              <Icon />
            </Box>
          )
        })}
        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 0.75, color: selectedMeta.color }}>
          <SelectedIcon />
          <Typography sx={{ fontSize: 12, color: 'rgba(255,255,255,0.85)' }}>{selectedMeta.name}</Typography>
          <Hint title="Pop out chat">
            <IconButton size="small" onClick={handlePopout} aria-label="Pop out chat" sx={{ color: 'rgba(255,255,255,0.75)' }}>
              <OpenInNewIcon fontSize="small" />
            </IconButton>
          </Hint>
        </Box>
      </Box>

      {controlsVisible && (
        <>
          <Box sx={{ display: 'flex', gap: 1, p: 1, alignItems: 'center', flexShrink: 0, flexWrap: 'wrap' }}>
            <TextField
              size="small"
              placeholder="Stream, channel, or chat URL"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              sx={{ flex: 1, minWidth: 160, fontSize: 12 }}
            />
            <Button size="small" variant="contained" onClick={handleLoad} sx={{ textTransform: 'none' }}>
              Load
            </Button>
          </Box>
          {message && (
            <Typography sx={{ px: 1, fontSize: 9.5, opacity: 0.7, flexShrink: 0 }}>{message}</Typography>
          )}
          <Typography sx={{ px: 1, pb: 1, fontSize: 9.5, opacity: 0.55, flexShrink: 0 }}>
            Paste a stream/channel URL or a chat embed URL, then click Load.
          </Typography>
        </>
      )}

      <Box sx={{ flex: 1, minHeight: 0, bgcolor: '#141414' }}>
        {chatUrl && !controlsVisible ? (
          <iframe title="Live chat" src={chatUrl} style={{ width: '100%', height: '100%', border: 0 }} allow="autoplay; clipboard-write" />
        ) : (
          <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.45)', fontSize: 12, textAlign: 'center', p: 2 }}>
            {chatUrl ? 'Click a platform icon to change the chat.' : 'No chat loaded yet.'}
          </Box>
        )}
      </Box>
    </Box>
  )
}

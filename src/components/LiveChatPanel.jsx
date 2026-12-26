import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import AddIcon from '@mui/icons-material/Add'
import EditIcon from '@mui/icons-material/Edit'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import FacebookIcon from '@mui/icons-material/Facebook'
import InstagramIcon from '@mui/icons-material/Instagram'
import LanguageIcon from '@mui/icons-material/Language'
import LinkedInIcon from '@mui/icons-material/LinkedIn'
import Select from '@mui/material/Select'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import XIcon from '@mui/icons-material/X'
import YouTubeIcon from '@mui/icons-material/YouTube'
import { useEffect, useState } from 'react'
import Hint from './Hint.jsx'

const CHATS_KEY = 'broadcast.chats'
const CONNECTIONS_KEY = 'broadcast.connections'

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

const KickPlatformIcon = () => (
  <Box component="span" sx={{ fontSize: 16, fontWeight: 800, lineHeight: 1 }} aria-hidden>
    K
  </Box>
)

// Must match BROADCAST_PLATFORMS in App.jsx.
const PLATFORMS = [
  { id: 'youtube', name: 'YouTube', color: '#ff4d4d', Icon: YouTubeIcon },
  { id: 'twitch', name: 'Twitch', color: '#a970ff', Icon: TwitchPlatformIcon },
  { id: 'facebook', name: 'Facebook', color: '#4a90ff', Icon: FacebookIcon },
  { id: 'instagram', name: 'Instagram', color: '#ff5a8a', Icon: InstagramIcon },
  { id: 'x', name: 'X', color: '#ffffff', Icon: XIcon },
  { id: 'tiktok', name: 'TikTok', color: '#25f4ee', Icon: TikTokPlatformIcon },
  { id: 'kick', name: 'Kick', color: '#53fc18', Icon: KickPlatformIcon },
  { id: 'linkedin', name: 'LinkedIn', color: '#5aa9ff', Icon: LinkedInIcon },
  { id: 'custom', name: 'Custom RTMP', color: '#b0bec5', Icon: LanguageIcon },
]

const platformMeta = (id) =>
  PLATFORMS.find((p) => p.id === id) || { id: id || 'custom', name: 'Custom RTMP', color: '#b0bec5', Icon: LanguageIcon }

const CHAT_GUIDES = {
  youtube: {
    placeholder: 'YouTube live or video link',
    hint: 'Paste a YouTube live link (youtube.com/watch?v=... or youtube.com/live/...).',
  },
  twitch: {
    placeholder: 'twitch.tv/channel',
    hint: 'Paste a Twitch channel link (twitch.tv/<channel>).',
  },
  facebook: {
    placeholder: 'Facebook live video link',
    hint: 'Paste a Facebook live video link. The video and its comments load together.',
  },
  instagram: {
    placeholder: 'Instagram live link',
    hint: 'Paste your Instagram live link, then click Load. It opens in a separate window.',
  },
  x: {
    placeholder: 'X live link',
    hint: 'Paste your X live link, then click Load. It opens in a separate window.',
  },
  tiktok: {
    placeholder: 'TikTok LIVE link',
    hint: 'Paste your TikTok LIVE link, then click Load. It opens in a separate window.',
  },
  kick: {
    placeholder: 'kick.com/channel',
    hint: 'Paste a Kick channel link (kick.com/<channel>).',
  },
  linkedin: {
    placeholder: 'LinkedIn live link',
    hint: 'Paste your LinkedIn live link, then click Load. It opens in a separate window.',
  },
  custom: {
    placeholder: 'Chat or live URL',
    hint: 'Paste any chat page URL that allows embedding, then click Load.',
  },
}

const parseUrl = (input) => {
  const value = String(input || '').trim()
  if (!value) return null
  try {
    return new URL(value.startsWith('http') ? value : `https://${value}`)
  } catch (e) {
    return null
  }
}

// Returns { url, embed } or null. embed=true means the URL can load inside the app.
const detectChat = (input, platformId) => {
  const url = parseUrl(input)
  if (!url) return null
  const host = url.hostname.toLowerCase()
  const domain = window.location.hostname

  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    let videoId = url.searchParams.get('v')
    if (!videoId && host.includes('youtu.be')) videoId = url.pathname.replace(/^\/+/, '').split('/')[0]
    if (!videoId) {
      const m = url.pathname.match(/\/(?:live|shorts|embed)\/([^/?]+)/)
      if (m) videoId = m[1]
    }
    if (videoId) {
      return {
        url: `https://www.youtube.com/live_chat?v=${videoId}&embed_domain=${domain}`,
        embed: true,
      }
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

  if (platformId === 'custom') return { url: url.href, embed: true }

  // Instagram, X, TikTok and LinkedIn do not allow chat to be embedded.
  return { url: url.href, embed: false }
}

const applyChatTheme = (url, theme) => {
  try {
    const u = new URL(url)
    if (u.hostname.includes('youtube.com')) {
      if (theme === 'dark') u.searchParams.set('dark_theme', '1')
      else u.searchParams.delete('dark_theme')
    } else if (u.hostname.includes('twitch.tv')) {
      // Twitch uses the darkpopout flag for a dark chat.
      const params = u.searchParams
      params.delete('darkpopout')
      if (theme === 'dark') params.set('darkpopout', '')
    }
    return u.toString()
  } catch (e) {
    return url
  }
}

const loadChats = () => {
  const chats = {}
  try {
    const parsed = JSON.parse(localStorage.getItem(CHATS_KEY) || '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      Object.entries(parsed).forEach(([id, c]) => {
        if (c && c.url) chats[id] = { url: c.url, embed: c.embed !== false, theme: c.theme || 'dark' }
      })
    }
  } catch (e) {}
  // Move chat links that were saved with the broadcast connections.
  try {
    const old = JSON.parse(localStorage.getItem(CONNECTIONS_KEY) || '[]')
    if (Array.isArray(old)) {
      old.forEach((c) => {
        if (c && c.id && c.chatUrl && !chats[c.id]) {
          chats[c.id] = { url: c.chatUrl, embed: c.chatEmbed !== false, theme: 'dark' }
        }
      })
    }
  } catch (e) {}
  return chats
}

const saveChats = (chats) => {
  try {
    localStorage.setItem(CHATS_KEY, JSON.stringify(chats))
  } catch (e) {}
}

export default function LiveChatPanel() {
  const [chats, setChats] = useState(() => loadChats())
  const [selectedId, setSelectedId] = useState(() => {
    const saved = Object.keys(loadChats())
    return saved[0] || PLATFORMS[0].id
  })
  const [urlInput, setUrlInput] = useState(() => {
    const saved = loadChats()
    const first = Object.keys(saved)[0]
    return first ? saved[first].url : ''
  })
  const [theme, setTheme] = useState(() => {
    const saved = loadChats()
    const first = Object.keys(saved)[0]
    return first ? saved[first].theme || 'dark' : 'dark'
  })
  const [controlsVisible, setControlsVisible] = useState(() => Object.keys(loadChats()).length === 0)
  const [message, setMessage] = useState('')
  const [menuAnchor, setMenuAnchor] = useState(null)

  useEffect(() => {
    const refresh = () => {
      const next = loadChats()
      setChats((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur : next))
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])

  useEffect(() => {
    const showInput = () => {
      setSelectedId((cur) => cur || PLATFORMS[0].id)
      setControlsVisible(true)
      setMessage('')
    }
    window.addEventListener('broadcast:chat-tour', showInput)
    return () => window.removeEventListener('broadcast:chat-tour', showInput)
  }, [])

  useEffect(() => {
    setUrlInput(chats[selectedId]?.url || '')
    setTheme(chats[selectedId]?.theme || 'dark')
  }, [chats, selectedId])

  const activePlatforms = PLATFORMS.filter((p) => chats[p.id]?.url)
  const inactivePlatforms = PLATFORMS.filter((p) => !chats[p.id]?.url)

  const handleIconClick = (id) => {
    setSelectedId(id)
    setControlsVisible(false)
    setMessage('')
  }

  const handleAddPlatform = (p) => {
    setMenuAnchor(null)
    setSelectedId(p.id)
    setUrlInput(chats[p.id]?.url || '')
    setControlsVisible(true)
    setMessage('')
  }

  const handleLoad = () => {
    const value = urlInput.trim()
    if (!value) {
      setMessage('Enter a stream, channel, or chat URL.')
      return
    }
    const result = detectChat(value, selectedId)
    if (!result) {
      setMessage('Enter a valid stream, channel, or chat URL.')
      return
    }
    const themedUrl = applyChatTheme(result.url, selectedId, theme)
    const next = { ...chats, [selectedId]: { url: themedUrl, embed: result.embed, theme } }
    saveChats(next)
    setChats(next)
    setControlsVisible(false)
    setMessage('')
  }

  const currentChat = chats[selectedId] || null
  const chatUrl = currentChat?.url || ''
  const chatEmbed = currentChat?.embed !== false
  const selectedMeta = platformMeta(selectedId)
  const SelectedIcon = selectedMeta.Icon
  const guide = CHAT_GUIDES[selectedId] || CHAT_GUIDES.custom

  const changeTheme = (nextTheme) => {
    setTheme(nextTheme)
    const current = chats[selectedId]
    if (!current?.url) return
    const themedUrl = applyChatTheme(current.url.replace(/[?&]dark_theme=\d*/, '').replace(/[?&]darkpopout(=)?/, ''), selectedId, nextTheme)
    const next = { ...chats, [selectedId]: { ...current, url: themedUrl, theme: nextTheme } }
    saveChats(next)
    setChats(next)
  }

  const openExternal = () => {
    if (!chatUrl) return
    window.open(chatUrl, 'live-chat-popout', 'width=420,height=720,menubar=no,toolbar=no,location=no,status=no')
  }

  const handlePopout = () => {
    if (!chatUrl) {
      setMessage('Load a chat first.')
      setControlsVisible(true)
      return
    }
    openExternal()
  }

  return (
    <Box data-tour="livechat" sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, bgcolor: '#141414' }}>
      <Box sx={{ display: 'flex', gap: 0.75, p: 1, alignItems: 'center', flexShrink: 0, flexWrap: 'wrap', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        {activePlatforms.map((p) => {
          const Icon = p.Icon
          const active = p.id === selectedId
          return (
            <Box
              key={p.id}
              component="button"
              type="button"
              onClick={() => handleIconClick(p.id)}
              title={`${p.name} chat`}
              aria-label={`${p.name} chat`}
              sx={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 34,
                height: 34,
                borderRadius: 2,
                border: active ? `2px solid ${p.color}` : '1px solid rgba(255,255,255,0.12)',
                bgcolor: active ? 'rgba(255,255,255,0.08)' : 'transparent',
                color: p.color,
                cursor: 'pointer',
                p: 0,
              }}
            >
              <Icon />
            </Box>
          )
        })}
        <Hint title="Add chat platform">
          <IconButton
            size="small"
            aria-label="Add chat platform"
            aria-haspopup="menu"
            aria-expanded={Boolean(menuAnchor)}
            onClick={(e) => setMenuAnchor(e.currentTarget)}
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2,
              border: '1px dashed rgba(255,255,255,0.28)',
              color: 'rgba(255,255,255,0.8)',
            }}
          >
            <AddIcon fontSize="small" />
          </IconButton>
        </Hint>
        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 0.75, color: selectedMeta.color }}>
          <SelectedIcon />
          <Typography sx={{ fontSize: 12, color: 'rgba(255,255,255,0.85)' }}>{selectedMeta.name}</Typography>
          {chatUrl && (
            <>
              <Select
                size="small"
                value={theme}
                onChange={(e) => changeTheme(e.target.value)}
                sx={{
                  height: 30,
                  fontSize: 11,
                  color: 'rgba(255,255,255,0.85)',
                  '.MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.2)' },
                  '& .MuiSvgIcon-root': { color: 'rgba(255,255,255,0.6)' },
                }}
              >
                <MenuItem value="dark" sx={{ fontSize: 11 }}>Dark</MenuItem>
                <MenuItem value="light" sx={{ fontSize: 11 }}>Light</MenuItem>
              </Select>
              <Hint title="Edit chat link">
                <IconButton
                  size="small"
                  onClick={() => {
                    setControlsVisible(true)
                    setMessage('')
                  }}
                  aria-label="Edit chat link"
                  sx={{ color: 'rgba(255,255,255,0.75)' }}
                >
                  <EditIcon fontSize="small" />
                </IconButton>
              </Hint>
            </>
          )}
          <Hint title="Pop out chat">
            <IconButton size="small" onClick={handlePopout} aria-label="Pop out chat" sx={{ color: 'rgba(255,255,255,0.75)' }}>
              <OpenInNewIcon fontSize="small" />
            </IconButton>
          </Hint>
        </Box>
      </Box>
      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
        {inactivePlatforms.length === 0 && (
          <MenuItem disabled sx={{ fontSize: 12 }}>
            All platforms added
          </MenuItem>
        )}
        {inactivePlatforms.map((p) => {
          const Icon = p.Icon
          return (
            <MenuItem key={p.id} onClick={() => handleAddPlatform(p)} sx={{ fontSize: 12, gap: 1, color: p.color }}>
              <Icon />
              <Box component="span" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                {p.name}
              </Box>
            </MenuItem>
          )
        })}
      </Menu>

      {controlsVisible && (
        <>
          <Box sx={{ display: 'flex', gap: 1, p: 1, alignItems: 'center', flexShrink: 0, flexWrap: 'wrap' }}>
            <TextField
              size="small"
              placeholder={guide.placeholder}
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleLoad()
              }}
              sx={{ flex: 1, minWidth: 160, fontSize: 12 }}
            />
            <Select
              size="small"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              sx={{ height: 32, fontSize: 11, minWidth: 72 }}
            >
              <MenuItem value="dark" sx={{ fontSize: 11 }}>Dark</MenuItem>
              <MenuItem value="light" sx={{ fontSize: 11 }}>Light</MenuItem>
            </Select>
            <Button size="small" variant="contained" onClick={handleLoad} sx={{ textTransform: 'none' }}>
              Load
            </Button>
          </Box>
          {message && (
            <Typography sx={{ px: 1, fontSize: 9.5, opacity: 0.7, flexShrink: 0 }}>{message}</Typography>
          )}
          <Typography sx={{ px: 1, pb: 1, fontSize: 9.5, opacity: 0.55, flexShrink: 0 }}>
            {guide.hint}
          </Typography>
        </>
      )}

      <Box sx={{ flex: 1, minHeight: 0, bgcolor: '#141414' }}>
        {chatUrl && !controlsVisible ? (
          chatEmbed ? (
            <iframe title="Live chat" src={chatUrl} style={{ width: '100%', height: '100%', border: 0 }} allow="autoplay; clipboard-write" />
          ) : (
            <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.5, color: 'rgba(255,255,255,0.6)', fontSize: 12, textAlign: 'center', p: 2 }}>
              <Box>{selectedMeta.name} does not allow chat inside the app.</Box>
              <Button size="small" variant="contained" onClick={openExternal} sx={{ textTransform: 'none' }}>
                Open chat window
              </Button>
            </Box>
          )
        ) : (
          <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.45)', fontSize: 12, textAlign: 'center', p: 2 }}>
            {chatUrl
              ? `Click Load to open the ${selectedMeta.name} chat.`
              : controlsVisible
                ? `Paste your ${selectedMeta.name} link above, then click Load.`
                : 'No chat loaded. Click + above to add a chat platform.'}
          </Box>
        )}
      </Box>
    </Box>
  )
}

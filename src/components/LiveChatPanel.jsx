import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useEffect, useState } from 'react'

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

export default function LiveChatPanel() {
  const [connections, setConnections] = useState(() => loadConnections())
  const [selectedId, setSelectedId] = useState(() => loadConnections()[0]?.id || '')
  const [chatUrl, setChatUrl] = useState('')
  const [draft, setDraft] = useState('')

  useEffect(() => {
    const refresh = () => {
      const list = loadConnections()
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
    setDraft(url)
  }, [connections, selectedId])

  const saveChatUrl = () => {
    const list = connections.map((c) =>
      c.id === selectedId ? { ...c, chatUrl: draft.trim() } : c,
    )
    saveConnections(list)
    setConnections(list)
    setChatUrl(draft.trim())
  }

  if (connections.length === 0) {
    return (
      <Box
        sx={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 2,
          textAlign: 'center',
          color: 'rgba(255,255,255,0.6)',
          fontSize: 12,
        }}
      >
        Connect a platform in Controls first. Its live chat can then load here.
      </Box>
    )
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Box
        sx={{
          display: 'flex',
          gap: 1,
          p: 1,
          alignItems: 'center',
          flexShrink: 0,
          flexWrap: 'wrap',
        }}
      >
        <Select
          size="small"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          sx={{ minWidth: 120, fontSize: 12 }}
        >
          {connections.map((c) => (
            <MenuItem key={c.id} value={c.id}>
              {c.id}
            </MenuItem>
          ))}
        </Select>
        <TextField
          size="small"
          placeholder="Chat embed URL"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          sx={{ flex: 1, minWidth: 160, fontSize: 12 }}
        />
        <Button size="small" variant="contained" onClick={saveChatUrl} sx={{ textTransform: 'none' }}>
          Load
        </Button>
      </Box>
      <Typography sx={{ px: 1, pb: 1, fontSize: 9.5, opacity: 0.55, flexShrink: 0 }}>
        Paste a platform chat embed URL, then click Load. Twitch example:
        https://www.twitch.tv/embed/CHANNEL/chat?parent=YOUR_DOMAIN
      </Typography>
      <Box sx={{ flex: 1, minHeight: 0, bgcolor: '#000' }}>
        {chatUrl ? (
          <iframe
            title="Live chat"
            src={chatUrl}
            style={{ width: '100%', height: '100%', border: 0 }}
            allow="autoplay; clipboard-write"
          />
        ) : (
          <Box
            sx={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'rgba(255,255,255,0.45)',
              fontSize: 12,
              textAlign: 'center',
              p: 2,
            }}
          >
            No chat URL set for this platform.
          </Box>
        )}
      </Box>
    </Box>
  )
}

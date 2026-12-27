import { useEffect, useRef, useState } from 'react'
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Stack, TextField, Typography,
} from '@mui/material'
import PaidOutlinedIcon from '@mui/icons-material/PaidOutlined'
import { synthesizeSpeech } from '../aiVtuberReader.js'
import { watchSuperChats } from '../superChatReader.js'

const voice = { language: 'en-IN', speaker: 'simran_en_customer' }

function stopSpeech(playback) {
  if (!playback) return
  playback.controller.abort()
  playback.audio?.pause()
  if (playback.url) URL.revokeObjectURL(playback.url)
}

export default function SuperChatReader() {
  const [open, setOpen] = useState(false)
  const [connection, setConnection] = useState('idle')
  const [title, setTitle] = useState('')
  const [messages, setMessages] = useState([])
  const [unread, setUnread] = useState(0)
  const [apiKey, setApiKey] = useState('')
  const [readingId, setReadingId] = useState(null)
  const [connectionError, setConnectionError] = useState('')
  const [speechError, setSpeechError] = useState('')
  const session = useRef(null)
  const playback = useRef(null)
  const dialogOpen = useRef(false)

  useEffect(() => () => {
    session.current?.abort()
    stopSpeech(playback.current)
  }, [])

  const setDialogOpen = (nextOpen) => {
    dialogOpen.current = nextOpen
    setOpen(nextOpen)
    if (nextOpen) setUnread(0)
  }

  const connect = () => {
    if (session.current) return
    const controller = new AbortController()
    session.current = controller
    setConnection('connecting')
    setConnectionError('')
    setTitle('')
    setMessages([])
    setUnread(0)
    void watchSuperChats({
      signal: controller.signal,
      onConnect: (broadcastTitle) => {
        setTitle(broadcastTitle)
        setConnection('connected')
      },
      onMessages: (incoming) => {
        setMessages((previous) => [...incoming.slice().reverse(), ...previous].slice(0, 50))
        if (!dialogOpen.current) setUnread((count) => count + incoming.length)
      },
      onRetry: setConnectionError,
      onStop: (message) => {
        session.current = null
        setConnection('idle')
        setConnectionError(message)
      },
    })
  }

  const stopReading = () => {
    stopSpeech(playback.current)
    playback.current = null
    setReadingId(null)
  }

  const disconnect = () => {
    session.current?.abort()
    session.current = null
    stopReading()
    setConnection('idle')
    setTitle('')
    setUnread(0)
    setMessages([])
    setConnectionError('')
    setSpeechError('')
  }

  const read = async (message) => {
    if (playback.current || !apiKey.trim()) return
    const current = { controller: new AbortController() }
    playback.current = current
    setReadingId(message.id)
    setSpeechError('')
    const finish = (error) => {
      if (playback.current !== current || current.controller.signal.aborted) return
      stopReading()
      if (error) setSpeechError(error)
    }
    try {
      const amount = message.amount ? ` of ${message.amount}` : ''
      const comment = message.text ? `. ${message.text}` : '.'
      const text = `Super Chat${amount} from ${message.author}${comment}`
      const bytes = await synthesizeSpeech(apiKey.trim(), text, voice, current.controller.signal)
      if (current.controller.signal.aborted) return
      current.url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
      current.audio = new Audio(current.url)
      current.audio.onended = () => finish()
      current.audio.onerror = () => finish('Could not play the Super Chat audio.')
      await current.audio.play()
    } catch (error) {
      finish(error.message || 'Could not read the Super Chat aloud.')
    }
  }

  const connected = connection === 'connected'

  return (
    <>
      <Button
        size="small"
        fullWidth
        startIcon={<PaidOutlinedIcon />}
        onClick={() => setDialogOpen(true)}
        aria-haspopup="dialog"
        sx={{ borderTop: '1px solid', borderColor: 'divider', borderRadius: 0, flexShrink: 0 }}
      >
        Super Chat Reader{unread > 0 && ` · ${unread} new`}
      </Button>
      <Dialog open={open} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm" aria-labelledby="super-chat-title">
        <DialogTitle id="super-chat-title">Super Chat Reader</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Typography variant="body2">
              Connect the Google account hosting your YouTube live broadcast to see paid messages and their amounts.
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Button variant="contained" onClick={connect} disabled={connection !== 'idle'}>
                {connected ? 'Connected' : connection === 'connecting' ? 'Connecting…' : 'Connect YouTube'}
              </Button>
              {connection !== 'idle' && (
                <Button onClick={disconnect}>{connected ? 'Disconnect' : 'Cancel'}</Button>
              )}
              {title && <Typography variant="body2" color="text.secondary">{title}</Typography>}
            </Stack>
            {connectionError && <Alert severity="warning">{connectionError}</Alert>}
            <TextField
              type="password"
              size="small"
              label="Sarvam API key (optional)"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              helperText="Read aloud sends the selected viewer name, amount, and message to Sarvam. Audio plays locally."
            />
            {speechError && <Alert severity="warning">{speechError}</Alert>}
            <Box role="status">
              {messages.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  {connected ? 'Waiting for Super Chats…' : 'No Super Chats to display.'}
                </Typography>
              )}
            </Box>
            <Stack component="ul" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0, maxHeight: 320, overflowY: 'auto' }}>
              {messages.map((message) => (
                <Box component="li" key={message.id} sx={{ p: 1.5, borderLeft: 3, borderColor: 'warning.main', bgcolor: 'action.hover' }}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                    <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>{message.author}</Typography>
                    {message.amount && <Chip size="small" color="warning" label={message.amount} />}
                  </Stack>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
                    {message.text || 'No message attached.'}
                  </Typography>
                  {readingId === message.id ? (
                    <Button size="small" onClick={stopReading}>Stop reading</Button>
                  ) : (
                    <Button size="small" disabled={!apiKey.trim() || readingId !== null} onClick={() => read(message)}>
                      Read aloud
                    </Button>
                  )}
                </Box>
              ))}
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

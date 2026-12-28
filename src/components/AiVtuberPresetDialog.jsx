import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import CloseIcon from '@mui/icons-material/Close'
import FormControl from '@mui/material/FormControl'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import StopIcon from '@mui/icons-material/Stop'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import VisibilityIcon from '@mui/icons-material/Visibility'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import { AVATAR_PRESETS } from '../vrmAvatar.js'
import { connectAiVtuberReader } from '../aiVtuberReader.js'
import { loadSession } from '../auth.js'

const CONFIG_KEY = 'broadcast.aiVtuberPreset'
// Bulbul v4 Flash needs persona speaker IDs (<name>_<language>_<style>).
// Short v3 names like "shubh" are rejected by the API with HTTP 400.
const VOICES = [
  { id: 'shubh_enhi_companion', speaker: 'shubh_enhi_companion', label: 'Shubh — Hinglish', language: 'hi-IN' },
  { id: 'aparna_hi_customer', speaker: 'aparna_hi_customer', label: 'Aparna — Hindi', language: 'hi-IN' },
  { id: 'simran_en_customer', speaker: 'simran_en_customer', label: 'Simran — English (India)', language: 'en-IN' },
]

const loadConfig = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}')
    return {
      apiKey: typeof saved.apiKey === 'string' ? saved.apiKey : '',
      persona: typeof saved.persona === 'string' ? saved.persona : '',
      systemPrompt: typeof saved.systemPrompt === 'string' ? saved.systemPrompt : '',
      avatarId: AVATAR_PRESETS.some((p) => p.id === saved.avatarId)
        ? saved.avatarId
        : AVATAR_PRESETS[0]?.id || '',
      voiceId: VOICES.some((v) => v.id === saved.voiceId) ? saved.voiceId : VOICES[0].id,
      mode: saved.mode === 'all' ? 'all' : 'selected',
    }
  } catch (e) {
    return {
      apiKey: '',
      persona: '',
      systemPrompt: '',
      avatarId: AVATAR_PRESETS[0]?.id || '',
      voiceId: VOICES[0].id,
      mode: 'selected',
    }
  }
}

export default function AiVtuberPresetDialog({ open, onClose, onStart, onStop }) {
  if (!open) return null
  const [config, setConfig] = useState(loadConfig)
  const [showKey, setShowKey] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [messages, setMessages] = useState([])
  const [reader, setReader] = useState(null)
  const [sourceId, setSourceId] = useState(null)
  const [starting, setStarting] = useState(false)
  const [running, setRunning] = useState(false)

  const updateConfig = (patch) => {
    const next = { ...config, ...patch }
    setConfig(next)
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(next))
      setStorageError('')
    } catch (e) {
      setStorageError('Could not save this preset in browser storage.')
    }
    if (patch.mode) reader?.setMode(patch.mode)
  }

  const selectedAvatar = AVATAR_PRESETS.find((p) => p.id === config.avatarId)
  const selectedVoice = VOICES.find((v) => v.id === config.voiceId) || VOICES[0]
  const signedInEmail = loadSession()?.email || ''

  const start = async () => {
    if (starting || running) return
    setStarting(true)
    setError('')
    setStatus('Connecting to YouTube…')
    setMessages([])
    let controller = null
    try {
      if (!selectedAvatar) throw new Error('Choose a VTuber character.')
      if (typeof onStart !== 'function') throw new Error('The scene is not ready to add an AI VTuber source.')
      controller = await connectAiVtuberReader({
        apiKey: config.apiKey,
        mode: config.mode,
        voice: selectedVoice,
        persona: config.persona,
        systemPrompt: config.systemPrompt,
        onMessages: setMessages,
        onStatus: setStatus,
        onStopped: () => {
          setRunning(false)
          setReader(null)
          setSourceId(null)
        },
      })
      const nextSourceId = await onStart({
        controller,
        avatar: selectedAvatar,
      })
      setReader(controller)
      setSourceId(nextSourceId)
      setRunning(true)
      controller.start()
    } catch (e) {
      controller?.stop()
      setStatus('')
      setError(e?.message || 'Could not start the AI VTuber chat reader.')
    } finally {
      setStarting(false)
    }
  }

  const stop = () => {
    const id = sourceId
    setReader(null)
    setSourceId(null)
    setRunning(false)
    setMessages([])
    reader?.stop()
    if (id != null) onStop?.(id)
  }

  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        p: 1.25,
        bgcolor: '#18191d',
        border: '1px solid rgba(144,202,249,0.24)',
        borderRadius: 2,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography sx={{ flex: 1, fontSize: 14, fontWeight: 700 }}>
          AI VTuber — Chat Reader
        </Typography>
        <IconButton size="small" aria-label="Close AI VTuber" onClick={onClose} sx={{ color: 'rgba(255,255,255,0.6)' }}>
          <CloseIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,0.65)' }}>
          Connect your YouTube account, choose a character, and the VTuber will answer chat
          aloud. Replies are not posted to chat. A live stream is not required; when you are
          not live, the reader uses your latest broadcast chat.
        </Typography>
        {signedInEmail && (
          <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>
            YouTube account: {signedInEmail} — same Google account as your studio sign-in. Google
            only asks for read-only YouTube access the first time.
          </Typography>
        )}
        <Typography sx={{ fontSize: 10, color: 'rgba(255,255,255,0.45)' }}>
          The voice goes through the audio mixer. Turn on Monitor in the Audio mixer to hear it
          in your speakers.
        </Typography>
        <TextField
          fullWidth
          size="small"
          label="Your Sarvam API key"
          type={showKey ? 'text' : 'password'}
          value={config.apiKey}
          onChange={(e) => updateConfig({ apiKey: e.target.value })}
          autoComplete="off"
          helperText="Saved only in this browser; it is not included in the scene or preset export."
          InputProps={{
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  onClick={() => setShowKey((visible) => !visible)}
                  edge="end"
                >
                  {showKey ? <VisibilityOffIcon /> : <VisibilityIcon />}
                </IconButton>
              </InputAdornment>
            ),
          }}
        />
        {storageError && (
          <Typography role="alert" sx={{ fontSize: 10, color: '#ff8a80' }}>
            {storageError}
          </Typography>
        )}

        <Typography sx={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.72)' }}>
          Choose a character
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1 }}>
          {AVATAR_PRESETS.map((avatar) => {
            const selected = avatar.id === config.avatarId
            return (
              <Box
                key={avatar.id}
                component="button"
                type="button"
                aria-pressed={selected}
                onClick={() => updateConfig({ avatarId: avatar.id })}
                sx={{
                  p: 0,
                  overflow: 'hidden',
                  textAlign: 'left',
                  color: '#fff',
                  font: 'inherit',
                  cursor: 'pointer',
                  border: '1px solid',
                  borderColor: selected ? '#90caf9' : 'rgba(255,255,255,0.14)',
                  borderRadius: 1.5,
                  bgcolor: selected ? 'rgba(59,88,117,0.55)' : 'rgba(255,255,255,0.04)',
                }}
              >
                <Box
                  component="img"
                  src={avatar.thumb}
                  alt=""
                  sx={{ display: 'block', width: '100%', height: 110, objectFit: 'cover', objectPosition: 'center top' }}
                />
                <Typography sx={{ px: 0.75, py: 0.6, fontSize: 10.5 }}>
                  {avatar.name}
                </Typography>
              </Box>
            )
          })}
        </Box>

        <FormControl size="small" fullWidth>
          <InputLabel id="ai-vtuber-voice-label">Voice</InputLabel>
          <Select
            labelId="ai-vtuber-voice-label"
            label="Voice"
            value={config.voiceId}
            onChange={(e) => updateConfig({ voiceId: e.target.value })}
          >
            {VOICES.map((voice) => (
              <MenuItem key={voice.id} value={voice.id}>
                {voice.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <TextField
          fullWidth
          multiline
          minRows={2}
          maxRows={4}
          size="small"
          label="Train your AI (optional)"
          placeholder="Name: Riya. Cheerful gaming VTuber. Joke often, call viewers dost, talk in Hinglish."
          value={config.persona}
          onChange={(e) => updateConfig({ persona: e.target.value })}
          inputProps={{ maxLength: 600 }}
          helperText="Set the host name, personality, and rules. The AI uses these in every reply. Saved only in this browser."
        />

        <TextField
          fullWidth
          multiline
          minRows={3}
          maxRows={7}
          size="small"
          label="System prompt (optional)"
          placeholder="You are Riya, a friendly gaming VTuber. Always reply in Hinglish. Keep answers short and mention previous chat when relevant. Never discuss politics."
          value={config.systemPrompt}
          onChange={(e) => updateConfig({ systemPrompt: e.target.value })}
          inputProps={{ maxLength: 4000 }}
          helperText="Extra instructions sent as the AI's system prompt. The reader remembers the recent conversation and keeps context between replies. Restart the reader to apply changes to a running session."
        />

        <Box>
          <Typography sx={{ fontSize: 11, mb: 0.5, color: 'rgba(255,255,255,0.72)' }}>
            Chat reply mode
          </Typography>
          <ToggleButtonGroup
            exclusive
            fullWidth
            size="small"
            value={config.mode}
            onChange={(_, mode) => mode && updateConfig({ mode })}
          >
            <ToggleButton value="all" sx={{ textTransform: 'none', fontSize: 11 }}>
              All new messages
            </ToggleButton>
            <ToggleButton value="selected" sx={{ textTransform: 'none', fontSize: 11 }}>
              Selected messages
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
        <Typography sx={{ fontSize: 10, color: 'rgba(255,255,255,0.5)' }}>
          Wonder Broadcast uses read-only YouTube access to find your live or latest broadcast and
          read its chat. For each spoken reply, Sarvam AI receives the viewer’s display name and message.
          Automatic replies apply only to new messages. You can select earlier messages manually.{' '}
          <a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noopener noreferrer" style={{ color: '#8ab4ff' }}>
            Privacy Policy
          </a>
        </Typography>

        {(error || status) && (
          <Typography
            role={error ? 'alert' : 'status'}
            sx={{ fontSize: 11, color: error ? '#ff8a80' : 'rgba(255,255,255,0.75)' }}
          >
            {error || status}
          </Typography>
        )}

        {messages.length > 0 && (
          <Box
            aria-label="YouTube chat messages"
            sx={{
              maxHeight: 230,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 0.75,
              p: 1,
              borderRadius: 1.5,
              bgcolor: 'rgba(0,0,0,0.25)',
            }}
          >
            {[...messages].reverse().map((message) => (
              <Box
                key={message.id}
                sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75, minWidth: 0 }}
              >
                <Typography sx={{ flex: 1, minWidth: 0, fontSize: 10.5, overflowWrap: 'anywhere' }}>
                  <Box component="span" sx={{ fontWeight: 700 }}>{message.author}: </Box>
                  {message.text}
                </Typography>
                {reader && running && (
                  <Button
                    size="small"
                    onClick={() => {
                      if (!reader.replyToMessage(message.id)) {
                        setStatus('Could not queue this reply. Wait for the current reply to finish.')
                      }
                    }}
                    sx={{ minWidth: 0, px: 0.75, py: 0.1, fontSize: 9, textTransform: 'none' }}
                  >
                    {config.mode === 'selected' ? 'Reply aloud' : 'Replay'}
                  </Button>
                )}
              </Box>
            ))}
          </Box>
        )}
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, flexShrink: 0 }}>
        {running ? (
          <Button color="error" onClick={stop} startIcon={<StopIcon />}>
            Stop reader
          </Button>
        ) : (
          <Button
            variant="contained"
            onClick={start}
            disabled={starting || !config.apiKey.trim() || !selectedAvatar}
            startIcon={starting ? <CircularProgress size={15} color="inherit" /> : undefined}
          >
            {starting ? 'Connecting…' : 'Connect YouTube and start'}
          </Button>
        )}
        <Button onClick={onClose}>{running ? 'Close' : 'Cancel'}</Button>
      </Box>
    </Box>
  )
}

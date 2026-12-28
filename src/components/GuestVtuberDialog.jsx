import { useEffect, useId, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import {
  GUEST_VOICE_MODELS,
  GUEST_VOICES,
  normalizeGuestVoice,
  startGuestVoice,
} from '../guestVoice.js'

export function GuestVoicePicker({ value, onChange, disabled = false, compact = false }) {
  const modelId = useId()
  const voiceId = useId()
  const config = normalizeGuestVoice(value)
  const voices = GUEST_VOICES[config.model] || GUEST_VOICES['bulbul:v4-flash']
  const isV3 = config.model === 'bulbul:v3'
  return (
    <Stack spacing={compact ? 1 : 1.25}>
      <FormControl size="small" fullWidth disabled={disabled}>
        <InputLabel id={modelId}>Voice model</InputLabel>
        <Select
          labelId={modelId}
          label="Voice model"
          value={config.model}
          onChange={(event) => {
            const model = event.target.value
            onChange?.(normalizeGuestVoice({ model, speaker: model === 'bulbul:v3' ? 'shubh' : 'auto' }))
          }}
        >
          {GUEST_VOICE_MODELS.map((model) => (
            <MenuItem key={model.id} value={model.id}>
              {model.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <FormControl size="small" fullWidth disabled={disabled}>
        <InputLabel id={voiceId}>Voice</InputLabel>
        <Select
          labelId={voiceId}
          label="Voice"
          value={config.speaker}
          onChange={(event) => {
            onChange?.(normalizeGuestVoice({ model: config.model, speaker: event.target.value }))
          }}
          slotProps={{ menu: { slotProps: { paper: { sx: { maxHeight: 320 } } } } }}
        >
          {voices.map((voice) => (
            <MenuItem key={voice.speaker} value={voice.speaker}>
              {voice.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {!compact && (
        <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', lineHeight: 1.35 }}>
          {isV3
            ? 'Bulbul v3 voices speak the language detected from your microphone.'
            : config.speaker === 'auto'
              ? 'Auto picks a voice that matches the language detected from your microphone.'
              : 'This persona always replies in its own language.'}
        </Typography>
      )}
    </Stack>
  )
}

export function useGuestVoice(initialVoice) {
  const pending = useRef(null)
  const [apiKey, setApiKey] = useState('')
  const [voiceConfig, setVoiceConfigState] = useState(() => normalizeGuestVoice(initialVoice))
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const canStart = Boolean(apiKey.trim()) && !starting
  const setVoiceConfig = (next) => setVoiceConfigState(normalizeGuestVoice(next))

  useEffect(() => () => {
    const attempt = pending.current
    pending.current = null
    attempt?.stop()
  }, [])

  const start = ({ onAttach, onEnd, onReady }) => {
    if (!canStart || pending.current) return
    setStarting(true)
    setError('')
    let connection
    let linkedId
    try {
      connection = startGuestVoice(apiKey.trim(), {
        voice: voiceConfig,
        onEnd(message) {
          if (linkedId != null) onEnd(linkedId, connection, message)
          if (pending.current !== connection) return
          pending.current = null
          setStarting(false)
          if (message) setError(message)
        },
      })
      pending.current = connection
      void connection.ready.then(() => {
        if (pending.current !== connection) return
        linkedId = onAttach(connection)
        if (linkedId == null) {
          connection.stop('Could not attach the guest. Check that the scene is selected and has no active AI Guest VTuber.')
          return
        }
        pending.current = null
        setApiKey('')
        setStarting(false)
        onReady()
      }).catch(() => {
        if (pending.current === connection) connection.stop('Could not start the AI Guest VTuber.')
      })
    } catch (cause) {
      setError(cause.message || 'Could not start the AI Guest VTuber.')
      setStarting(false)
    }
  }

  return {
    apiKey, setApiKey, canStart, starting, error, start,
    voiceConfig, setVoiceConfig,
  }
}

export function GuestVoiceFields({ voice, previousError }) {
  return (
    <Stack spacing={1.25} sx={{ mt: 1 }}>
      <GuestVoicePicker
        value={voice.voiceConfig}
        onChange={voice.setVoiceConfig}
        disabled={voice.starting}
      />
      <TextField
        label="Sarvam API key"
        type="password"
        size="small"
        autoComplete="off"
        value={voice.apiKey}
        onChange={(event) => voice.setApiKey(event.target.value)}
        disabled={voice.starting}
        helperText="Enter your Sarvam key and allow microphone access. The key is never saved."
      />
      {voice.starting && <Typography variant="body2" role="status">Connecting to Sarvam…</Typography>}
      {!voice.starting && (voice.error || previousError) && (
        <Alert severity="warning">{voice.error || previousError}</Alert>
      )}
    </Stack>
  )
}

export default function GuestVtuberDialog({ source, onAttach, onEnd, onClose, onVoiceChange }) {
  const voice = useGuestVoice(source.guestVoiceConfig)
  const controller = source.guestVoiceController
  const [micMuted, setMicMuted] = useState(() => controller?.isMicMuted() ?? false)

  const changeVoice = (next) => {
    const normalized = normalizeGuestVoice(next)
    voice.setVoiceConfig(normalized)
    if (controller) {
      controller.setVoice?.(normalized)
      onVoiceChange?.(normalized)
    }
  }

  const toggleMic = () => {
    const next = !micMuted
    controller.setMicMuted(next)
    setMicMuted(next)
  }

  const startConversation = () => {
    onVoiceChange?.(voice.voiceConfig)
    voice.start({
      onAttach,
      onEnd,
      onReady: onClose,
    })
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="guest-vtuber-title">
      <DialogTitle id="guest-vtuber-title">AI Guest VTuber conversation</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2">
          Talk to the AI Guest VTuber using your microphone. The avatar's replies join this scene’s audio.
          Use headphones during the call.
        </Typography>
        {controller ? (
          <>
            <Typography variant="body2" role="status" sx={{ mt: 1, mb: 1 }}>
              Conversation connected. Voice changes apply to the next reply.
            </Typography>
            <GuestVoicePicker value={voice.voiceConfig} onChange={changeVoice} />
          </>
        ) : (
          <GuestVoiceFields voice={voice} previousError={source.guestVoiceError} />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{voice.starting ? 'Cancel' : 'Close'}</Button>
        {controller ? (
          <>
            <Button onClick={toggleMic}>{micMuted ? 'Unmute mic' : 'Mute mic'}</Button>
            <Button color="error" onClick={() => { controller.stop(); setMicMuted(false) }}>End conversation</Button>
          </>
        ) : (
          <Button
            variant="contained"
            onClick={startConversation}
            disabled={!voice.canStart}
          >
            Start conversation
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}

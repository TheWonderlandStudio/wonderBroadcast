import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { startGuestVoice } from '../guestVoice.js'

const AGENT_FIELDS = [
  { key: 'org_id', label: 'Organisation ID', fallback: import.meta.env.VITE_SARVAM_VOICE_ORG_ID },
  { key: 'workspace_id', label: 'Workspace ID', fallback: import.meta.env.VITE_SARVAM_VOICE_WORKSPACE_ID },
  { key: 'app_id', label: 'Voice Agent ID', fallback: import.meta.env.VITE_SARVAM_VOICE_APP_ID },
]
const validId = (value) => /^[A-Za-z0-9_-]+$/.test(value.trim())

export function useGuestVoice(initialConfig) {
  const pending = useRef(null)
  const [apiKey, setApiKey] = useState('')
  const [config, setConfig] = useState(() => Object.fromEntries(AGENT_FIELDS.map(({ key, fallback }) => [
    key, String(initialConfig?.[key] || fallback || ''),
  ])))
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const validConfig = AGENT_FIELDS.every(({ key }) => validId(config[key]))
  const canStart = Boolean(apiKey.trim()) && validConfig && !starting

  useEffect(() => () => {
    const attempt = pending.current
    pending.current = null
    attempt?.stop()
  }, [])

  const start = ({ onAttach, onEnd, onReady }) => {
    if (!canStart || pending.current) return
    setStarting(true)
    setError('')
    const agentConfig = Object.fromEntries(AGENT_FIELDS.map(({ key }) => [key, config[key].trim()]))
    let connection
    let linkedId
    try {
      connection = startGuestVoice({ apiKey: apiKey.trim(), config: agentConfig }, {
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
        linkedId = onAttach(connection, agentConfig)
        if (linkedId == null) {
          connection.stop('Could not attach the guest. Check that the scene is selected and has no active Guest VTuber.')
          return
        }
        pending.current = null
        setApiKey('')
        setStarting(false)
        onReady()
      }).catch(() => {
        if (pending.current === connection) connection.stop('Could not start the Guest VTuber.')
      })
    } catch (cause) {
      setError(cause.message || 'Could not start the Guest VTuber.')
      setStarting(false)
    }
  }

  return {
    apiKey, setApiKey, config, setConfig, validConfig, canStart, starting, error, start,
  }
}

export function GuestVoiceFields({ voice, previousError }) {
  const [detailsOpen, setDetailsOpen] = useState(() => !voice.validConfig)
  return (
    <Stack spacing={1.25} sx={{ mt: 1 }}>
      <TextField
        label="Sarvam API key"
        type="password"
        size="small"
        autoComplete="off"
        value={voice.apiKey}
        onChange={(event) => voice.setApiKey(event.target.value)}
        disabled={voice.starting}
        helperText="Use a key with access to your committed Sarvam Voice Agent. The key is used for the call and is never saved."
      />
      <Button
        size="small"
        onClick={() => setDetailsOpen(!detailsOpen)}
        aria-expanded={detailsOpen}
        sx={{ alignSelf: 'flex-start' }}
      >
        {detailsOpen ? 'Hide agent details' : 'Agent details'}
      </Button>
      {detailsOpen && (
        <Stack spacing={1}>
          {AGENT_FIELDS.map(({ key, label }) => (
            <TextField
              key={key}
              size="small"
              label={label}
              value={voice.config[key]}
              onChange={(event) => voice.setConfig({ ...voice.config, [key]: event.target.value })}
              disabled={voice.starting}
              error={Boolean(voice.config[key]) && !validId(voice.config[key])}
              required
            />
          ))}
        </Stack>
      )}
      {voice.starting && <Typography variant="body2" role="status">Connecting to Sarvam Voice Agents…</Typography>}
      {!voice.starting && (voice.error || previousError) && (
        <Alert severity="warning">{voice.error || previousError}</Alert>
      )}
    </Stack>
  )
}

export default function GuestVtuberDialog({ source, onAttach, onEnd, onClose }) {
  const voice = useGuestVoice(source.guestVoiceConfig)
  const controller = source.guestVoiceController
  const [micMuted, setMicMuted] = useState(() => controller?.isMicMuted() ?? false)

  const toggleMic = () => {
    const next = !micMuted
    controller.setMicMuted(next)
    setMicMuted(next)
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="guest-vtuber-title">
      <DialogTitle id="guest-vtuber-title">Guest VTuber conversation</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2">
          Talk to a Sarvam Voice Agent using your microphone. The avatar's replies join this scene’s audio.
          Use headphones during the call.
        </Typography>
        {controller
          ? <Typography variant="body2" role="status" sx={{ mt: 1 }}>Conversation connected.</Typography>
          : <GuestVoiceFields voice={voice} previousError={source.guestVoiceError} />}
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
            onClick={() => voice.start({ onAttach, onEnd, onReady: onClose })}
            disabled={!voice.canStart}
          >
            Start conversation
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}

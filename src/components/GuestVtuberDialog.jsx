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

export function useGuestVoice() {
  const pending = useRef(null)
  const [apiKey, setApiKey] = useState('')
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const canStart = Boolean(apiKey.trim()) && !starting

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
  }
}

export function GuestVoiceFields({ voice, previousError }) {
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
        helperText="Enter your Sarvam key and allow microphone access. The key is never saved."
      />
      {voice.starting && <Typography variant="body2" role="status">Connecting to Sarvam…</Typography>}
      {!voice.starting && (voice.error || previousError) && (
        <Alert severity="warning">{voice.error || previousError}</Alert>
      )}
    </Stack>
  )
}

export default function GuestVtuberDialog({ source, onAttach, onEnd, onClose }) {
  const voice = useGuestVoice()
  const controller = source.guestVoiceController
  const [micMuted, setMicMuted] = useState(() => controller?.isMicMuted() ?? false)

  const toggleMic = () => {
    const next = !micMuted
    controller.setMicMuted(next)
    setMicMuted(next)
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="guest-vtuber-title">
      <DialogTitle id="guest-vtuber-title">AI Guest VTuber conversation</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2">
          Talk to the AI Guest VTuber using your microphone. The avatar's replies join this scene’s audio.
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

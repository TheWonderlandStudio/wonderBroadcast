import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { startGuestVoice } from '../guestVoice.js'

export default function GuestVtuberDialog({ session, source, onAttach, onEnd, onClose }) {
  const pending = useRef(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const [micMuted, setMicMuted] = useState(() => source?.guestVoiceController?.isMicMuted() ?? false)
  const controller = source?.guestVoiceController

  useEffect(() => () => {
    const attempt = pending.current
    pending.current = null
    attempt?.stop()
  }, [])

  const start = () => {
    if (pending.current || controller) return
    setStarting(true)
    setError('')
    setMicMuted(false)
    let connection
    let linkedId
    try {
      connection = startGuestVoice(session, {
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
          connection.stop('The selected scene or source is no longer available.')
          return
        }
        pending.current = null
        onClose()
      }).catch(() => {})
    } catch (cause) {
      setError(cause.message || 'Could not start the Guest VTuber.')
      setStarting(false)
    }
  }

  const toggleMic = () => {
    const next = !micMuted
    controller.setMicMuted(next)
    setMicMuted(next)
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="guest-vtuber-title">
      <DialogTitle id="guest-vtuber-title">Guest VTuber</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          <Typography variant="body2">
            Talk to a Sarvam Voice Agent using your microphone. Its replies animate the avatar
            and join this scene’s audio. Use headphones to avoid feeding its voice back into the mic.
          </Typography>
          {session?.token ? (
            <Typography variant="body2" role="status" color="text.secondary">
              {controller ? 'Conversation connected.' : starting ? 'Connecting to Sarvam Voice Agents…' : 'Start a conversation when you’re ready.'}
            </Typography>
          ) : <Alert severity="info">Sign in with an authorized Google account to start a Guest VTuber conversation.</Alert>}
          {(error || source?.guestVoiceError) && !controller && !starting && (
            <Alert severity="warning">{error || source.guestVoiceError}</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{starting ? 'Cancel' : 'Close'}</Button>
        {controller ? (
          <>
            <Button onClick={toggleMic}>{micMuted ? 'Unmute mic' : 'Mute mic'}</Button>
            <Button color="error" onClick={() => controller.stop()}>End conversation</Button>
          </>
        ) : (
          <Button variant="contained" onClick={start} disabled={!session?.token || starting}>
            Start conversation
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}

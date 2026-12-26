import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import VideocamIcon from '@mui/icons-material/Videocam'
import FileCopyIcon from '@mui/icons-material/FileCopy'
import { createGuestCameraSession } from '../peerCamera.js'

const statusText = {
  connecting: 'Preparing a private connection code…',
  'answer-ready': 'Send this connection code back to the host. Video connects after they paste it.',
  connected: 'Camera is connected and being shared.',
  disconnected: 'The connection was interrupted. You can generate a new code.',
}

export default function RemoteCameraJoin({ offerCode }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const sessionRef = useRef(null)
  const sessionGeneration = useRef(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [answerCode, setAnswerCode] = useState('')
  const [copied, setCopied] = useState(false)
  const [previewReady, setPreviewReady] = useState(false)

  useEffect(() => {
    if (videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current
  }, [previewReady])

  useEffect(
    () => () => {
      sessionGeneration.current += 1
      sessionRef.current?.close()
      streamRef.current?.getTracks().forEach((track) => track.stop())
    },
    [],
  )

  const startPreview = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = stream
      setPreviewReady(true)
    } catch (err) {
      setError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access in your browser and try again.'
          : err?.name === 'NotFoundError'
            ? 'No camera was found on this device.'
            : err?.message || 'Could not start the camera.',
      )
    }
  }

  const connectCamera = async () => {
    if (!offerCode || !streamRef.current) return
    sessionRef.current?.close()
    setError('')
    setAnswerCode('')
    setCopied(false)
    setStatus('connecting')
    const generation = ++sessionGeneration.current
    try {
      const session = await createGuestCameraSession(
        offerCode,
        streamRef.current,
        (next, message) => {
          if (generation !== sessionGeneration.current) return
          setStatus(next)
          if (next === 'error') setError(message || 'Could not connect the camera.')
        },
      )
      if (generation !== sessionGeneration.current) {
        session.close()
        return
      }
      sessionRef.current = session
      setAnswerCode(session.answerCode)
      setStatus('answer-ready')
    } catch (err) {
      setStatus('error')
      setError(err?.message || 'Peer-to-peer camera is not supported in this browser.')
    }
  }

  const stopSharing = () => {
    sessionGeneration.current += 1
    sessionRef.current?.close()
    sessionRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setPreviewReady(false)
    setStatus('')
    setError('')
    setAnswerCode('')
    setCopied(false)
  }

  const canConnect = previewReady && !['connecting', 'answer-ready', 'connected'].includes(status)

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        p: 2,
        bgcolor: '#101116',
        color: '#fff',
      }}
    >
      <Paper
        elevation={8}
        sx={{
          width: 'min(100%, 560px)',
          p: { xs: 2, sm: 3 },
          bgcolor: '#1b1d24',
          color: 'inherit',
          border: '1px solid rgba(255,255,255,0.12)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75 }}>
          <VideocamIcon color="primary" />
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Share your camera
          </Typography>
        </Box>
        <Typography sx={{ color: 'rgba(255,255,255,0.68)', fontSize: 13, mb: 2 }}>
          Preview your camera first. It will only be shared with the person who sent this invite
          when you choose Connect camera.
        </Typography>
        <Box
          sx={{
            aspectRatio: '16 / 9',
            bgcolor: '#08090b',
            borderRadius: 1.5,
            overflow: 'hidden',
            display: 'grid',
            placeItems: 'center',
            mb: 1.5,
          }}
        >
          {previewReady ? (
            <Box
              component="video"
              ref={videoRef}
              autoPlay
              muted
              playsInline
              sx={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : (
            <Typography sx={{ color: 'rgba(255,255,255,0.45)', fontSize: 12 }}>
              Camera preview will appear here.
            </Typography>
          )}
        </Box>
        {error && (
          <Typography role="alert" sx={{ color: '#ff8a80', fontSize: 12, mb: 1.25 }}>
            {error}
          </Typography>
        )}
        {status && status !== 'error' && (
          <Typography aria-live="polite" sx={{ color: '#90caf9', fontSize: 12, mb: 1.25 }}>
            {statusText[status] || status}
          </Typography>
        )}
        {answerCode && (
          <TextField
            fullWidth
            multiline
            minRows={3}
            maxRows={6}
            size="small"
            label="Connection code to send back to host"
            value={answerCode}
            InputProps={{ readOnly: true }}
            sx={{ mb: 1.25, '& textarea': { fontFamily: 'monospace', fontSize: 10 } }}
          />
        )}
        {!offerCode && (
          <Typography role="alert" sx={{ color: '#ff8a80', fontSize: 12, mb: 1.25 }}>
            This camera invite link is invalid.
          </Typography>
        )}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {!previewReady ? (
            <Button variant="contained" onClick={startPreview} disabled={!offerCode}>
              Preview camera
            </Button>
          ) : (
            <>
              <Button variant="contained" onClick={connectCamera} disabled={!canConnect}>
                {status === 'error' || status === 'disconnected' ? 'Generate a new code' : 'Connect camera'}
              </Button>
              {answerCode && (
                <Button
                  color="inherit"
                  startIcon={<FileCopyIcon />}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(answerCode)
                      setCopied(true)
                      setError('')
                    } catch {
                      setError('Could not copy the code. Select and copy it manually.')
                    }
                  }}
                >
                  {copied ? 'Copied' : 'Copy code'}
                </Button>
              )}
              <Button color="inherit" onClick={stopSharing}>
                Stop camera
              </Button>
            </>
          )}
        </Box>
        <Typography sx={{ color: 'rgba(255,255,255,0.45)', fontSize: 11, mt: 2 }}>
          Keep this tab open while sharing. Send the code above to the host so the browsers can
          finish connecting. Video stays peer-to-peer; no signaling server is used.
        </Typography>
      </Paper>
    </Box>
  )
}

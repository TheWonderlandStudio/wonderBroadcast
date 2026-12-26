import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import VideocamIcon from '@mui/icons-material/Videocam'
import { createGuestCameraSession } from '../peerCamera.js'

const statusText = {
  connecting: 'Connecting to the host through PeerJS…',
  connected: 'Camera is connected and being shared.',
  disconnected: 'The connection was interrupted. You can try connecting again.',
}

export default function RemoteCameraJoin({ peerId }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const sessionRef = useRef(null)
  const sessionGeneration = useRef(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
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
    if (!peerId || !streamRef.current) return
    sessionRef.current?.close()
    setError('')
    setStatus('connecting')
    const generation = ++sessionGeneration.current
    try {
      const session = await createGuestCameraSession(
        peerId,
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
    } catch (err) {
      setStatus('error')
      setError(err?.message || 'Could not connect through PeerJS.')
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
  }

  const canConnect = previewReady && !['connecting', 'connected'].includes(status)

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
        {!peerId && (
          <Typography role="alert" sx={{ color: '#ff8a80', fontSize: 12, mb: 1.25 }}>
            This camera invite link is invalid.
          </Typography>
        )}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {!previewReady ? (
            <Button variant="contained" onClick={startPreview} disabled={!peerId}>
              Preview camera
            </Button>
          ) : (
            <>
              <Button variant="contained" onClick={connectCamera} disabled={!canConnect}>
                {status === 'error' || status === 'disconnected' ? 'Try connecting again' : 'Connect camera'}
              </Button>
              <Button color="inherit" onClick={stopSharing}>
                Stop camera
              </Button>
            </>
          )}
        </Box>
        <Typography sx={{ color: 'rgba(255,255,255,0.45)', fontSize: 11, mt: 2 }}>
          Keep this tab open while sharing. PeerJS helps the browsers find each other; camera video
          travels directly between them using WebRTC.
        </Typography>
      </Paper>
    </Box>
  )
}

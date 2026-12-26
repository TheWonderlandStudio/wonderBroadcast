import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Select from '@mui/material/Select'
import Typography from '@mui/material/Typography'
import FaceIcon from '@mui/icons-material/Face'
import VideocamIcon from '@mui/icons-material/Videocam'
import VideocamOffIcon from '@mui/icons-material/VideocamOff'
import MicIcon from '@mui/icons-material/Mic'
import MicOffIcon from '@mui/icons-material/MicOff'
import AvatarCanvas from './AvatarCanvas.jsx'
import { AVATAR_PRESETS } from '../vrmAvatar.js'
import { createGuestCameraSession } from '../peerCamera.js'

const statusText = {
  connecting: 'Connecting to the host through PeerJS…',
  connected: 'Camera is connected and being shared.',
  disconnected: 'The connection was interrupted. You can try connecting again.',
}

export default function RemoteCameraJoin({ peerId, mode = 'camera' }) {
  const isVtuber = mode === 'vtuber'
  const videoRef = useRef(null)
  const avatarStageRef = useRef(null)
  const streamRef = useRef(null)
  const sessionRef = useRef(null)
  const sessionGeneration = useRef(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [previewReady, setPreviewReady] = useState(false)
  const [cameraEnabled, setCameraEnabled] = useState(true)
  const [microphoneEnabled, setMicrophoneEnabled] = useState(false)
  const [avatarPresetId, setAvatarPresetId] = useState(AVATAR_PRESETS[0].id)
  const [avatarReady, setAvatarReady] = useState(false)
  const [outputReady, setOutputReady] = useState(false)
  const [trackingStatus, setTrackingStatus] = useState({ status: 'off', error: '' })
  const avatarPreset =
    AVATAR_PRESETS.find((preset) => preset.id === avatarPresetId) || AVATAR_PRESETS[0]

  useEffect(() => {
    if (!isVtuber && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
    }
  }, [previewReady, isVtuber])

  useEffect(() => {
    if (!isVtuber || !previewReady) return undefined
    const canvas = avatarStageRef.current?.querySelector('canvas[data-avatar-canvas]')
    if (!canvas) return undefined
    let outputStream
    try {
      outputStream = canvas.captureStream(30)
      streamRef.current = outputStream
      setOutputReady(true)
    } catch (err) {
      setError(err?.message || 'Could not start the VTuber video output.')
    }
    return () => {
      outputStream?.getTracks().forEach((track) => track.stop())
      if (streamRef.current === outputStream) streamRef.current = null
    }
  }, [isVtuber, previewReady])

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
    if (isVtuber) {
      setCameraEnabled(true)
      setMicrophoneEnabled(false)
      setAvatarReady(false)
      setOutputReady(false)
      setPreviewReady(true)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = stream
      setCameraEnabled(true)
      setMicrophoneEnabled(false)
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
    sessionRef.current = null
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

  const toggleCamera = () => {
    if (isVtuber) {
      setCameraEnabled((enabled) => !enabled)
      return
    }
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track || track.readyState !== 'live') return
    track.enabled = !track.enabled
    setCameraEnabled(track.enabled)
  }

  const toggleMicrophone = async () => {
    const currentTrack = streamRef.current?.getAudioTracks()[0]
    if (currentTrack?.readyState === 'live') {
      currentTrack.enabled = !currentTrack.enabled
      setMicrophoneEnabled(currentTrack.enabled)
      return
    }
    if (!streamRef.current) {
      setError('Wait for the VTuber preview to finish loading before turning on the microphone.')
      return
    }

    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      const track = audioStream.getAudioTracks()[0]
      if (!track || !streamRef.current) {
        audioStream.getTracks().forEach((item) => item.stop())
        throw new Error('No microphone track was returned by the browser.')
      }
      track.enabled = true
      streamRef.current.addTrack(track)
      setMicrophoneEnabled(true)
      if (sessionRef.current || status === 'connecting' || status === 'connected') {
        await connectCamera()
      }
    } catch (err) {
      setError(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow microphone access and try again.'
          : err?.name === 'NotFoundError'
            ? 'No microphone was found on this device.'
            : err?.message || 'Could not start the microphone.',
      )
    }
  }

  const stopSharing = () => {
    sessionGeneration.current += 1
    sessionRef.current?.close()
    sessionRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setPreviewReady(false)
    setCameraEnabled(true)
    setMicrophoneEnabled(false)
    setAvatarReady(false)
    setOutputReady(false)
    setTrackingStatus({ status: 'off', error: '' })
    setStatus('')
    setError('')
  }

  const vtuberReady =
    !isVtuber || (avatarReady && outputReady && (!cameraEnabled || trackingStatus.status === 'active'))
  const canConnect =
    previewReady && vtuberReady && !['connecting', 'connected'].includes(status)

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
          {isVtuber ? <FaceIcon color="primary" /> : <VideocamIcon color="primary" />}
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {isVtuber ? 'Share your VTuber' : 'Share your camera'}
          </Typography>
        </Box>
        <Typography sx={{ color: 'rgba(255,255,255,0.68)', fontSize: 13, mb: 2 }}>
          {isVtuber
            ? 'Choose an avatar and preview it first. Your webcam tracks your face and hands locally; only the rendered avatar is sent when you connect.'
            : 'Preview your camera first. It will only be shared with the person who sent this invite when you choose Connect camera.'}
        </Typography>
        {isVtuber && (
          <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
            <InputLabel id="guest-vtuber-avatar-label">Avatar</InputLabel>
            <Select
              labelId="guest-vtuber-avatar-label"
              label="Avatar"
              value={avatarPresetId}
              onChange={(event) => {
                setAvatarPresetId(event.target.value)
                setAvatarReady(false)
                setError('')
              }}
            >
              {AVATAR_PRESETS.map((preset) => (
                <MenuItem key={preset.id} value={preset.id}>
                  {preset.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
        <Box
          ref={isVtuber ? avatarStageRef : undefined}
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
            isVtuber ? (
              <AvatarCanvas
                url={avatarPreset.url}
                fallbackUrl={avatarPreset.fallbackUrl}
                motion={{ enabled: cameraEnabled }}
                onMotionStatus={setTrackingStatus}
                onReady={() => setAvatarReady(true)}
                label="Guest VTuber preview"
              />
            ) : (
              <Box
                component="video"
                ref={videoRef}
                autoPlay
                muted
                playsInline
                sx={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            )
          ) : (
            <Typography sx={{ color: 'rgba(255,255,255,0.45)', fontSize: 12 }}>
              {isVtuber ? 'VTuber preview will appear here.' : 'Camera preview will appear here.'}
            </Typography>
          )}
        </Box>
        {isVtuber && previewReady && (
          <Typography
            aria-live="polite"
            sx={{
              color: trackingStatus.error ? '#ff8a80' : 'rgba(255,255,255,0.6)',
              fontSize: 11,
              mb: 1.25,
            }}
          >
            {trackingStatus.error ||
              (trackingStatus.status === 'loading'
                ? 'Starting webcam face and hand tracking…'
                : trackingStatus.status === 'active'
                  ? 'Face and hand tracking is on.'
                  : 'Tracking is paused; the avatar will idle.')}
          </Typography>
        )}
        {error && (
          <Typography role="alert" sx={{ color: '#ff8a80', fontSize: 12, mb: 1.25 }}>
            {error}
          </Typography>
        )}
        {status && status !== 'error' && (
          <Typography aria-live="polite" sx={{ color: '#90caf9', fontSize: 12, mb: 1.25 }}>
            {isVtuber
              ? status === 'connected'
                ? 'Your VTuber is connected and being shared.'
                : status === 'connecting'
                  ? 'Connecting your VTuber to the host through PeerJS…'
                  : 'The connection was interrupted. You can try connecting again.'
              : statusText[status] || status}
          </Typography>
        )}
        {!peerId && (
          <Typography role="alert" sx={{ color: '#ff8a80', fontSize: 12, mb: 1.25 }}>
            This guest invite link is invalid.
          </Typography>
        )}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {!previewReady ? (
            <Button variant="contained" onClick={startPreview} disabled={!peerId}>
              {isVtuber ? 'Preview VTuber' : 'Preview camera'}
            </Button>
          ) : (
            <>
              <Button variant="contained" onClick={connectCamera} disabled={!canConnect}>
                {status === 'error' || status === 'disconnected'
                  ? 'Try connecting again'
                  : isVtuber
                    ? 'Connect VTuber'
                    : 'Connect camera'}
              </Button>
              <Button
                color={cameraEnabled ? 'inherit' : 'warning'}
                onClick={toggleCamera}
                startIcon={cameraEnabled ? <VideocamIcon /> : <VideocamOffIcon />}
              >
                {isVtuber
                  ? cameraEnabled
                    ? 'Pause tracking'
                    : 'Resume tracking'
                  : cameraEnabled
                    ? 'Turn camera off'
                    : 'Turn camera on'}
              </Button>
              <Button
                color={microphoneEnabled ? 'inherit' : 'warning'}
                onClick={toggleMicrophone}
                disabled={isVtuber && !outputReady}
                startIcon={microphoneEnabled ? <MicIcon /> : <MicOffIcon />}
              >
                {microphoneEnabled ? 'Turn mic off' : 'Turn mic on'}
              </Button>
              <Button color="inherit" onClick={stopSharing}>
                Stop sharing
              </Button>
            </>
          )}
        </Box>
        <Typography sx={{ color: 'rgba(255,255,255,0.45)', fontSize: 11, mt: 2 }}>
          {isVtuber
            ? 'Keep this tab open while sharing. PeerJS helps the browsers find each other; the rendered avatar and optional microphone travel directly using WebRTC.'
            : 'Keep this tab open while sharing. PeerJS helps the browsers find each other; camera and microphone media travel directly between them using WebRTC.'}{' '}
          Turning on the mic after connecting briefly reconnects so its audio track can be added.
        </Typography>
      </Paper>
    </Box>
  )
}

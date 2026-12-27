import { useCallback, useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Typography from '@mui/material/Typography'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import FaceIcon from '@mui/icons-material/Face'
import MicIcon from '@mui/icons-material/Mic'
import MicOffIcon from '@mui/icons-material/MicOff'
import VideocamIcon from '@mui/icons-material/Videocam'
import VideocamOffIcon from '@mui/icons-material/VideocamOff'
import AvatarCanvas from './AvatarCanvas.jsx'
import { AVATAR_PRESETS } from '../vrmAvatar.js'
import { createGuestCameraSession } from '../peerCamera.js'

const videoSelectSx = {
  '& .MuiOutlinedInput-root': { bgcolor: 'rgba(255,255,255,0.04)', fontSize: 13 },
  '& .MuiInputLabel-root': { fontSize: 13 },
  '& .MuiSelect-select': { py: 1 },
}

const deviceLabel = (device, index, fallback) =>
  device.label || `${fallback} ${index + 1}`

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
  const [previewAspect, setPreviewAspect] = useState(16 / 9)
  const retryRef = useRef({ count: 0, timer: null })
  const [cameraEnabled, setCameraEnabled] = useState(true)
  const [microphoneEnabled, setMicrophoneEnabled] = useState(false)
  const [cameras, setCameras] = useState([])
  const [microphones, setMicrophones] = useState([])
  const [cameraId, setCameraId] = useState('')
  const [microphoneId, setMicrophoneId] = useState('')
  const [switching, setSwitching] = useState(false)
  const [avatarPresetId, setAvatarPresetId] = useState(AVATAR_PRESETS[0].id)
  const [avatarReady, setAvatarReady] = useState(false)
  const [outputReady, setOutputReady] = useState(false)
  const [trackingStatus, setTrackingStatus] = useState({ status: 'off', error: '' })
  const avatarPreset =
    AVATAR_PRESETS.find((preset) => preset.id === avatarPresetId) || AVATAR_PRESETS[0]

  const refreshDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return
      const devices = await navigator.mediaDevices.enumerateDevices()
      const nextCameras = devices.filter((d) => d.kind === 'videoinput')
      const nextMics = devices.filter((d) => d.kind === 'audioinput')
      setCameras(nextCameras)
      setMicrophones(nextMics)
      setCameraId((prev) =>
        nextCameras.some((d) => d.deviceId === prev) ? prev : nextCameras[0]?.deviceId || '',
      )
      setMicrophoneId((prev) =>
        nextMics.some((d) => d.deviceId === prev) ? prev : nextMics[0]?.deviceId || '',
      )
    } catch (e) {}
  }, [])

  useEffect(() => {
    refreshDevices()
    const onChange = () => refreshDevices()
    navigator.mediaDevices?.addEventListener?.('devicechange', onChange)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', onChange)
  }, [refreshDevices])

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
      clearTimeout(retryRef.current.timer)
      retryRef.current.timer = null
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
        video: {
          ...(cameraId ? { deviceId: { ideal: cameraId } } : {}),
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = stream
      setCameraEnabled(true)
      setMicrophoneEnabled(false)
      setPreviewAspect(16 / 9)
      setPreviewReady(true)
      refreshDevices()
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

  const clearReconnect = () => {
    const retry = retryRef.current
    if (retry.timer) {
      clearTimeout(retry.timer)
      retry.timer = null
    }
  }

  const scheduleReconnect = (generation, message = '') => {
    const retry = retryRef.current
    if (generation !== sessionGeneration.current || retry.timer) return
    if (/invite is (?:not active|invalid)/i.test(message) || retry.count >= 3) return
    retry.count += 1
    retry.timer = setTimeout(() => {
      retry.timer = null
      if (generation !== sessionGeneration.current) return
      const liveVideo = streamRef.current?.getVideoTracks().some((track) => track.readyState === 'live')
      if (!liveVideo) return
      connectCamera({ retry: true })
    }, 1200)
  }

  const connectCamera = async ({ retry = false } = {}) => {
    if (!peerId || !streamRef.current) return
    clearReconnect()
    if (!retry) {
      retryRef.current.count = 0
      setError('')
    }
    sessionRef.current?.close()
    sessionRef.current = null
    setStatus('connecting')
    const generation = ++sessionGeneration.current
    const handleStatus = (next, message = '') => {
      if (generation !== sessionGeneration.current) return
      if (next === 'error' || next === 'disconnected') {
        setStatus(next)
        const willRetry =
          retryRef.current.count < 3 && !/invite is (?:not active|invalid)/i.test(message)
        const fallback = message || 'The camera connection was interrupted.'
        setError(willRetry ? `${fallback} Reconnecting automatically…` : fallback)
        scheduleReconnect(generation, message)
        return
      }
      if (next === 'connected') {
        retryRef.current.count = 0
        clearReconnect()
        setError('')
      }
      setStatus(next)
    }
    const track = streamRef.current.getVideoTracks()[0]
    const settings = track?.getSettings?.() || {}
    try {
      const session = await createGuestCameraSession(
        peerId,
        streamRef.current,
        handleStatus,
        { width: settings.width || 0, height: settings.height || 0 },
      )
      if (generation !== sessionGeneration.current) {
        session.close()
        return
      }
      sessionRef.current = session
    } catch (err) {
      if (generation !== sessionGeneration.current) return
      const message = err?.message || 'Could not connect through PeerJS.'
      setStatus('error')
      handleStatus('error', message)
    }
  }

  const switchCamera = async (nextId) => {
    setCameraId(nextId)
    setError('')
    if (isVtuber || !previewReady || !nextId || nextId === cameraId) return
    setSwitching(true)
    try {
      const cap = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { ideal: nextId }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      const nextTrack = cap.getVideoTracks()[0]
      const stream = streamRef.current
      if (!stream || !nextTrack) {
        cap.getTracks().forEach((track) => track.stop())
        return
      }
      nextTrack.enabled = cameraEnabled
      stream.getVideoTracks().forEach((track) => {
        stream.removeTrack(track)
        track.stop()
      })
      stream.addTrack(nextTrack)
      if (videoRef.current) videoRef.current.srcObject = stream
      if (sessionRef.current) {
        const swapped = await sessionRef.current.setVideoTrack(nextTrack)
        if (!swapped) await connectCamera()
      }
    } catch (err) {
      setError(err?.message || 'Could not switch the camera.')
    } finally {
      setSwitching(false)
    }
  }

  const getMicrophoneTrack = async (deviceId) => {
    const constraints = {
      audio: deviceId ? { deviceId: { ideal: deviceId } } : true,
      video: false,
    }
    let audioStream
    try {
      audioStream = await navigator.mediaDevices.getUserMedia(constraints)
    } catch (err) {
      if (err?.name === 'OverconstrainedError' && deviceId) {
        audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      } else {
        throw err
      }
    }
    const track = audioStream.getAudioTracks()[0]
    if (!track) {
      audioStream.getTracks().forEach((item) => item.stop())
      throw new Error('No microphone track was returned by the browser.')
    }
    return track
  }

  const switchMicrophone = async (nextId) => {
    setMicrophoneId(nextId)
    setError('')
    const stream = streamRef.current
    if (!nextId || !previewReady || !stream || !microphoneEnabled) return
    setSwitching(true)
    try {
      const nextTrack = await getMicrophoneTrack(nextId)
      nextTrack.enabled = true
      stream.getAudioTracks().forEach((track) => {
        stream.removeTrack(track)
        track.stop()
      })
      stream.addTrack(nextTrack)
      if (sessionRef.current) {
        const swapped = await sessionRef.current.setAudioTrack(nextTrack)
        if (!swapped) await connectCamera()
      }
    } catch (err) {
      setError(err?.message || 'Could not switch the microphone.')
    } finally {
      setSwitching(false)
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
      setError('Wait for the preview to finish loading before turning on the microphone.')
      return
    }

    try {
      const track = await getMicrophoneTrack(microphoneId)
      track.enabled = true
      if (!streamRef.current) {
        track.stop()
        return
      }
      streamRef.current.addTrack(track)
      setMicrophoneEnabled(true)
      refreshDevices()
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
    clearReconnect()
    retryRef.current.count = 0
    sessionRef.current?.close()
    sessionRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setPreviewAspect(16 / 9)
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
  const isLive = status === 'connected'
  const isConnecting = status === 'connecting'

  const statusMessage = isVtuber
    ? status === 'connected'
      ? 'Your VTuber is connected and being shared.'
      : status === 'connecting'
        ? 'Connecting your VTuber to the host through PeerJS…'
        : status === 'disconnected'
          ? 'The connection was interrupted. Reconnecting automatically…'
          : ''
    : status === 'connecting'
      ? 'Connecting to the host through PeerJS…'
      : status === 'connected'
        ? 'Camera is connected and being shared.'
        : status === 'disconnected'
          ? 'The connection was interrupted. Reconnecting automatically…'
          : ''
  const busy = ['connecting', 'connected'].includes(status)

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1.5,
        p: { xs: 1.5, sm: 2.5 },
        color: '#fff',
        bgcolor: '#0c0d12',
      }}
    >
      <Box
        sx={{
          width: '100%',
          maxWidth: 1060,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box
            component="img"
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt="Wonder Broadcast"
            sx={{ width: 30, height: 30 }}
          />
          <Typography sx={{ fontSize: 14, fontWeight: 700, letterSpacing: 0.2 }}>
            Wonder Broadcast
          </Typography>
        </Box>
      </Box>

      <Box
        sx={{
          width: '100%',
          maxWidth: 1060,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.8fr) minmax(290px, 1fr)' },
          borderRadius: 3,
          overflow: 'hidden',
          bgcolor: '#15171e',
          border: '1px solid rgba(255,255,255,0.1)',
          boxShadow: '0 22px 60px rgba(0,0,0,0.5)',
        }}
      >
        <Box
          ref={isVtuber ? avatarStageRef : undefined}
          sx={{
            position: 'relative',
            aspectRatio: isVtuber ? '16 / 9' : previewAspect,
            width: '100%',
            bgcolor: '#05060a',
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden',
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
                onLoadedMetadata={(event) => {
                  const { videoWidth, videoHeight } = event.currentTarget
                  if (videoWidth > 0 && videoHeight > 0) {
                    setPreviewAspect(videoWidth / videoHeight)
                  }
                }}
                sx={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            )
          ) : (
            <Box sx={{ textAlign: 'center', px: 2 }}>
              {isVtuber ? (
                <FaceIcon sx={{ fontSize: 54, color: 'rgba(144,202,249,0.4)', mb: 1 }} />
              ) : (
                <VideocamIcon sx={{ fontSize: 54, color: 'rgba(144,202,249,0.4)', mb: 1 }} />
              )}
              <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.75)' }}>
                {isVtuber ? 'Your VTuber preview will show here' : 'Your camera preview will show here'}
              </Typography>
              <Typography sx={{ mt: 0.5, fontSize: 11.5, color: 'rgba(255,255,255,0.45)' }}>
                Press “{isVtuber ? 'Start preview' : 'Start camera'}” to check your look before you connect.
              </Typography>
            </Box>
          )}
          {isLive && (
            <Box
              sx={{
                position: 'absolute',
                top: 12,
                left: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                px: 1.1,
                py: 0.45,
                borderRadius: 5,
                fontSize: 11,
                fontWeight: 700,
                bgcolor: 'rgba(12,24,16,0.82)',
                color: '#81c784',
                border: '1px solid rgba(129,199,132,0.4)',
              }}
            >
              <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#4caf50' }} />
              Live to host
            </Box>
          )}
          {isConnecting && (
            <Box
              sx={{
                position: 'absolute',
                top: 12,
                left: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                px: 1.1,
                py: 0.45,
                borderRadius: 5,
                fontSize: 11,
                fontWeight: 600,
                bgcolor: 'rgba(20,24,34,0.82)',
                color: '#90caf9',
                border: '1px solid rgba(144,202,249,0.35)',
              }}
            >
              <CircularProgress size={10} color="inherit" />
              Connecting…
            </Box>
          )}
        </Box>

        <Box sx={{ p: { xs: 1.75, sm: 2.25 }, display: 'flex', flexDirection: 'column', gap: 1.4, minWidth: 0 }}>
          <Box>
            <Typography sx={{ fontSize: 16, fontWeight: 700 }}>
              {isVtuber ? 'Share your VTuber' : 'Share your camera'}
            </Typography>
            <Typography sx={{ mt: 0.4, fontSize: 11.5, lineHeight: 1.5, color: 'rgba(255,255,255,0.55)' }}>
              {isVtuber
                ? 'Pick an avatar and preview it. Your webcam tracks your face and hands locally; only the avatar is sent to the host.'
                : 'Check your preview, choose a camera and mic, then connect to share with the host.'}
            </Typography>
          </Box>

          {!isVtuber && previewReady && (
            <FormControl fullWidth size="small">
              <InputLabel id="guest-camera-select">Camera</InputLabel>
              <Select
                labelId="guest-camera-select"
                label="Camera"
                value={cameraId}
                onChange={(event) => switchCamera(event.target.value)}
                disabled={switching || cameras.length < 1}
                sx={videoSelectSx}
              >
                {cameras.length === 0 ? (
                  <MenuItem value="">No camera found</MenuItem>
                ) : (
                  cameras.map((device, index) => (
                    <MenuItem key={device.deviceId || index} value={device.deviceId}>
                      {deviceLabel(device, index, 'Camera')}
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>
          )}

          {isVtuber && (
            <FormControl fullWidth size="small">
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
                sx={videoSelectSx}
              >
                {AVATAR_PRESETS.map((preset) => (
                  <MenuItem key={preset.id} value={preset.id}>
                    {preset.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          {previewReady && (
            <FormControl fullWidth size="small">
              <InputLabel id="guest-mic-select">Microphone</InputLabel>
              <Select
                labelId="guest-mic-select"
                label="Microphone"
                value={microphoneId}
                onChange={(event) => switchMicrophone(event.target.value)}
                disabled={switching || microphones.length < 1}
                sx={videoSelectSx}
              >
                {microphones.length === 0 ? (
                  <MenuItem value="">No microphone found</MenuItem>
                ) : (
                  microphones.map((device, index) => (
                    <MenuItem key={device.deviceId || index} value={device.deviceId}>
                      {deviceLabel(device, index, 'Microphone')}
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>
          )}

          {isVtuber && previewReady && (
            <Typography
              aria-live="polite"
              sx={{
                color: trackingStatus.error ? '#ff8a80' : 'rgba(255,255,255,0.55)',
                fontSize: 11,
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

          {!peerId && (
            <Typography role="alert" sx={{ color: '#ff8a80', fontSize: 12 }}>
              This guest invite link is invalid. Ask the host for a new link.
            </Typography>
          )}
          {error && (
            <Typography role="alert" sx={{ color: '#ff8a80', fontSize: 12, lineHeight: 1.45 }}>
              {error}
            </Typography>
          )}
          {statusMessage && (
            <Box
              aria-live="polite"
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                px: 1.1,
                py: 0.8,
                borderRadius: 1.5,
                bgcolor: isLive ? 'rgba(76,175,80,0.12)' : 'rgba(144,202,249,0.1)',
                border: '1px solid',
                borderColor: isLive ? 'rgba(129,199,132,0.3)' : 'rgba(144,202,249,0.24)',
              }}
            >
              {isLive ? (
                <CheckCircleIcon sx={{ fontSize: 15, color: '#81c784' }} />
              ) : (
                <CircularProgress size={12} color="inherit" sx={{ color: '#90caf9' }} />
              )}
              <Typography sx={{ fontSize: 11.5, color: isLive ? '#c8e6c9' : '#b8dcff' }}>
                {statusMessage}
              </Typography>
            </Box>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 'auto' }}>
            {!previewReady ? (
              <Button
                variant="contained"
                size="large"
                onClick={startPreview}
                disabled={!peerId}
                startIcon={isVtuber ? <FaceIcon /> : <VideocamIcon />}
                sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
              >
                {isVtuber ? 'Start preview' : 'Start camera'}
              </Button>
            ) : (
              <>
                <Button
                  variant="contained"
                  size="large"
                  onClick={connectCamera}
                  disabled={!canConnect}
                  startIcon={
                    isConnecting ? (
                      <CircularProgress size={15} color="inherit" />
                    ) : isVtuber ? (
                      <FaceIcon />
                    ) : (
                      <VideocamIcon />
                    )
                  }
                  sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
                >
                  {status === 'error'
                    ? 'Try connecting again'
                    : isConnecting
                      ? 'Connecting…'
                      : isLive
                        ? 'Connected'
                        : isVtuber
                          ? 'Connect VTuber'
                          : 'Connect camera'}
                </Button>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                  <Button
                    variant="outlined"
                    color={cameraEnabled ? 'inherit' : 'warning'}
                    onClick={toggleCamera}
                    startIcon={cameraEnabled ? <VideocamIcon /> : <VideocamOffIcon />}
                    sx={{ textTransform: 'none', fontSize: 12 }}
                  >
                    {isVtuber
                      ? cameraEnabled
                        ? 'Pause tracking'
                        : 'Resume tracking'
                      : cameraEnabled
                        ? 'Camera off'
                        : 'Camera on'}
                  </Button>
                  <Button
                    variant="outlined"
                    color={microphoneEnabled ? 'inherit' : 'warning'}
                    onClick={toggleMicrophone}
                    disabled={isVtuber && !outputReady}
                    startIcon={microphoneEnabled ? <MicIcon /> : <MicOffIcon />}
                    sx={{ textTransform: 'none', fontSize: 12 }}
                  >
                    {microphoneEnabled ? 'Mic off' : 'Mic on'}
                  </Button>
                </Box>
                {busy && (
                  <Button
                    variant="text"
                    color="inherit"
                    onClick={stopSharing}
                    sx={{ textTransform: 'none', fontSize: 12, color: 'rgba(255,255,255,0.6)' }}
                  >
                    Stop sharing
                  </Button>
                )}
              </>
            )}
          </Box>
        </Box>
      </Box>

      <Typography
        sx={{
          maxWidth: 760,
          textAlign: 'center',
          fontSize: 10.5,
          lineHeight: 1.55,
          color: 'rgba(255,255,255,0.4)',
        }}
      >
        Keep this tab open while sharing. Media travels directly between browsers using WebRTC;
        PeerJS only helps the browsers find each other. If your connection drops, the page tries
        to reconnect by itself.
      </Typography>
    </Box>
  )
}

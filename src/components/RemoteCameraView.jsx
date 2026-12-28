import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import VideocamOffIcon from '@mui/icons-material/VideocamOff'

function hasActiveVideo(stream) {
  return Boolean(stream?.getVideoTracks().some((track) => track.readyState === 'live' && !track.muted))
}

function hasLiveVideo(stream) {
  return Boolean(stream?.getVideoTracks().some((track) => track.readyState === 'live'))
}

export default function RemoteCameraView({ stream, label = 'Guest camera', compact = false }) {
  const videoRef = useRef(null)
  const [connected, setConnected] = useState(() => hasActiveVideo(stream))
  const [wasConnected, setWasConnected] = useState(() => hasActiveVideo(stream))

  useEffect(() => {
    const listeners = new Map()
    const refresh = () => {
      const active = hasActiveVideo(stream)
      setConnected(active)
      if (active) setWasConnected(true)
    }
    const attachTrack = (track) => {
      const onStateChange = () => refresh()
      for (const event of ['ended', 'mute', 'unmute']) {
        track.addEventListener(event, onStateChange)
      }
      listeners.set(track, onStateChange)
    }
    const detachTrack = (track) => {
      const onStateChange = listeners.get(track)
      if (!onStateChange) return
      for (const event of ['ended', 'mute', 'unmute']) {
        track.removeEventListener(event, onStateChange)
      }
      listeners.delete(track)
    }
    const onAddTrack = (event) => {
      attachTrack(event.track)
      refresh()
    }
    const onRemoveTrack = (event) => {
      detachTrack(event.track)
      refresh()
    }

    stream?.getTracks().forEach(attachTrack)
    stream?.addEventListener('addtrack', onAddTrack)
    stream?.addEventListener('removetrack', onRemoveTrack)
    refresh()
    return () => {
      stream?.removeEventListener('addtrack', onAddTrack)
      stream?.removeEventListener('removetrack', onRemoveTrack)
      for (const track of listeners.keys()) detachTrack(track)
    }
  }, [stream])

  useEffect(() => {
    if (connected && videoRef.current) videoRef.current.srcObject = stream
  }, [connected, stream])

  if (connected) {
    return (
      <Box
        component="video"
        ref={videoRef}
        autoPlay
        muted
        playsInline
        aria-label={label}
        sx={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
          bgcolor: '#080a10',
        }}
      />
    )
  }

  const message = hasLiveVideo(stream)
    ? 'Guest camera off'
    : wasConnected
      ? 'Guest camera disconnected'
      : 'Waiting for guest camera'
  return (
    <Box
      role="img"
      aria-label={`${label}: ${message}`}
      title={message}
      data-remote-camera-placeholder=""
      data-remote-camera-state={wasConnected ? 'disconnected' : 'waiting'}
      sx={{
        width: '100%',
        height: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 0 : 1,
        overflow: 'hidden',
        color: 'rgba(222,232,255,0.82)',
        backgroundColor: '#000000',
        border: '1px solid rgba(150,180,235,0.2)',
      }}
    >
      <Box
        sx={{
          width: compact ? 18 : 76,
          height: compact ? 18 : 76,
          display: 'grid',
          placeItems: 'center',
          borderRadius: '50%',
          color: wasConnected ? '#ffb4a9' : '#9eb9ef',
          bgcolor: 'rgba(112,143,204,0.1)',
          border: '1px solid rgba(160,187,238,0.28)',
          flexShrink: 0,
        }}
      >
        <VideocamOffIcon sx={{ fontSize: compact ? 12 : 38 }} />
      </Box>
      {!compact && (
        <>
          <Typography sx={{ fontSize: 14, fontWeight: 600, textAlign: 'center' }}>
            {message}
          </Typography>
          <Typography sx={{ fontSize: 11, color: 'rgba(222,232,255,0.55)', textAlign: 'center' }}>
            {wasConnected ? 'Reconnect the guest to resume video' : 'Invite a guest to show their video here'}
          </Typography>
        </>
      )}
    </Box>
  )
}

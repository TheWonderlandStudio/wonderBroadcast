import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import { mountVrmAvatar, normalizeAvatarView } from '../vrmAvatar'
import { avatarMotionStatusLabel, normalizeAvatarMotion } from '../avatarMotion'

function friendlyError(err) {
  const msg = String(err?.message || err || '')
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) {
    return 'Could not download the avatar model. Check the VRM URL or your connection.'
  }
  return msg || 'Could not load this avatar.'
}

export default function AvatarCanvas({
  url,
  fallbackUrl,
  view,
  motion,
  onMotionStatus,
  onReady,
  interactive = true,
  label = 'VTuber avatar',
  compact = false,
  speaking = false,
  getVoiceLevel = null,
}) {
  const boxRef = useRef(null)
  const canvasRef = useRef(null)
  const instanceRef = useRef(null)
  const latestViewRef = useRef(view)
  latestViewRef.current = view
  const latestMotionRef = useRef(motion)
  latestMotionRef.current = motion
  const onMotionStatusRef = useRef(onMotionStatus)
  onMotionStatusRef.current = onMotionStatus
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const latestSpeakingRef = useRef(speaking)
  latestSpeakingRef.current = speaking
  const latestVoiceLevelRef = useRef(getVoiceLevel)
  latestVoiceLevelRef.current = getVoiceLevel
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [motionStatus, setMotionStatus] = useState({ status: 'off', error: '' })
  const viewKey = JSON.stringify(normalizeAvatarView(view))
  const motionConfig = normalizeAvatarMotion(motion)
  const motionKey = `${motionConfig.enabled ? 1 : 0}:${motionConfig.deviceId}`

  useEffect(() => {
    if (!url || !canvasRef.current || !boxRef.current) return undefined
    let active = true
    let instance = null
    setStatus('loading')
    setError('')
    try {
      instance = mountVrmAvatar({
        canvas: canvasRef.current,
        container: boxRef.current,
        url,
        fallbackUrl,
        view: latestViewRef.current,
        motion: latestMotionRef.current,
        interactive,
        speaking: latestSpeakingRef.current,
        // Wrapper stays stable while reading the latest meter function.
        getVoiceLevel: () =>
          typeof latestVoiceLevelRef.current === 'function'
            ? Number(latestVoiceLevelRef.current())
            : Number.NaN,
        onMotionStatus: (next) => {
          if (!active) return
          setMotionStatus(next)
          onMotionStatusRef.current?.(next)
        },
      })
      instanceRef.current = instance
      instance.ready
        .then(() => {
          if (!active) return
          setStatus('ready')
          onReadyRef.current?.()
        })
        .catch((err) => {
          if (!active) return
          setStatus('error')
          setError(friendlyError(err))
        })
    } catch (err) {
      setStatus('error')
      setError(
        /webgl/i.test(String(err?.message || ''))
          ? 'WebGL is not available in this browser.'
          : friendlyError(err),
      )
    }
    return () => {
      active = false
      try {
        instance?.dispose?.()
      } catch (e) {}
      if (instanceRef.current === instance) instanceRef.current = null
    }
  }, [url, fallbackUrl, interactive])

  useEffect(() => {
    instanceRef.current?.setView?.(latestViewRef.current)
  }, [viewKey])

  useEffect(() => {
    instanceRef.current?.setMotion?.(latestMotionRef.current)
  }, [motionKey])
  useEffect(() => {
    instanceRef.current?.setSpeaking?.(latestSpeakingRef.current)
  }, [speaking])
  const motionLabel = motionConfig.enabled ? avatarMotionStatusLabel(motionStatus) : ''
  const motionHasError = motionStatus.status === 'error' || Boolean(motionStatus.error)

  return (
    <Box
      ref={boxRef}
      data-avatar-stage=""
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Box
        component="canvas"
        ref={canvasRef}
        aria-label={label}
        data-avatar-canvas=""
        sx={{
          width: '100%',
          height: '100%',
          display: 'block',
          pointerEvents: 'none',
        }}
      />
      {status === 'loading' && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 0.75,
            color: 'rgba(255, 255, 255, 0.72)',
            fontSize: compact ? 10 : 11.5,
            pointerEvents: 'none',
            textAlign: 'center',
            px: 1,
          }}
        >
          <CircularProgress size={compact ? 16 : 22} sx={{ color: 'rgba(255, 255, 255, 0.7)' }} />
          Loading avatar…
        </Box>
      )}
      {status === 'error' && (
        <Box
          role="alert"
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            px: 1.5,
            textAlign: 'center',
            color: '#ff8a80',
            fontSize: compact ? 9.5 : 11.5,
            lineHeight: 1.35,
            pointerEvents: 'none',
          }}
        >
          {error}
        </Box>
      )}
      {motionLabel && (
        <Box
          data-avatar-motion-badge=""
          data-avatar-motion-status={motionStatus.status}
          title={motionStatus.error || motionLabel}
          sx={{
            position: 'absolute',
            left: 6,
            bottom: 6,
            maxWidth: 'calc(100% - 12px)',
            px: 0.75,
            py: 0.35,
            borderRadius: 99,
            bgcolor:
              motionHasError
                ? 'rgba(120, 24, 24, 0.85)'
                : 'rgba(18, 20, 26, 0.82)',
            color: motionHasError ? '#ffcdd2' : 'rgba(255,255,255,0.82)',
            border: '1px solid',
            borderColor:
              motionHasError
                ? 'rgba(244, 67, 54, 0.45)'
                : 'rgba(255,255,255,0.16)',
            fontSize: compact ? 8.5 : 9.5,
            lineHeight: 1.25,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            pointerEvents: 'none',
          }}
        >
          {motionLabel}
        </Box>
      )}
    </Box>
  )
}

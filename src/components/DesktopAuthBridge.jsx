import { useCallback, useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Frame from './Frame.jsx'
import { mountGoogleCredentialButton, requestYouTubeAccessToken } from '../auth.js'

function readParams() {
  const hash = window.location.hash || ''
  const queryIndex = hash.indexOf('?')
  return new URLSearchParams(queryIndex >= 0 ? hash.slice(queryIndex + 1) : '')
}

function isLoopbackCallback(raw) {
  try {
    const url = new URL(raw)
    return (
      url.protocol === 'http:' &&
      (url.hostname === '127.0.0.1' || url.hostname === 'localhost') &&
      url.pathname === '/auth/callback'
    )
  } catch (e) {
    return false
  }
}

// Opened in the user's default browser by the desktop app. Google sign-in and
// YouTube consent run here on the normal web origin, then redirect back to the
// desktop app's one-time loopback listener.
export default function DesktopAuthBridge() {
  const paramsRef = useRef(null)
  if (!paramsRef.current) paramsRef.current = readParams()
  const params = paramsRef.current
  const mode = params.get('mode') === 'youtube' ? 'youtube' : 'signin'
  const state = params.get('state') || ''
  const callback = params.get('callback') || ''
  const silent = params.get('silent') === '1'
  const email = params.get('email') || ''
  const valid = Boolean(state && isLoopbackCallback(callback))
  const buttonRef = useRef(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const startedRef = useRef(false)

  const finish = useCallback(
    (extra) => {
      const url = new URL(callback)
      url.searchParams.set('state', state)
      Object.entries(extra).forEach(([key, value]) => {
        if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
      })
      window.location.replace(url.toString())
    },
    [callback, state],
  )

  const fail = useCallback(
    (message) => {
      const text = message || 'Sign in failed.'
      if (valid) finish({ error: text })
      else setError(text)
    },
    [finish, valid],
  )

  useEffect(() => {
    if (!valid || mode !== 'signin' || !buttonRef.current) return undefined
    let cancelled = false
    mountGoogleCredentialButton(buttonRef.current, {
      onCredential: (credential) => {
        if (!cancelled) finish({ credential })
      },
      onError: (message) => {
        if (!cancelled) fail(message)
      },
    }).catch((err) => {
      if (cancelled) return
      if (err?.message !== 'missing-auth-config') {
        setError('Could not load Google sign in. Check your internet connection and try again.')
      }
    })
    return () => {
      cancelled = true
    }
  }, [valid, mode, finish, fail])

  const startYoutube = useCallback(async () => {
    if (startedRef.current) return
    startedRef.current = true
    setBusy(true)
    setError('')
    try {
      const token = await requestYouTubeAccessToken({ force: true, silent, emailHint: email })
      finish({ access_token: token.accessToken, expires_in: token.expiresIn })
    } catch (err) {
      startedRef.current = false
      setBusy(false)
      fail(err?.message || 'YouTube authorization failed.')
    }
  }, [silent, email, finish, fail])

  useEffect(() => {
    if (!valid || mode !== 'youtube' || !silent) return
    void startYoutube()
  }, [valid, mode, silent, startYoutube])

  return (
    <Frame>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 3,
        }}
      >
        <Box
          sx={{
            width: '100%',
            maxWidth: 380,
            px: 4,
            py: 4.5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            bgcolor: '#1c1c1c',
            border: 1,
            borderColor: 'rgba(255, 255, 255, 0.09)',
            borderRadius: 4,
            boxShadow: '0 18px 50px rgba(0, 0, 0, 0.45)',
          }}
        >
          <Box
            component="img"
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt="Wonder Broadcast"
            sx={{ width: 56, height: 56, mb: 2 }}
          />
          <Typography sx={{ fontSize: 21, fontWeight: 700, letterSpacing: 0.2 }}>
            Wonder Broadcast
          </Typography>
          <Typography sx={{ mt: 1, mb: 3, fontSize: 13, color: 'rgba(255, 255, 255, 0.65)' }}>
            {mode === 'youtube'
              ? 'Allow read-only access to your YouTube live chat.'
              : 'Sign in with Google to continue to the desktop app.'}
          </Typography>

          {!valid ? (
            <Typography role="alert" sx={{ fontSize: 12, color: '#ff8a80', lineHeight: 1.5 }}>
              This sign-in link is invalid. Return to the Wonder Broadcast app and try again.
            </Typography>
          ) : mode === 'signin' ? (
            <Box ref={buttonRef} sx={{ minHeight: 44, display: 'flex', justifyContent: 'center' }} />
          ) : (
            <Button
              variant="contained"
              disabled={busy}
              onClick={() => void startYoutube()}
              sx={{
                textTransform: 'none',
                bgcolor: '#e0e0e0',
                color: '#141414',
                fontWeight: 700,
                borderRadius: 999,
                px: 2.5,
                height: 44,
                '&:hover': { bgcolor: '#f5f5f5' },
              }}
            >
              {busy ? 'Waiting for Google...' : 'Allow YouTube chat access'}
            </Button>
          )}

          {error && (
            <Typography role="alert" sx={{ mt: 2, fontSize: 11.5, color: '#ff8a80', lineHeight: 1.5 }}>
              {error}
            </Typography>
          )}

          <Typography
            sx={{ mt: 3, fontSize: 10.5, color: 'rgba(255, 255, 255, 0.45)', lineHeight: 1.5 }}
          >
            This page finishes in your default browser and returns you to the Wonder Broadcast app.
          </Typography>
        </Box>
      </Box>
    </Frame>
  )
}

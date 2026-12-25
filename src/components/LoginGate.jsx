import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Frame from './Frame.jsx'
import { createDevSession, isAuthConfigured, mountGoogleButton } from '../auth.js'

export default function LoginGate({ onSignIn }) {
  const buttonRef = useRef(null)
  const [error, setError] = useState('')
  const configured = isAuthConfigured()

  useEffect(() => {
    if (!configured || !buttonRef.current) return undefined
    let cancelled = false
    mountGoogleButton(buttonRef.current, {
      onSuccess: (session) => {
        if (!cancelled) onSignIn(session)
      },
      onError: (message) => {
        if (!cancelled) setError(message)
      },
    }).catch((err) => {
      if (cancelled) return
      if (err?.message !== 'missing-client-id') {
        setError('Could not load Google sign in. Check your internet connection and try again.')
      }
    })
    return () => {
      cancelled = true
    }
  }, [configured, onSignIn])

  return (
    <Frame>
      <Box
        sx={{
          flex: 1,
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
            Sign in with Google to open your studio.
          </Typography>

          {configured ? (
            <Box ref={buttonRef} sx={{ minHeight: 44, display: 'flex', justifyContent: 'center' }} />
          ) : (
            <Box
              sx={{
                width: '100%',
                px: 2,
                py: 1.75,
                fontSize: 12.5,
                lineHeight: 1.6,
                textAlign: 'left',
                color: 'rgba(255, 255, 255, 0.75)',
                bgcolor: 'rgba(255, 255, 255, 0.05)',
                border: 1,
                borderColor: 'rgba(255, 255, 255, 0.08)',
                borderRadius: 2.5,
              }}
            >
              Google sign in is not set up yet. Add{' '}
              <Box component="code" sx={{ fontSize: 12 }}>
                VITE_GOOGLE_CLIENT_ID
              </Box>{' '}
              to your environment and rebuild the app.
            </Box>
          )}

          {error && (
            <Typography
              role="alert"
              sx={{ mt: 2, fontSize: 12.5, color: '#ff8a80', lineHeight: 1.5 }}
            >
              {error}
            </Typography>
          )}

          <Button
            variant="outlined"
            size="small"
            onClick={() => onSignIn(createDevSession())}
            sx={{
              mt: 2.5,
              textTransform: 'none',
              fontSize: 12.5,
              borderRadius: 3,
              color: 'rgba(255, 255, 255, 0.75)',
              borderColor: 'rgba(255, 255, 255, 0.2)',
              '&:hover': {
                borderColor: 'rgba(255, 255, 255, 0.4)',
                bgcolor: 'rgba(255, 255, 255, 0.06)',
              },
            }}
          >
            Skip login (dev)
          </Button>

          <Typography sx={{ mt: 3, fontSize: 11.5, color: 'rgba(255, 255, 255, 0.38)' }}>
            Access is limited to approved Google accounts.
          </Typography>
        </Box>
      </Box>
    </Frame>
  )
}

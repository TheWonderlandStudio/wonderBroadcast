import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import GoogleIcon from '@mui/icons-material/Google'
import Frame from './Frame.jsx'
import { isAuthConfigured, mountGoogleButton, signInWithDesktopBrowser } from '../auth.js'

export default function LoginGate({ onSignIn, backendWakeStatus, onBack }) {
  const handleGuest = () => {
    onSignIn({ name: 'Guest', email: 'guest@local', picture: '', guest: true })
  }
  const buttonRef = useRef(null)
  const [error, setError] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  const configured = isAuthConfigured()
  const desktopAuth =
    typeof window !== 'undefined' && Boolean(window.wonderDesktop?.signInWithBrowser)

  useEffect(() => {
    if (!configured || desktopAuth || !buttonRef.current) return undefined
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
      if (err?.message !== 'missing-auth-config') {
        setError('Could not load Google sign in. Check your internet connection and try again.')
      }
    })
    return () => {
      cancelled = true
    }
  }, [configured, desktopAuth, onSignIn])

  const handleDesktopSignIn = async () => {
    setError('')
    setSigningIn(true)
    try {
      const session = await signInWithDesktopBrowser()
      onSignIn(session)
    } catch (err) {
      setError(err?.message || 'Google sign in failed. Try again.')
    } finally {
      setSigningIn(false)
    }
  }

  return (
    <Frame>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 3,
        }}
      >
        {onBack && (
          <Button
            size="small"
            onClick={onBack}
            sx={{
              position: 'absolute',
              top: 18,
              left: 22,
              textTransform: 'none',
              color: 'rgba(255,255,255,0.65)',
            }}
          >
            ← Back to home
          </Button>
        )}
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
          <Typography sx={{ mb: 2.5, fontSize: 11.5, lineHeight: 1.55, color: 'rgba(255, 255, 255, 0.5)' }}>
            Wonder Broadcast is a browser-based live streaming studio with scenes, sources, an audio
            mixer, and an optional YouTube Chat Reader. The reader uses read-only access to find
            your active broadcast and display its chat. Your YouTube token stays in browser memory.
          </Typography>
          <Box
            role={backendWakeStatus === 'unavailable' ? 'alert' : 'status'}
            sx={{
              width: '100%',
              mb: 2,
              px: 1.5,
              py: 1.25,
              borderRadius: 2,
              bgcolor: 'rgba(255,255,255,0.045)',
              color: 'rgba(255,255,255,0.65)',
              fontSize: 10.5,
              lineHeight: 1.5,
            }}
          >
            <Typography sx={{ fontSize: 'inherit', lineHeight: 'inherit' }}>
              The sign-in backend runs on a free plan, so its first start after inactivity may
              take a little while. A small wake-up request is sent automatically when you open
              the app.
            </Typography>
            <Typography
              sx={{
                mt: 0.5,
                fontSize: 'inherit',
                lineHeight: 'inherit',
                color: backendWakeStatus === 'unavailable' ? '#ffb4ab' : 'rgba(255,255,255,0.48)',
              }}
            >
              {backendWakeStatus === 'waking'
                ? 'Waking up the sign-in server…'
                : backendWakeStatus === 'unavailable'
                  ? 'The server has not responded yet. You can still try signing in, or wait a moment and retry.'
                  : 'Sign-in server is ready.'}
            </Typography>
          </Box>

          {configured && desktopAuth ? (
            <>
              <Button
                variant="contained"
                startIcon={<GoogleIcon />}
                disabled={signingIn}
                onClick={() => void handleDesktopSignIn()}
                sx={{
                  height: 44,
                  px: 2.5,
                  borderRadius: '999px',
                  bgcolor: '#ffffff',
                  color: '#1f1f1f',
                  fontWeight: 600,
                  fontSize: 13.5,
                  textTransform: 'none',
                  boxShadow: 'none',
                  '&:hover': { bgcolor: '#f1f1f1', boxShadow: 'none' },
                  '&.Mui-disabled': { bgcolor: 'rgba(255,255,255,0.5)', color: '#1f1f1f' },
                }}
              >
                {signingIn ? 'Waiting for browser...' : 'Sign in with Google'}
              </Button>
              <Typography sx={{ mt: 1.5, fontSize: 10.5, color: 'rgba(255,255,255,0.48)', lineHeight: 1.5 }}>
                Sign in opens in your default browser and returns to the app.
              </Typography>
              {error && (
                <Typography role="alert" sx={{ mt: 1.5, fontSize: 11.5, color: '#ff8a80', lineHeight: 1.5 }}>
                  {error}
                </Typography>
              )}
            </>
          ) : configured ? (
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
              Google sign in is not configured. Add{' '}
              <Box component="code" sx={{ fontSize: 12 }}>
                VITE_GOOGLE_CLIENT_ID
              </Box>{' '}
              and{' '}
              <Box component="code" sx={{ fontSize: 12 }}>
                VITE_AUTH_API_URL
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
            onClick={handleGuest}
            sx={{ mt: 2, textTransform: 'none' }}
          >
            Continue as guest
          </Button>

          <Typography sx={{ mt: 3, fontSize: 11.5, color: 'rgba(255, 255, 255, 0.5)', lineHeight: 1.7 }}>
            By signing in, you agree to the{' '}
            <Box
              component="a"
              href={`${import.meta.env.BASE_URL}terms.html`}
              sx={{ color: '#8ab4ff', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
            >
              Terms of Service
            </Box>{' '}
            and{' '}
            <Box
              component="a"
              href={`${import.meta.env.BASE_URL}privacy.html`}
              sx={{ color: '#8ab4ff', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
            >
              Privacy Policy
            </Box>
            .
          </Typography>
        </Box>
      </Box>
    </Frame>
  )
}

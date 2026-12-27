const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '562161419621-adjmqn6avl3rno8518i09cre1t3eriu7.apps.googleusercontent.com').trim()
const AUTH_API_URL = (import.meta.env.VITE_AUTH_API_URL || 'https://wonderbroadcast-k2xj.onrender.com').trim().replace(/\/+$/, '')

const STORAGE_KEY = 'broadcast.auth'
const GSI_SRC = 'https://accounts.google.com/gsi/client'

let scriptPromise = null
let backendWakePromise = null

export function isAuthConfigured() {
  return Boolean(CLIENT_ID && AUTH_API_URL)
}

export function wakeAuthBackend() {
  if (!AUTH_API_URL) return Promise.reject(new Error('Sign-in server is not configured.'))
  if (!backendWakePromise) {
    // The health check only wakes the free-plan server. Use no-cors so server
    // deploys without CORS headers on /health still wake up without an error.
    backendWakePromise = fetch(`${AUTH_API_URL}/health`, {
      mode: 'no-cors',
      cache: 'no-store',
    }).catch(() => {
      backendWakePromise = null
      throw new Error('Could not reach the sign-in server. It may still be waking up.')
    })
  }
  return backendWakePromise
}

export function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const session = JSON.parse(raw)
    if (
      !session ||
      !session.token ||
      !session.name ||
      !session.email ||
      !session.exp ||
      session.exp * 1000 <= Date.now()
    ) {
      localStorage.removeItem(STORAGE_KEY)
      return null
    }
    return session
  } catch (err) {
    return null
  }
}

function saveSession(session) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  } catch (err) {
    // storage may be unavailable
  }
}

function clearSession() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch (err) {
    // storage may be unavailable
  }
}

function loadGoogleScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('no-window'))
  if (window.google?.accounts?.id) return Promise.resolve()
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GSI_SRC}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('load-failed')), { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = GSI_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('load-failed'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

async function requestBackend(path, options = {}) {
  if (!AUTH_API_URL) throw new Error('Sign in server is not configured.')
  let res
  try {
    res = await fetch(`${AUTH_API_URL}${path}`, options)
  } catch (err) {
    const error = new Error('Could not reach the sign in server. Try again.')
    error.network = true
    throw error
  }
  let data = null
  try {
    data = await res.json()
  } catch (err) {
    data = null
  }
  if (!res.ok) {
    const error = new Error(data?.error || 'Sign in failed. Try again.')
    error.status = res.status
    throw error
  }
  return data
}

export async function getGuestVoiceConnection(session, signal) {
  if (!session?.token) throw new Error('Sign in with Google to use Guest VTuber.')
  const headers = { Authorization: `Bearer ${session.token}` }
  const config = await requestBackend('/auth/guest-voice', { headers, signal, cache: 'no-store' })
  return { config, headers, baseUrl: `${AUTH_API_URL}/auth/guest-voice/` }
}

async function signInWithBackend(credential) {
  const data = await requestBackend('/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  })
  const token = typeof data?.token === 'string' ? data.token : ''
  const user = data?.user
  const exp = Number(data?.expiresAt)
  if (!token || !user?.name || !user?.email || !Number.isFinite(exp)) {
    throw new Error('Sign in server returned an invalid session.')
  }
  const picture = typeof user.picture === 'string' ? user.picture : ''
  const session = { name: user.name, email: user.email, picture, exp, token }
  saveSession(session)
  return session
}

export async function verifySession(session) {
  if (!session?.token) throw new Error('Missing session token.')
  const data = await requestBackend('/auth/me', {
    headers: { Authorization: `Bearer ${session.token}` },
  })
  const user = data?.user
  const exp = Number(data?.expiresAt ?? session.exp)
  if (!user?.name || !user?.email || !Number.isFinite(exp)) {
    throw new Error('Sign in server returned an invalid session.')
  }
  const picture =
    typeof user.picture === 'string' ? user.picture : session.picture || ''
  const next = { ...session, name: user.name, email: user.email, picture, exp }
  saveSession(next)
  return next
}

export async function mountGoogleButton(container, { onSuccess, onError }) {
  if (!CLIENT_ID || !AUTH_API_URL) throw new Error('missing-auth-config')
  await loadGoogleScript()
  window.google.accounts.id.initialize({
    client_id: CLIENT_ID,
    auto_select: false,
    cancel_on_tap_outside: true,
    callback: async (response) => {
      try {
        const session = await signInWithBackend(response.credential)
        onSuccess(session)
      } catch (err) {
        onError(err?.message || 'Google sign in failed. Try again.')
      }
    },
  })
  container.innerHTML = ''
  window.google.accounts.id.renderButton(container, {
    type: 'standard',
    theme: 'filled_black',
    size: 'large',
    shape: 'pill',
    text: 'signin_with',
    logo_alignment: 'left',
    width: 280,
  })
}

export async function requestYouTubeAccessToken() {
  if (!CLIENT_ID) throw new Error('Google OAuth is not configured.')
  await loadGoogleScript()
  const oauth2 = window.google?.accounts?.oauth2
  if (!oauth2) throw new Error('Google OAuth could not be loaded.')

  return new Promise((resolve, reject) => {
    let client
    try {
      client = oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: 'https://www.googleapis.com/auth/youtube.readonly',
        callback: (response) => {
          if (response?.error) {
            if (response.error === 'access_denied') {
              reject(
                new Error(
                  'Google blocked YouTube access. If this OAuth app is in Testing, add this Google account under Google Auth Platform > Audience > Test users, then try again.',
                ),
              )
              return
            }
            reject(new Error(response.error_description || response.error))
            return
          }
          if (!response?.access_token) {
            reject(new Error('Google did not return a YouTube access token.'))
            return
          }
          resolve({
            accessToken: response.access_token,
            expiresIn: Number(response.expires_in) || 3600,
          })
        },
        error_callback: (error) => {
          reject(new Error(error?.message || 'YouTube authorization was cancelled.'))
        },
      })
      client.requestAccessToken({ prompt: '' })
    } catch (error) {
      reject(error instanceof Error ? error : new Error('Could not start YouTube authorization.'))
    }
  })
}

export function signOut() {
  try {
    window.google?.accounts?.id?.disableAutoSelect()
  } catch (err) {
    // Google script may not be loaded
  }
  clearSession()
}

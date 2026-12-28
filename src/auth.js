const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '562161419621-adjmqn6avl3rno8518i09cre1t3eriu7.apps.googleusercontent.com').trim()
const AUTH_API_URL = (import.meta.env.VITE_AUTH_API_URL || 'https://wonderbroadcast-k2xj.onrender.com').trim().replace(/\/+$/, '')

const STORAGE_KEY = 'broadcast.auth'
const GSI_SRC = 'https://accounts.google.com/gsi/client'

let scriptPromise = null
let backendWakePromise = null
let youtubeToken = null
let youtubeTokenPromise = null

const YOUTUBE_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly'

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

export async function mountGoogleCredentialButton(container, { onCredential, onError }) {
  if (!CLIENT_ID) throw new Error('missing-auth-config')
  await loadGoogleScript()
  window.google.accounts.id.initialize({
    client_id: CLIENT_ID,
    auto_select: false,
    cancel_on_tap_outside: true,
    callback: (response) => {
      try {
        if (!response?.credential) throw new Error('Google did not return a sign-in credential.')
        onCredential(response.credential)
      } catch (err) {
        onError?.(err?.message || 'Google sign in failed. Try again.')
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

export async function mountGoogleButton(container, { onSuccess, onError }) {
  if (!CLIENT_ID || !AUTH_API_URL) throw new Error('missing-auth-config')
  await mountGoogleCredentialButton(container, {
    onCredential: async (credential) => {
      try {
        const session = await signInWithBackend(credential)
        onSuccess(session)
      } catch (err) {
        onError(err?.message || 'Google sign in failed. Try again.')
      }
    },
    onError,
  })
}

// Desktop app: Google sign-in runs in the user's default browser (embedded
// browsers are blocked by Google) and returns the credential via loopback.
export async function signInWithDesktopBrowser() {
  const bridge = typeof window !== 'undefined' ? window.wonderDesktop : null
  if (!bridge?.signInWithBrowser) throw new Error('Desktop sign in is not available.')
  const result = await bridge.signInWithBrowser()
  if (!result?.credential) throw new Error('Google sign in was cancelled.')
  return signInWithBackend(result.credential)
}

function signedInEmail() {
  const session = loadSession()
  const email = String(session?.email || '').trim()
  if (!email || session?.guest || !email.includes('@') || email.endsWith('@local')) return ''
  return email
}

export function clearYouTubeAccessToken() {
  youtubeToken = null
}

export async function requestYouTubeAccessToken({ force = false, silent = false, emailHint = '' } = {}) {
  if (!CLIENT_ID) throw new Error('Google OAuth is not configured.')
  const email = signedInEmail() || String(emailHint || '').trim()
  if (
    !force &&
    youtubeToken &&
    youtubeToken.email === email &&
    youtubeToken.expiresAt - 60_000 > Date.now()
  ) {
    return {
      accessToken: youtubeToken.accessToken,
      expiresIn: Math.max(0, Math.floor((youtubeToken.expiresAt - Date.now()) / 1000)),
    }
  }
  const desktop = typeof window !== 'undefined' ? window.wonderDesktop : null
  if (desktop?.requestYouTubeToken) {
    // Desktop: interactive YouTube consent runs in the default browser. Silent
    // refresh cannot open a browser tab, so let the reader ask to reconnect
    // once the token actually expires.
    if (silent) {
      const error = new Error('YouTube access needs to be reconnected in the desktop app.')
      error.code = 'silent_unavailable'
      throw error
    }
    const result = await desktop.requestYouTubeToken({ email })
    if (!result?.accessToken) throw new Error('Google did not return a YouTube access token.')
    const expiresIn = Number(result.expiresIn) || 3600
    youtubeToken = {
      accessToken: result.accessToken,
      expiresAt: Date.now() + expiresIn * 1000,
      email,
    }
    return { accessToken: result.accessToken, expiresIn }
  }
  await loadGoogleScript()
  const oauth2 = window.google?.accounts?.oauth2
  if (!oauth2) throw new Error('Google OAuth could not be loaded.')

  const key = `${email}|${silent ? 'silent' : 'interactive'}`
  if (youtubeTokenPromise && youtubeTokenPromise.key === key) {
    return youtubeTokenPromise.promise
  }

  const promise = new Promise((resolve, reject) => {
    let settled = false
    const fail = (message, code) => {
      if (settled) return
      settled = true
      const error = new Error(message)
      if (code) error.code = code
      reject(error)
    }
    try {
      const client = oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: YOUTUBE_SCOPE,
        callback: (response) => {
          if (settled) return
          if (response?.error) {
            const code = response.error
            if (code === 'access_denied') {
              fail(
                'Google blocked YouTube access. If this OAuth app is in Testing, add this Google account under Google Auth Platform > Audience > Test users, then try again.',
                code,
              )
              return
            }
            if (
              code === 'interaction_required' ||
              code === 'consent_required' ||
              code === 'login_required'
            ) {
              fail(
                'Google needs your permission to read YouTube chat. Try again and allow YouTube access.',
                code,
              )
              return
            }
            fail(response.error_description || code, code)
            return
          }
          if (!response?.access_token) {
            fail('Google did not return a YouTube access token.', 'missing_token')
            return
          }
          const expiresIn = Number(response.expires_in) || 3600
          settled = true
          youtubeToken = {
            accessToken: response.access_token,
            expiresAt: Date.now() + expiresIn * 1000,
            email,
          }
          resolve({ accessToken: response.access_token, expiresIn })
        },
        error_callback: (error) => {
          const code = error?.type || ''
          if (code === 'popup_closed') {
            fail('YouTube authorization was cancelled.', code)
            return
          }
          if (code === 'popup_failed_to_open') {
            fail(
              'The Google sign-in popup was blocked. Allow popups for this site and try again.',
              code,
            )
            return
          }
          if (
            code === 'interaction_required' ||
            code === 'consent_required' ||
            code === 'login_required'
          ) {
            fail(
              'Google needs your permission to read YouTube chat. Try again and allow YouTube access.',
              code,
            )
            return
          }
          fail(error?.message || 'YouTube authorization was cancelled.', code)
        },
      })
      const override = { prompt: silent ? 'none' : '' }
      if (email) override.login_hint = email
      client.requestAccessToken(override)
    } catch (error) {
      fail(
        error instanceof Error ? error.message : 'Could not start YouTube authorization.',
        error?.code,
      )
    }
  })
  youtubeTokenPromise = { key, promise }
  try {
    return await promise
  } finally {
    if (youtubeTokenPromise?.promise === promise) youtubeTokenPromise = null
  }
}

export function signOut() {
  try {
    window.google?.accounts?.id?.disableAutoSelect()
  } catch (err) {
    // Google script may not be loaded
  }
  clearYouTubeAccessToken()
  clearSession()
}

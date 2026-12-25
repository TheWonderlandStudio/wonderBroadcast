const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()
const ALLOWED_RULES = (import.meta.env.VITE_ALLOWED_EMAILS || '')
  .split(',')
  .map((item) => item.trim().toLowerCase())
  .filter(Boolean)

const STORAGE_KEY = 'broadcast.auth'
const GSI_SRC = 'https://accounts.google.com/gsi/client'

let scriptPromise = null

export function isAuthConfigured() {
  return Boolean(CLIENT_ID)
}

export function getAllowedRules() {
  return ALLOWED_RULES
}

function isEmailAllowed(email) {
  if (!ALLOWED_RULES.length) return true
  const lower = email.toLowerCase()
  return ALLOWED_RULES.some((rule) =>
    rule.startsWith('@') ? lower.endsWith(rule) : lower === rule,
  )
}

export function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const session = JSON.parse(raw)
    if (!session || !session.email || !session.exp || session.exp * 1000 <= Date.now()) {
      localStorage.removeItem(STORAGE_KEY)
      return null
    }
    if (!isEmailAllowed(session.email)) {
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

async function verifyCredential(credential) {
  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
  )
  if (!res.ok) throw new Error('Google sign in could not be verified. Try again.')
  const info = await res.json()
  if (info.aud !== CLIENT_ID) throw new Error('This sign in is not for this app.')
  if (info.email_verified !== 'true' && info.email_verified !== true) {
    throw new Error('Your Google email is not verified.')
  }
  if (!isEmailAllowed(info.email)) {
    throw new Error('This Google account is not allowed to use the app.')
  }
  return {
    sub: info.sub,
    email: info.email,
    name: info.name || info.email,
    picture: info.picture || '',
    exp: Number(info.exp),
  }
}

export async function mountGoogleButton(container, { onSuccess, onError }) {
  if (!CLIENT_ID) throw new Error('missing-client-id')
  await loadGoogleScript()
  window.google.accounts.id.initialize({
    client_id: CLIENT_ID,
    auto_select: false,
    cancel_on_tap_outside: true,
    callback: async (response) => {
      try {
        const session = await verifyCredential(response.credential)
        saveSession(session)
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

export function createDevSession() {
  const session = {
    sub: 'dev',
    email: 'dev@localhost',
    name: 'Dev User',
    picture: '',
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365,
    dev: true,
  }
  saveSession(session)
  return session
}

export function signOut() {
  try {
    window.google?.accounts?.id?.disableAutoSelect()
  } catch (err) {
    // Google script may not be loaded
  }
  clearSession()
}

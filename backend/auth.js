import crypto from 'node:crypto'
import { OAuth2Client } from 'google-auth-library'

export class AuthError extends Error {
  constructor(message, status = 500) {
    super(message)
    this.name = 'AuthError'
    this.status = status
  }
}

let cachedClient = null
let cachedClientId = ''

function getClientId() {
  return (process.env.GOOGLE_CLIENT_ID || '').trim()
}

function getSessionSecret() {
  return (process.env.SESSION_SECRET || '').trim()
}

function getSessionTtlSeconds() {
  const days = Number(process.env.SESSION_TTL_DAYS || 7)
  const safeDays = Number.isFinite(days) && days > 0 ? days : 7
  return Math.round(safeDays * 24 * 60 * 60)
}

function getAllowedRules() {
  return (process.env.ALLOWED_EMAILS || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
}

export function getAuthConfigState() {
  const missing = []
  if (!getClientId()) missing.push('GOOGLE_CLIENT_ID')
  if (!(process.env.DATABASE_URL || '').trim()) missing.push('DATABASE_URL')
  if (!getSessionSecret()) missing.push('SESSION_SECRET')
  return { configured: missing.length === 0, missing }
}

export function assertAuthConfigured() {
  const state = getAuthConfigState()
  if (!state.configured) {
    throw new AuthError(
      `Sign in server is not configured. Missing: ${state.missing.join(', ')}.`,
      503,
    )
  }
}

function getGoogleClient() {
  const clientId = getClientId()
  if (!clientId) return null
  if (!cachedClient || cachedClientId !== clientId) {
    cachedClient = new OAuth2Client(clientId)
    cachedClientId = clientId
  }
  return cachedClient
}

export function isEmailAllowed(email) {
  const rules = getAllowedRules()
  if (!rules.length) return true
  const lower = String(email || '').toLowerCase()
  return rules.some((rule) => (rule.startsWith('@') ? lower.endsWith(rule) : lower === rule))
}

export async function verifyGoogleCredential(credential) {
  assertAuthConfigured()
  if (!credential || typeof credential !== 'string') {
    throw new AuthError('Missing Google credential.', 400)
  }
  const client = getGoogleClient()
  let ticket
  try {
    ticket = await client.verifyIdToken({
      idToken: credential,
      audience: getClientId(),
    })
  } catch {
    throw new AuthError('Google sign in could not be verified. Try again.', 401)
  }
  const payload = ticket.getPayload()
  if (!payload?.email) {
    throw new AuthError('Google account did not include an email address.', 401)
  }
  if (payload.email_verified !== true) {
    throw new AuthError('Your Google email is not verified.', 401)
  }
  if (!isEmailAllowed(payload.email)) {
    throw new AuthError('This Google account is not allowed to use the app.', 403)
  }
  const email = payload.email.trim().toLowerCase()
  const name = String(payload.name || email).trim() || email
  const picture =
    typeof payload.picture === 'string' && /^https?:\/\//i.test(payload.picture)
      ? payload.picture
      : ''
  return { name, email, picture }
}

function base64Url(input) {
  return Buffer.from(input).toString('base64url')
}

function sign(value, secret) {
  return crypto.createHmac('sha256', secret).update(value).digest('base64url')
}

export function createSessionToken(user) {
  const secret = getSessionSecret()
  if (!secret) throw new AuthError('Sign in server is not configured.', 503)
  const now = Math.floor(Date.now() / 1000)
  const exp = now + getSessionTtlSeconds()
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = base64Url(
    JSON.stringify({
      name: user.name,
      email: user.email,
      picture: user.picture || '',
      iat: now,
      exp,
    }),
  )
  const signingInput = `${header}.${payload}`
  const signature = sign(signingInput, secret)
  return { token: `${signingInput}.${signature}`, expiresAt: exp }
}

export function verifySessionToken(token) {
  const secret = getSessionSecret()
  if (!secret) throw new AuthError('Sign in server is not configured.', 503)
  if (!token || typeof token !== 'string') {
    throw new AuthError('Missing session token.', 401)
  }
  const parts = token.split('.')
  if (parts.length !== 3) throw new AuthError('Invalid session token.', 401)
  const [header, payload, signature] = parts
  const expected = sign(`${header}.${payload}`, secret)
  const actualBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  if (
    actualBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    throw new AuthError('Invalid session token.', 401)
  }
  let data
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    throw new AuthError('Invalid session token.', 401)
  }
  const now = Math.floor(Date.now() / 1000)
  if (!data || !data.email || !data.name || !Number.isFinite(data.exp)) {
    throw new AuthError('Invalid session token.', 401)
  }
  if (data.exp <= now) {
    throw new AuthError('Session expired. Sign in again.', 401)
  }
  if (!isEmailAllowed(data.email)) {
    throw new AuthError('This Google account is not allowed to use the app.', 403)
  }
  return {
    name: data.name,
    email: data.email,
    picture: typeof data.picture === 'string' ? data.picture : '',
    iat: Number(data.iat) || 0,
    exp: data.exp,
  }
}

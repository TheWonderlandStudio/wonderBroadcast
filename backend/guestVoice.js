import { AuthError } from './auth.js'

const RUNTIME_URL = 'https://apps.sarvam.ai/api/app-runtime/'
const LIMIT_WINDOW_MS = 60_000
const recentRequests = new Map()

export function getGuestVoiceConfig(email, env = process.env) {
  const config = {
    org_id: env.SARVAM_VOICE_ORG_ID?.trim(),
    workspace_id: env.SARVAM_VOICE_WORKSPACE_ID?.trim(),
    app_id: env.SARVAM_VOICE_APP_ID?.trim(),
  }
  const apiKey = env.SARVAM_VOICE_API_KEY?.trim()
  const allowed = (env.SARVAM_VOICE_ALLOWED_EMAILS || '')
    .split(',').map((value) => value.trim().toLowerCase()).filter(Boolean)
  if (!apiKey || !allowed.length || Object.values(config).some((id) => !/^[A-Za-z0-9_-]+$/.test(id || ''))) {
    throw new AuthError('Guest VTuber is unavailable. The studio operator needs to configure Sarvam Voice Agents.', 503)
  }
  if (!allowed.includes(email.toLowerCase())) {
    throw new AuthError('Guest VTuber access has not been enabled for this Google account.', 403)
  }
  return { config, apiKey }
}

export function getGuestVoicePath(config) {
  return `orgs/${config.org_id}/workspaces/${config.workspace_id}/apps/${config.app_id}/url`
}

export async function issueGuestVoiceUrl({ config, apiKey, email, fetchUrl = fetch }) {
  const now = Date.now()
  for (const [key, attempts] of recentRequests) {
    if (attempts.expiresAt <= now) recentRequests.delete(key)
  }
  const attempts = recentRequests.get(email) || { count: 0, expiresAt: now + LIMIT_WINDOW_MS }
  if (attempts.count >= 3) {
    throw new AuthError('Too many Guest VTuber connections. Try again in a minute.', 429)
  }
  attempts.count += 1
  recentRequests.set(email, attempts)

  const url = new URL(getGuestVoicePath(config), RUNTIME_URL)
  url.searchParams.set('interaction_type', 'call')
  try {
    const response = await fetchUrl(url, {
      headers: { 'X-API-Key': apiKey },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error('Sarvam rejected the session request.')
    const { url: socketUrl, reference_id } = await response.json()
    if (new URL(socketUrl).protocol !== 'wss:' || typeof reference_id !== 'string' || !reference_id) {
      throw new Error('Invalid Sarvam session response.')
    }
    return { url: socketUrl, reference_id }
  } catch {
    throw new AuthError('Could not start a Sarvam voice session. Check the committed agent and Voice Agents credentials.', 502)
  }
}

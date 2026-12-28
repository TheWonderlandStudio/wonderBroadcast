const YOUTUBE_API = 'https://youtube.googleapis.com/youtube/v3'

async function youtubeRequest(path, params, accessToken, signal) {
  const response = await fetch(`${YOUTUBE_API}/${path}?${params}`, {
    signal,
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = data?.error?.message || `YouTube API request failed (${response.status}).`
    const error = new Error(detail)
    error.status = response.status
    error.reason = data?.error?.errors?.[0]?.reason
    throw error
  }
  return data
}

// 403 reasons that describe the chat state or API limits, not a missing or
// expired Google login. These must never tell the user to sign in again.
const CHAT_STATE_REASONS = new Set([
  'liveChatEnded',
  'liveChatDisabled',
  'liveChatNotFound',
  'rateLimitExceeded',
  'quotaExceeded',
  'forbidden',
  'pageTokenInvalid',
])

export function isYouTubeAuthError(error) {
  if (!error) return false
  if (error.status === 401) return true
  if (error.status !== 403) return false
  const reason = String(error.reason || '')
  if (!reason) return true
  return !CHAT_STATE_REASONS.has(reason)
}

export async function findActiveChat(accessToken, { liveOnly = false, signal } = {}) {
  const params = new URLSearchParams({
    part: 'snippet',
    broadcastStatus: 'active',
    maxResults: '50',
  })
  const data = await youtubeRequest('liveBroadcasts', params, accessToken, signal)
  let broadcast = (data?.items || []).find((item) => item?.snippet?.liveChatId)
  if (!broadcast && !liveOnly) {
    // A live stream is not required. If the channel is not live, use the
    // newest broadcast that has a chat, so the reader also works offline.
    const recentParams = new URLSearchParams({
      part: 'snippet',
      mine: 'true',
      maxResults: '50',
    })
    const recent = await youtubeRequest('liveBroadcasts', recentParams, accessToken, signal)
    const candidates = (recent?.items || [])
      .filter((item) => item?.snippet?.liveChatId)
      .sort((a, b) =>
        String(b.snippet.actualStartTime || b.snippet.publishedAt || '').localeCompare(
          String(a.snippet.actualStartTime || a.snippet.publishedAt || ''),
        ),
      )
    broadcast = candidates[0]
  }
  if (!broadcast) {
    throw new Error(liveOnly
      ? 'No active YouTube broadcast with live chat was found for this Google account.'
      : 'No YouTube live or past broadcast with chat was found for this Google account.')
  }
  return {
    id: broadcast.snippet.liveChatId,
    title: broadcast.snippet.title || 'YouTube Live',
  }
}

export function listLiveChatMessages(chatId, pageToken, accessToken, signal) {
  const params = new URLSearchParams({
    part: 'id,snippet,authorDetails',
    liveChatId: chatId,
    maxResults: '200',
  })
  if (pageToken) params.set('pageToken', pageToken)
  return youtubeRequest('liveChat/messages', params, accessToken, signal)
}

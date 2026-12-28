import { clearYouTubeAccessToken, requestYouTubeAccessToken } from './auth.js'
import { findActiveChat, isYouTubeAuthError, listLiveChatMessages } from './youtubeLiveChat.js'

export function getSuperChats(items) {
  return items.flatMap(({ id, snippet, authorDetails }) => {
    const details = snippet?.superChatDetails
    if (!id || snippet?.type !== 'superChatEvent' || !details) return []
    return [{
      id,
      author: authorDetails?.displayName || 'Viewer',
      amount: details.amountDisplayString || '',
      text: details.userComment || '',
    }]
  })
}

export async function watchSuperChats({ signal, onConnect, onMessages, onRetry, onStop }) {
  if (signal.aborted) return
  const seen = new Set()
  let timer
  let pageToken = ''
  let interval = 5000
  const clearPoll = () => clearTimeout(timer)
  const finish = (message) => {
    clearPoll()
    signal.removeEventListener('abort', clearPoll)
    if (!signal.aborted) onStop(message)
  }

  try {
    const { accessToken } = await requestYouTubeAccessToken()
    if (signal.aborted) return
    const chat = await findActiveChat(accessToken, { liveOnly: true, signal })
    if (signal.aborted) return
    signal.addEventListener('abort', clearPoll, { once: true })
    onConnect(chat.title)

    const poll = async () => {
      try {
        const data = await listLiveChatMessages(chat.id, pageToken, accessToken, signal)
        if (signal.aborted) return
        onRetry('')
        const fresh = getSuperChats(data?.items || []).filter(({ id }) => {
          if (seen.has(id)) return false
          seen.add(id)
          return true
        })
        if (fresh.length) onMessages(fresh)
        if (data?.offlineAt) {
          finish('The YouTube broadcast ended.')
          return
        }
        pageToken = data?.nextPageToken || pageToken
        interval = Math.max(1000, Number(data?.pollingIntervalMillis) || interval)
      } catch (error) {
        if (signal.aborted) return
        const status = Number(error?.status) || 0
        const reason = String(error?.reason || '')
        if (reason === 'liveChatEnded') {
          finish('The YouTube broadcast ended.')
          return
        }
        if (reason === 'liveChatDisabled') {
          finish('Live chat is disabled for this broadcast.')
          return
        }
        if (reason === 'liveChatNotFound' || status === 404) {
          finish('This YouTube live chat could not be found.')
          return
        }
        if (reason === 'quotaExceeded') {
          finish('YouTube API quota exceeded. Try again later.')
          return
        }
        if (status >= 400 && status < 500 && status !== 429 && reason !== 'rateLimitExceeded') {
          if (isYouTubeAuthError(error)) {
            clearYouTubeAccessToken()
            finish(`${error.message} Reconnect YouTube to try again.`)
          } else {
            finish(error.message || 'Could not read YouTube live chat.')
          }
          return
        }
        onRetry('Could not refresh Super Chats. Retrying…')
        interval = Math.max(5000, Math.min(interval * 2, 60000))
      }
      if (!signal.aborted) timer = setTimeout(poll, interval)
    }

    void poll()
  } catch (error) {
    if (isYouTubeAuthError(error)) clearYouTubeAccessToken()
    finish(error.message || 'Could not connect to YouTube.')
  }
}

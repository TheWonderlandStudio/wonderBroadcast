import { requestYouTubeAccessToken } from './auth.js'
import { findActiveChat, listLiveChatMessages } from './youtubeLiveChat.js'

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
        if (error.reason === 'liveChatEnded') {
          finish('The YouTube broadcast ended.')
          return
        }
        if (error.status >= 400 && error.status < 500 &&
            error.status !== 429 && error.reason !== 'rateLimitExceeded') {
          finish(`${error.message} Reconnect YouTube to try again.`)
          return
        }
        onRetry('Could not refresh Super Chats. Retrying…')
        interval = Math.max(5000, Math.min(interval * 2, 60000))
      }
      if (!signal.aborted) timer = setTimeout(poll, interval)
    }

    void poll()
  } catch (error) {
    finish(error.message || 'Could not connect to YouTube.')
  }
}

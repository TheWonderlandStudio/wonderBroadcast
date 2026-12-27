import Peer from 'peerjs'

const PEER_OPTIONS = {
  host: '0.peerjs.com',
  port: 443,
  path: '/',
  secure: true,
  debug: 0,
  config: {
    // STUN finds a direct path. TURN relays the video when both networks block it.
    iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
      { urls: 'stun:stun.cloudflare.com:3478' },
      {
        urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'],
        username: 'peerjs',
        credential: 'peerjsp',
      },
    ],
  },
}

function getPeerErrorMessage(error) {
  if (error?.type === 'peer-unavailable') {
    return 'This guest invite is not active. Ask the host to create and send a fresh invite.'
  }
  if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(error?.type)) {
    return 'Could not reach PeerJS signaling. Check your internet connection and try again.'
  }
  if (error?.type === 'webrtc' || error?.type === 'negotiation-failed') {
    return 'A direct camera connection could not be established. Check both network connections.'
  }
  if (error?.type === 'connection-closed') {
    return 'The camera connection was closed.'
  }
  return error?.message || 'Peer-to-peer camera connection failed.'
}

function watchIceState(call, onStatus) {
  let connected = false
  call.on('iceStateChanged', (state) => {
    if (state === 'connected' || state === 'completed') {
      connected = true
      onStatus('connected')
    } else if (state === 'checking') {
      if (!connected) onStatus('connecting')
    } else if (state === 'failed') {
      connected = false
      onStatus('error', 'A direct camera connection could not be established. Check both networks.')
    } else if (state === 'disconnected') {
      connected = false
      onStatus('disconnected')
    }
  })
}

function isCallDead(call) {
  if (!call) return true
  try {
    const pc = call.peerConnection
    if (!pc) return true
    const state = pc.iceConnectionState || pc.connectionState
    return ['failed', 'closed', 'disconnected'].includes(state)
  } catch (e) {
    return true
  }
}

export function createHostCameraSession(onStatus = () => {}, onRemoteMeta = () => {}) {
  const peer = new Peer(PEER_OPTIONS)
  const stream = new MediaStream()
  let activeCall = null
  let closed = false
  let resolveReady
  let rejectReady
  let readySettled = false
  const ready = new Promise((resolve, reject) => {
    resolveReady = resolve
    rejectReady = reject
  })
  const readyTimeout = setTimeout(() => {
    if (readySettled || closed) return
    readySettled = true
    peer.destroy()
    rejectReady(new Error('PeerJS signaling did not respond. Check your internet connection.'))
  }, 20_000)

  const clearRemoteStream = () => {
    for (const track of stream.getTracks()) stream.removeTrack(track)
  }

  peer.on('open', (peerId) => {
    if (readySettled) return
    readySettled = true
    clearTimeout(readyTimeout)
    onStatus('ready')
    resolveReady(peerId)
  })

  peer.on('call', (call) => {
    if (closed) {
      call.close()
      return
    }
    if (activeCall) {
      // Accept a fresh call from the guest when the old one is already broken.
      if (!isCallDead(activeCall)) {
        call.close()
        return
      }
      activeCall.close()
      activeCall = null
      clearRemoteStream()
    }
    activeCall = call
    onStatus('connecting')
    watchIceState(call, (status, message) => {
      if (activeCall === call) onStatus(status, message)
    })
    const meta = call.metadata
    if (meta && meta.width > 0 && meta.height > 0) {
      onRemoteMeta({ width: meta.width, height: meta.height })
    }
    call.on('stream', (remoteStream) => {
      if (activeCall !== call) return
      clearRemoteStream()
      for (const track of remoteStream.getTracks()) stream.addTrack(track)
    })
    call.on('close', () => {
      if (activeCall !== call) return
      activeCall = null
      clearRemoteStream()
      if (!closed) onStatus('ready')
      onRemoteMeta(null)
    })
    call.on('error', (error) => {
      if (activeCall === call) onStatus('error', getPeerErrorMessage(error))
    })
    try {
      call.answer()
    } catch (error) {
      activeCall = null
      call.close()
      onStatus('error', getPeerErrorMessage(error))
    }
  })

  peer.on('error', (error) => {
    const message = getPeerErrorMessage(error)
    onStatus('error', message)
    if (!readySettled) {
      readySettled = true
      clearTimeout(readyTimeout)
      rejectReady(new Error(message))
    }
  })

  return {
    stream,
    ready,
    close() {
      if (closed) return
      closed = true
      clearTimeout(readyTimeout)
      activeCall?.close()
      activeCall = null
      peer.destroy()
      clearRemoteStream()
    },
  }
}

export function createGuestCameraSession(peerId, localStream, onStatus = () => {}, metadata = null) {
  if (!peerId || !/^[a-zA-Z0-9_-]+$/.test(peerId)) {
    throw new Error('This guest camera invite is invalid. Ask the host to send a fresh link.')
  }

  const peer = new Peer(PEER_OPTIONS)
  let call = null
  let closed = false

  return new Promise((resolve, reject) => {
    let settled = false
    const timeout = setTimeout(() => {
      if (settled || closed) return
      settled = true
      peer.destroy()
      reject(new Error('PeerJS signaling did not respond. Check your internet connection.'))
    }, 20_000)

    peer.on('open', () => {
      if (closed) return
      const options = metadata && metadata.width > 0 && metadata.height > 0 ? { metadata } : {}
      call = peer.call(peerId, localStream, options)
      if (!call) {
        settled = true
        clearTimeout(timeout)
        peer.destroy()
        reject(new Error('Could not start the peer-to-peer camera call.'))
        return
      }

      watchIceState(call, onStatus)
      call.on('close', () => {
        if (!closed) onStatus('disconnected')
      })
      call.on('error', (error) => onStatus('error', getPeerErrorMessage(error)))
      onStatus('connecting')
      settled = true
      clearTimeout(timeout)
      const findSender = (kind) => {
        try {
          const senders = call?.peerConnection?.getSenders?.() || []
          return senders.find((sender) => sender.track && sender.track.kind === kind) || null
        } catch (e) {
          return null
        }
      }
      resolve({
        // Swap the camera or microphone without reconnecting.
        async setVideoTrack(track) {
          const sender = findSender('video')
          if (!sender) return false
          try {
            await sender.replaceTrack(track)
            return true
          } catch (e) {
            return false
          }
        },
        async setAudioTrack(track) {
          const sender = findSender('audio')
          if (!sender) return false
          try {
            await sender.replaceTrack(track)
            return true
          } catch (e) {
            return false
          }
        },
        close() {
          if (closed) return
          closed = true
          call?.close()
          peer.destroy()
        },
      })
    })

    peer.on('error', (error) => {
      const message = getPeerErrorMessage(error)
      onStatus('error', message)
      if (settled) return
      settled = true
      clearTimeout(timeout)
      peer.destroy()
      reject(new Error(message))
    })
  })
}

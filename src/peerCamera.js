import Peer from 'peerjs'

const PEER_OPTIONS = {
  host: '0.peerjs.com',
  port: 443,
  path: '/',
  secure: true,
  debug: 0,
  config: {
    // Use several STUN servers so both sides find each other faster.
    iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ],
    iceCandidatePoolSize: 2,
    bundlePolicy: 'max-bundle',
  },
}

function getPeerErrorMessage(error) {
  if (error?.type === 'peer-unavailable') {
    return 'This guest invite is not active. Ask the host to create and send a fresh invite.'
  }
  if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(error?.type)) {
    return 'Could not reach PeerJS signaling. Check your internet connection and try again.'
  }
  if (error?.type === 'webrtc') {
    return 'A direct camera connection could not be established. Check both network connections.'
  }
  return error?.message || 'Peer-to-peer camera connection failed.'
}

function watchIceState(call, onStatus) {
  let connected = false
  let restartCount = 0
  let restartTimer = null
  let stopped = false

  // Try to repair a dropped connection without closing the call.
  const tryRestart = () => {
    if (stopped || restartCount >= 3) return false
    try {
      const pc = call.peerConnection
      if (pc && typeof pc.restartIce === 'function' && pc.signalingState !== 'closed') {
        restartCount += 1
        pc.restartIce()
        onStatus('connecting')
        return true
      }
    } catch (e) {}
    return false
  }

  call.on('iceStateChanged', (state) => {
    clearTimeout(restartTimer)
    if (state === 'connected' || state === 'completed') {
      connected = true
      restartCount = 0
      onStatus('connected')
    } else if (state === 'checking') {
      if (!connected) onStatus('connecting')
    } else if (state === 'failed') {
      connected = false
      if (!tryRestart()) {
        onStatus('error', 'A direct camera connection could not be established. Check both networks.')
      }
    } else if (state === 'disconnected') {
      connected = false
      onStatus('disconnected')
      restartTimer = setTimeout(() => {
        if (connected || stopped) return
        tryRestart()
      }, 1500)
    }
  })
  call.on('close', () => {
    stopped = true
    clearTimeout(restartTimer)
  })
  return () => {
    connected = true
    onStatus('connected')
  }
}

export function createHostCameraSession(onStatus = () => {}) {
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
    if (closed || activeCall) {
      call.close()
      return
    }
    activeCall = call
    onStatus('connecting')
    const markConnected = watchIceState(call, onStatus)
    call.on('stream', (remoteStream) => {
      clearRemoteStream()
      for (const track of remoteStream.getTracks()) stream.addTrack(track)
      markConnected()
    })
    call.on('close', () => {
      if (activeCall !== call) return
      activeCall = null
      clearRemoteStream()
      if (!closed) onStatus('ready')
    })
    call.on('error', (error) => onStatus('error', getPeerErrorMessage(error)))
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

export function createGuestCameraSession(peerId, localStream, onStatus = () => {}) {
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
      call = peer.call(peerId, localStream)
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

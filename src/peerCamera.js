const API_URL = (
  import.meta.env.VITE_CAMERA_SIGNAL_URL ||
  import.meta.env.VITE_AUTH_API_URL ||
  'https://wonderbroadcast-k2xj.onrender.com'
)
  .trim()
  .replace(/\/+$/, '')

function getSignalUrl() {
  if (import.meta.env.VITE_CAMERA_SIGNAL_URL) {
    return import.meta.env.VITE_CAMERA_SIGNAL_URL.trim()
  }
  if (['localhost', '127.0.0.1'].includes(window.location.hostname)) {
    return `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/camera-share`
  }
  return `${API_URL.replace(/^http/, 'ws')}/camera-share`
}

function createRoomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function makePeerConnection(onStatus) {
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  })
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') onStatus('connected')
    else if (pc.connectionState === 'failed') onStatus('error', 'Peer connection failed. Try again.')
    else if (pc.connectionState === 'disconnected') onStatus('connecting')
  }
  return pc
}

function connectSocket(role, roomId, onMessage, onStatus) {
  const socket = new WebSocket(getSignalUrl())
  let joined = false
  socket.addEventListener('open', () => {
    socket.send(JSON.stringify({ type: 'join', role, room: roomId }))
  })
  socket.addEventListener('message', (event) => {
    let message
    try {
      message = JSON.parse(event.data)
    } catch {
      onStatus('error', 'The signaling server sent an invalid response.')
      return
    }
    if (message.type === 'joined') {
      joined = true
      onStatus(role === 'host' ? 'ready' : 'connecting')
      return
    }
    if (message.type === 'error') {
      onStatus('error', message.message || 'Could not join this camera invite.')
      return
    }
    onMessage(message)
  })
  socket.addEventListener('error', () => {
    onStatus('error', 'Could not reach the camera signaling server.')
  })
  socket.addEventListener('close', () => {
    if (joined) onStatus('disconnected', 'The camera connection closed.')
  })
  return {
    socket,
    send(type, value) {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type, value }))
      }
    },
    close() {
      if (socket.readyState < WebSocket.CLOSING) socket.close()
    },
  }
}

export function createHostCameraSession(onStatus = () => {}) {
  const roomId = createRoomId()
  const stream = new MediaStream()
  let pc = null
  let closed = false
  let messages = Promise.resolve()
  const pendingCandidates = []
  let signal

  const clearPeer = () => {
    if (pc) {
      pc.onicecandidate = null
      pc.ontrack = null
      pc.close()
      pc = null
    }
    for (const track of stream.getTracks()) stream.removeTrack(track)
    pendingCandidates.length = 0
  }

  const startPeer = async () => {
    if (closed || pc) return
    const connection = makePeerConnection(onStatus)
    pc = connection
    connection.addTransceiver('video', { direction: 'recvonly' })
    connection.onicecandidate = (event) => {
      if (event.candidate) signal.send('candidate', event.candidate)
    }
    connection.ontrack = (event) => {
      const tracks = event.streams[0]?.getTracks() || [event.track]
      for (const track of tracks) {
        if (!stream.getTrackById(track.id)) stream.addTrack(track)
      }
      onStatus('connected')
    }
    const offer = await connection.createOffer()
    await connection.setLocalDescription(offer)
    signal.send('offer', connection.localDescription)
    onStatus('connecting')
  }

  signal = connectSocket(
    'host',
    roomId,
    (message) => {
      messages = messages
        .then(async () => {
          if (message.type === 'peer-joined') {
            await startPeer()
          } else if (message.type === 'peer-left') {
            clearPeer()
            onStatus('ready')
          } else if (message.type === 'answer' && pc) {
            await pc.setRemoteDescription(message.value)
            while (pendingCandidates.length) {
              await pc.addIceCandidate(pendingCandidates.shift())
            }
          } else if (message.type === 'candidate' && pc && message.value) {
            if (pc.remoteDescription) await pc.addIceCandidate(message.value)
            else pendingCandidates.push(message.value)
          }
        })
        .catch((error) => onStatus('error', error.message || 'Could not establish the camera connection.'))
    },
    onStatus,
  )

  return {
    roomId,
    stream,
    close() {
      closed = true
      clearPeer()
      signal.close()
    },
  }
}

export function createGuestCameraSession(roomId, localStream, onStatus = () => {}) {
  const pc = makePeerConnection(onStatus)
  let closed = false
  let messages = Promise.resolve()
  const pendingCandidates = []

  for (const track of localStream.getVideoTracks()) {
    pc.addTrack(track, localStream)
  }
  pc.onicecandidate = (event) => {
    if (event.candidate) signal.send('candidate', event.candidate)
  }

  const applyCandidate = async (candidate) => {
    if (!candidate) return
    if (pc.remoteDescription) await pc.addIceCandidate(candidate)
    else pendingCandidates.push(candidate)
  }

  const flushCandidates = async () => {
    while (pendingCandidates.length) {
      await pc.addIceCandidate(pendingCandidates.shift())
    }
  }

  const signal = connectSocket(
    'guest',
    roomId,
    (message) => {
      messages = messages
        .then(async () => {
          if (closed) return
          if (message.type === 'offer') {
            await pc.setRemoteDescription(message.value)
            await flushCandidates()
            const answer = await pc.createAnswer()
            await pc.setLocalDescription(answer)
            signal.send('answer', pc.localDescription)
          } else if (message.type === 'candidate') {
            await applyCandidate(message.value)
          } else if (message.type === 'peer-left') {
            onStatus('disconnected', 'The host ended the camera session.')
          }
        })
        .catch((error) => onStatus('error', error.message || 'Could not establish the camera connection.'))
    },
    onStatus,
  )

  return {
    close() {
      closed = true
      pc.close()
      signal.close()
    },
  }
}

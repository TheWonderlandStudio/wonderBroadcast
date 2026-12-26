const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }]
const MAX_CODE_LENGTH = 24_000

function encodeDescription(description) {
  const bytes = new TextEncoder().encode(JSON.stringify(description))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodeDescription(code, expectedType) {
  const value = String(code || '').replace(/[\s\u200B-\u200D\uFEFF]/g, '')
  if (/^[a-f0-9]{32}$/i.test(value)) {
    throw new Error('This is an older invite link. Create a new guest-camera source and share its fresh link.')
  }
  if (!value || value.length > MAX_CODE_LENGTH || !/^[a-zA-Z0-9_-]+$/.test(value)) {
    throw new Error('Connection code is empty or invalid.')
  }
  let description
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    description = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    throw new Error('Could not read the connection code. Copy the full code and try again.')
  }
  if (description?.type !== expectedType || typeof description.sdp !== 'string') {
    throw new Error('This is not a valid camera connection code.')
  }
  return description
}

function waitForIceGathering(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      pc.removeEventListener('icegatheringstatechange', onStateChange)
      reject(new Error('Could not finish gathering network details. Check your connection and try again.'))
    }, 20_000)
    const onStateChange = () => {
      if (pc.iceGatheringState !== 'complete') return
      clearTimeout(timeout)
      pc.removeEventListener('icegatheringstatechange', onStateChange)
      resolve()
    }
    pc.addEventListener('icegatheringstatechange', onStateChange)
    onStateChange()
  })
}

function watchConnection(pc, onStatus) {
  pc.addEventListener('connectionstatechange', () => {
    if (pc.connectionState === 'connected') onStatus('connected')
    else if (pc.connectionState === 'failed') {
      onStatus('error', 'Peer connection failed. Check both networks and try again.')
    } else if (pc.connectionState === 'disconnected') {
      onStatus('disconnected', 'The camera connection was interrupted.')
    }
  })
}

export function createHostCameraSession(onStatus = () => {}) {
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
  const stream = new MediaStream()
  let closed = false
  pc.addTransceiver('video', { direction: 'recvonly' })
  watchConnection(pc, onStatus)
  pc.addEventListener('track', (event) => {
    const tracks = event.streams[0]?.getTracks() || [event.track]
    for (const track of tracks) {
      if (!stream.getTrackById(track.id)) stream.addTrack(track)
    }
  })

  const ready = (async () => {
    try {
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      await waitForIceGathering(pc)
      if (closed) throw new Error('The camera invite was closed.')
      onStatus('ready')
      return encodeDescription(pc.localDescription)
    } catch (error) {
      pc.close()
      throw error
    }
  })()

  return {
    stream,
    ready,
    async connect(answerCode) {
      const answer = decodeDescription(answerCode, 'answer')
      await pc.setRemoteDescription(answer)
      onStatus('connecting')
    },
    close() {
      closed = true
      pc.close()
      for (const track of stream.getTracks()) stream.removeTrack(track)
    },
  }
}

export async function createGuestCameraSession(offerCode, localStream, onStatus = () => {}) {
  const offer = decodeDescription(offerCode, 'offer')
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
  watchConnection(pc, onStatus)
  for (const track of localStream.getVideoTracks()) {
    pc.addTrack(track, localStream)
  }
  try {
    await pc.setRemoteDescription(offer)
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    await waitForIceGathering(pc)
    return {
      answerCode: encodeDescription(pc.localDescription),
      close() {
        pc.close()
      },
    }
  } catch (error) {
    pc.close()
    throw error
  }
}

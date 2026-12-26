import { WebSocketServer } from 'ws'

const ROOM_ID = /^[a-f0-9]{32}$/

export function attachPeerCameraRelay(httpServer) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 })
  const rooms = new Map()

  const send = (ws, message) => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(message))
  }

  const detach = (ws) => {
    const room = ws.room
    if (!room) return
    ws.room = null
    if (ws.role === 'host') {
      rooms.delete(room.id)
      if (room.guest && room.guest.readyState < 2) room.guest.close(1000, 'Host disconnected')
      return
    }

    if (room.guest === ws) room.guest = null
    send(room.host, { type: 'peer-left' })
  }

  const onUpgrade = (req, socket, head) => {
    let pathname = ''
    try {
      pathname = new URL(req.url, 'http://localhost').pathname
    } catch {
      return
    }
    if (pathname !== '/camera-share') return
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
  }
  httpServer.on('upgrade', onUpgrade)

  wss.on('connection', (ws) => {
    ws.on('message', (data, isBinary) => {
      if (isBinary || data.length > 64 * 1024) {
        ws.close(1009, 'Message too large')
        return
      }

      let message
      try {
        message = JSON.parse(data.toString())
      } catch {
        send(ws, { type: 'error', message: 'Invalid signaling message.' })
        return
      }

      if (!ws.role) {
        if (message.type !== 'join' || !ROOM_ID.test(message.room || '')) {
          send(ws, { type: 'error', message: 'Invalid camera invite.' })
          ws.close(1008, 'Invalid invite')
          return
        }

        if (message.role === 'host') {
          if (rooms.has(message.room)) {
            send(ws, { type: 'error', message: 'This camera invite is already active.' })
            ws.close(1008, 'Room exists')
            return
          }
          const room = { id: message.room, host: ws, guest: null }
          rooms.set(room.id, room)
          ws.room = room
          ws.role = 'host'
          send(ws, { type: 'joined', role: 'host' })
          return
        }

        if (message.role === 'guest') {
          const room = rooms.get(message.room)
          if (!room || room.guest) {
            send(ws, {
              type: 'error',
              message: room ? 'Someone is already using this invite.' : 'The host is not online yet. Ask them to reopen the invite.',
            })
            ws.close(1008, 'Invite unavailable')
            return
          }
          room.guest = ws
          ws.room = room
          ws.role = 'guest'
          send(ws, { type: 'joined', role: 'guest' })
          send(room.host, { type: 'peer-joined' })
          return
        }

        send(ws, { type: 'error', message: 'Invalid camera invite role.' })
        ws.close(1008, 'Invalid role')
        return
      }

      if (!['offer', 'answer', 'candidate'].includes(message.type)) return
      const peer = ws.role === 'host' ? ws.room?.guest : ws.room?.host
      if (peer) send(peer, { type: message.type, value: message.value })
    })

    ws.on('close', () => detach(ws))
    ws.on('error', () => detach(ws))
  })

  httpServer.on('close', () => {
    httpServer.off('upgrade', onUpgrade)
    rooms.clear()
    wss.close()
  })
}

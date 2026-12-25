# Wonder Broadcast Relay

Standalone RTMP relay for the Wonder Broadcast web app.

It receives the browser's composed video/audio over WebSocket, encodes it with `ffmpeg`, and pushes it to an RTMP or RTMPS server such as YouTube, Facebook, or Kick.

## Run locally

```bash
cd backend
npm install
npm start
```

The relay listens on `http://localhost:8080` by default. The WebSocket endpoint is `ws://localhost:8080/rtmp-relay`.

Health check:

```bash
curl http://localhost:8080/health
```

## Environment variables

- `PORT` - port to listen on. Default: `8080`.
- `HOST` - host to bind. Default: `0.0.0.0`.

## Connect the web app to this relay

Set one of these in the web app:

- Environment variable: `VITE_RELAY_URL=https://your-relay.example.com`
- Runtime override in the browser console:

```js
localStorage.setItem('broadcast.relayUrl', 'https://your-relay.example.com')
```

Leave it empty to use the relay built into the local Vite dev server.

## Host it

This folder includes a `Dockerfile`. You can deploy it to Render, Railway, Fly.io, or any Docker host. Make sure `ffmpeg` is available in the container; the Dockerfile installs it.

The host must allow WebSocket connections on `/rtmp-relay`.

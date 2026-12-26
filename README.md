<div align="center">

# Wonder Broadcast

### Browser-based live streaming studio

A dark, OBS-style control room that runs in your browser. Build scenes, mix audio, preview your canvas, and go live to YouTube, Twitch, Facebook, Instagram, X, TikTok, Kick, LinkedIn, or any custom RTMP server.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20App-4c8bf5?style=for-the-badge&logo=githubpages&logoColor=white)](https://thewonderlandstudio.github.io/wonderBroadcast/)
[![React](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![MUI](https://img.shields.io/badge/MUI-9-007fff?style=for-the-badge&logo=mui&logoColor=white)](https://mui.com/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![License](https://img.shields.io/badge/License-Proprietary-red?style=for-the-badge)](LICENSE)

[**Open the app**](https://thewonderlandstudio.github.io/wonderBroadcast/) · [Report a bug](https://github.com/TheWonderlandStudio/wonderBroadcast/issues) · [Source code](https://github.com/TheWonderlandStudio/wonderBroadcast)

</div>

![Wonder Broadcast app](docs/screenshot.png)

## Features

- **Scenes** — Add, rename, reorder, and switch scenes. Each scene keeps its own sources.
- **Sources** — Camera, screen capture, window capture, image, video, audio file, microphone, text, browser, and live captions (Sarvam).
- **Live preview** — See the active scene in real time. Preview layering follows the source list order.
- **Text tool** — Pick from installed fonts, set size, weight, alignment, and color.
- **Audio mixer** — Real per-source level meters, master and per-source volume, mute, and listen controls.
- **Resizable layout** — Three top panels and four bottom tiles, all resizable to fit your screen.
- **Broadcast setup** — Connect a platform with its server and stream key. The setup form shows only latency, server, and stream key.
- **Stream key guide** — A built-in help dialog explains where to find the stream key for each platform, with links to the platform page and official docs.
- **Connected platforms** — Connected platform icons sit at the bottom of the Controls panel. Click one to view or edit its details.
- **Real streaming (local)** — The local dev server includes an RTMP relay that uses `ffmpeg` to send your composed preview to the stream server.
- **Dark theme** — Comfortaa font, custom tooltips, and a clean broadcast layout.

![Broadcast setup](docs/setup.png)

## Supported platforms

| Platform | RTMP server | Stream key help |
| --- | --- | --- |
| YouTube | `rtmp://a.rtmp.youtube.com/live2` | Built-in guide + official docs |
| Twitch | `rtmp://live.twitch.tv/app` (or nearest ingest) | Built-in guide + official docs |
| Facebook | `rtmps://live-api-s.facebook.com:443/rtmp` | Built-in guide + official docs |
| Instagram | `rtmps://live-upload.instagram.com:443/rtmp` | Built-in guide + official docs |
| X | `rtmps://upload.x.com:443/rtmp` | Built-in guide + official docs |
| TikTok | `rtmps://push.tiktok.com/live` | Built-in guide + official docs |
| Kick | `rtmps://fa723fc1b171.global-contribute.live-video.net/app` | Built-in guide + official docs |
| LinkedIn | `rtmps://livecdn.linkedin.com:443/rtmp` | Built-in guide + official docs |
| Custom RTMP | Any RTMP/RTMPS URL | Server + key fields |

> Server URLs can change. Always confirm the current URL and key in your platform's live dashboard.

## Live captions (Sarvam)

Add the **Captions (Sarvam)** source from the source panel **+** menu. Enter your Sarvam API key, pick a language, and set the caption font style. Captions update in the preview and in the stream in real time.

The app uses the Sarvam realtime speech-to-text endpoint:

`wss://api.sarvam.ai/speech-to-text-realtime/ws`

### Supported languages

| Code | Language |
| --- | --- |
| `auto` | Auto detect |
| `en-IN` | English (India) |
| `hi-IN` | Hindi |
| `bn-IN` | Bengali |
| `kn-IN` | Kannada |
| `ml-IN` | Malayalam |
| `mr-IN` | Marathi |
| `or-IN` | Odia |
| `pa-IN` | Punjabi |
| `ta-IN` | Tamil |
| `te-IN` | Telugu |
| `gu-IN` | Gujarati |
| `as-IN` | Assamese |
| `ur-IN` | Urdu |
| `ne-IN` | Nepali |
| `kok-IN` | Konkani |
| `ks-IN` | Kashmiri |
| `sd-IN` | Sindhi |
| `sa-IN` | Sanskrit |
| `sat-IN` | Santali |
| `mni-IN` | Manipuri |
| `brx-IN` | Bodo |
| `mai-IN` | Maithili |
| `doi-IN` | Dogri |

> The Sarvam API key is stored in the browser for the current session only. Captions need microphone permission.

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server (includes the RTMP relay)
npm run dev

# 3. Open the app
# http://localhost:5173/
```

### Requirements for live streaming

- **Node.js** 20 or newer
- **ffmpeg** on your `PATH`
- A stream key from your platform
- The **local dev server** (`npm run dev`). The relay that sends video to the RTMP server runs inside Vite, so streaming works locally, not on the static GitHub Pages demo.

### Sign in setup

Google sign in is verified by the backend and stored in Postgres/Neon. Only the signed-in user's name and email are stored.

1. Create a Google OAuth Web Client ID and add `http://localhost:5173` and `https://thewonderlandstudio.github.io` as authorized JavaScript origins.
2. Copy `.env.example` to `.env` and set `VITE_GOOGLE_CLIENT_ID` and `VITE_AUTH_API_URL=http://localhost:8080`.
3. Copy `backend/.env.example` to `backend/.env` and set `GOOGLE_CLIENT_ID`, `DATABASE_URL`, and `SESSION_SECRET`.
4. Start the backend (`cd backend && npm install && npm start`) and the frontend (`npm run dev`).

See [backend/README.md](backend/README.md) for backend auth details and deployment notes.

### Guest camera (peer-to-peer)

In the Sources panel, choose **Guest camera (P2P)**, copy the invite link, then add the source.
The guest opens the link, previews their camera, grants permission, and explicitly connects. The
host must keep the app open while the guest joins. Camera video travels directly between browsers;
the backend only relays WebRTC connection messages.

The signaling endpoint is `/camera-share` on the existing backend. Production deployments must
redeploy the backend with this change. For a separate signaling host, set
`VITE_CAMERA_SIGNAL_URL=wss://your-host/camera-share` at frontend build time; by default it uses
`VITE_AUTH_API_URL`. `npm run dev` also serves signaling locally, but a `localhost` invite is only
reachable from the same device. Camera access requires HTTPS outside localhost. Networks that block
direct peer connections may need a TURN service, which is not included.

### Build

```bash
npm run build     # production build in dist/
npm run preview   # preview the production build
```

## How it works

1. Open **Setup Broadcast** in the Controls panel.
2. Pick a platform.
3. Enter the stream key. Use the **(i)** button to see where to find your key.
4. Save the connection. The platform icon appears under **Connected Platforms**.
5. Click **Start Streaming**.

The app draws the active scene to a canvas, captures audio from the mixer, and sends it over WebSocket to the local relay. The relay pipes the stream into `ffmpeg`, which encodes H.264 video and AAC audio and pushes it to the RTMP server.

### GitHub Pages

Every push to `main` runs the [Deploy to GitHub Pages](.github/workflows/deploy.yml) workflow. It builds the app with the `/wonderBroadcast/` base path and publishes `dist/`.

The Pages site is the UI demo only. Live streaming needs the local dev server.

## Project structure

```
.
├── .github/workflows/deploy.yml   # GitHub Pages build and deploy
├── docs/                          # README screenshots
├── public/                        # Static assets (frame border, favicon)
├── src/
│   ├── App.jsx                    # Main UI: scenes, sources, mixer, controls, dialogs
│   ├── stream.js                  # Preview canvas, server check, relay WebSocket client
│   ├── components/
│   │   ├── Frame.jsx              # App frame layout
│   │   ├── Hint.jsx               # Custom tooltip
│   │   └── Navbar.jsx             # Top menu bar
│   ├── main.jsx                   # React entry
│   ├── theme.js                   # MUI dark theme
│   └── index.css                  # Global styles
├── stream-relay.js                # Vite plugin: RTMP relay + ffmpeg encoder
├── vite.config.js                 # Vite config
└── package.json
```

## Tech stack

- **React 19** with Vite 8
- **MUI 9** and Emotion for the dark interface
- **Comfortaa** font via Fontsource
- **WebSocket (`ws`)** and **ffmpeg** for the local RTMP relay

## License

Proprietary — All Rights Reserved. Copyright © 2026 TheWonderlandStudio. See [LICENSE](LICENSE).

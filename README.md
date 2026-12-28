<div align="center">

# Wonder Broadcast

### Browser-based live streaming studio powered by Sarvam AI

**Built for the Sarvam Year-End Hackathon** (`#SarvamYearEndHackathon` · `@SarvamForDevs`)

A dark, OBS-style control room that runs in your browser. Build scenes, mix audio, preview your canvas, caption speech across 24 Indian languages in real time, talk to viewers through an AI VTuber co-host, and go live to YouTube, Twitch, Facebook, Instagram, X, TikTok, Kick, LinkedIn, or any custom RTMP server.

[![Sarvam Hackathon](https://img.shields.io/badge/Sarvam-Year--End%20Hackathon-f97316?style=for-the-badge)](https://www.sarvam.ai/)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20App-4c8bf5?style=for-the-badge&logo=githubpages&logoColor=white)](https://thewonderlandstudio.github.io/wonderBroadcast/)
[![React](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![MUI](https://img.shields.io/badge/MUI-9-007fff?style=for-the-badge&logo=mui&logoColor=white)](https://mui.com/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![License](https://img.shields.io/badge/License-Proprietary-red?style=for-the-badge)](LICENSE)

[**Open the Live App**](https://thewonderlandstudio.github.io/wonderBroadcast/) · [Report a bug](https://github.com/TheWonderlandStudio/wonderBroadcast/issues) · [Source code](https://github.com/TheWonderlandStudio/wonderBroadcast) · [Privacy](https://thewonderlandstudio.github.io/wonderBroadcast/privacy.html) · [Terms](https://thewonderlandstudio.github.io/wonderBroadcast/terms.html)

</div>

![Wonder Broadcast studio interface](docs/screenshot.png)

## Sarvam Year-End Hackathon Integration

Wonder Broadcast integrates **three Sarvam AI models** directly into a live browser broadcast workflow:

| Feature | Sarvam Model / Endpoint | What it does |
| --- | --- | --- |
| **Live Captions (Realtime STT)** | `saaras:v4` (`wss://api.sarvam.ai/speech-to-text-realtime/ws`) | Streams 16kHz linear16 microphone audio over WebSocket and renders live captions directly on the scene canvas and stream output in **23 Indian languages + auto-detect**. |
| **AI VTuber Chat Replies** | `sarvam-105b-conversations` (`POST https://api.sarvam.ai/v2/chat/completions`) | Low-latency conversational model tuned for live dialogue (no reasoning-token overhead). Reads YouTube Live Chat messages and replies naturally in the viewer's language. |
| **AI VTuber Voice (TTS)** | `bulbul:v4-flash` (`POST https://api.sarvam.ai/text-to-speech`) | Synthesizes natural spoken replies mixed directly into the scene audio while driving real-time avatar lip-sync from the audio loudness envelope. |

> **Privacy & key handling:** Both live captions and the AI VTuber reader use the user's own Sarvam API key directly in the browser. Keys are never exported with scenes or presets. YouTube Live Chat reading uses Google OAuth (`youtube.readonly`) and the YouTube Data API v3, not Sarvam.

### Judge & Reviewer Quick Check

- **Live Demo (GitHub Pages):** [https://thewonderlandstudio.github.io/wonderBroadcast/](https://thewonderlandstudio.github.io/wonderBroadcast/) — Full landing page, studio UI, scenes, audio mixer, guest camera/VTuber links, Sarvam live captions, and AI VTuber reader.
- **Continue as Guest or Google Sign-In:** You can explore the studio immediately without creating an account.
- **Local RTMP Streaming:** Live H.264/AAC broadcasting to RTMP servers runs via the included Vite relay (`stream-relay.js`) + `ffmpeg` when started locally with `npm run dev`.
- **Hashtag & Tag:** `#SarvamYearEndHackathon` · `@SarvamForDevs`

## Features

- **Cinematic landing page** — Single-screen, non-scrollable background video hero following Material UI guidelines, featuring a Sarvam AI showcase dialog and WebGL square-particle transitions (`RandomSquares.glsl` from [gl-transitions](https://github.com/gl-transitions/gl-transitions)).
- **Scenes & sources** — Add, rename, reorder, and switch scenes. Sources include camera, screen capture, window capture, image, video, audio file, microphone, text, browser, and live captions (Sarvam). Drag image, video, or audio files directly from your desktop onto the preview canvas.
- **AI VTuber chat reader** — Choose a built-in 3D VRM avatar and Sarvam voice, connect read-only YouTube Live Chat, and answer automatically or select individual messages to reply aloud with real-time lip-sync.
- **Super Chat Reader** — Open **Sources → + → Super Chat Reader** to see paid messages from your active YouTube broadcast. A Sarvam key enables local read-aloud for selected messages.
- **AI Guest VTuber** — Open **Sources → + → VTuber → AI Guest VTuber** for a live voice conversation using your Sarvam API key. Spoken replies animate the avatar and join the scene audio.
- **Live captions (Sarvam Saaras V4)** — Stream real-time multilingual speech captions directly into the preview and broadcast output across 24 language options.
- **Audio mixer** — Real per-source level meters, master and per-source volume sliders, mute toggles, and listen/monitor controls.
- **Guest camera & VTuber (P2P)** — Share a PeerJS invite link for direct browser-to-browser guest video or face-tracked 3D avatars without sending raw webcam video.
- **Resizable OBS-style layout** — Three top panels and four bottom tiles, all freely resizable with built-in one-click presets.
- **Broadcast setup & stream key guide** — Connect any supported platform with server + stream key fields and built-in links to official platform docs.
- **Local RTMP relay** - The dev server includes a WebSocket relay powered by `ffmpeg` to push your composed canvas and audio mix straight to any RTMP/RTMPS endpoint.
- **Desktop app (Electron)** - The same studio as a Windows, macOS or Linux app. It opens the same `https://thewonderlandstudio.github.io/wonderBroadcast/` URL for Google sign-in and runs the RTMP relay + bundled `ffmpeg` locally on your computer for smoother, more exact streaming (constant 3 Mbps H.264 at 30 fps, no relay server hop). Download it from the landing page's **Download** page (`#/download`).

## Desktop app

```bash
npm install
npm run desktop:dev     # Electron + local Vite dev server (http://127.0.0.1:5173)
npm run desktop         # Electron loading the production studio URL
npm run desktop:pack    # Unpacked app in release/
npm run desktop:build   # Installer for the current OS in release/
```

- The app loads `https://thewonderlandstudio.github.io/wonderBroadcast/` by default so Google sign-in and YouTube authorization use the same origin as the web app. Set `WONDER_DESKTOP_URL` to override it.
- Google sign-in and YouTube consent open in your **default browser** and return to the app through a one-time `127.0.0.1` loopback listener, avoiding Google's embedded-browser block. The desktop app skips the marketing landing page and opens straight to sign-in or the studio.
- Streaming uses a local relay on `127.0.0.1` with the bundled `ffmpeg-static` binary. The renderer detects it through `window.wonderDesktop.relayUrl`; a custom Relay URL saved in the studio still takes priority.
- Screen sharing uses a native source picker with system-audio loopback where supported.
- Pushing a `v*` tag or publishing a GitHub Release runs `.github/workflows/desktop.yml`, which builds `Wonder-Broadcast-Setup.exe`, macOS DMG/ZIP files and the Linux AppImage and attaches them to the release.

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

## AI Guest VTuber

1. Open the studio as a guest or while signed in. Choose **Sources → + → VTuber → AI Guest VTuber**, pick your avatar, and enter your Sarvam API key.
2. Click **Add and start**, allow microphone access, and use headphones. Saaras streams your microphone and detects when you finish speaking. Sarvam 105B Conversations drafts the reply, and Bulbul speaks it through the avatar. Start speaking again to interrupt the reply.
3. Use the mic button in Sources to mute the input or end the conversation. Switching scenes, removing the source, or leaving the studio ends the session. To reconnect a saved avatar, open its conversation controls and enter your key again.

This workflow uses the same Sarvam model APIs as the rest of the studio. Your browser connects directly to Sarvam and keeps the key and conversation history in memory. The human guest invite is under **Sources → + → VTuber → Guest VTuber (P2P)**.

## Live captions (Sarvam)

Add the **Captions (Sarvam)** source from the source panel **+** menu. Enter your Sarvam API key, pick a language, and set the caption font style. Captions update in the preview and in the stream in real time via:

`wss://api.sarvam.ai/speech-to-text-realtime/ws?model=saaras:v4&encoding=linear16&sample_rate=16000`

### Supported languages

| Code | Language | Code | Language |
| --- | --- | --- | --- |
| `auto` | Auto detect | `as-IN` | Assamese |
| `en-IN` | English (India) | `ur-IN` | Urdu |
| `hi-IN` | Hindi | `ne-IN` | Nepali |
| `bn-IN` | Bengali | `kok-IN` | Konkani |
| `kn-IN` | Kannada | `ks-IN` | Kashmiri |
| `ml-IN` | Malayalam | `sd-IN` | Sindhi |
| `mr-IN` | Marathi | `sa-IN` | Sanskrit |
| `or-IN` | Odia | `sat-IN` | Santali |
| `pa-IN` | Punjabi | `mni-IN` | Manipuri |
| `ta-IN` | Tamil | `brx-IN` | Bodo |
| `te-IN` | Telugu | `mai-IN` | Maithili |
| `gu-IN` | Gujarati | `doi-IN` | Dogri |

> The Sarvam API key for captions is stored in the browser for the current session only. Captions require microphone permission.

## AI VTuber chat reader

Open the **Presets** panel and choose **AI VTuber — Chat Reader**. Enter a Sarvam API key, select a built-in character and voice, then choose whether to answer all new chat messages automatically or only messages you select. Replies are generated via `sarvam-105b-conversations`, synthesized via `bulbul:v4-flash`, spoken aloud into your scene mix, and are **not** posted to YouTube chat.

The Sarvam key for this preset is stored in this browser's local storage so it can be restarted quickly next time. It is never included in scene or preset exports. Avoid saving it in a shared browser profile and clear it from the preset dialog when no longer needed.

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
- The **local dev server** (`npm run dev`). The relay that sends video to the RTMP server runs inside Vite, so live RTMP publishing works locally rather than on the static GitHub Pages demo.

### Sign in setup

Google sign-in is verified by the backend and stored in Postgres/Neon. Only the signed-in user's name and email are stored.

The sign-in backend runs on a free hosting plan and may take a little while to wake after inactivity. The app automatically sends a small `GET /health` request when it opens; if sign-in doesn't work at first, wait briefly and try again.

1. Create a Google OAuth Web Client ID and add `http://localhost:5173` and `https://thewonderlandstudio.github.io` as authorized JavaScript origins.
2. Enable **YouTube Data API v3** in the same Google Cloud project. Configure the OAuth consent screen and allow the `youtube.readonly` scope.
3. If the OAuth app is in **Testing** mode, open **Google Auth Platform → Audience → Test users → Add users** and add the exact Google account that will authorize YouTube access. Otherwise Google blocks the permission request with `Error 403: access_denied`.
4. Copy `.env.example` to `.env` and set `VITE_GOOGLE_CLIENT_ID` and `VITE_AUTH_API_URL=http://localhost:8080`.
5. Copy `backend/.env.example` to `backend/.env` and set `GOOGLE_CLIENT_ID`, `DATABASE_URL`, and `SESSION_SECRET`.
6. Start the backend (`cd backend && npm install && npm start`) and the frontend (`npm run dev`).

See [backend/README.md](backend/README.md) for backend auth details and deployment notes.

### Guest camera and VTuber (peer-to-peer)

In the Sources panel, choose **+ → Camera → Guest camera** or **+ → VTuber → Guest VTuber (P2P)**, then share the invite link. A guest camera shares live video. A guest VTuber can send their rendered, face- and hand-tracked avatar without sending raw webcam video. PeerJS's public service exchanges connection setup messages, and media travels directly between browsers using Google's public STUN server (`stun:stun.l.google.com:19302`).

### Build

```bash
npm run build     # production build in dist/
npm run preview   # preview the production build
```

## How it works

1. Open **Setup Broadcast** in the Controls panel.
2. Pick a platform and enter your stream key (use the **(i)** guide for help).
3. Save the connection — the platform icon appears under **Connected Platforms**.
4. Click **Start Streaming**.

The app draws the active scene to a canvas, captures audio from the mixer, and sends it over WebSocket to the local relay. The relay pipes the stream into `ffmpeg`, which encodes H.264 video and AAC audio and pushes it to the RTMP server.

## Project structure

```
.
├── .github/workflows/deploy.yml   # GitHub Pages build and deploy
├── backend/                       # Google OAuth & session backend
├── docs/                          # README screenshots
├── public/                        # Static assets (screenshots, border, favicon, terms, privacy)
├── src/
│   ├── App.jsx                    # Main studio UI: scenes, sources, mixer, controls, dialogs
│   ├── aiVtuberReader.js          # YouTube chat + sarvam-105b-conversations + bulbul:v4-flash
│   ├── sarvamCaptions.js          # Saaras V4 realtime WebSocket speech-to-text
│   ├── stream.js                  # Preview canvas, server check, relay WebSocket client
│   ├── components/
│   │   ├── LandingPage.jsx        # Video-backed hackathon landing page
│   │   ├── GlTransitionFrame.jsx  # WebGL RandomSquares.glsl transition (gl-transitions)
│   │   ├── Frame.jsx              # Studio frame layout
│   │   ├── AvatarCanvas.jsx       # 3D VRM avatar renderer
│   │   ├── LiveChatPanel.jsx      # YouTube/Twitch live chat panel
│   │   ├── PresetsPanel.jsx       # One-click presets & AI VTuber launcher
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

- **React 19** with **Vite 8**
- **MUI 9** and **Emotion**
- **Sarvam AI** (`saaras:v4`, `sarvam-105b-conversations`, `bulbul:v4-flash`)
- **Three.js / `@pixiv/three-vrm`** & **MediaPipe** for 3D VTuber avatars and tracking
- **PeerJS** for direct P2P guest cameras and avatars
- **Comfortaa** font via Fontsource
- **WebSocket (`ws`)** and **ffmpeg** for the local RTMP relay

## License

Proprietary — All Rights Reserved. Copyright © 2026 TheWonderlandStudio. See [LICENSE](LICENSE).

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
- **Sources** — Camera, screen capture, window capture, image, video, audio file, microphone, text, browser, and live captions (Sarvam). Drag image, video, or audio files from your desktop onto the preview to add them to the scene.
- **AI VTuber chat reader** — Add a preset from the source panel to read YouTube Live Chat, generate short Sarvam replies, and speak them through a selected avatar.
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

## What Sarvam AI is used for

Wonder Broadcast currently uses Sarvam for these features:

- **Live captions / speech recognition:** Sarvam Saaras V4 realtime speech-to-text transcribes
  microphone audio in the selected language. The resulting captions appear on the preview and
  broadcast output.
- **AI VTuber chat replies:** Sarvam `sarvam-105b` generates a short spoken response to YouTube
  Live Chat messages, either automatically for new messages or when selected by the streamer.
- **AI VTuber voice:** Sarvam Bulbul `bulbul:v4-flash` turns that reply text into audio, which is
  added to the scene's audio mix. The avatar's mouth animation is handled by the app while the
  generated audio plays.

Both AI VTuber text generation and voice synthesis use the user's Sarvam API key. YouTube chat
reading itself uses Google OAuth and the YouTube Data API, not Sarvam.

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

## AI VTuber chat reader

Open the **Presets** panel and choose **AI VTuber — Chat Reader**. Enter a Sarvam API key,
select a built-in character and voice, then choose whether to answer all new chat messages
automatically or only messages you select. Replies are spoken aloud and are not posted to
YouTube chat. The avatar's mouth animates while it speaks. You can manually replay a message
from the visible chat history.

The Sarvam key for this preset is stored in this browser's local storage so the preset can be
started quickly next time. It is not included in scene or preset exports. Avoid saving it in a
shared browser profile and clear it from the preset dialog when you no longer want it stored.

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

The sign-in backend runs on a free hosting plan and may take a little while to wake after
inactivity. The app automatically sends a small `GET /health` request when it opens; if sign-in
doesn't work at first, wait briefly and try again.

1. Create a Google OAuth Web Client ID and add `http://localhost:5173` and `https://thewonderlandstudio.github.io` as authorized JavaScript origins.
2. Enable **YouTube Data API v3** in the same Google Cloud project. Configure the OAuth consent screen and allow the `youtube.readonly` scope.
3. If the OAuth app is in **Testing** mode, open **Google Auth Platform → Audience → Test users → Add users** and add the exact Google account that will authorize YouTube access. Otherwise Google blocks the permission request with `Error 403: access_denied`.
4. Copy `.env.example` to `.env` and set `VITE_GOOGLE_CLIENT_ID` and `VITE_AUTH_API_URL=http://localhost:8080`. Make sure this client ID belongs to the project configured above.
5. Copy `backend/.env.example` to `backend/.env` and set `GOOGLE_CLIENT_ID`, `DATABASE_URL`, and `SESSION_SECRET`.
6. Start the backend (`cd backend && npm install && npm start`) and the frontend (`npm run dev`).

When starting the chat reader, Google asks the signed-in user for YouTube read-only access.
The app uses that token to find the account's active broadcast and poll its live chat. No
YouTube permission is needed unless this feature is used.
For access by people outside the test-user list, publish the OAuth app and complete Google's
verification requirements for the requested YouTube scope.

#### Publishing the OAuth app for all users

1. In Search Console add the URL-prefix property `https://thewonderlandstudio.github.io/wonderBroadcast/`.
   Choose HTML tag and copy only its `content` value into the GitHub Actions repository variable
   `GOOGLE_SITE_VERIFICATION`. Run Deploy to GitHub Pages on main, check the tag in the live HTML,
   then click Verify. Keep the variable set for future builds. If Google requires ownership of
   a domain you cannot verify, use a project-controlled domain and update the site and OAuth URLs.
2. Match the production `VITE_GOOGLE_CLIENT_ID` with the Web client in Google Auth Platform
   and the backend `GOOGLE_CLIENT_ID`. Check authorized domain `thewonderlandstudio.github.io`,
   JavaScript origin `https://thewonderlandstudio.github.io`, YouTube Data API v3 enablement,
   and the `https://www.googleapis.com/auth/youtube.readonly` scope in Data Access.
3. In Branding, confirm Wonder Broadcast and a monitored support address matching the public
   pages. Check the homepage above and its `privacy.html` and `terms.html` links while signed out.
4. Set Audience to External, publish the app and complete branding and scope review in
   Verification Center. Explain that the reader finds the signed-in channel’s active broadcast
   and reads its chat. Demonstrate the Sarvam disclosure and both reply modes. Record blockers
   in [issue #11](https://github.com/TheWonderlandStudio/wonderBroadcast/issues/11).
5. After approval, use a non-test account with a live broadcast and chat enabled. Open Presets →
   AI VTuber → Chat Reader, supply a Sarvam key, choose Selected messages and connect.
   Grant read-only access, confirm the broadcast title and verify a new viewer message appears.
   If studio sign-in fails separately, check the backend `ALLOWED_EMAILS` setting.

See [backend/README.md](backend/README.md) for backend auth details and deployment notes.

### Guest camera and VTuber (peer-to-peer)

In the Sources panel, open **+ > Camera** and choose **Guest camera** or **Guest VTuber**, then
share the invite link. A guest camera shares live video; a guest VTuber can choose a built-in
avatar and send its rendered, face/hand-tracked output without sending the raw webcam video.
Guests can also turn off tracking or toggle their microphone. PeerJS's public service exchanges
connection setup messages; media travels directly between browsers. Both browsers use Google's
public STUN server (`stun:stun.l.google.com:19302`). Camera access requires HTTPS outside
localhost. Very restrictive networks may still block direct peer connections.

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

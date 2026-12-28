export const STUDIO_URL = 'https://thewonderlandstudio.github.io/wonderBroadcast/'
export const REPO_URL = 'https://github.com/TheWonderlandStudio/wonderBroadcast'
export const RELEASES_URL = `${REPO_URL}/releases/latest`
export const DOWNLOAD_LINKS = {
  windows: `${RELEASES_URL}/download/Wonder-Broadcast-Setup.exe`,
  mac: RELEASES_URL,
  linux: `${RELEASES_URL}/download/Wonder-Broadcast-x86_64.AppImage`,
}

export const DOWNLOAD_CAPABILITIES = [
  {
    title: 'Local ffmpeg encoder',
    text: 'Bundled ffmpeg runs on your computer. Constant 3 Mbps H.264 at 30 fps keeps YouTube ingest steady.',
  },
  {
    title: 'No relay hop',
    text: 'Streams go straight from your PC to RTMP or RTMPS. Lower latency and no shared relay server.',
  },
  {
    title: 'Steady 30 fps',
    text: 'Force-CFR output fills frame gaps, so viewers see smooth motion even on calm scenes.',
  },
  {
    title: 'Same Google sign-in',
    text: 'The app opens the same studio URL and account as the web version. No separate login.',
  },
  {
    title: 'Screen & system audio',
    text: 'Pick any screen or window and include system audio in one step.',
  },
  {
    title: 'Background safe',
    text: 'Recording and streaming keep running when the window is minimized or covered.',
  },
]

export const FEATURES = [
  {
    id: 'studio',
    num: '01',
    nav: 'Studio & scenes',
    cardTitle: 'Studio & scenes',
    title: 'Your whole studio on one canvas.',
    short: 'Build scenes, add sources and arrange everything by dragging on the canvas.',
    cardCopy: 'Multi-scene canvas, 14 sources, drag & drop.',
    facts: [
      { value: '14', label: 'source types' },
      { value: '6', label: 'canvas presets' },
      { value: '∞', label: 'scenes' },
    ],
    capabilities: [
      {
        title: 'Multi-scene control',
        text: 'Create, rename and switch scenes. Your workspace is restored after a refresh.',
      },
      {
        title: '14 source types',
        text: 'Camera, guest camera, screen, window, VTuber, images, video, audio, text, browser, chat and captions.',
      },
      {
        title: 'Direct manipulation',
        text: 'Drag, resize, rotate, crop, flip, lock and reorder any source on the canvas.',
      },
      {
        title: 'Drag & drop files',
        text: 'Drop images, video or audio onto the preview. Control loop, volume and timeline.',
      },
      {
        title: 'Any aspect ratio',
        text: 'Use 16:9, 9:16, 1:1 or a custom size, from 720p up to 4K.',
      },
      {
        title: 'AI Setup Chat',
        text: 'Describe your show and the assistant builds scenes, sources and layout for you.',
      },
    ],
  },
  {
    id: 'ai-host',
    num: '02',
    nav: 'AI co-host',
    cardTitle: 'AI co-host',
    title: 'A co-host that reads chat and replies out loud.',
    short: 'Add a 3D VTuber host that answers your YouTube Live Chat in a natural voice.',
    cardCopy: '3D VRM host reads chat and replies by voice.',
    facts: [
      { value: '3', label: 'built-in 3D hosts' },
      { value: '60fps', label: 'lip-sync' },
      { value: '2', label: 'AI models' },
    ],
    capabilities: [
      {
        title: 'Built-in 3D hosts',
        text: 'Pick Ananya, Kavya or Aarav, or load your own VRM URL. Choose framing, zoom and angle.',
      },
      {
        title: 'YouTube Live Chat',
        text: 'Connect read-only with Google. The host follows your active broadcast chat.',
      },
      {
        title: 'Natural replies',
        text: 'sarvam-105b-conversations writes the reply and bulbul:v4-flash speaks it in your scene audio.',
      },
      {
        title: 'Auto or hand-picked',
        text: 'Answer every message automatically or pick individual ones. Add notes to train your persona.',
      },
      {
        title: 'Lip-sync & motion',
        text: 'The mouth follows the voice waveform. Optional webcam tracking adds head, body and arm movement.',
      },
      {
        title: 'Super Chat Reader',
        text: 'See paid Super Chats and amounts, then have them read aloud on command.',
      },
    ],
  },
  {
    id: 'captions',
    num: '03',
    nav: 'Live captions',
    cardTitle: 'Live captions',
    title: 'Every Indian language, captioned live.',
    short: 'Turn your microphone into styled captions with Sarvam Saaras V4.',
    cardCopy: 'Live captions in 24 languages, by Saaras V4.',
    facts: [
      { value: '24', label: 'language options' },
      { value: '23', label: 'Indian languages' },
      { value: '16kHz', label: 'realtime audio' },
    ],
    capabilities: [
      {
        title: 'Realtime speech-to-text',
        text: 'Mic audio streams to the Saaras V4 WebSocket and returns partial and final captions instantly.',
      },
      {
        title: '24 language options',
        text: '23 Indian languages plus auto-detect, including Hindi, Bengali, Tamil, Telugu and Marathi.',
      },
      {
        title: 'Built for Indian speech',
        text: 'Handles Indian accents, Hinglish and natural code-switching.',
      },
      {
        title: 'Your caption style',
        text: 'Set font, size, weight, colour, italics and alignment. Place captions anywhere on the canvas.',
      },
      {
        title: 'Caption timing',
        text: 'Control how many seconds a caption stays on screen.',
      },
      {
        title: 'Preview, record & stream',
        text: 'Captions render on the canvas and are included in recordings and outgoing streams.',
      },
    ],
  },
  {
    id: 'guests',
    num: '04',
    nav: 'Audio & guests',
    cardTitle: 'Audio & guests',
    title: 'Mix every source. Bring guests in from anywhere.',
    short: 'Control your audio and invite co-hosts browser-to-browser, with no installs.',
    cardCopy: 'Per-source mixer, P2P guest cameras and VTubers.',
    facts: [
      { value: '2', label: 'guest modes' },
      { value: '1', label: 'invite link' },
      { value: '0', label: 'installs for guests' },
    ],
    capabilities: [
      {
        title: 'Per-source mixer',
        text: 'Volume, mute and live level meters for every source, plus a master bus.',
      },
      {
        title: 'Mic & media controls',
        text: 'Choose your microphone, monitor audio and scrub media sources on a timeline.',
      },
      {
        title: 'Guest camera',
        text: 'Share an invite link. Guests approve their camera and join from their browser.',
      },
      {
        title: 'Guest VTuber',
        text: 'Guests join as avatar-only co-hosts. Only the rendered avatar is sent, never raw webcam.',
      },
      {
        title: 'Background removal',
        text: 'Remove camera backgrounds locally in the browser.',
      },
      {
        title: 'Private P2P',
        text: 'Media travels directly between browsers using PeerJS and Google STUN.',
      },
    ],
  },
  {
    id: 'go-live',
    num: '05',
    nav: 'Record & go live',
    cardTitle: 'Record & go live',
    title: 'Record locally or go live almost anywhere.',
    short: 'Save a clean WebM recording or stream via RTMP, RTMPS or WHIP.',
    cardCopy: 'Local WebM recording, 9 platforms, RTMP & WHIP.',
    facts: [
      { value: '9', label: 'destinations' },
      { value: '3', label: 'latency modes' },
      { value: 'WebM', label: 'recording format' },
    ],
    capabilities: [
      {
        title: 'Local recording',
        text: 'Record the scene and full audio mix as WebM (VP9 or VP8 with Opus). It downloads automatically.',
      },
      {
        title: '9 destinations',
        text: 'YouTube, Twitch, Facebook, Instagram, X, TikTok, Kick, LinkedIn and custom RTMP.',
      },
      {
        title: 'RTMP & WHIP',
        text: 'RTMP uses the local ffmpeg relay - built into the desktop app for direct local processing. WebRTC platforms like Twitch WHIP connect directly.',
      },
      {
        title: 'Latency control',
        text: 'Choose normal, low or ultra-low latency, or set a custom delay in seconds.',
      },
      {
        title: 'Guided key setup',
        text: 'Server URLs are pre-filled and official stream-key guides open in one click.',
      },
      {
        title: 'Custom relay',
        text: 'Use your own relay URL and capture the canvas at up to 720p with mixed audio.',
      },
    ],
  },
  {
    id: 'assets',
    num: '06',
    nav: 'Overlays & assets',
    cardTitle: 'Overlays & assets',
    title: 'Broadcast-ready overlays, completely editable.',
    short: 'Start from 9 theme packs or bring your own PSD and make it yours.',
    cardCopy: '9 theme packs, 251 graphics, PSD layer editor.',
    facts: [
      { value: '9', label: 'theme packs' },
      { value: '251', label: 'overlay graphics' },
      { value: '58', label: 'PSD templates' },
    ],
    capabilities: [
      {
        title: '9 theme packs',
        text: 'Antored, Blue Eroded, Christmas Frost, Diamond Limited Edition, Green Stone, Saphron Style, Stars Pack, Thunder Strike and Toxic Designs.',
      },
      {
        title: '251 ready graphics',
        text: 'Alerts, panels, schedules, goals and branded screens across every pack.',
      },
      {
        title: 'PSD layer editor',
        text: 'Open 58 PSD templates with real layers. Move, toggle, edit or reorder them.',
      },
      {
        title: 'Colour & effects',
        text: 'Adjust opacity, brightness, contrast, saturation, hue, blur, tint and rotation.',
      },
      {
        title: 'Bring your own art',
        text: 'Drop external PSDs or images, edit them and add them to any scene.',
      },
      {
        title: 'Ready layouts & AI setup',
        text: 'Apply screen + camera layouts in one click, or let AI Setup Chat build a scene.',
      },
    ],
  },
]

export const FEATURE_BY_ID = Object.fromEntries(FEATURES.map((feature) => [feature.id, feature]))

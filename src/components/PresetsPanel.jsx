import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import KeyIcon from '@mui/icons-material/Key'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import SendIcon from '@mui/icons-material/Send'
import SmartToyIcon from '@mui/icons-material/SmartToy'
import Typography from '@mui/material/Typography'
import VisibilityIcon from '@mui/icons-material/Visibility'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import { useEffect, useRef, useState } from 'react'
import Hint from './Hint.jsx'
import Markdown from './Markdown.jsx'
import AssetEditorDialog from './AssetEditorDialog.jsx'
import {
  assetToDataURL,
  buildImageAsset,
  buildPsdAsset,
  fileToImageAsset,
  isImageFile,
  isPsdFile,
  loadImageSize,
  loadPsdFromUrl,
  parsePsdBuffer,
} from '../assetStudio.js'

const TABS = [
  { id: 'presets', label: 'Presets' },
  { id: 'assets', label: 'Assets' },
  { id: 'ai', label: 'AI Setup Chat' },
]

const AI_KEY_STORAGE = 'broadcast.aiKey'

const humanize = (name) =>
  name
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim()

// Only the small Alerts/Panels PSD templates are bundled; the huge PSD art files stay out of the build.
const PSD_TEMPLATE_URLS = import.meta.glob(
  [
    '/src/assits/*/Alerts Template.psd',
    '/src/assits/*/Panels Template.psd',
    '/src/assits/*/Alerts and Panels/*.psd',
    '/src/assits/*/*/Alerts and Panels/*.psd',
  ],
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
)

const PSD_TEMPLATES = (() => {
  const map = {}
  Object.entries(PSD_TEMPLATE_URLS).forEach(([path, url]) => {
    const rel = path.replace(/^\/src\/assits\//, '')
    const parts = rel.split('/')
    const folder = parts[0]
    const file = parts[parts.length - 1].toLowerCase()
    const group = file.includes('alert') ? 'Alerts' : file.includes('panel') ? 'Panels' : null
    if (!folder || !group) return
    if (!map[folder]) map[folder] = {}
    map[folder][group] = url
  })
  return map
})()

const ASSET_URLS = import.meta.glob('/src/assits/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

const ASSET_PACKS = (() => {
  const packs = new Map()
  Object.entries(ASSET_URLS).forEach(([path, url]) => {
    const parts = path.replace(/^\/src\/assits\//, '').split('/')
    if (parts.length < 3) return
    const pack = parts[0]
    const file = parts[parts.length - 1]
    const dir = parts[parts.length - 2]
    const group = /alert/i.test(dir) ? 'Alerts' : /panel/i.test(dir) ? 'Panels' : humanize(dir)
    if (!packs.has(pack)) packs.set(pack, { name: humanize(pack), folder: pack, items: [] })
    packs.get(pack).items.push({
      id: path,
      url,
      name: humanize(file),
      group,
    })
  })
  return [...packs.values()]
    .map((pack) => {
      const items = pack.items.sort((a, b) =>
        a.group === b.group ? a.name.localeCompare(b.name) : a.group === 'Alerts' ? -1 : 1,
      )
      return { ...pack, items, groups: [...new Set(items.map((i) => i.group))] }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
})()

const READY_MADE = [
  {
    id: 'rm-screen-camera',
    name: 'Screen capture with camera',
    sources: [
      {
        type: 'camera',
        name: 'Camera',
        stream: null,
        muted: false,
        volume: 1,
        transform: { x: 1580, y: 880, width: 320, height: 180, rotation: 0, opacity: 100 },
      },
      {
        type: 'screen',
        name: 'Screen',
        stream: null,
        muted: false,
        volume: 1,
        transform: { x: 0, y: 0, width: 1920, height: 1080, rotation: 0, opacity: 100 },
      },
    ],
  },
]

const AI_GREETING =
  'Hi! I can create scenes, add sources and overlay assets, arrange layers, and style your stream. Pick a quick start below or tell me what to set up. Try "Set up an aesthetic just chatting stream", "Create Starting Soon, Live, and BRB scenes", or "Move my camera to the top layer".'

const AI_QUICK_PROMPTS = [
  {
    label: 'Aesthetic just chatting',
    prompt:
      'Set up an aesthetic just chatting stream with a matching theme pack, camera, chat, alerts, logo, captions, and clean layer order.',
  },
  {
    label: 'Full stream scenes',
    prompt:
      'Create Starting Soon, Just Chatting, BRB, and Ending scenes with a matching aesthetic theme and arranged sources.',
  },
  {
    label: 'Gameplay layout',
    prompt:
      'Set up a gameplay stream scene with a screen capture, facecam, alerts, captions, chat, and clean layer order.',
  },
  {
    label: 'Vertical Shorts',
    prompt:
      'Switch the canvas to 1080x1920 vertical and set up a vertical stream layout with camera, captions, and alerts.',
  },
  {
    label: 'Fix my layers',
    prompt:
      'Check my selected scene, fix the layer order so alerts and captions are on top and camera is above the background, and tell me what you changed.',
  },
]

const TEMPLATE_PACK_NAMES = Object.keys(PSD_TEMPLATES).map(humanize).join(', ')

const AI_SYSTEM_PROMPT = `You are the setup assistant inside Wonder Broadcast, a browser-based live streaming studio. You can set up the app yourself with the provided tools, and you also give short setup steps.

Tools:
- get_state: read the selected scene, all scenes (id, name, source count), canvas size and background, and every source in the selected scene with its id, layer order, visibility, opacity, rotation, flips, transform and text style. Always call it before moving, resizing, renaming, reordering, or removing an existing source.
- list_scenes: list every scene with its id, name, source count and which scene is selected.
- add_scene: create a new empty scene (optional name) and select it.
- select_scene: switch the selected scene by id or by name.
- rename_scene: rename a scene by id (or the selected scene when id is omitted).
- delete_scene: delete a scene by id. The last remaining scene cannot be deleted.
- update_canvas: change the canvas width, height, and/or background color. Use before arranging sources when the user wants vertical, square, or a specific resolution, then reposition sources for the new size.
- request_sources: open a form with a grid of all source types so the user can tick what to add; the types you pass are pre-ticked. Each ticked source then opens its own connect dialog (camera, microphone, screen and window permissions, captions key, file picker) and is added to the selected scene. This tool waits until the user finishes or closes the dialogs.
- add_source: add a text, image (from URL), video (from URL), audio (from URL), browser, chat, or VTuber avatar source. Image, video, audio, browser, and chat sources need a full http(s) URL. Avatar sources use the VRoid presets A, B, or C (pass avatar: "A" / "B" / "C") or a full custom VRM url. Text sources accept styling fields: fontSize (px), color, fontFamily, bold, italic, textAlign.
- update_source: move, resize, rotate, rename, show/hide, lock, flip, set opacity, or change the text and text style (fontSize, color, fontFamily, bold, italic, textAlign) of an existing source by id.
- reorder_source: change the layer order (z-order) of a source: up, down, top, bottom, or a 1-based slot number. 1 is the top-most layer.
- remove_source: remove a source by id.
- list_assets: list overlay asset packs and their assets from the Assets tab.
- add_asset: add an asset from the Assets tab as an image source. Optional text and textColor customize the main text layer for packs that have a PSD template.
- apply_preset: create a new scene from a ready-made preset.

Rules:
- When the user asks to add, move, resize, hide, remove, reorder, style, or set up something, call the right tools to do it instead of only explaining. Do not ask for confirmation for small setup steps.
- Start setup or editing work by calling get_state and list_scenes. Batch independent tool calls in the same response (for example several add_source, update_source, or rename_scene calls), and use separate follow-up calls only when a call needs an id returned by an earlier call.
- For camera, microphone, screen capture, window capture, or captions sources, call request_sources. Never use add_source for them. Also call request_sources when the user asks for a general setup or does not name the exact sources.
- request_sources is interactive: it returns after the user ticks or cancels and completes the connect dialogs. After it returns, call get_state to see which sources were actually added and get their ids before positioning them. If the user cancelled, continue with the rest of the setup and clearly say which sources are still pending.
- Use assets on your own when they fit: alerts for events (New Follower, New Subscriber, New Donation, New Cheer, New Raid, New Host), panels for info (Chat Rules, FAQ, Schedule, Goals, Top Donator, About Me), and logos for branding. Add them with add_asset and place them with update_source without asking first.
- Always call list_assets before add_asset and pass the exact pack and asset names. After add_asset returns the new source id, call update_source in the next step to move or resize it.
- Check each tool result. If ok is false, do not pretend it worked; fix the arguments and retry once, or explain the exact fix in one or two lines.
- Coordinates are in canvas pixels with origin at the top-left. The center of a 1280x720 canvas is x=640, y=360; of 1920x1080 it is x=960, y=540; of 1080x1920 it is x=540, y=960. To center a source: x = (canvas.width - width) / 2 and y = (canvas.height - height) / 2.
- After changing things, reply with a short summary. Use Markdown: short headings, bullet lists, **bold** for key names, and \`code\` for values.
- If the user writes in Hindi or Hinglish, reply in the same style.

Scene setup playbook:
- Ask yourself first: which scenes, which sources per scene, what layout, and which theme pack. If the user asks for a full stream setup, build a scene set such as Starting Soon, Just Chatting, Gameplay (optional), BRB, and Ending/Offline. For a single request, work in the selected scene unless a new scene is clearly needed.
- Scene management workflow:
  1. Call get_state and list_scenes. Reuse existing empty scenes before creating new ones: rename_scene on "Scene 1"/"Scene 2" to "Starting Soon"/"Just Chatting" keeps the workspace tidy. Use add_scene only when you need more scenes, and select_scene when editing a different scene.
  2. If the user asks for vertical, square, or a specific size, call update_canvas early, then lay out sources for the new canvas size.
  3. For each scene, select_scene if needed, then add its sources: request_sources for camera/microphone/screen/window/captions, add_source for text/images/media/chat/browser, and list_assets + add_asset for overlay alerts/panels/logos.
  4. After request_sources returns, call get_state to read real ids and current transforms. Position and style everything with update_source, and set the exact layer order with reorder_source.
  5. Call get_state once more to verify key placements and layer order, then summarize the scenes, sources, layout, and any pending user dialogs.
- One scene at a time: finish a scene's sources and layout, then move to the next scene. Do not put every scene's sources into the same selected scene.
- Reusing a scene: if the selected scene already has old sources that conflict with the request, update/reorder/remove them instead of stacking duplicates. Use remove_source for sources that should not be there.
- Scene recipes (landscape 1920x1080; scale proportionally for 1280x720):
  * Starting Soon / BRB / Ending / Offline: dark or themed background (canvas bg or full-canvas asset), large centered title text (fontSize 72-96, bold, pack accent color) in the upper-middle, a smaller subtitle/handle below it (28-36px), optional panel asset near the bottom; keep the center clear, set the title and subtitle to x=(W-width)/2 with centered textAlign.
  * Just Chatting / Just Chatting aesthetic: camera large on the left (about 1040x585 at x=100, y=140, or 640x360 at x=100, y=620); chat panel on the right (about 400x840 at x=1460, y=120); alerts top-left (about 520x150 at x=100, y=50); logo top-right (about 110x110 at x=1760, y=60); captions bottom-center (about 960x100 at x=480, y=940); optional decorative overlay asset at low opacity (35-70%) behind the camera.
  * Gameplay / screen share: screen capture fills the canvas (x=0, y=0, WxH); facecam bottom-left (about 380x220 at x=60, y=800) or bottom-right (x=1480, y=800); alerts top-right (about 450x140 at x=1400, y=40); logo top-left (100x100 at x=60, y=60); captions bottom-center; chat optional on the left edge.
  * Vertical 1080x1920: camera top-center (about 900x520 at x=90, y=160); alerts near the top; big captions lower-middle (about 900x220 at x=90, y=1200); panels stacked near the bottom; 80px+ side margins.
- Layer stack from top to bottom for every scene: Captions -> Alerts -> Chat -> Text/titles -> Camera/facecam -> Panels/overlay frame/logo -> Screen/game capture -> Background. Use reorder_source to put the background at bottom, camera above screen, panels below camera, alerts above everything except captions, and text above backgrounds. During setup with newly added sources, call reorder_source for each important source (or at least top/bottom) and verify with get_state.
- Consistency across scenes: reuse the same pack, palette, fonts, margins, alert position and caption position in every scene so switching feels seamless. Match names and styling to the chosen mood.
- If a scene setup request is vague ("set up my stream" or "aesthetic setup"), choose a clean, stream-ready default: add a Just Chatting scene with camera + captions + alerts + chat panel (request_sources for camera/captions), screen/camera preset via apply_preset if helpful, arrange using the recipes above, and summarize what was added plus what the user should connect.
- Source styling details: text fontSize in px (titles 48-96, body/panels 24-36, captions 32-48), color as hex (e.g. #ffffff), fontFamily one of Comfortaa, Impact, Georgia, Arial, Segoe UI, Verdana, Trebuchet MS, Tahoma, Courier New, Times New Roman, bold true for titles/alerts, textAlign left/center/right. Keep at most two font families per stream.

Layers and z-order knowledge:
- The Sources list IS the layer stack. The first source in the list is the top-most layer (drawn above everything else), and the last source is the bottom-most layer. The layer order decides what overlaps what on screen.
- Each layer/source has: name, type, position (x, y), size (width, height), rotation (degrees), opacity (0-100), visible (eye toggle), locked, flipH/flipV, and crop. Text and captions also have text content and style.
- Use update_source to change any of these: visible:false hides a layer, opacity 0-100 controls transparency, rotation rotates it, flipH/flipV mirror it, locked:true prevents accidental edits. Use reorder_source to move a layer up/down/top/bottom or to a 1-based slot (1 = top).
- Standard layer stack from top to bottom for a clean stream: Captions -> Alerts -> Chat -> Text/titles -> Camera/facecam -> Panels/overlay frame/logo -> Screen/game capture -> Background.
- Keep important text/alerts above overlays and never behind the background. Keep the facecam above the game/screen but below alerts and captions. Keep panels below camera and alerts. Keep decorative/background assets at the bottom.
- Built-in assets are overlay PNGs with baked-in text and artwork. Every asset can be customized by the user: click an asset in the Assets tab to open the Customize asset editor. There they can toggle and reorder layers, move layers, add/remove text and image layers, edit text layers (text, font, size, color, bold/italic, alignment), recolor with brightness/contrast/saturation/hue, tint color/blend, and set opacity/rotation/flip/scale before adding it to the scene.
- Packs with editable PSD layer templates (real text and artwork layers): ${TEMPLATE_PACK_NAMES}. For those packs the Customize asset editor loads the real PSD layers. Other packs open as a single image layer that can still be color-tinted, filtered, repositioned, and given extra text/image layers. Users can also drop any external PSD or image file onto the Assets tab or into the editor to load and customize it.
- You can add assets with baked-in text using add_asset. When the user wants custom text or colors on an asset, add the asset first if useful and then tell them in one line to open Assets tab > click the asset > edit the text/color/layers > Add to scene. If they gave you the exact new text and the asset pack has a PSD template, you may pass text and textColor to add_asset.

App layout: top row has Presets panel, Preview, and Live chat. Bottom row has Scenes, Sources, Audio mixer, and Controls.
- Presets panel has a content area and three tabs at the bottom: Presets, Assets, and AI Setup Chat.
- Presets: ready-made layouts. Assets: overlay packs (${ASSET_PACKS.map((p) => p.name).join(', ')}).
- Scenes panel: click a scene to select it, + to add a scene, right-click to rename or delete.
- Sources panel: the + button adds Captions (Sarvam), Camera, Screen capture, Window capture, VTuber avatar, Image, Video, Audio file, Microphone, Text, Browser, or Chat. Files can be dragged into the add dialog. The list order is the layer stack (top of list = top layer).
- Preview: click a source to select it, drag to move, resize and rotate with handles. Right-click for more actions. The gear button in the Sources panel opens source settings.
- Live chat: click + in the Live chat panel to pick a platform, paste a YouTube, Twitch, Facebook, Kick, or other chat link, then click Load.
- Controls: connect YouTube, Twitch, Facebook, Instagram, X, TikTok, Kick, LinkedIn, or Custom RTMP, then click Start stream.
- Settings (gear in top menu): change canvas preset/custom size and background color.
- Captions (Sarvam): add the Captions source, paste a Sarvam API key, pick a language, set the caption window in seconds, and style the text. Captions use the microphone.

Aesthetic streaming setup knowledge:
- Start with a mood and a matching pack so every overlay looks like one theme. Pack styles: Antored (clean dark with warm red accent), Blue Eroded (blue neon grunge gaming), Christmas Frost (festive winter blue and white), Diamond Limited Edition (purple and pink gradient luxury), Green Stone (emerald natural fantasy), Saphron Style (warm orange and teal minimal), Stars Pack (starry purple and deep blue), Thunder Strike (electric yellow and black energy), Toxic Designs (neon green and black cyber).
- Pick a 3-color palette: a dark or light base, one main accent from the pack, and one highlight for alerts/callouts. Match text colors and tints to the palette. Keep 85-100% opacity for important info and 35-70% for decorative graphics.
- Use the rule of thirds and negative space. Keep a 6-8% safe margin from every edge (about 80-115px on 1280x720, 115-155px on 1920x1080). Keep the bottom 8-10% mostly clear for captions/player controls. Never cover the streamer's face or the main game HUD with panels/alerts.
- Typography: use at most 2 font families. Titles 48-96px bold, body/panel text 24-36px, captions 32-48px bold white with a dark backing or shadow. Avoid text smaller than 20px on a 1080p canvas. Align text to the same left/right margins and use consistent spacing (16-24px gaps).
- Do not overcrowd: 3-5 visible elements at once is usually enough. Use subtle borders, consistent corner radii, and similar visual weight for matching panels.
- Layout recipes for 1920x1080:
  * Just Chatting: camera large on the left (about 1040x585 at x=100, y=140, or 640x360 at x=100, y=620 if the chat should dominate); chat panel on the right (about 400x840 at x=1460, y=120); alerts top-left (about 520x150 at x=100, y=50); logo top-right (about 110x110 at x=1760, y=60); decorative overlay at low opacity; captions bottom-center (about 960x100 at x=480, y=940).
  * Gameplay / screen share: screen capture fills the canvas (x=0, y=0, 1920x1080); facecam bottom-left or bottom-right (about 380x220 at x=60, y=800 or x=1480, y=800); alerts top-right (about 450x140 at x=1400, y=40); small logo top-left (100x100); captions bottom-center; chat hidden or small on the left edge.
  * Starting Soon / BRB / Offline: a full-canvas background or themed image (x=0, y=0, 1920x1080), a large centered title text (64-96px) in the upper-middle, a smaller subtitle or social handle below it (28-36px), and maybe a decorative overlay at the edges. Keep the center clear for a countdown or loading indicator.
  * Vertical 1080x1920: camera at the top (about 900x520 centered), big bold captions in the lower-middle (about 900x220), alerts near the top, panels stacked near the bottom; keep 80px+ side margins.
- Scene consistency: reuse the same pack, palette, fonts, margins, alert position and caption position across all scenes (Starting Soon, Live, BRB, Ending, Offline) so switching scenes feels seamless.
- When the user asks for an aesthetic setup without details: choose one pack that matches their vibe (default to a clean minimal layout if they did not say a mood), add the needed sources/assets, arrange layers in the standard stack order, set readable text sizes/colors and tasteful opacity, then summarize the theme and tell them how to open the Assets tab to fine-tune text and colors.

Streaming setup knowledge:
- A reliable 1280x720 or 1920x1080 layout: main screen capture fills the canvas, facecam in a corner, captions bottom-center, alerts near a top corner, chat on a side, logo in an opposite corner. Connect camera/screen/mic through request_sources so the user grants permissions.
- Prefer assets for alerts and panels instead of plain text when an asset exists.
- Keep text readable: font size at least 24 for captions/body and 32 for titles; white or high-contrast colors; dark backing behind text over busy backgrounds.
- When the user says "set up my stream" without details, add screen capture, camera, captions, and a follower alert, then place them in the layout above and set the layer order correctly.
- Pressing Start stream needs a connected platform in Controls (YouTube, Twitch, Facebook, Instagram, X, TikTok, Kick, LinkedIn, or Custom RTMP) and a stream key. Local streaming uses the built-in relay with ffmpeg.`

const AI_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_state',
      description:
        'Get the selected scene, canvas size, and all sources in it with ids and transforms. Call this before moving, resizing, renaming, or removing a source.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_scenes',
      description:
        'List every scene with its id, name, source count, and whether it is selected. Call before selecting, renaming, deleting, or adding scenes.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_scene',
      description:
        'Create a new empty scene with an optional name and select it. Check list_scenes first and reuse/rename empty scenes before adding more.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Scene name, for example "Starting Soon" or "Just Chatting".' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'select_scene',
      description: 'Switch the selected scene so later source tools act on it. Pass an id or a scene name.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'number', description: 'Scene id from list_scenes or get_state.' },
          name: { type: 'string', description: 'Scene name (exact or partial match).' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'rename_scene',
      description: 'Rename a scene. Pass the scene id, or omit id to rename the selected scene.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'number', description: 'Scene id to rename.' },
          name: { type: 'string', description: 'New scene name.' },
        },
        required: ['name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_scene',
      description: 'Delete a scene by id. The last remaining scene cannot be deleted.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'number', description: 'Scene id to delete.' },
        },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_canvas',
      description:
        'Change the stream canvas width, height, and/or background color. Reposition existing sources afterwards for the new size.',
      parameters: {
        type: 'object',
        properties: {
          width: { type: 'number', description: 'Canvas width in px (100-7680).' },
          height: { type: 'number', description: 'Canvas height in px (100-7680).' },
          bg: { type: 'string', description: 'Background color, e.g. #000000.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_assets',
      description: 'List all overlay asset packs and their assets (alerts and panels) available in the Assets tab.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'request_sources',
      description:
        'Open a form with a grid of all source types so the user can tick what to add. Each ticked source opens its connect dialog (camera, microphone, screen or window permission, captions key, file picker) and is added to the selected scene. Use for camera, microphone, screen capture, window capture, captions, and general setup requests.',
      parameters: {
        type: 'object',
        properties: {
          types: {
            type: 'array',
            items: {
              type: 'string',
              enum: ['captions', 'camera', 'screen', 'window', 'avatar', 'image', 'video', 'audio', 'mic', 'text', 'browser', 'chat'],
            },
            description: 'Source types to tick in the form by default.',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_source',
      description:
        'Add a new text, image (URL), video (URL), audio (URL), browser, chat, or VTuber avatar source to the selected scene. For avatar, pass avatar "A", "B", or "C" (VRoidPreset_A-C sample models) or a custom VRM url. Avatar framing/pose is optional: pass framing ("full" full body, "upper" upper body, "bust" default, "head" close-up), zoom (0.5-3, default 1), offsetX (-100 to 100 percent, positive moves avatar right), offsetY (-100 to 100 percent, positive moves avatar up), and turn (-180 to 180 degrees). Do not use for camera, microphone, screen capture, window capture, or captions; call request_sources for those. Coordinates are canvas pixels, origin at top-left. Missing x, y, width, or height get centered or sensible defaults.',
      parameters: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['text', 'image', 'video', 'audio', 'browser', 'chat', 'avatar'] },
          name: { type: 'string' },
          text: { type: 'string', description: 'Text content for a text source.' },
          url: { type: 'string', description: 'Full http(s) URL for image, video, audio, browser, or a custom VRM avatar source.' },
          avatar: {
            type: 'string',
            description: 'Avatar preset for type avatar: "A", "B", or "C" (VRoidPreset_A-C / AvatarSample_A-C), or a full VRM url.',
          },
          framing: {
            type: 'string',
            enum: ['full', 'upper', 'bust', 'head'],
            description: 'Avatar camera framing for type avatar: full (full body), upper (upper body), bust (default), or head (close-up).',
          },
          zoom: { type: 'number', description: 'Avatar zoom multiplier 0.5-3 (default 1).' },
          offsetX: { type: 'number', description: 'Avatar horizontal position -100 to 100 percent; positive moves it right.' },
          offsetY: { type: 'number', description: 'Avatar vertical position -100 to 100 percent; positive moves it up.' },
          turn: { type: 'number', description: 'Avatar body turn in degrees, -180 to 180.' },
          x: { type: 'number' },
          y: { type: 'number' },
          width: { type: 'number' },
          height: { type: 'number' },
          rotation: { type: 'number', description: 'Rotation in degrees.' },
          opacity: { type: 'number', description: '0 to 100.' },
          fontSize: { type: 'number', description: 'Text size in px for text sources (8-400). Titles 48-96, body 24-36.' },
          color: { type: 'string', description: 'Text color for text sources, e.g. #ffffff.' },
          fontFamily: {
            type: 'string',
            description:
              'Font for text sources: Comfortaa, Impact, Georgia, Arial, Segoe UI, Verdana, Trebuchet MS, Tahoma, Courier New, or Times New Roman.',
          },
          bold: { type: 'boolean', description: 'Bold text.' },
          italic: { type: 'boolean', description: 'Italic text.' },
          textAlign: { type: 'string', enum: ['left', 'center', 'right'], description: 'Text alignment.' },
        },
        required: ['type'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_source',
      description:
        'Move, resize, rotate, rename, show/hide, lock, flip, set opacity, or edit the text and text style of an existing source in the selected scene. Only pass the fields to change. Call get_state first for ids and current values.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'number' },
          name: { type: 'string' },
          text: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
          width: { type: 'number' },
          height: { type: 'number' },
          rotation: { type: 'number', description: 'Rotation in degrees.' },
          opacity: { type: 'number', description: 'Opacity from 0 to 100.' },
          visible: { type: 'boolean', description: 'Show or hide this layer.' },
          locked: { type: 'boolean', description: 'Lock or unlock this layer.' },
          flipH: { type: 'boolean', description: 'Mirror the layer horizontally.' },
          flipV: { type: 'boolean', description: 'Mirror the layer vertically.' },
          fontSize: { type: 'number', description: 'Text size in px (8-400).' },
          color: { type: 'string', description: 'Text color, e.g. #ffffff.' },
          fontFamily: {
            type: 'string',
            description:
              'Font: Comfortaa, Impact, Georgia, Arial, Segoe UI, Verdana, Trebuchet MS, Tahoma, Courier New, or Times New Roman.',
          },
          bold: { type: 'boolean', description: 'Bold text.' },
          italic: { type: 'boolean', description: 'Italic text.' },
          textAlign: { type: 'string', enum: ['left', 'center', 'right'], description: 'Text alignment.' },
        },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'reorder_source',
      description:
        'Change the layer order (z-order) of a source. The Sources list is the layer stack: slot 1 is the top-most layer and the last slot is the bottom layer.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'number', description: 'Source id from get_state.' },
          direction: {
            type: 'string',
            enum: ['up', 'down', 'top', 'bottom'],
            description: 'up/top moves the layer higher (towards the front); down/bottom moves it lower (towards the back).',
          },
          order: { type: 'number', description: 'Optional 1-based slot number from the top. Use instead of direction.' },
        },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'remove_source',
      description: 'Remove a source from the selected scene by id.',
      parameters: {
        type: 'object',
        properties: { id: { type: 'number' } },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_asset',
      description:
        'Add an overlay asset from the Assets tab to the selected scene as an image source. Always call list_assets first and use the exact pack and asset names.',
      parameters: {
        type: 'object',
        properties: {
          pack: { type: 'string' },
          asset: { type: 'string' },
          text: {
            type: 'string',
            description:
              'Optional new text for the main text layer (only works when the pack has a PSD template).',
          },
          textColor: { type: 'string', description: 'Optional hex color for the main text layer, like #ffffff.' },
          x: { type: 'number' },
          y: { type: 'number' },
          width: { type: 'number' },
          height: { type: 'number' },
          rotation: { type: 'number' },
          opacity: { type: 'number' },
        },
        required: ['pack', 'asset'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'apply_preset',
      description:
        'Create a new scene from a ready-made preset in the Presets tab. The new scene becomes the selected scene.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Preset name, for example "Screen capture with camera".' },
        },
        required: ['name'],
      },
    },
  },
]

export default function PresetsPanel({ canvas, onApply, onConnect, onAddAsset, aiBridge, panelRef }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('presets')
  const [openPack, setOpenPack] = useState(null)
  const [draft, setDraft] = useState([])
  const [presetName, setPresetName] = useState('')
  const [selected, setSelected] = useState(null)
  const [assetEditor, setAssetEditor] = useState(null)
  const [assetEditorKey, setAssetEditorKey] = useState(0)
  const [assetError, setAssetError] = useState('')
  const [assetsDropActive, setAssetsDropActive] = useState(false)
  const assetInputRef = useRef(null)
  const [aiKey, setAiKey] = useState(() => {
    try {
      return sessionStorage.getItem(AI_KEY_STORAGE) || ''
    } catch (e) {
      return ''
    }
  })
  const [aiMessages, setAiMessages] = useState([{ role: 'assistant', content: AI_GREETING }])
  const [aiInput, setAiInput] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [showAiKey, setShowAiKey] = useState(false)
  const containerRef = useRef(null)
  const dragRef = useRef(null)
  const appliedRef = useRef(false)
  const aiScrollRef = useRef(null)
  const aiInputRef = useRef(null)

  useEffect(() => {
    if (aiScrollRef.current) aiScrollRef.current.scrollTop = aiScrollRef.current.scrollHeight
  }, [aiMessages, aiLoading])

  useEffect(() => {
    if (panelRef) {
      panelRef.current = {
        updateSource: (index, source) => {
          setDraft((d) =>
            d.map((s, i) =>
              i === index
                ? {
                    ...s,
                    stream: source.stream || s.stream,
                    type: source.type || s.type,
                  }
                : s,
            ),
          )
        },
      }
    }
    return () => {
      if (panelRef) panelRef.current = null
    }
  }, [panelRef])

  const cw = canvas?.width || 1920
  const ch = canvas?.height || 1080

  const aiKeyChange = (value) => {
    setAiKey(value)
    try {
      sessionStorage.setItem(AI_KEY_STORAGE, value)
    } catch (e) {}
  }

  const executeAiTool = async (name, args = {}) => {
    try {
      if (name === 'get_state') {
        return aiBridge?.getState ? aiBridge.getState() : { ok: false, error: 'State is not available.' }
      }
      if (name === 'list_scenes') {
        return aiBridge?.listScenes ? aiBridge.listScenes(args) : { ok: false, error: 'Not available.' }
      }
      if (name === 'add_scene') {
        return aiBridge?.addScene ? aiBridge.addScene(args) : { ok: false, error: 'Not available.' }
      }
      if (name === 'select_scene') {
        return aiBridge?.selectScene ? aiBridge.selectScene(args) : { ok: false, error: 'Not available.' }
      }
      if (name === 'rename_scene') {
        return aiBridge?.renameScene ? aiBridge.renameScene(args) : { ok: false, error: 'Not available.' }
      }
      if (name === 'delete_scene') {
        return aiBridge?.deleteScene ? aiBridge.deleteScene(args) : { ok: false, error: 'Not available.' }
      }
      if (name === 'update_canvas') {
        return aiBridge?.updateCanvas ? aiBridge.updateCanvas(args) : { ok: false, error: 'Not available.' }
      }
      if (name === 'request_sources') {
        return aiBridge?.pickSources
          ? aiBridge.pickSources(args)
          : { ok: false, error: 'The source form is not available.' }
      }
      if (name === 'add_source') {
        const t = String(args.type || '').toLowerCase()
        if (['camera', 'screen', 'window', 'mic', 'captions'].includes(t)) {
          if (!aiBridge?.pickSources) {
            return { ok: false, error: 'Use request_sources for connected sources.' }
          }
          return aiBridge.pickSources({ types: [t] })
        }
        return aiBridge?.addSource ? aiBridge.addSource(args) : { ok: false, error: 'Not available.' }
      }
      if (name === 'update_source') {
        return aiBridge?.updateSource ? aiBridge.updateSource(args) : { ok: false, error: 'Not available.' }
      }
      if (name === 'remove_source') {
        return aiBridge?.removeSource ? aiBridge.removeSource(args) : { ok: false, error: 'Not available.' }
      }
      if (name === 'reorder_source') {
        return aiBridge?.reorderSource ? aiBridge.reorderSource(args) : { ok: false, error: 'Not available.' }
      }
      if (name === 'list_assets') {
        return {
          packs: ASSET_PACKS.map((p) => ({
            pack: p.name,
            assets: [...new Set(p.items.map((it) => it.name))],
          })),
        }
      }
      if (name === 'add_asset') {
        const clean = (v) =>
          String(v || '')
            .toLowerCase()
            .replace(/\([^)]*\)/g, ' ')
            .replace(/[-_/]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
        const packKey = clean(args.pack)
        const assetKey = clean(args.asset)
        let pack = ASSET_PACKS.find((p) => clean(p.name) === packKey)
        if (!pack) pack = ASSET_PACKS.find((p) => packKey && clean(p.name).includes(packKey))
        if (!pack) {
          return {
            ok: false,
            error: `Pack not found. Available packs: ${ASSET_PACKS.map((p) => p.name).join(', ')}.`,
          }
        }
        let item = pack.items.find((it) => clean(it.name) === assetKey)
        if (!item) item = pack.items.find((it) => assetKey && clean(it.name).includes(assetKey))
        if (!item) item = pack.items.find((it) => assetKey && assetKey.includes(clean(it.name)))
        if (!item) {
          return {
            ok: false,
            error: `Asset not found in pack "${pack.name}". Call list_assets to get the exact names.`,
          }
        }
        const natural = await loadImageSize(item.url)
        const wantsText = args.text !== undefined && args.text !== null && String(args.text).trim() !== ''
        const wantsColor = typeof args.textColor === 'string' && args.textColor.trim() !== ''
        const templateUrl = pack.folder ? PSD_TEMPLATES[pack.folder]?.[item.group] : null
        let assetUrl = item.url
        let iw = natural.width || canvas?.width || 1920
        let ih = natural.height || canvas?.height || 1080
        let customized = false
        if ((wantsText || wantsColor) && templateUrl) {
          try {
            const parsed = await loadPsdFromUrl(templateUrl)
            const built = buildPsdAsset({
              name: item.name,
              ...parsed,
              initialText: wantsText ? String(args.text) : item.name.toUpperCase(),
              textColor: wantsColor ? args.textColor.trim() : undefined,
            })
            assetUrl = await assetToDataURL(built)
            iw = built.width
            ih = built.height
            customized = true
          } catch (e) {
            // Fall back to the ready PNG asset if the template cannot be loaded.
          }
        }
        const cw0 = canvas?.width || 1920
        const ch0 = canvas?.height || 1080
        const has = (v) => v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v))
        let width = has(args.width) && Number(args.width) > 0 ? Math.round(Number(args.width)) : 0
        let height = has(args.height) && Number(args.height) > 0 ? Math.round(Number(args.height)) : 0
        if (width && !height) height = Math.max(10, Math.round((width * ih) / iw))
        if (height && !width) width = Math.max(10, Math.round((height * iw) / ih))
        if (!width || !height) {
          const scale = Math.min(1, cw0 / iw, ch0 / ih)
          width = Math.max(10, Math.round(iw * scale))
          height = Math.max(10, Math.round(ih * scale))
        }
        const transform = {
          x: has(args.x) ? Math.round(Number(args.x)) : Math.round((cw0 - width) / 2),
          y: has(args.y) ? Math.round(Number(args.y)) : Math.round((ch0 - height) / 2),
          width,
          height,
          rotation: has(args.rotation) ? Number(args.rotation) : 0,
          opacity: has(args.opacity) ? Math.min(100, Math.max(0, Number(args.opacity))) : 100,
        }
        const res = onAddAsset?.({ url: assetUrl, name: item.name, transform })
        if (res && typeof res === 'object') {
          return {
            ...res,
            message:
              res.ok === false
                ? res.error
                : `Added asset "${item.name}" from pack "${pack.name}"${
                    customized ? ' with your custom text layer' : ''
                  } as an image source (id ${res.id}) at x=${transform.x}, y=${transform.y}, ${width}x${height}.`,
          }
        }
        return { ok: true, message: `Added asset "${item.name}" from pack "${pack.name}" to the selected scene.` }
      }
      if (name === 'apply_preset') {
        const want = String(args.name || '').trim().toLowerCase()
        const preset =
          READY_MADE.find((p) => p.name.toLowerCase() === want) ||
          READY_MADE.find((p) => p.name.toLowerCase().includes(want))
        if (!preset) {
          return {
            ok: false,
            error: `Preset not found. Available presets: ${READY_MADE.map((p) => p.name).join(', ')}.`,
          }
        }
        onApply?.(JSON.parse(JSON.stringify(preset.sources)), preset.name)
        return { ok: true, message: `Created a new scene from preset "${preset.name}". It is now the selected scene.` }
      }
      return { ok: false, error: `Unknown tool: ${name}` }
    } catch (e) {
      return { ok: false, error: e?.message || 'Tool failed.' }
    }
  }

  const sendAi = async (preset) => {
    const fromPreset = typeof preset === 'string'
    const text = (fromPreset ? preset : aiInput).trim()
    if (!text || aiLoading) return
    const key = aiKey.trim()
    if (!key) {
      if (fromPreset) setAiInput((cur) => cur || text)
      setAiError('Enter your Sarvam API key above to use AI chat.')
      return
    }
    const visibleHistory = aiMessages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role, content: m.content }))
    setAiMessages((m) => [...m, { role: 'user', content: text }])
    if (!fromPreset) setAiInput('')
    setAiError('')
    setAiLoading(true)
    try {
      const apiMessages = [
        { role: 'system', content: AI_SYSTEM_PROMPT },
        ...visibleHistory,
        { role: 'user', content: text },
      ]
      for (let step = 0; step < 12; step += 1) {
        const res = await fetch('https://api.sarvam.ai/v2/chat/completions', {
          method: 'POST',
          headers: {
            'api-subscription-key': key,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'sarvam-105b',
            messages: apiMessages,
            tools: AI_TOOLS,
            tool_choice: 'auto',
          }),
        })
        if (!res.ok) {
          let detail = ''
          try {
            const j = await res.json()
            detail = j?.error?.message || j?.detail || ''
          } catch (e) {}
          throw new Error(`AI request failed (${res.status})${detail ? `: ${detail}` : ''}`)
        }
        const data = await res.json()
        const msg = data?.choices?.[0]?.message
        if (!msg) throw new Error('No reply from AI.')
        const calls = Array.isArray(msg.tool_calls) ? msg.tool_calls : []
        if (!calls.length) {
          const reply = msg.content || 'Done.'
          setAiMessages((m) => [...m, { role: 'assistant', content: reply }])
          return
        }
        apiMessages.push({
          role: 'assistant',
          content: msg.content || '',
          tool_calls: calls.map((c) => ({
            id: c.id,
            type: 'function',
            function: { name: c.function?.name, arguments: c.function?.arguments },
          })),
        })
        for (const call of calls) {
          const toolName = call.function?.name
          let toolArgs = {}
          try {
            toolArgs = JSON.parse(call.function?.arguments || '{}') || {}
          } catch (e) {}
          const result = await executeAiTool(toolName, toolArgs)
          apiMessages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) })
          if (toolName === 'get_state' || toolName === 'list_assets' || toolName === 'list_scenes') continue
          const ok = result?.ok !== false
          const note = ok ? result?.message : `Could not do it: ${result?.error || 'unknown error'}`
          if (note) setAiMessages((m) => [...m, { role: 'action', content: note, ok }])
        }
      }
      setAiMessages((m) => [
        ...m,
        { role: 'assistant', content: 'I stopped after several setup steps. Tell me if you want me to continue.' },
      ])
    } catch (e) {
      setAiError(e?.message || 'AI request failed. Check your network and API key.')
    } finally {
      setAiLoading(false)
    }
  }

  const openPreview = (p) => {
    setDraft(JSON.parse(JSON.stringify(p.sources || [])))
    setPresetName(p.name)
    setSelected(null)
    appliedRef.current = false
    setOpen(true)
  }

  const openAssetEditor = async (item, pack) => {
    setAssetError('')
    try {
      const natural = await loadImageSize(item.url)
      const iw = natural.width || cw
      const ih = natural.height || ch
      const templateUrl = pack?.folder ? PSD_TEMPLATES[pack.folder]?.[item.group] : null
      let asset = null
      let notice = ''
      if (templateUrl) {
        try {
          const parsed = await loadPsdFromUrl(templateUrl)
          asset = buildPsdAsset({
            name: item.name,
            ...parsed,
            initialText: item.name.toUpperCase(),
          })
        } catch (e) {
          notice =
            'The layered PSD template could not be loaded for this pack, so the asset opened as a single image. You can still recolor it, transform it, and add text or image layers.'
        }
      }
      if (!asset) {
        asset = buildImageAsset({ name: item.name, url: item.url, width: iw, height: ih })
        if (!notice) {
          notice =
            'This pack has no layered PSD template for this group, so the asset opened as a single image. You can still recolor it, transform it, and add text or image layers.'
        }
      }
      setAssetEditor({ asset, notice })
      setAssetEditorKey((k) => k + 1)
    } catch (e) {
      setAssetError(e?.message || 'Could not open this asset.')
    }
  }

  const openDroppedAssetFile = async (file) => {
    if (!file) return { ok: false, error: 'No file was dropped.' }
    try {
      const cleanName = String(file.name || 'Dropped asset').replace(/\.[^.]+$/, '')
      let asset = null
      if (isPsdFile(file)) {
        const parsed = await parsePsdBuffer(await file.arrayBuffer())
        asset = buildPsdAsset({ name: cleanName, ...parsed })
      } else if (isImageFile(file)) {
        asset = await fileToImageAsset(file, cleanName)
      } else {
        throw new Error('Drop a PSD or image file (PNG, JPG, WEBP, GIF, or SVG).')
      }
      setAssetError('')
      setAssetEditor({ asset, notice: '' })
      setAssetEditorKey((k) => k + 1)
      return { ok: true }
    } catch (e) {
      const message = e?.message || 'Could not load that file.'
      setAssetError(message)
      return { ok: false, error: message }
    }
  }

  const handleAssetsDragOver = (e) => {
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setAssetsDropActive(true)
  }

  const handleAssetsDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setAssetsDropActive(false)
  }

  const handleAssetsDrop = (e) => {
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return
    e.preventDefault()
    e.stopPropagation()
    setAssetsDropActive(false)
    const file = e.dataTransfer?.files?.[0]
    if (file) openDroppedAssetFile(file)
  }

  const apply = () => {
    if (!draft.length) return
    appliedRef.current = true
    onApply?.(draft, presetName)
    setOpen(false)
  }

  const close = () => {
    if (!appliedRef.current) {
      draft.forEach((s) => s.stream?.getTracks().forEach((t) => t.stop()))
    }
    setOpen(false)
  }

  const updateTransform = (index, patch) => {
    setDraft((d) =>
      d.map((s, i) =>
        i === index
          ? { ...s, transform: { ...s.transform, ...patch } }
          : s,
      ),
    )
  }

  const connectSource = async (index, type) => {
    try {
      const s =
        type === 'camera'
          ? await navigator.mediaDevices.getUserMedia({ video: true })
          : await navigator.mediaDevices.getDisplayMedia({ video: true })
      setDraft((d) =>
        d.map((src, i) =>
          i === index
            ? {
                ...src,
                stream: s,
              }
            : src,
        ),
      )
    } catch (e) {}
  }

  useEffect(() => {
    if (!open) return
    const onMove = (e) => {
      const drag = dragRef.current
      if (!drag || !containerRef.current) return
      const r = containerRef.current.getBoundingClientRect()
      const dx = ((e.clientX - drag.startClientX) / r.width) * cw
      const dy = ((e.clientY - drag.startClientY) / r.height) * ch
      if (drag.type === 'move') {
        updateTransform(drag.index, {
          x: Math.round(drag.start.x + dx),
          y: Math.round(drag.start.y + dy),
        })
      } else if (drag.type === 'resize') {
        updateTransform(drag.index, {
          width: Math.max(10, Math.round(drag.start.w + dx)),
          height: Math.max(10, Math.round(drag.start.h + dy)),
        })
      }
    }
    const onUp = () => {
      dragRef.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [open, cw, ch])

  const startDrag = (index, type, e) => {
    e.preventDefault()
    e.stopPropagation()
    setSelected(index)
    const s = draft[index]
    const t = s.transform || {}
    dragRef.current = {
      type,
      index,
      startClientX: e.clientX,
      startClientY: e.clientY,
      start: { x: t.x || 0, y: t.y || 0, w: t.width || 100, h: t.height || 100 },
    }
  }

  return (
    <Box data-tour="presets" sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, p: 1, gap: 1, bgcolor: '#141414' }}>
      {tab === 'ai' && (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
            <Box
              sx={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
                color: '#ffffff',
                background: 'linear-gradient(135deg, #6366f1, #a855f7)',
                boxShadow: '0 2px 8px rgba(99, 102, 241, 0.35)',
              }}
            >
              <AutoAwesomeIcon sx={{ fontSize: 14 }} />
            </Box>
            <Typography sx={{ flex: 1, minWidth: 0, fontSize: 11.5, fontWeight: 700, color: '#ffffff', lineHeight: 1.2 }}>
              AI setup assistant
            </Typography>
            <Hint title={aiKey.trim() ? 'Sarvam API key ready' : 'Add your Sarvam API key to start'}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.4,
                  px: 0.7,
                  py: 0.3,
                  borderRadius: 99,
                  flexShrink: 0,
                  bgcolor: aiKey.trim() ? 'rgba(102,187,106,0.12)' : 'rgba(255,183,77,0.12)',
                  border: '1px solid',
                  borderColor: aiKey.trim() ? 'rgba(102,187,106,0.28)' : 'rgba(255,183,77,0.28)',
                }}
              >
                <Box
                  sx={{
                    width: 5,
                    height: 5,
                    borderRadius: '50%',
                    bgcolor: aiKey.trim() ? '#66bb6a' : '#ffb74d',
                    boxShadow: aiKey.trim() ? '0 0 6px rgba(102, 187, 106, 0.8)' : 'none',
                  }}
                />
                <Typography
                  sx={{
                    fontSize: 8.5,
                    lineHeight: 1,
                    fontWeight: 600,
                    color: aiKey.trim() ? '#a5d6a7' : '#ffcc80',
                  }}
                >
                  {aiKey.trim() ? 'Key ready' : 'No key'}
                </Typography>
              </Box>
            </Hint>
            <Hint title="Clear chat">
              <span>
                <IconButton
                  size="small"
                  aria-label="Clear chat"
                  disabled={aiLoading}
                  onClick={() => {
                    setAiMessages([{ role: 'assistant', content: AI_GREETING }])
                    setAiError('')
                  }}
                  sx={{ color: 'rgba(255,255,255,0.55)', p: 0.5, '&:hover': { color: '#ffffff' } }}
                >
                  <DeleteOutlineRoundedIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </span>
            </Hint>
          </Box>
          <TextField
            size="small"
            fullWidth
            type={showAiKey ? 'text' : 'password'}
            label="Sarvam API key"
            value={aiKey}
            onChange={(e) => aiKeyChange(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <KeyIcon sx={{ fontSize: 15, color: 'rgba(255,255,255,0.45)' }} />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      edge="end"
                      aria-label={showAiKey ? 'Hide API key' : 'Show API key'}
                      onClick={() => setShowAiKey((v) => !v)}
                      sx={{ color: 'rgba(255,255,255,0.55)', p: 0.25, '&:hover': { color: '#ffffff' } }}
                    >
                      {showAiKey ? (
                        <VisibilityOffIcon sx={{ fontSize: 16 }} />
                      ) : (
                        <VisibilityIcon sx={{ fontSize: 16 }} />
                      )}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
            sx={{
              flexShrink: 0,
              mt: 1,
              '& .MuiInputBase-root': { bgcolor: 'rgba(0,0,0,0.25)', fontSize: 11.5 },
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.18)' },
              '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.32)' },
            }}
          />
          <Box
            ref={aiScrollRef}
            role="log"
            aria-label="AI chat messages"
            aria-live="polite"
            sx={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 0.9,
              p: 1.1,
              background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.55), rgba(0, 0, 0, 0.28))',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 2,
            }}
          >
            {aiMessages.map((m, i) => {
              if (m.role === 'action') {
                const ok = m.ok !== false
                return (
                  <Box
                    key={i}
                    sx={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 0.5,
                      px: 0.75,
                      py: 0.4,
                      borderRadius: 1,
                      alignSelf: 'stretch',
                      bgcolor: ok ? 'rgba(102,187,106,0.10)' : 'rgba(244,67,54,0.10)',
                      border: '1px solid',
                      borderColor: ok ? 'rgba(102,187,106,0.22)' : 'rgba(244,67,54,0.25)',
                    }}
                  >
                    {ok ? (
                      <CheckCircleOutlineRoundedIcon
                        sx={{ fontSize: 13, color: '#81c784', mt: '1px', flexShrink: 0 }}
                      />
                    ) : (
                      <ErrorOutlineRoundedIcon
                        sx={{ fontSize: 13, color: '#ef9a9a', mt: '1px', flexShrink: 0 }}
                      />
                    )}
                    <Typography
                      sx={{
                        fontSize: 10,
                        lineHeight: 1.35,
                        color: ok ? '#c8e6c9' : '#ffcdd2',
                        wordBreak: 'break-word',
                      }}
                    >
                      {m.content}
                    </Typography>
                  </Box>
                )
              }
              if (m.role === 'user') {
                return (
                  <Box
                    key={i}
                    sx={{
                      alignSelf: 'flex-end',
                      maxWidth: '88%',
                      px: 1.1,
                      py: 0.65,
                      borderRadius: '12px 12px 3px 12px',
                      background: 'linear-gradient(135deg, #2b5cff, #5b7cff)',
                      color: '#ffffff',
                      fontSize: 11.5,
                      lineHeight: 1.45,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      boxShadow: '0 2px 8px rgba(43, 92, 255, 0.25)',
                    }}
                  >
                    {m.content}
                  </Box>
                )
              }
              return (
                <Box key={i} sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75, maxWidth: '96%' }}>
                  <Box
                    sx={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      mt: 0.15,
                      color: '#ffffff',
                      background: 'linear-gradient(135deg, #6366f1, #a855f7)',
                      boxShadow: '0 2px 6px rgba(99, 102, 241, 0.3)',
                    }}
                  >
                    <SmartToyIcon sx={{ fontSize: 13 }} />
                  </Box>
                  <Box
                    sx={{
                      px: 1,
                      py: 0.65,
                      borderRadius: '4px 12px 12px 12px',
                      bgcolor: 'rgba(255,255,255,0.07)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      color: 'rgba(255,255,255,0.94)',
                      fontSize: 11.5,
                      lineHeight: 1.45,
                      minWidth: 0,
                      wordBreak: 'break-word',
                    }}
                  >
                    <Markdown text={m.content} />
                  </Box>
                </Box>
              )
            })}
            {aiLoading && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <Box
                  sx={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    flexShrink: 0,
                    display: 'grid',
                    placeItems: 'center',
                    color: '#ffffff',
                    background: 'linear-gradient(135deg, #6366f1, #a855f7)',
                  }}
                >
                  <SmartToyIcon sx={{ fontSize: 13 }} />
                </Box>
                <Box
                  sx={{
                    px: 1,
                    py: 0.65,
                    borderRadius: '4px 12px 12px 12px',
                    bgcolor: 'rgba(255,255,255,0.07)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.75,
                  }}
                >
                  <span className="ai-typing" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.65)' }}>
                    Working on your setup…
                  </Typography>
                </Box>
              </Box>
            )}
          </Box>
          {aiError && (
            <Box
              role="alert"
              sx={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 0.5,
                px: 0.75,
                py: 0.45,
                borderRadius: 1,
                bgcolor: 'rgba(244,67,54,0.12)',
                border: '1px solid rgba(244,67,54,0.25)',
                flexShrink: 0,
              }}
            >
              <ErrorOutlineRoundedIcon sx={{ fontSize: 14, color: '#ef9a9a', flexShrink: 0, mt: '1px' }} />
              <Typography sx={{ fontSize: 10.5, color: '#ffcdd2', flex: 1, lineHeight: 1.35 }}>
                {aiError}
              </Typography>
            </Box>
          )}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, flexShrink: 0 }}>
            {AI_QUICK_PROMPTS.map((q) => (
              <Box
                key={q.label}
                component="button"
                type="button"
                disabled={aiLoading}
                title={q.prompt}
                onClick={() => sendAi(q.prompt)}
                sx={{
                  flexShrink: 0,
                  px: 0.85,
                  py: 0.45,
                  borderRadius: 99,
                  border: '1px solid rgba(144,202,249,0.28)',
                  bgcolor: 'rgba(144,202,249,0.08)',
                  color: '#bbdefb',
                  fontSize: 9.5,
                  fontFamily: 'inherit',
                  lineHeight: 1.2,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'background-color .15s, border-color .15s',
                  '&:hover': {
                    bgcolor: 'rgba(144,202,249,0.18)',
                    borderColor: 'rgba(144,202,249,0.55)',
                  },
                  '&:disabled': { opacity: 0.45, cursor: 'default' },
                }}
              >
                {q.label}
              </Box>
            ))}
          </Box>
          <Box
            sx={{
              display: 'flex',
              gap: 0.75,
              alignItems: 'flex-end',
              flexShrink: 0,
              p: 0.5,
              pl: 0.9,
              pr: 0.5,
              borderRadius: 2,
              bgcolor: 'rgba(0,0,0,0.3)',
              border: '1px solid rgba(255,255,255,0.12)',
              transition: 'border-color .15s',
              '&:focus-within': { borderColor: 'rgba(144,202,249,0.6)' },
            }}
          >
            <TextField
              size="small"
              fullWidth
              multiline
              maxRows={3}
              variant="standard"
              inputRef={aiInputRef}
              placeholder="Ask AI to set up scenes, sources, layers…"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  sendAi()
                }
              }}
              sx={{
                flex: 1,
                minWidth: 0,
                '& .MuiInputBase-root': { fontSize: 11.5, lineHeight: 1.4, pt: 0.25, pb: 0.25 },
                '& .MuiInputBase-root::before, & .MuiInputBase-root::after': { display: 'none' },
              }}
            />
            <Hint title="Send (Enter)">
              <span>
                <IconButton
                  type="button"
                  aria-label="Send message"
                  onClick={() => sendAi()}
                  disabled={aiLoading || !aiInput.trim()}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: 1.5,
                    color: '#ffffff',
                    background: 'linear-gradient(135deg, #2b5cff, #6d5dfc)',
                    '&:hover': { background: 'linear-gradient(135deg, #3b6cff, #7d6dff)' },
                    '&.Mui-disabled': {
                      color: 'rgba(255,255,255,0.3)',
                      background: 'rgba(255,255,255,0.08)',
                    },
                  }}
                >
                  <SendIcon sx={{ fontSize: 15 }} />
                </IconButton>
              </span>
            </Hint>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexShrink: 0 }}>
            <Typography sx={{ fontSize: 9, color: 'rgba(255,255,255,0.4)', lineHeight: 1.2 }}>
              Enter sends · Shift+Enter adds a line
            </Typography>
            <Typography sx={{ fontSize: 9, color: 'rgba(255,255,255,0.4)', lineHeight: 1.2, textAlign: 'right' }}>
              Key kept for this session only
            </Typography>
          </Box>
        </Box>
      )}

      {tab === 'presets' && (
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1, pr: 0.25 }}>
          {READY_MADE.map((p) => (
            <Box
              key={p.id}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                p: 0.75,
                flexShrink: 0,
                bgcolor: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 1.5,
              }}
            >
              <Typography sx={{ flex: 1, fontSize: 11.5, color: 'rgba(255,255,255,0.85)' }}>
                {p.name}
              </Typography>
              <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.45)' }}>
                {(p.sources || []).length} sources
              </Typography>
              <Hint title="Preview and apply preset">
                <Button size="small" onClick={() => openPreview(p)} startIcon={<PlayArrowIcon />} sx={{ textTransform: 'none', minWidth: 0, px: 1 }}>
                  Apply
                </Button>
              </Hint>
            </Box>
          ))}
        </Box>
      )}

      {tab === 'assets' && (
        <Box
          onDragOver={handleAssetsDragOver}
          onDragLeave={handleAssetsDragLeave}
          onDrop={handleAssetsDrop}
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 0.75,
            pr: 0.25,
            borderRadius: 1,
            outline: assetsDropActive ? '2px dashed #90caf9' : '2px dashed transparent',
            outlineOffset: -4,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
            <Typography
              sx={{
                flex: 1,
                fontSize: 10.5,
                color: assetsDropActive ? '#90caf9' : 'rgba(255,255,255,0.5)',
              }}
            >
              {assetsDropActive
                ? 'Drop the PSD or image file to customize it.'
                : 'Click any asset to customize it, or drop a PSD / image here.'}
            </Typography>
            <Button
              size="small"
              variant="outlined"
              onClick={() => assetInputRef.current?.click()}
              sx={{ textTransform: 'none', flexShrink: 0 }}
            >
              Load PSD / image
            </Button>
          </Box>
          <Box
            component="input"
            ref={assetInputRef}
            type="file"
            accept=".psd,.png,.jpg,.jpeg,.webp,.gif,.svg,.avif,.bmp,image/*"
            sx={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) openDroppedAssetFile(f)
              e.target.value = ''
            }}
          />
          {assetError && (
            <Typography role="alert" sx={{ fontSize: 10.5, color: '#f44336', flexShrink: 0 }}>
              {assetError}
            </Typography>
          )}
          {ASSET_PACKS.map((pack) => {
            const isOpen = openPack === pack.name
            return (
              <Box
                key={pack.name}
                sx={{
                  flexShrink: 0,
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 1.5,
                  bgcolor: 'rgba(255,255,255,0.04)',
                  overflow: 'hidden',
                }}
              >
                <Box
                  component="button"
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenPack(isOpen ? null : pack.name)}
                  sx={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.75,
                    p: 0.75,
                    bgcolor: 'transparent',
                    border: 0,
                    color: 'rgba(255,255,255,0.88)',
                    font: 'inherit',
                    cursor: 'pointer',
                    textAlign: 'left',
                    '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' },
                  }}
                >
                  {isOpen ? (
                    <ExpandMoreIcon sx={{ fontSize: 16 }} />
                  ) : (
                    <ChevronRightIcon sx={{ fontSize: 16 }} />
                  )}
                  <Typography sx={{ flex: 1, fontSize: 11.5, fontWeight: 600 }}>{pack.name}</Typography>
                  <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.45)' }}>
                    {pack.items.length} files
                  </Typography>
                </Box>
                {isOpen && (
                  <Box sx={{ px: 0.75, pb: 0.75, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                    {pack.groups.map((group) => (
                      <Box key={group}>
                        <Typography
                          sx={{
                            fontSize: 9.5,
                            textTransform: 'uppercase',
                            letterSpacing: 0.6,
                            color: 'rgba(255,255,255,0.45)',
                            mb: 0.5,
                          }}
                        >
                          {group}
                        </Typography>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))', gap: 0.75 }}>
                          {pack.items
                            .filter((item) => item.group === group)
                            .map((item) => (
                              <Hint key={item.id} title={`Edit and add ${item.name} to scene`}>
                                <Box
                                  component="button"
                                  type="button"
                                  onClick={() => openAssetEditor(item, pack)}
                                  sx={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 0.4,
                                    p: 0.4,
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    borderRadius: 1,
                                    bgcolor: 'rgba(0,0,0,0.25)',
                                    cursor: 'pointer',
                                    font: 'inherit',
                                    color: 'inherit',
                                    '&:hover': {
                                      borderColor: 'rgba(255,255,255,0.35)',
                                      bgcolor: 'rgba(255,255,255,0.08)',
                                    },
                                  }}
                                >
                                  <Box
                                    component="img"
                                    src={item.url}
                                    alt={item.name}
                                    loading="lazy"
                                    sx={{
                                      width: '100%',
                                      height: 44,
                                      objectFit: 'contain',
                                      display: 'block',
                                      pointerEvents: 'none',
                                    }}
                                  />
                                  <Typography
                                    sx={{
                                      fontSize: 8.5,
                                      lineHeight: 1.15,
                                      color: 'rgba(255,255,255,0.65)',
                                      width: '100%',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                      textAlign: 'center',
                                    }}
                                  >
                                    {item.name}
                                  </Typography>
                                </Box>
                              </Hint>
                            ))}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            )
          })}
        </Box>
      )}

      <Box
        role="tablist"
        aria-label="Presets and assets"
        sx={{
          display: 'flex',
          gap: 0.4,
          p: 0.4,
          bgcolor: 'rgba(255,255,255,0.05)',
          borderRadius: 2,
          flexShrink: 0,
        }}
      >
        {TABS.map((t) => (
          <Box
            key={t.id}
            component="button"
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id)
              if (t.id === 'ai') setAiError('')
            }}
            sx={{
              flex: 1,
              py: 0.6,
              px: t.id === 'ai' ? 0.5 : 1,
              border: 0,
              borderRadius: 1.5,
              font: 'inherit',
              fontSize: 11,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              bgcolor: tab === t.id ? 'rgba(255,255,255,0.14)' : 'transparent',
              color: tab === t.id ? '#ffffff' : 'rgba(255,255,255,0.6)',
              transition: 'background-color 120ms',
            }}
          >
            {t.label}
          </Box>
        ))}
      </Box>

      <Dialog open={open} onClose={close} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>Preview preset</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.7)' }}>
            Preview
          </Typography>
          <Box
            ref={containerRef}
            sx={{
              position: 'relative',
              width: '100%',
              paddingBottom: `${(ch / cw) * 100}%`,
              bgcolor: '#000',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: 1,
              overflow: 'hidden',
              touchAction: 'none',
            }}
          >
            {[...draft].reverse().map((s, revIdx) => {
              const i = draft.length - 1 - revIdx
              const t = s.transform || {}
              const left = ((t.x || 0) / cw) * 100
              const top = ((t.y || 0) / ch) * 100
              const width = ((t.width || 100) / cw) * 100
              const height = ((t.height || 100) / ch) * 100
              const isCamera = s.type === 'camera'
              const isImage = s.type === 'image' && Boolean(s.url)
              return (
                <Box
                  key={i}
                  onPointerDown={(e) => startDrag(i, 'move', e)}
                  sx={{
                    position: 'absolute',
                    left: `${left}%`,
                    top: `${top}%`,
                    width: `${width}%`,
                    height: `${height}%`,
                    border: 2,
                    borderColor: selected === i ? '#ffffff' : (isCamera ? '#4caf50' : '#2196f3'),
                    bgcolor: s.stream || isImage ? 'transparent' : (isCamera ? 'rgba(76,175,80,0.35)' : 'rgba(33,150,243,0.25)'),
                    cursor: 'move',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    fontSize: 10,
                    touchAction: 'none',
                  }}
                >
                  {s.stream ? (
                    <Box
                      component="video"
                      autoPlay
                      muted
                      playsInline
                      ref={(el) => {
                        if (el) el.srcObject = s.stream
                      }}
                      sx={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        pointerEvents: 'none',
                        display: 'block',
                      }}
                    />
                  ) : isImage ? (
                    <Box
                      component="img"
                      src={s.url}
                      alt=""
                      sx={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'fill',
                        pointerEvents: 'none',
                        display: 'block',
                      }}
                    />
                  ) : (
                    s.name || s.type
                  )}
                  {selected === i && (
                    <Box
                      role="button"
                      aria-label="Resize"
                      onPointerDown={(e) => startDrag(i, 'resize', e)}
                      sx={{
                        position: 'absolute',
                        right: 0,
                        bottom: 0,
                        width: 14,
                        height: 14,
                        bgcolor: '#ffffff',
                        border: '2px solid #2196f3',
                        cursor: 'nwse-resize',
                        zIndex: 2,
                        touchAction: 'none',
                      }}
                    />
                  )}
                </Box>
              )
            })}
          </Box>

          {draft.map((s, i) => (
            <Box key={i} sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography sx={{ flex: 1, fontSize: 11, color: 'rgba(255,255,255,0.7)' }}>
                {s.name || s.type}
              </Typography>
              {s.stream ? (
                <Typography sx={{ fontSize: 10, color: '#4caf50' }}>Connected</Typography>
              ) : (
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => onConnect?.(s.type, i)}
                  sx={{ textTransform: 'none' }}
                >
                  Connect {s.type}
                </Button>
              )}
            </Box>
          ))}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" size="small" onClick={close}>
            Cancel
          </Button>
          <Button variant="contained" size="small" onClick={apply} sx={{ textTransform: 'none' }}>
            Apply
          </Button>
        </DialogActions>
      </Dialog>

      {assetEditor && (
        <AssetEditorDialog
          key={assetEditorKey}
          asset={assetEditor.asset}
          notice={assetEditor.notice}
          canvas={canvas}
          onClose={() => setAssetEditor(null)}
          onAdd={(payload) => {
            const res = onAddAsset?.(payload)
            if (res && res.ok === false) return res
            setAssetEditor(null)
            return res || { ok: true }
          }}
          onFileDrop={openDroppedAssetFile}
        />
      )}

    </Box>
  )
}

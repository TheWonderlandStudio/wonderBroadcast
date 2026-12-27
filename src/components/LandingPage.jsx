import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CloseIcon from '@mui/icons-material/Close'
import Dialog from '@mui/material/Dialog'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ClosedCaptionIcon from '@mui/icons-material/ClosedCaption'
import FaceIcon from '@mui/icons-material/Face'
import GitHubIcon from '@mui/icons-material/GitHub'
import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch'
import VideocamIcon from '@mui/icons-material/Videocam'
import VolumeOffIcon from '@mui/icons-material/VolumeOff'
import VolumeUpIcon from '@mui/icons-material/VolumeUp'
import GlTransitionFrame from './GlTransitionFrame.jsx'
import MovingParticleFrame from './MovingParticleFrame.jsx'
import avatarA from '../assets/avatars/vroid-preset-a.png'
import avatarB from '../assets/avatars/vroid-preset-b.png'
import avatarC from '../assets/avatars/vroid-preset-c.png'

const HERO_VIDEO_URL = 'https://files.catbox.moe/2fkv64.mp4'
const REPO_URL = 'https://github.com/TheWonderlandStudio/wonderBroadcast'
const GL_W = 1280
const GL_H = 540

const AVATARS = [
  { src: avatarA, name: 'Ananya', role: 'Warm Host' },
  { src: avatarB, name: 'Kavya', role: 'Energetic Co-host' },
  { src: avatarC, name: 'Aarav', role: 'Calm Narrator' },
]

const LANGUAGES = [
  'English (IN)',
  'Hindi',
  'Bengali',
  'Tamil',
  'Telugu',
  'Kannada',
  'Malayalam',
  'Marathi',
  'Gujarati',
  'Punjabi',
  'Odia',
  'Urdu',
  '+12 more',
]

const FEATURE_TABS = [
  {
    id: 'vtuber',
    label: 'AI VTuber',
    Icon: FaceIcon,
    caption: 'Reads YouTube Live Chat and replies aloud with lip-synced Indian avatars.',
    badge: 'sarvam-105b-conversations / bulbul:v4-flash',
  },
  {
    id: 'captions',
    label: 'Captions',
    Icon: ClosedCaptionIcon,
    caption: 'Streaming speech-to-text captions across 23 Indian languages plus auto detect.',
    badge: 'saaras:v4 WebSocket',
  },
  {
    id: 'studio',
    label: 'Studio',
    Icon: VideocamIcon,
    caption: 'OBS-style scenes, layered sources, audio mixer, and desktop drag and drop.',
    badge: 'Live Preview',
  },
  {
    id: 'setup',
    label: 'Go Live',
    Icon: RocketLaunchIcon,
    caption: 'One setup dialog for YouTube, Twitch, Kick, Instagram, X, TikTok, LinkedIn & custom RTMP.',
    badge: 'ffmpeg Relay',
  },
]

const SARVAM_SLIDES = [
  {
    id: 'saaras',
    index: '01',
    model: 'saaras:v4',
    eyebrow: 'REALTIME SPEECH RECOGNITION',
    headline: 'Every Indian language, captioned live.',
    body: 'Streams 16kHz microphone audio over WebSocket straight onto your broadcast canvas. Built for real-world Indian accents, code-switching, and live delivery with zero setup.',
    metric: '24',
    metricLabel: 'Language options including auto detect',
  },
  {
    id: 'llm',
    index: '02',
    model: 'sarvam-105b-conversations',
    eyebrow: 'CONVERSATIONAL INTELLIGENCE',
    headline: 'Built to talk live, not wait to think.',
    body: 'Zero wasted reasoning overhead means instant, natural replies to YouTube Live Chat in Hinglish, Hindi, Tamil, Bengali, or English right while your stream is live.',
    metric: '0ms',
    metricLabel: 'Wasted reasoning token latency',
  },
  {
    id: 'bulbul',
    index: '03',
    model: 'bulbul:v4-flash',
    eyebrow: 'EXPRESSIVE VOICE SYNTHESIS',
    headline: 'Voices that belong in India.',
    body: 'Synthesizes crisp, natural speech directly into your scene audio mixer while driving frame-accurate lip-sync for Ananya, Kavya, and Aarav from the real audio waveform.',
    metric: '60fps',
    metricLabel: 'Waveform-driven avatar lip-sync',
  },
]

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ')
  let line = ''
  let cy = y
  for (let i = 0; i < words.length; i += 1) {
    const test = line ? `${line} ${words[i]}` : words[i]
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy)
      line = words[i]
      cy += lineHeight
    } else {
      line = test
    }
  }
  if (line) ctx.fillText(line, x, cy)
}

function makeSarvamSlideCanvas(slide) {
  const c = document.createElement('canvas')
  c.width = GL_W
  c.height = GL_H
  const ctx = c.getContext('2d')

  ctx.fillStyle = '#0c0c0f'
  ctx.fillRect(0, 0, GL_W, GL_H)

  // Hairline frame borders
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, 1)
  ctx.lineTo(GL_W, 1)
  ctx.moveTo(0, GL_H - 1)
  ctx.lineTo(GL_W, GL_H - 1)
  ctx.stroke()

  // Oversized editorial index watermark
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.font = '700 220px Comfortaa, sans-serif'
  ctx.fillText(slide.index, 48, 220)

  // Eyebrow + model tag
  ctx.fillStyle = 'rgba(255,255,255,0.62)'
  ctx.font = '700 16px Comfortaa, sans-serif'
  ctx.fillText(slide.eyebrow, 64, 92)

  ctx.fillStyle = '#f5f5f7'
  ctx.font = '700 18px Comfortaa, sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText(slide.model, GL_W - 64, 92)
  ctx.textAlign = 'left'

  // Divider line
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(64, 122)
  ctx.lineTo(GL_W - 64, 122)
  ctx.stroke()

  // Main headline
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 54px Comfortaa, sans-serif'
  wrapText(ctx, slide.headline, 64, 240, 760, 68)

  // Editorial copy
  ctx.fillStyle = 'rgba(255,255,255,0.74)'
  ctx.font = '400 22px Comfortaa, sans-serif'
  wrapText(ctx, slide.body, 64, 382, 740, 36)

  // Vertical rule separating metric column
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(890, 166)
  ctx.lineTo(890, GL_H - 64)
  ctx.stroke()

  // Right-side bold metric
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 92px Comfortaa, sans-serif'
  ctx.fillText(slide.metric, 940, 310)

  ctx.fillStyle = 'rgba(255,255,255,0.64)'
  ctx.font = '500 20px Comfortaa, sans-serif'
  wrapText(ctx, slide.metricLabel, 940, 358, 280, 30)

  return c
}

export default function LandingPage({ onEnter }) {
  const videoRef = useRef(null)
  const [muted, setMuted] = useState(true)
  const [paused, setPaused] = useState(false)
  const [videoFailed, setVideoFailed] = useState(false)
  const [activeTab, setActiveTab] = useState('vtuber')
  const [particleBurst, setParticleBurst] = useState(0)

  const [sarvamOpen, setSarvamOpen] = useState(false)
  const [activeSlide, setActiveSlide] = useState('saaras')
  const [glReplay, setGlReplay] = useState(0)
  const [glCanvasMap, setGlCanvasMap] = useState({})
  const [glVersion, setGlVersion] = useState(0)
  const slidesBuiltRef = useRef(false)

  const currentTab = FEATURE_TABS.find((t) => t.id === activeTab) || FEATURE_TABS[0]

  useEffect(() => {
    if (!sarvamOpen || slidesBuiltRef.current) return undefined
    let alive = true
    const buildSlides = async () => {
      await document.fonts?.ready?.catch(() => {})
      if (!alive) return
      const map = {}
      SARVAM_SLIDES.forEach((slide) => {
        map[slide.id] = makeSarvamSlideCanvas(slide)
      })
      slidesBuiltRef.current = true
      setGlCanvasMap(map)
      setGlVersion((v) => v + 1)
    }
    buildSlides()
    return () => {
      alive = false
    }
  }, [sarvamOpen])

  const selectTab = (id) => {
    setActiveTab(id)
    setParticleBurst((n) => n + 1)
  }

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    if (videoRef.current) videoRef.current.muted = next
  }

  const togglePause = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      video.play().catch(() => {})
      setPaused(false)
    } else {
      video.pause()
      setPaused(true)
    }
  }

  const nextSarvamSlide = () => {
    const idx = SARVAM_SLIDES.findIndex((s) => s.id === activeSlide)
    setActiveSlide(SARVAM_SLIDES[(idx + 1) % SARVAM_SLIDES.length].id)
    setGlReplay((n) => n + 1)
  }

  return (
    <Box
      sx={{
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
        bgcolor: '#08080a',
        color: '#f5f5f7',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Full-bleed background video */}
      <Box
        component="video"
        ref={videoRef}
        src={videoFailed ? undefined : HERO_VIDEO_URL}
        poster={`${import.meta.env.BASE_URL}landing-bg.jpg`}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        referrerPolicy="no-referrer"
        aria-hidden="true"
        onError={() => setVideoFailed(true)}
        sx={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center',
          zIndex: 0,
        }}
      />

      {/* Flat solid translucent dark scrim so spaceship remains visible on the right (no gradients) */}
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute',
          inset: 0,
          bgcolor: 'rgba(8, 8, 10, 0.56)',
          zIndex: 1,
        }}
      />
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          width: { xs: '100%', md: '62%' },
          bgcolor: 'rgba(8, 8, 10, 0.68)',
          zIndex: 1,
        }}
      />

      {/* Top Bar */}
      <Box
        component="header"
        sx={{
          position: 'relative',
          zIndex: 5,
          px: { xs: 2.5, md: 5 },
          pt: 2,
          pb: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
          <Box
            component="img"
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt="Wonder Broadcast"
            sx={{ width: 32, height: 32 }}
          />
          <Typography sx={{ fontSize: 15.5, fontWeight: 700, color: '#ffffff' }}>
            Wonder Broadcast
          </Typography>
        </Stack>

        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
          <Chip
            label="Sarvam Year-End Hackathon"
            size="small"
            sx={{
              display: { xs: 'none', sm: 'inline-flex' },
              bgcolor: '#1f1f24',
              color: '#f5f5f7',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '999px',
              fontWeight: 600,
              fontSize: 11.5,
              px: 0.75,
            }}
          />
          <Button
            component="a"
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            size="small"
            startIcon={<GitHubIcon sx={{ fontSize: 16 }} />}
            sx={{
              textTransform: 'none',
              color: '#f5f5f7',
              fontSize: 12.5,
              borderRadius: 2,
              px: 1.5,
              '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' },
            }}
          >
            GitHub
          </Button>
        </Stack>
      </Box>

      {/* Main Stacked Single-Viewport Structure (matches user's uploaded screenshot) */}
      <Box
        component="main"
        sx={{
          position: 'relative',
          zIndex: 4,
          flex: 1,
          minHeight: 0,
          width: '100%',
          px: { xs: 2.5, md: 5 },
          py: { xs: 1, md: 1.5 },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: { xs: 2.5, md: 3.75 },
        }}
      >
        {/* TOP LEFT: Hero Headline + Subtitle + CTAs */}
        <Box sx={{ maxWidth: 680 }}>
          <Typography
            component="h1"
            sx={{
              fontSize: 'clamp(30px, 4.2vw, 52px)',
              lineHeight: 1.06,
              fontWeight: 700,
              letterSpacing: -0.7,
              color: '#ffffff',
            }}
          >
            Go live from your browser.
          </Typography>

          <Typography
            sx={{
              mt: 1.25,
              maxWidth: 520,
              fontSize: 'clamp(12.5px, 1.05vw, 14.5px)',
              lineHeight: 1.55,
              color: 'rgba(255,255,255,0.8)',
            }}
          >
            An OBS-style studio with scenes, an audio mixer, multi-platform RTMP streaming, and
            Sarvam AI powering live captions in 24 Indian languages plus a talking AI VTuber co-host.
          </Typography>

          <Stack
            direction="row"
            spacing={1.5}
            useFlexGap
            sx={{ mt: 2, alignItems: 'center', flexWrap: 'wrap' }}
          >
            <Button
              variant="contained"
              onClick={onEnter}
              endIcon={<ChevronRightIcon />}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                fontSize: 14,
                px: 2.75,
                py: 1,
                borderRadius: 2,
                bgcolor: '#f5f5f7',
                color: '#0a0a0c',
                boxShadow: 'none',
                '&:hover': { bgcolor: '#d4d4d8', boxShadow: 'none' },
              }}
            >
              Open Studio
            </Button>

            <Button
              variant="outlined"
              onClick={() => setSarvamOpen(true)}
              endIcon={<ArrowForwardIcon sx={{ fontSize: 16 }} />}
              sx={{
                textTransform: 'none',
                fontWeight: 600,
                fontSize: 13.5,
                px: 2.25,
                py: 1,
                borderRadius: 2,
                color: '#f5f5f7',
                borderColor: 'rgba(255,255,255,0.28)',
                bgcolor: '#141418',
                '&:hover': { borderColor: '#ffffff', bgcolor: '#222228' },
              }}
            >
              Why Sarvam AI
            </Button>

            <Typography sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.62)' }}>
              Free to start. Google or guest.
            </Typography>
          </Stack>
        </Box>

        {/* BOTTOM LEFT: Tabs + Moving Particle Preview Stage */}
        <Box
          sx={{
            width: '100%',
            maxWidth: 660,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            minHeight: 0,
            flex: '0 1 auto',
          }}
        >
          <Tabs
            value={activeTab}
            onChange={(_, next) => selectTab(next)}
            variant="scrollable"
            scrollButtons={false}
            aria-label="Feature previews"
            sx={{
              minHeight: 38,
              bgcolor: '#141418',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: 2,
              p: 0.4,
              alignSelf: 'flex-start',
              '& .MuiTabs-indicator': { display: 'none' },
            }}
          >
            {FEATURE_TABS.map(({ id, label, Icon }) => (
              <Tab
                key={id}
                value={id}
                icon={<Icon sx={{ fontSize: 15 }} />}
                iconPosition="start"
                label={label}
                sx={{
                  minHeight: 30,
                  py: 0.4,
                  px: 1.4,
                  borderRadius: 1.5,
                  textTransform: 'none',
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'rgba(255,255,255,0.74)',
                  '&.Mui-selected': {
                    bgcolor: '#f5f5f7',
                    color: '#0a0a0c',
                  },
                }}
              />
            ))}
          </Tabs>

          <MovingParticleFrame
            burstSignal={particleBurst}
            onClick={() => setParticleBurst((n) => n + 1)}
          >
            <Box
              sx={{
                position: 'relative',
                width: '100%',
                height: 'clamp(190px, 39vh, 360px)',
                bgcolor: '#121216',
                overflow: 'hidden',
              }}
            >
              {activeTab === 'vtuber' && (
                <Box
                  sx={{
                    height: '100%',
                    p: { xs: 1.5, sm: 2 },
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 1.15,
                  }}
                >
                  <Stack
                    direction="row"
                    sx={{ justifyContent: 'space-between', alignItems: 'center', flexShrink: 0, gap: 1 }}
                  >
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#f5f5f7', letterSpacing: 0.6 }}>
                      AI VTUBER HOSTS
                    </Typography>
                    <Chip
                      label={currentTab.badge}
                      size="small"
                      sx={{
                        height: 22,
                        bgcolor: '#1f1f26',
                        color: '#90caf9',
                        border: '1px solid rgba(255,255,255,0.14)',
                        borderRadius: '999px',
                        fontSize: 10,
                        fontWeight: 600,
                      }}
                    />
                  </Stack>

                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                      gap: 1.25,
                      flex: 1,
                      minHeight: 0,
                    }}
                  >
                    {AVATARS.map(({ src, name, role }) => (
                      <Box
                        key={name}
                        sx={{
                          borderRadius: 2,
                          p: 0.9,
                          bgcolor: '#1b1b21',
                          border: '1px solid rgba(255,255,255,0.1)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          minHeight: 0,
                        }}
                      >
                        <Box
                          component="img"
                          src={src}
                          alt={name}
                          sx={{
                            width: '100%',
                            flex: 1,
                            minHeight: 0,
                            objectFit: 'contain',
                            display: 'block',
                          }}
                        />
                        <Typography sx={{ mt: 0.5, fontSize: 12, fontWeight: 700, color: '#fff' }}>
                          {name}
                        </Typography>
                        <Typography sx={{ fontSize: 10, color: 'rgba(255,255,255,0.56)' }}>
                          {role}
                        </Typography>
                      </Box>
                    ))}
                  </Box>

                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.9,
                      borderRadius: 1.5,
                      bgcolor: '#1a1a20',
                      border: '1px solid rgba(255,255,255,0.1)',
                    }}
                  >
                    <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,0.72)' }}>
                      Viewer: &ldquo;Aaj stream pe kaunsa game khel rahe ho?&rdquo;
                    </Typography>
                    <Typography sx={{ mt: 0.25, fontSize: 11, color: '#90caf9', fontWeight: 600 }}>
                      Ananya: &ldquo;Namaste! Aaj hum naya indie game try kar rahe hain.&rdquo;
                    </Typography>
                  </Box>
                </Box>
              )}

              {activeTab === 'captions' && (
                <Box
                  sx={{
                    height: '100%',
                    p: { xs: 2, sm: 2.75 },
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <Stack
                    direction="row"
                    sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}
                  >
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#90caf9', letterSpacing: 0.8 }}>
                      SAARAS V4 REALTIME
                    </Typography>
                    <Chip
                      label="saaras:v4 16kHz WebSocket"
                      size="small"
                      sx={{
                        height: 22,
                        bgcolor: '#1f1f26',
                        color: '#f5f5f7',
                        border: '1px solid rgba(255,255,255,0.14)',
                        borderRadius: '999px',
                        fontSize: 10,
                        fontWeight: 600,
                      }}
                    />
                  </Stack>

                  <Box
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      bgcolor: '#1b1b21',
                      border: '1px solid rgba(255,255,255,0.14)',
                    }}
                  >
                    <Typography sx={{ fontSize: 'clamp(13px, 1.3vw, 17px)', fontWeight: 600, lineHeight: 1.5 }}>
                      &ldquo;Welcome to Wonder Broadcast. Live captions powered by Sarvam AI in
                      Hindi, Tamil, Bengali, and 20+ Indian languages.&rdquo;
                    </Typography>
                  </Box>

                  <Stack direction="row" spacing={0.65} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {LANGUAGES.map((lang) => (
                      <Chip
                        key={lang}
                        label={lang}
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: 10,
                          bgcolor: '#1f1f26',
                          color: 'rgba(255,255,255,0.8)',
                          borderRadius: '999px',
                        }}
                      />
                    ))}
                  </Stack>
                </Box>
              )}

              {activeTab === 'studio' && (
                <Box
                  component="img"
                  src={`${import.meta.env.BASE_URL}screenshots/studio.png`}
                  alt="Wonder Broadcast studio interface"
                  sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              )}

              {activeTab === 'setup' && (
                <Box
                  component="img"
                  src={`${import.meta.env.BASE_URL}screenshots/setup.png`}
                  alt="Broadcast setup dialog"
                  sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              )}

              {(activeTab === 'studio' || activeTab === 'setup') && (
                <Chip
                  label={currentTab.badge}
                  size="small"
                  sx={{
                    position: 'absolute',
                    top: 10,
                    right: 10,
                    bgcolor: '#141418',
                    color: '#f5f5f7',
                    border: '1px solid rgba(255,255,255,0.18)',
                    borderRadius: '999px',
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
              )}
            </Box>
          </MovingParticleFrame>

          <Typography sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.68)', pt: 0.25 }}>
            {currentTab.caption}
          </Typography>
        </Box>
      </Box>

      {/* Bottom Footer */}
      <Box
        component="footer"
        sx={{
          position: 'relative',
          zIndex: 5,
          px: { xs: 2.5, md: 5 },
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
        <Stack
          direction="row"
          spacing={2}
          useFlexGap
          sx={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', alignItems: 'center', flexWrap: 'wrap' }}
        >
          <Typography component="span" sx={{ fontSize: 11 }}>
            © 2026 TheWonderlandStudio
          </Typography>
          <Box
            component="a"
            href={`${import.meta.env.BASE_URL}terms.html`}
            sx={{ color: 'inherit', textDecoration: 'none', '&:hover': { color: '#fff' } }}
          >
            Terms of Service
          </Box>
          <Box
            component="a"
            href={`${import.meta.env.BASE_URL}privacy.html`}
            sx={{ color: 'inherit', textDecoration: 'none', '&:hover': { color: '#fff' } }}
          >
            Privacy Policy
          </Box>
        </Stack>

        {!videoFailed && (
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <IconButton
              size="small"
              onClick={togglePause}
              aria-label={paused ? 'Play background video' : 'Pause background video'}
              sx={{
                color: '#f5f5f7',
                bgcolor: '#141418',
                border: '1px solid rgba(255,255,255,0.16)',
                '&:hover': { bgcolor: '#26262c' },
              }}
            >
              {paused ? <PlayArrowIcon fontSize="small" /> : <PauseIcon fontSize="small" />}
            </IconButton>
            <IconButton
              size="small"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute background video' : 'Mute background video'}
              sx={{
                color: '#f5f5f7',
                bgcolor: '#141418',
                border: '1px solid rgba(255,255,255,0.16)',
                '&:hover': { bgcolor: '#26262c' },
              }}
            >
              {muted ? <VolumeOffIcon fontSize="small" /> : <VolumeUpIcon fontSize="small" />}
            </IconButton>
          </Stack>
        )}
      </Box>

      {/* AWWWARDS-STYLE FULLSCREEN "WHY SARVAM AI" SECTION WITH GL-TRANSITIONS */}
      <Dialog
        open={sarvamOpen}
        onClose={() => setSarvamOpen(false)}
        fullScreen
        slotProps={{
          paper: {
            sx: {
              bgcolor: '#08080a',
              color: '#f5f5f7',
              backgroundImage: 'none',
              display: 'flex',
              flexDirection: 'column',
            },
          },
        }}
      >
        {/* Minimal editorial top bar */}
        <Box
          sx={{
            px: { xs: 3, md: 7 },
            py: 2.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Typography sx={{ fontSize: 12, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase' }}>
              Why Sarvam AI
            </Typography>
            <Chip
              label="Sarvam Year-End Hackathon"
              size="small"
              sx={{
                bgcolor: '#1b1b21',
                color: '#e4e4e7',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: '999px',
                fontSize: 11,
                fontWeight: 600,
              }}
            />
          </Stack>

          <IconButton
            onClick={() => setSarvamOpen(false)}
            aria-label="Close Why Sarvam AI"
            sx={{
              color: '#f5f5f7',
              border: '1px solid rgba(255,255,255,0.2)',
              '&:hover': { bgcolor: '#1e1e24' },
            }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        {/* Editorial Body */}
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            px: { xs: 3, md: 7 },
            py: { xs: 3, md: 4 },
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 3,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
            <Box>
              <Typography sx={{ fontSize: 11.5, letterSpacing: 1.8, color: 'rgba(255,255,255,0.52)', mb: 1 }}>
                SOVEREIGN AI FOR LIVE CREATORS
              </Typography>
              <Typography
                component="h2"
                sx={{
                  fontSize: 'clamp(28px, 4vw, 52px)',
                  fontWeight: 700,
                  lineHeight: 1.05,
                  letterSpacing: -0.8,
                }}
              >
                Three models built for India.
              </Typography>
            </Box>

            <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,0.55)', maxWidth: 340 }}>
              Click the showcase or select a chapter below to trigger the gl-transitions shader dissolve.
            </Typography>
          </Box>

          {/* GL-Transitions WebGL Stage */}
          <Box sx={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center' }}>
            <Box sx={{ width: '100%', maxWidth: 1280, mx: 'auto' }}>
              <GlTransitionFrame
                activeId={activeSlide}
                canvasMap={glCanvasMap}
                version={glVersion}
                replaySignal={glReplay}
                width={GL_W}
                height={GL_H}
                onClick={nextSarvamSlide}
              />
            </Box>
          </Box>

          {/* Minimal Awwwards-style bottom chapter selector */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              borderTop: '1px solid rgba(255,255,255,0.12)',
              pt: 2,
              gap: { xs: 1.5, md: 4 },
            }}
          >
            {SARVAM_SLIDES.map((slide) => {
              const active = slide.id === activeSlide
              return (
                <Box
                  key={slide.id}
                  component="button"
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setActiveSlide(slide.id)
                    setGlReplay((n) => n + 1)
                  }}
                  sx={{
                    textAlign: 'left',
                    bgcolor: 'transparent',
                    border: 'none',
                    borderTop: active ? '2px solid #ffffff' : '2px solid transparent',
                    pt: 1.5,
                    pb: 0.5,
                    mt: '-17px',
                    cursor: 'pointer',
                    color: active ? '#ffffff' : 'rgba(255,255,255,0.46)',
                    fontFamily: 'inherit',
                    transition: 'color 180ms ease, border-color 180ms ease',
                    '&:hover': { color: '#ffffff' },
                  }}
                >
                  <Typography sx={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.2 }}>
                    {slide.index}
                  </Typography>
                  <Typography sx={{ mt: 0.4, fontSize: { xs: 13, md: 15 }, fontWeight: 700 }}>
                    {slide.model}
                  </Typography>
                </Box>
              )
            })}
          </Box>
        </Box>
      </Dialog>
    </Box>
  )
}

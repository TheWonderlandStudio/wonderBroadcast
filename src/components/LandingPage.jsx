import { useCallback, useEffect, useState } from 'react'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Typography from '@mui/material/Typography'
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded'
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded'
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded'
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded'
import DownloadRounded from '@mui/icons-material/DownloadRounded'
import {
  DOWNLOAD_CAPABILITIES,
  DOWNLOAD_LINKS,
  FEATURES,
  FEATURE_BY_ID,
  RELEASES_URL,
} from './landing/data.js'
import './landing/landing.css'

const landingTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#e0e0e0', dark: '#bdbdbd', light: '#f5f5f5', contrastText: '#141414' },
    background: { default: '#0c0c0c', paper: '#222222' },
    text: { primary: '#f0f0f0', secondary: '#b3b3b3' },
    divider: '#343434',
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: '"Comfortaa", "Segoe UI", Roboto, sans-serif',
    button: { textTransform: 'none', fontWeight: 700, letterSpacing: 0 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 10 } },
    },
    MuiCard: {
      styleOverrides: { root: { boxShadow: 'none', backgroundImage: 'none' } },
    },
  },
})

const HERO_STATS = [
  { value: '6', label: 'feature areas' },
  { value: '9', label: 'stream platforms' },
  { value: '24', label: 'caption languages' },
  { value: '251', label: 'overlay graphics' },
]

const FEATURE_IDS = new Set(FEATURES.map((feature) => feature.id))
const ROUTES = new Set([...FEATURE_IDS, 'download'])
const shotSrc = (id) => `${import.meta.env.BASE_URL}screenshots/${id}.png`

function readRoute() {
  const match = (window.location.hash || '').match(/^#\/([a-z-]+)\/?$/)
  return match && ROUTES.has(match[1]) ? match[1] : 'home'
}

function detectPlatform() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : ''
  if (/Windows/i.test(ua)) return 'windows'
  if (/Mac OS X|Macintosh/i.test(ua)) return 'mac'
  if (/Linux/i.test(ua) && !/Android/i.test(ua)) return 'linux'
  return 'windows'
}

const DOWNLOAD_LABELS = {
  windows: 'Download for Windows',
  mac: 'Download for macOS',
  linux: 'Download for Linux',
}

function BrandLockup() {
  return (
    <Box component="a" href="#/" className="wb-brand" aria-label="Wonder Broadcast home">
      <Box component="span" className="wb-brand-mark">
        <img
          src={`${import.meta.env.BASE_URL}favicon.svg`}
          alt=""
          draggable={false}
        />
      </Box>
      <Typography component="span" className="wb-brand-name">
        Wonder Broadcast
      </Typography>
    </Box>
  )
}

/* ------------------------------------------------------------------ */
/*  Home — full screen, clean flat layout                               */
/* ------------------------------------------------------------------ */
function HomePage({ onOpenStudio }) {
  return (
    <Box component="main" className="wb-home">
      <Box component="header" className="wb-top">
        <BrandLockup />
        <Box className="wb-top-actions">
          <Typography component="span" className="wb-top-note">
            Free · Web &amp; desktop app
          </Typography>
          <Button
            component="a"
            href="#/download"
            className="wb-top-download"
            startIcon={<DownloadRounded />}
          >
            Download
          </Button>
          <Button
            className="wb-top-cta"
            variant="contained"
            onClick={onOpenStudio}
            endIcon={<ArrowForwardRounded />}
          >
            Open studio
          </Button>
        </Box>
      </Box>

      <Box className="wb-hero">
        <Box className="wb-hero-copy">
          <Typography className="wb-kicker">
            <Box component="span" className="wb-kicker-dot" />
            Wonder Broadcast · Browser live studio
          </Typography>

          <Typography component="h1" className="wb-hero-title">
            Your whole studio, in one browser tab.
          </Typography>

          <Typography className="wb-hero-sub">
            Scenes, an AI co-host, live captions, guests, recording and going live — everything you
            need to look professional, right from your browser.
          </Typography>

          <Box className="wb-hero-cta">
            <Button
              variant="contained"
              size="large"
              className="wb-btn-primary"
              onClick={onOpenStudio}
              endIcon={<ArrowForwardRounded />}
            >
              Open studio
            </Button>
            <Button
              variant="outlined"
              size="large"
              component="a"
              href="#/download"
              className="wb-btn-ghost"
              startIcon={<DownloadRounded />}
            >
              Download app
            </Button>
          </Box>

          <Box className="wb-stats">
            {HERO_STATS.map((stat) => (
              <Box key={stat.label}>
                <Typography className="wb-stat-value">{stat.value}</Typography>
                <Typography className="wb-stat-label">{stat.label}</Typography>
              </Box>
            ))}
          </Box>
        </Box>

        <Box className="wb-hero-visual">
          <Box className="wb-window">
            <img
              src={shotSrc('studio')}
              alt="Wonder Broadcast studio workspace with scenes, canvas, sources and audio mixer"
              draggable={false}
            />
          </Box>
          <Box className="wb-window-bar">
            <Box component="span" className="wb-live-dot" />
            <Typography component="span" className="wb-window-caption">
              Live studio workspace
            </Typography>
            <Typography component="span" className="wb-window-note">
              Real app screenshot
            </Typography>
          </Box>
        </Box>
      </Box>

      <Box component="section" aria-label="All features" className="wb-features">
        {FEATURES.map((feature) => (
          <Card key={feature.id} variant="outlined" className="wb-card">
            <CardActionArea
              component="a"
              href={`#/${feature.id}`}
              className="wb-card-action"
              aria-label={`${feature.cardTitle}: ${feature.cardCopy}`}
            >
              <Box className="wb-card-shot">
                <img
                  src={shotSrc(feature.id)}
                  alt={`${feature.cardTitle} screenshot from Wonder Broadcast`}
                  draggable={false}
                />
              </Box>

              <Box className="wb-card-body">
                <Box className="wb-card-head">
                  <Typography component="span" className="wb-card-num">
                    {feature.num}
                  </Typography>
                  <Typography component="h2" className="wb-card-title">
                    {feature.cardTitle}
                  </Typography>
                  <ArrowForwardRounded className="wb-card-arrow" />
                </Box>
                <Typography className="wb-card-copy">{feature.cardCopy}</Typography>
              </Box>
            </CardActionArea>
          </Card>
        ))}
      </Box>
    </Box>
  )
}

/* ------------------------------------------------------------------ */
/*  Feature detail — full screen: hero row, screenshot, capability grid */
/* ------------------------------------------------------------------ */
function FeaturePage({ feature, prev, next }) {
  return (
    <Box component="main" className="wb-detail">
      <Box className="wb-detail-top">
        <Button
          component="a"
          href="#/"
          startIcon={<ArrowBackRounded />}
          className="wb-pill-btn"
        >
          All features
        </Button>
        <Typography className="wb-detail-count">{feature.num} / 06</Typography>
      </Box>

      <Box className="wb-detail-grid">
        <Box className="wb-detail-left">
          <Typography variant="overline" className="wb-detail-overline">
            {feature.nav}
          </Typography>
          <Typography component="h1" className="wb-detail-title">
            {feature.title}
          </Typography>
          <Typography className="wb-detail-short">{feature.short}</Typography>

          <Box className="wb-detail-facts">
            {feature.facts.map((fact) => (
              <Box key={fact.label}>
                <Typography className="wb-fact-value">{fact.value}</Typography>
                <Typography className="wb-fact-label">{fact.label}</Typography>
              </Box>
            ))}
          </Box>
        </Box>

        <Box className="wb-detail-shot">
          <img
            src={shotSrc(feature.id)}
            alt={`${feature.cardTitle} screenshot from Wonder Broadcast`}
            draggable={false}
          />
          <Box className="wb-shot-bar">
            <Box component="span" className="wb-live-dot" />
            <Typography component="span" className="wb-window-caption">
              Live workspace
            </Typography>
            <Typography component="span" className="wb-window-note">
              Real app screenshot
            </Typography>
          </Box>
        </Box>
      </Box>

      <Box className="wb-cap-grid">
        {feature.capabilities.map((capability, index) => (
          <Card key={capability.title} variant="outlined" className="wb-cap-card">
            <Box className="wb-cap-head">
              <Typography component="span" className="wb-cap-num">
                {String(index + 1).padStart(2, '0')}
              </Typography>
              <Typography component="h2" className="wb-cap-title">
                {capability.title}
              </Typography>
            </Box>
            <Typography className="wb-cap-text">{capability.text}</Typography>
          </Card>
        ))}
      </Box>

      <Box className="wb-detail-pager">
        <Button
          component="a"
          href={`#/${prev.id}`}
          size="small"
          startIcon={<ChevronLeftRounded />}
          aria-label={`Previous feature: ${prev.cardTitle}`}
          className="wb-pager-btn"
        >
          <span className="wb-full">{prev.cardTitle}</span>
          <span className="wb-short">Previous</span>
        </Button>
        <Button
          component="a"
          href={`#/${next.id}`}
          size="small"
          endIcon={<ChevronRightRounded />}
          aria-label={`Next feature: ${next.cardTitle}`}
          className="wb-pager-btn"
        >
          <span className="wb-full">{next.cardTitle}</span>
          <span className="wb-short">Next</span>
        </Button>
      </Box>
    </Box>
  )
}

/* ------------------------------------------------------------------ */
/*  Download - desktop app with local processing                        */
/* ------------------------------------------------------------------ */
const DOWNLOAD_STEPS = [
  {
    num: '01',
    title: 'Studio capture',
    text: '720p30 canvas with the full mixed audio bus.',
  },
  {
    num: '02',
    title: 'Local ffmpeg',
    text: 'Constant 3 Mbps H.264 at 30 fps with AAC audio.',
  },
  {
    num: '03',
    title: 'Direct RTMP',
    text: 'Straight to YouTube, Twitch or any custom RTMP server.',
  },
]

function DownloadPage({ onOpenStudio }) {
  const platform = detectPlatform()
  const primaryHref = DOWNLOAD_LINKS[platform] || DOWNLOAD_LINKS.windows
  const primaryLabel = DOWNLOAD_LABELS[platform] || DOWNLOAD_LABELS.windows

  return (
    <Box component="main" className="wb-detail wb-download">
      <Box className="wb-detail-top">
        <Button
          component="a"
          href="#/"
          startIcon={<ArrowBackRounded />}
          className="wb-pill-btn"
        >
          Back to home
        </Button>
        <Typography className="wb-detail-count">Desktop app</Typography>
      </Box>

      <Box className="wb-detail-grid">
        <Box className="wb-detail-left">
          <Typography variant="overline" className="wb-detail-overline">
            Desktop app
          </Typography>
          <Typography component="h1" className="wb-detail-title">
            Smoother, more exact streaming.
          </Typography>
          <Typography className="wb-detail-short">
            The Wonder Broadcast desktop app runs the studio and its RTMP encoder locally on your
            computer. No relay server hop, steadier frame pacing and cleaner audio - with the same
            Google sign-in and studio you already use.
          </Typography>

          <Box className="wb-detail-facts">
            <Box>
              <Typography className="wb-fact-value">3 Mbps</Typography>
              <Typography className="wb-fact-label">constant video</Typography>
            </Box>
            <Box>
              <Typography className="wb-fact-value">30 fps</Typography>
              <Typography className="wb-fact-label">steady frames</Typography>
            </Box>
            <Box>
              <Typography className="wb-fact-value">Local</Typography>
              <Typography className="wb-fact-label">ffmpeg processing</Typography>
            </Box>
          </Box>

          <Box className="wb-dl-actions">
            <Button
              variant="contained"
              size="large"
              component="a"
              href={primaryHref}
              target="_blank"
              rel="noreferrer"
              className="wb-btn-primary"
              startIcon={<DownloadRounded />}
            >
              {primaryLabel}
            </Button>
            <Button
              variant="outlined"
              size="large"
              component="a"
              href={RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="wb-btn-ghost"
            >
              All downloads
            </Button>
          </Box>
          <Typography className="wb-dl-note">
            Free · Windows 10/11, macOS and Linux · Same account as the web studio
          </Typography>
        </Box>

        <Box className="wb-dl-panel">
          <Box className="wb-dl-panel-head">
            <Box component="span" className="wb-live-dot" />
            <Typography component="span" className="wb-window-caption">
              Local processing pipeline
            </Typography>
            <Typography component="span" className="wb-window-note">
              On your computer
            </Typography>
          </Box>
          {DOWNLOAD_STEPS.map((step) => (
            <Box key={step.num} className="wb-dl-step">
              <Typography component="span" className="wb-dl-step-num">
                {step.num}
              </Typography>
              <Box>
                <Typography className="wb-dl-step-title">{step.title}</Typography>
                <Typography className="wb-dl-step-text">{step.text}</Typography>
              </Box>
            </Box>
          ))}
          <Box className="wb-dl-panel-foot">
            <Typography component="span">No relay server hop</Typography>
            <Typography component="span">Lower latency · steadier bitrate</Typography>
          </Box>
        </Box>
      </Box>

      <Box className="wb-cap-grid">
        {DOWNLOAD_CAPABILITIES.map((capability, index) => (
          <Card key={capability.title} variant="outlined" className="wb-cap-card">
            <Box className="wb-cap-head">
              <Typography component="span" className="wb-cap-num">
                {String(index + 1).padStart(2, '0')}
              </Typography>
              <Typography component="h2" className="wb-cap-title">
                {capability.title}
              </Typography>
            </Box>
            <Typography className="wb-cap-text">{capability.text}</Typography>
          </Card>
        ))}
      </Box>

      <Box className="wb-detail-pager">
        <Button
          component="a"
          href="#/"
          size="small"
          startIcon={<ChevronLeftRounded />}
          className="wb-pager-btn"
        >
          <span className="wb-full">Back to home</span>
          <span className="wb-short">Home</span>
        </Button>
        <Button
          size="small"
          onClick={onOpenStudio}
          endIcon={<ArrowForwardRounded />}
          className="wb-pager-btn"
        >
          <span className="wb-full">Open web studio</span>
          <span className="wb-short">Studio</span>
        </Button>
      </Box>
    </Box>
  )
}

/* ------------------------------------------------------------------ */
/*  Root                                                               */
/* ------------------------------------------------------------------ */
export default function LandingPage({ onEnter }) {
  const [route, setRoute] = useState(readRoute)

  useEffect(() => {
    const onHash = () => setRoute(readRoute())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    const feature = FEATURE_BY_ID[route]
    document.title =
      route === 'download'
        ? 'Download desktop app - Wonder Broadcast'
        : feature
          ? `${feature.nav} - Wonder Broadcast`
          : 'Wonder Broadcast - Your whole studio, in one browser tab'
  }, [route])

  const handleOpenStudio = useCallback(() => {
    if (window.location.hash.startsWith('#/')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
    }
    onEnter?.()
  }, [onEnter])

  const feature = FEATURE_BY_ID[route]
  const index = feature ? FEATURES.findIndex((item) => item.id === route) : -1
  const prev = feature ? FEATURES[(index - 1 + FEATURES.length) % FEATURES.length] : null
  const next = feature ? FEATURES[(index + 1) % FEATURES.length] : null

  return (
    <ThemeProvider theme={landingTheme}>
      <Box className="wb-landing" data-route={route}>
        <Box className="wb-screen">
          {route === 'download' ? (
            <DownloadPage onOpenStudio={handleOpenStudio} />
          ) : feature ? (
            <FeaturePage feature={feature} prev={prev} next={next} />
          ) : (
            <HomePage onOpenStudio={handleOpenStudio} />
          )}
        </Box>
      </Box>
    </ThemeProvider>
  )
}

import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import AudiotrackIcon from '@mui/icons-material/Audiotrack'
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import FaceIcon from '@mui/icons-material/Face'
import MicIcon from '@mui/icons-material/Mic'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import VideocamIcon from '@mui/icons-material/Videocam'
import YouTubeIcon from '@mui/icons-material/YouTube'
import Frame from './Frame.jsx'

const FEATURES = [
  {
    Icon: VideocamIcon,
    title: 'Scenes & sources',
    text: 'Camera, screen, images, video, text and browser layers.',
  },
  {
    Icon: AudiotrackIcon,
    title: 'Audio mixer',
    text: 'Per-source volume, mute and monitor in one panel.',
  },
  {
    Icon: YouTubeIcon,
    title: 'Go live anywhere',
    text: 'YouTube, Twitch, Facebook, Kick, X, LinkedIn and custom RTMP.',
  },
  {
    Icon: FaceIcon,
    title: 'AI VTuber reader',
    text: 'Reads YouTube chat and answers aloud with a talking avatar.',
  },
  {
    Icon: MicIcon,
    title: 'Live captions',
    text: 'Sarvam captions that show your speech on screen.',
  },
  {
    Icon: PlayArrowIcon,
    title: 'Ready-made presets',
    text: 'Overlay packs and layouts you can apply in one click.',
  },
]

export default function LandingPage({ onEnter }) {
  return (
    <Frame>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          px: { xs: 3, md: 6 },
          py: 2,
          backgroundColor: '#07090f',
          backgroundImage: `url(${import.meta.env.BASE_URL}landing-bg.jpg)`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }}
      >
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            bgcolor: 'rgba(5,7,13,0.55)',
            pointerEvents: 'none',
          }}
        />
        <Box
          sx={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            maxWidth: 1120,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1.05fr 1fr' },
            gap: { xs: 3, md: 5 },
            alignItems: 'center',
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
              <Box
                component="img"
                src={`${import.meta.env.BASE_URL}favicon.svg`}
                alt="Wonder Broadcast"
                sx={{ width: 40, height: 40 }}
              />
              <Typography sx={{ fontSize: 15, fontWeight: 700, letterSpacing: 0.3 }}>
                Wonder Broadcast
              </Typography>
            </Box>
            <Typography
              component="h1"
              sx={{
                fontSize: 'clamp(28px, 4.2vw, 52px)',
                lineHeight: 1.08,
                fontWeight: 700,
                letterSpacing: -0.5,
              }}
            >
              Go live from your browser.
            </Typography>
            <Typography
              sx={{
                mt: 2,
                maxWidth: 460,
                fontSize: 'clamp(12.5px, 1.15vw, 15px)',
                lineHeight: 1.6,
                color: 'rgba(255,255,255,0.68)',
              }}
            >
              A dark, OBS-style studio with scenes, an audio mixer, AI VTuber chat replies
              and one-click streaming to YouTube, Twitch and more. No install needed.
            </Typography>
            <Box sx={{ mt: 2.5, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              {['Works in Chrome, Edge and Opera', 'Read-only YouTube chat reader', 'Sarvam voice and captions built in'].map(
                (line) => (
                  <Box key={line} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <CheckCircleOutlineRoundedIcon sx={{ fontSize: 15, color: '#81c784' }} />
                    <Typography sx={{ fontSize: 12, color: 'rgba(255,255,255,0.72)' }}>{line}</Typography>
                  </Box>
                ),
              )}
            </Box>
            <Box sx={{ mt: 3.5, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                size="large"
                onClick={onEnter}
                endIcon={<ChevronRightIcon />}
                sx={{
                  textTransform: 'none',
                  fontWeight: 700,
                  px: 3,
                  borderRadius: 2.5,
                  bgcolor: '#90caf9',
                  color: '#0b1a2b',
                  '&:hover': { bgcolor: '#b3dcff' },
                }}
              >
                Open Studio
              </Button>
              <Typography sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.5)' }}>
                Free to start. Sign in with Google or continue as guest.
              </Typography>
            </Box>
          </Box>

          <Box
            sx={{
              display: { xs: 'none', sm: 'block' },
              minWidth: 0,
            }}
          >
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 1.25,
                p: 1.75,
                borderRadius: 3,
                bgcolor: 'rgba(255,255,255,0.035)',
                border: '1px solid rgba(255,255,255,0.09)',
                boxShadow: '0 18px 50px rgba(0,0,0,0.35)',
              }}
            >
              {FEATURES.map(({ Icon, title, text }) => (
                <Box
                  key={title}
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    bgcolor: 'rgba(20,20,20,0.72)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    minWidth: 0,
                  }}
                >
                  <Box
                    sx={{
                      width: 30,
                      height: 30,
                      borderRadius: 1.5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      bgcolor: 'rgba(144,202,249,0.14)',
                      color: '#90caf9',
                      mb: 1,
                    }}
                  >
                    <Icon sx={{ fontSize: 17 }} />
                  </Box>
                  <Typography sx={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.92)' }}>
                    {title}
                  </Typography>
                  <Typography sx={{ mt: 0.4, fontSize: 10.5, lineHeight: 1.45, color: 'rgba(255,255,255,0.55)' }}>
                    {text}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Box>
        </Box>

        <Typography
          sx={{
            position: 'absolute',
            zIndex: 1,
            bottom: 10,
            left: 0,
            right: 0,
            textAlign: 'center',
            fontSize: 10.5,
            color: 'rgba(255,255,255,0.42)',
          }}
        >
          <Box component="a" href={`${import.meta.env.BASE_URL}terms.html`} sx={{ color: 'inherit', mx: 0.75 }}>
            Terms of Service
          </Box>
          ·
          <Box component="a" href={`${import.meta.env.BASE_URL}privacy.html`} sx={{ color: 'inherit', mx: 0.75 }}>
            Privacy Policy
          </Box>
        </Typography>
      </Box>
    </Frame>
  )
}

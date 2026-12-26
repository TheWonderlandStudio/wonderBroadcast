import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Hint from './Hint.jsx'

const OPTIONS = [
  { label: 'Profile', title: 'Profile menu' },
  { label: 'Settings', title: 'Open app settings' },
]

export default function Navbar({ onOpenSettings, onOpenTour, session, onSignOut }) {
  const [profileAnchor, setProfileAnchor] = useState(null)

  return (
          <Box
        component="nav"
        data-tour="navbar"
        aria-label="Main menu"
      sx={{
        m: { xs: 1, md: 2 },
        mb: 0,
        height: { xs: 48, md: 56 },
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        px: { xs: 0.75, md: 1.5 },
        bgcolor: '#333333',
        border: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 4,
      }}
    >
      <Stack direction="row" spacing={0.5}>
        {OPTIONS.map((option) => (
          <Hint key={option.label} title={option.title}>
            <Button
              color="inherit"
              size="small"
              onClick={
                option.label === 'Settings'
                  ? onOpenSettings
                  : option.label === 'Profile'
                    ? (e) => setProfileAnchor(e.currentTarget)
                    : undefined
              }
              sx={{
                textTransform: 'none',
                fontWeight: 500,
                fontSize: { xs: 12, md: 16 },
                px: { xs: 0.75, md: 1.5 },
                py: { xs: 0.5, md: 0.75 },
                borderRadius: 3,
                color: 'rgba(255, 255, 255, 0.85)',
                '&:hover': {
                  bgcolor: 'rgba(255, 255, 255, 0.1)',
                  borderRadius: 3,
                },
              }}
            >
              {option.label}
            </Button>
          </Hint>
        ))}
      </Stack>

      <Hint title="Start app tour">
        <Button
          color="inherit"
          size="small"
          onClick={onOpenTour}
          sx={{
            textTransform: 'none',
            fontWeight: 500,
            fontSize: { xs: 12, md: 16 },
            px: { xs: 0.75, md: 1.5 },
            py: { xs: 0.5, md: 0.75 },
            borderRadius: 3,
            color: 'rgba(255, 255, 255, 0.85)',
            '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.1)', borderRadius: 3 },
          }}
        >
          Tour
        </Button>
      </Hint>

      <Menu
        anchorEl={profileAnchor}
        open={Boolean(profileAnchor)}
        onClose={() => setProfileAnchor(null)}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              minWidth: 230,
              bgcolor: '#1e1e1e',
              color: 'rgba(255, 255, 255, 0.92)',
              border: 1,
              borderColor: 'rgba(255, 255, 255, 0.08)',
              borderRadius: 2.5,
            },
          },
        }}
      >
        {session && (
          <Box sx={{ px: 2, py: 1.25 }}>
            <Box
              sx={{
                  fontSize: 13,
                  fontWeight: 600,
                  maxWidth: 160,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {session.name}
              </Box>
              <Box
                sx={{
                  fontSize: 11,
                  color: 'rgba(255, 255, 255, 0.6)',
                  maxWidth: 160,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {session.email}
              </Box>
          </Box>
        )}
        <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.08)' }} />
        <MenuItem
          onClick={() => {
            setProfileAnchor(null)
            onSignOut?.()
          }}
          sx={{ fontSize: 13, py: 1 }}
        >
          Sign out
        </MenuItem>
      </Menu>
    </Box>
  )
}

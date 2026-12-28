import { useState } from 'react'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import UndoIcon from '@mui/icons-material/Undo'
import RedoIcon from '@mui/icons-material/Redo'
import SwitchVideoIcon from '@mui/icons-material/SwitchVideo'
import VisibilityIcon from '@mui/icons-material/Visibility'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Hint from './Hint.jsx'

const OPTIONS = [
  { label: 'Profile', title: 'Profile menu' },
  { label: 'Settings', title: 'Open app settings' },
]

export default function Navbar({
  onOpenSettings,
  onOpenTour,
  session,
  onSignOut,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  studioMode = false,
  onToggleStudioMode,
  panelsHidden = false,
  onTogglePanels,
}) {
  const [profileAnchor, setProfileAnchor] = useState(null)

  return (
          <Box
        component="nav"
        data-tour="navbar"
        aria-label="Main menu"
      sx={{
        mt: { xs: 1, md: 2 },
        mx: { xs: 1, md: 2 },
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
      <Box
        aria-label="Wonder Broadcast"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          mr: { xs: 0.5, md: 1.25 },
          flexShrink: 0,
        }}
      >
        <Box
          component="img"
          src={`${import.meta.env.BASE_URL}favicon.svg`}
          alt=""
          draggable={false}
          sx={{ width: 30, height: 30, borderRadius: '8px', display: 'block' }}
        />
        <Box
          component="span"
          sx={{
            display: { xs: 'none', lg: 'inline' },
            fontSize: 14,
            fontWeight: 700,
            letterSpacing: '-0.01em',
            color: '#f5f5f5',
            whiteSpace: 'nowrap',
          }}
        >
          Wonder Broadcast
        </Box>
      </Box>
      <Divider
        orientation="vertical"
        flexItem
        sx={{ mr: { xs: 0.5, md: 1 }, my: 1.25, borderColor: 'rgba(255, 255, 255, 0.12)' }}
      />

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

      {onToggleStudioMode && (
        <Hint title={studioMode ? 'Turn off Studio Mode' : 'Studio Mode: preview scenes before going live'}>
          <Button
            color="inherit"
            size="small"
            aria-pressed={studioMode}
            onClick={onToggleStudioMode}
            startIcon={<SwitchVideoIcon sx={{ fontSize: { xs: 18, md: 20 } }} />}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              fontSize: { xs: 12, md: 14 },
              px: { xs: 0.75, md: 1.25 },
              py: { xs: 0.5, md: 0.75 },
              borderRadius: 3,
              color: studioMode ? '#90caf9' : 'rgba(255, 255, 255, 0.85)',
              bgcolor: studioMode ? 'rgba(144, 202, 249, 0.14)' : 'transparent',
              '&:hover': { bgcolor: studioMode ? 'rgba(144, 202, 249, 0.22)' : 'rgba(255, 255, 255, 0.1)' },
            }}
          >
            <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
              Studio Mode
            </Box>
          </Button>
        </Hint>
      )}

      {onTogglePanels && (
        <Hint title={panelsHidden ? 'Show panels' : 'Hide panels'}>
          <Button
            color="inherit"
            size="small"
            aria-pressed={panelsHidden}
            onClick={onTogglePanels}
            startIcon={
              panelsHidden ? (
                <VisibilityOffIcon sx={{ fontSize: { xs: 18, md: 20 } }} />
              ) : (
                <VisibilityIcon sx={{ fontSize: { xs: 18, md: 20 } }} />
              )
            }
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              fontSize: { xs: 12, md: 14 },
              px: { xs: 0.75, md: 1.25 },
              py: { xs: 0.5, md: 0.75 },
              borderRadius: 3,
              color: panelsHidden ? '#90caf9' : 'rgba(255, 255, 255, 0.85)',
              bgcolor: panelsHidden ? 'rgba(144, 202, 249, 0.14)' : 'transparent',
              '&:hover': { bgcolor: panelsHidden ? 'rgba(144, 202, 249, 0.22)' : 'rgba(255, 255, 255, 0.1)' },
            }}
          >
            <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
              Panels
            </Box>
          </Button>
        </Hint>
      )}

      <Stack direction="row" role="group" aria-label="Workspace edit history" sx={{ ml: { xs: 0, md: 0.75 } }}>
        <Hint title="Undo (Ctrl/⌘+Z)">
          <span>
            <IconButton
              color="inherit"
              size="small"
              aria-label="Undo"
              aria-keyshortcuts="Control+Z Meta+Z"
              disabled={!canUndo}
              onClick={onUndo}
            >
              <UndoIcon fontSize="small" />
            </IconButton>
          </span>
        </Hint>
        <Hint title="Redo (Ctrl/⌘+Shift+Z or Ctrl+Y)">
          <span>
            <IconButton
              color="inherit"
              size="small"
              aria-label="Redo"
              aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
              disabled={!canRedo}
              onClick={onRedo}
            >
              <RedoIcon fontSize="small" />
            </IconButton>
          </span>
        </Hint>
      </Stack>

      {session && (
        <Box
          component="button"
          type="button"
          onClick={(e) => setProfileAnchor(e.currentTarget)}
          aria-label="Open account menu"
          sx={{
            ml: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            px: { xs: 0.75, md: 1 },
            py: 0.5,
            bgcolor: 'transparent',
            border: 0,
            borderRadius: 3,
            color: 'rgba(255, 255, 255, 0.85)',
            font: 'inherit',
            cursor: 'pointer',
            '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.08)' },
          }}
        >
          <Avatar
            src={session.picture || undefined}
            alt={session.name}
            sx={{ width: 28, height: 28, fontSize: 12 }}
          >
            {(session.name || '?').trim().charAt(0).toUpperCase()}
          </Avatar>
          <Box
            component="span"
            sx={{
              display: { xs: 'none', sm: 'inline' },
              fontSize: { xs: 12, md: 13 },
              maxWidth: 160,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {session.name}
          </Box>
        </Box>
      )}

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
          <Box sx={{ px: 2, py: 1.25, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar
              src={session.picture || undefined}
              alt={session.name}
              sx={{ width: 36, height: 36, fontSize: 14 }}
            >
              {(session.name || '?').trim().charAt(0).toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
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

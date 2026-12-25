import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Hint from './Hint.jsx'

const OPTIONS = [
  { label: 'File', title: 'File menu' },
  { label: 'Edit', title: 'Edit menu' },
  { label: 'Profile', title: 'Profile menu' },
  { label: 'Settings', title: 'Open app settings' },
]

export default function Navbar({ onOpenSettings }) {
  return (
    <Box
      component="nav"
      aria-label="Main menu"
      sx={{
        m: 2,
        mb: 0,
        height: 56,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        px: 1.5,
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
              onClick={option.label === 'Settings' ? onOpenSettings : undefined}
              sx={{
                textTransform: 'none',
                fontWeight: 500,
                fontSize: 16,
                px: 1.5,
                py: 0.75,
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
    </Box>
  )
}

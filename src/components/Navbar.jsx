import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'

const OPTIONS = ['File', 'Edit', 'Profile', 'Settings']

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
          <Button
            key={option}
            color="inherit"
            size="small"
            onClick={option === 'Settings' ? onOpenSettings : undefined}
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
            {option}
          </Button>
        ))}
      </Stack>
    </Box>
  )
}

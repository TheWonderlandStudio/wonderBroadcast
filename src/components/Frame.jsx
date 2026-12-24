import Box from '@mui/material/Box'

export default function Frame({ children }) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        p: '6px',
        backgroundColor: '#000000',
        backgroundImage: 'url(/border.jpg)',
        backgroundSize: '100% 100%',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
      }}
    >
      <Box
        component="main"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: 'calc(100vh - 12px)',
          bgcolor: 'background.default',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        {children}
      </Box>
    </Box>
  )
}

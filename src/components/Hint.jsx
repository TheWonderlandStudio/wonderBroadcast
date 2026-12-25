import Tooltip from '@mui/material/Tooltip'

const hintTooltipSx = {
  bgcolor: '#1e1e1e',
  color: '#ffffff',
  fontSize: 10.5,
  fontWeight: 500,
  lineHeight: 1.3,
  px: 1,
  py: 0.5,
  borderRadius: 1,
  border: '1px solid rgba(255, 255, 255, 0.14)',
  boxShadow: '0 6px 18px rgba(0, 0, 0, 0.5)',
}

export default function Hint({ title, children }) {
  if (!title) return children
  return (
    <Tooltip
      title={title}
      arrow
      enterDelay={250}
      slotProps={{
        popper: { sx: { zIndex: 1500 } },
        tooltip: { sx: hintTooltipSx },
        arrow: { sx: { color: '#1e1e1e' } },
      }}
    >
      {children}
    </Tooltip>
  )
}

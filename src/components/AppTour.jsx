import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'

export default function AppTour({ open, steps, onClose, onStepChange }) {
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState(null)

  useEffect(() => {
    if (!open) return
    setIndex(0)
  }, [open])

  useEffect(() => {
    if (!open) return
    onStepChange?.(index)
  }, [open, index])

  useEffect(() => {
    if (!open) return
    const step = steps[index]
    if (!step) return
    let raf = 0
    const update = () => {
      const el = document.querySelector(step.target)
      if (el) {
        try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }) } catch (e) {}
        const r = el.getBoundingClientRect()
        setRect({ top: r.top, left: r.left, width: r.width, height: r.height })
      } else {
        setRect(null)
      }
    }
    raf = requestAnimationFrame(update)
    const onResize = () => update()
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onResize, true)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onResize, true)
    }
  }, [open, index, steps])

  if (!open) return null
  const step = steps[index] || {}
  const isLast = index === steps.length - 1

  const tooltipStyle = {}
  if (rect) {
    const top = rect.top + rect.height + 12
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - 340))
    tooltipStyle.top = Math.min(top, window.innerHeight - 220)
    tooltipStyle.left = left
  } else {
    tooltipStyle.top = '50%'
    tooltipStyle.left = '50%'
    tooltipStyle.transform = 'translate(-50%, -50%)'
  }

  return (
    <>
      {rect && (
        <Box
          sx={{
            position: 'fixed',
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            border: '2px solid #90caf9',
            borderRadius: 1.5,
            boxShadow: '0 0 0 9999px rgba(0,0,0,0.6)',
            zIndex: 1300,
            pointerEvents: 'none',
          }}
        />
      )}
      {!rect && (
        <Box
          sx={{
            position: 'fixed',
            inset: 0,
            bgcolor: 'rgba(0,0,0,0.6)',
            zIndex: 1300,
            pointerEvents: 'none',
          }}
        />
      )}
      <Box
        data-tour-tooltip="true"
        sx={{
          position: 'fixed',
          zIndex: 1301,
          width: 320,
          bgcolor: '#1e1e1e',
          color: '#fff',
          border: '1px solid rgba(255,255,255,0.14)',
          borderRadius: 2,
          p: 2,
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          ...tooltipStyle,
        }}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 600, mb: 0.5 }}>
          {step.title}
        </Typography>
        <Typography sx={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', lineHeight: 1.5, mb: 1.5 }}>
          {step.text}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.45)', flex: 1 }}>
            {index + 1} / {steps.length}
          </Typography>
          <Button size="small" color="inherit" onClick={onClose} sx={{ textTransform: 'none' }}>
            Skip
          </Button>
          {index > 0 && (
            <Button size="small" color="inherit" onClick={() => setIndex((i) => i - 1)} sx={{ textTransform: 'none' }}>
              Back
            </Button>
          )}
          <Button
            size="small"
            variant="contained"
            onClick={() => (isLast ? onClose() : setIndex((i) => i + 1))}
            sx={{ textTransform: 'none' }}
          >
            {isLast ? 'Finish' : 'Next'}
          </Button>
        </Box>
      </Box>
    </>
  )
}

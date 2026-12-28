import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'

const CARD_MAX_WIDTH = 360
const CARD_FALLBACK_HEIGHT = 220
const EDGE = 12
const GAP = 12

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function computeCardPosition(rect, cardHeight, step) {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(CARD_MAX_WIDTH, vw - EDGE * 2)
  const height = cardHeight || CARD_FALLBACK_HEIGHT

  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return {
      left: Math.max(EDGE, Math.round((vw - width) / 2)),
      top: Math.max(EDGE, Math.round((vh - height) / 2)),
      width,
    }
  }

  const clampX = (x) => clamp(x, EDGE, Math.max(EDGE, vw - width - EDGE))
  const clampY = (y) => clamp(y, EDGE, Math.max(EDGE, vh - height - EDGE))
  const centerX = clampX(rect.left + rect.width / 2 - width / 2)
  const centerY = clampY(rect.top + rect.height / 2 - height / 2)
  const gap = step?.gap ?? GAP

  const placements = {
    right: vw - rect.right - EDGE >= width + gap
      ? { left: rect.right + gap, top: centerY, width }
      : null,
    left: rect.left - EDGE >= width + gap
      ? { left: rect.left - gap - width, top: centerY, width }
      : null,
    bottom: vh - rect.bottom - EDGE >= height + GAP
      ? { left: centerX, top: rect.bottom + GAP, width }
      : null,
    top: rect.top - EDGE >= height + GAP
      ? { left: centerX, top: rect.top - GAP - height, width }
      : null,
  }

  const preferred = step?.placement || 'auto'
  if (preferred !== 'auto' && placements[preferred]) return placements[preferred]
  for (const key of ['right', 'left', 'bottom', 'top']) {
    if (placements[key]) return placements[key]
  }
  return {
    left: clampX(rect.left + rect.width / 2 - width / 2),
    top: clampY(rect.bottom + GAP),
    width,
  }
}

export default function AppTour({ open, steps, onClose, onStepChange }) {
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState(null)
  const [cardHeight, setCardHeight] = useState(CARD_FALLBACK_HEIGHT)
  const cardRef = useRef(null)
  const onStepChangeRef = useRef(onStepChange)
  onStepChangeRef.current = onStepChange

  useEffect(() => {
    if (!open) return
    setIndex(0)
  }, [open])

  useEffect(() => {
    if (!open) return
    onStepChangeRef.current?.(index)
  }, [open, index])

  useEffect(() => {
    if (!open) return
    const step = steps[index]
    if (!step) {
      setRect(null)
      return
    }
    const readRect = () => {
      const el = document.querySelector(step.target)
      if (!el) return null
      const r = el.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) return null
      return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
    }
    const update = () => {
      const next = readRect()
      setRect((prev) => {
        if (!next) return prev === null ? prev : null
        if (
          prev &&
          prev.top === next.top &&
          prev.left === next.left &&
          prev.right === next.right &&
          prev.bottom === next.bottom &&
          prev.width === next.width &&
          prev.height === next.height
        ) {
          return prev
        }
        return next
      })
    }
    const reveal = () => {
      const el = document.querySelector(step.target)
      if (!el) return
      try {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      } catch (e) {}
      update()
    }
    const raf = requestAnimationFrame(reveal)
    const interval = window.setInterval(update, 250)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(interval)
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, index, steps])

  useLayoutEffect(() => {
    if (!open) return
    const el = cardRef.current
    if (!el) return
    const measure = () => {
      const next = el.offsetHeight
      setCardHeight((prev) => (prev === next ? prev : next))
    }
    measure()
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(measure)
      observer.observe(el)
      return () => observer.disconnect()
    }
  }, [open, index, steps])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose?.()
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        if (index >= steps.length - 1) onClose?.()
        else setIndex((i) => Math.min(steps.length - 1, i + 1))
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setIndex((i) => Math.max(0, i - 1))
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, index, steps.length, onClose])

  const step = steps[index] || {}
  const isLast = index >= steps.length - 1
  const position = useMemo(
    () => (open ? computeCardPosition(rect, cardHeight, step) : null),
    [open, rect, cardHeight, step],
  )

  if (!open || !position) return null

  const goNext = () => {
    if (isLast) onClose?.()
    else setIndex((i) => Math.min(steps.length - 1, i + 1))
  }

  return (
    <>
      {rect ? (
        <Box
          aria-hidden="true"
          sx={{
            position: 'fixed',
            top: rect.top - 5,
            left: rect.left - 5,
            width: rect.width + 10,
            height: rect.height + 10,
            border: '2px solid #e5e5e5',
            borderRadius: 1.5,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.72)',
            zIndex: 1300,
            pointerEvents: 'none',
            transition: 'top 140ms ease, left 140ms ease, width 140ms ease, height 140ms ease',
          }}
        />
      ) : (
        <Box
          aria-hidden="true"
          sx={{
            position: 'fixed',
            inset: 0,
            bgcolor: 'rgba(0, 0, 0, 0.72)',
            zIndex: 1300,
            pointerEvents: 'none',
          }}
        />
      )}
      <Box
        ref={cardRef}
        data-tour-tooltip="true"
        role="dialog"
        aria-modal="false"
        aria-label={`Studio tour, step ${index + 1} of ${steps.length}`}
        style={{ left: position.left, top: position.top, width: position.width }}
        sx={{
          position: 'fixed',
          zIndex: 1410,
          bgcolor: '#171717',
          color: '#f5f5f5',
          border: '1px solid #343434',
          borderRadius: '18px',
          p: 2.25,
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)',
          transition: 'left 160ms ease, top 160ms ease',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography
            component="span"
            sx={{
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: 1.1,
              textTransform: 'uppercase',
              color: '#a3a3a3',
            }}
          >
            Step {index + 1} of {steps.length}
          </Typography>
          <IconButton
            size="small"
            aria-label="Close tour"
            onClick={onClose}
            sx={{
              p: 0.5,
              mr: -0.75,
              mt: -0.75,
              color: 'rgba(255, 255, 255, 0.55)',
              '&:hover': { color: '#ffffff', bgcolor: 'rgba(255, 255, 255, 0.08)' },
            }}
          >
            <CloseRoundedIcon sx={{ fontSize: 17 }} />
          </IconButton>
        </Box>

        <Typography
          component="h2"
          sx={{
            mt: 1.25,
            fontSize: 17,
            fontWeight: 700,
            letterSpacing: -0.2,
            lineHeight: 1.3,
            color: '#ffffff',
          }}
        >
          {step.title}
        </Typography>
        <Typography
          sx={{
            mt: 0.75,
            fontSize: 12.5,
            lineHeight: 1.6,
            color: 'rgba(255, 255, 255, 0.68)',
          }}
        >
          {step.text}
        </Typography>

        <Box sx={{ display: 'flex', gap: 0.5, mt: 2 }} aria-hidden="true">
          {steps.map((_, i) => (
            <Box
              key={i}
              sx={{
                flex: 1,
                height: 3,
                borderRadius: 999,
                bgcolor: i <= index ? '#e5e5e5' : 'rgba(255, 255, 255, 0.14)',
                transition: 'background-color 160ms ease',
              }}
            />
          ))}
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1.5 }}>
          <Button
            size="small"
            onClick={onClose}
            sx={{
              mr: 'auto',
              minWidth: 0,
              px: 0.75,
              py: 0.4,
              fontSize: 11.5,
              textTransform: 'none',
              color: 'rgba(255, 255, 255, 0.5)',
              '&:hover': { color: 'rgba(255, 255, 255, 0.8)', bgcolor: 'transparent' },
            }}
          >
            Skip tour
          </Button>
          {index > 0 && (
            <Button
              size="small"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              startIcon={<ArrowBackRoundedIcon sx={{ fontSize: 15 }} />}
              sx={{
                minWidth: 0,
                px: 1.25,
                py: 0.55,
                fontSize: 12,
                textTransform: 'none',
                color: 'rgba(255, 255, 255, 0.75)',
                '&:hover': { color: '#ffffff', bgcolor: 'rgba(255, 255, 255, 0.07)' },
                '& .MuiButton-startIcon': { mr: 0.4, ml: 0 },
              }}
            >
              Back
            </Button>
          )}
          <Button
            size="small"
            variant="contained"
            disableElevation
            onClick={goNext}
            endIcon={
              isLast
                ? <CheckRoundedIcon sx={{ fontSize: 15 }} />
                : <ArrowForwardRoundedIcon sx={{ fontSize: 15 }} />
            }
            sx={{
              minWidth: 0,
              px: 1.9,
              py: 0.65,
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              textTransform: 'none',
              bgcolor: '#f5f5f5',
              color: '#111111',
              boxShadow: 'none',
              '&:hover': { bgcolor: '#d4d4d4', boxShadow: 'none' },
              '& .MuiButton-endIcon': { mr: -0.5, ml: 0.5 },
            }}
          >
            {isLast ? 'Finish' : 'Next'}
          </Button>
        </Box>
      </Box>
    </>
  )
}

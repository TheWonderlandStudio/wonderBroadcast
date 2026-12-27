import { useEffect, useRef } from 'react'
import Box from '@mui/material/Box'

/**
 * Interactive flat constellation particle mesh orbiting around the preview frame.
 * Crisp circular nodes drift smoothly and connect with hairline links when nearby,
 * subtly linking toward the mouse cursor on hover. Zero glows, zero gradients.
 */
export default function MovingParticleFrame({ children, burstSignal = 0, onClick }) {
  const wrapperRef = useRef(null)
  const canvasRef = useRef(null)
  const pointerRef = useRef({ x: -999, y: -999, active: false })
  const boostRef = useRef(0)
  const pad = 26

  useEffect(() => {
    if (burstSignal > 0) {
      boostRef.current = 1
    }
  }, [burstSignal])

  useEffect(() => {
    const wrapper = wrapperRef.current
    const canvas = canvasRef.current
    if (!wrapper || !canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    let w = 0
    let h = 0

    const resize = () => {
      const rect = wrapper.getBoundingClientRect()
      w = Math.max(1, Math.round(rect.width))
      h = Math.max(1, Math.round(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = (w + pad * 2) * dpr
      canvas.height = (h + pad * 2) * dpr
      canvas.style.width = `${w + pad * 2}px`
      canvas.style.height = `${h + pad * 2}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrapper)

    // Spawn nodes distributed cleanly around the outer perimeter band
    const count = 44
    const nodes = Array.from({ length: count }, (_, i) => {
      const side = i % 4
      const t = Math.random()
      const margin = 6 + Math.random() * 14
      let x = pad
      let y = pad
      if (side === 0) {
        x = pad + t * w
        y = pad - margin
      } else if (side === 1) {
        x = pad + w + margin
        y = pad + t * h
      } else if (side === 2) {
        x = pad + t * w
        y = pad + h + margin
      } else {
        x = pad - margin
        y = pad + t * h
      }
      return {
        x,
        y,
        vx: (Math.random() - 0.5) * 0.48,
        vy: (Math.random() - 0.5) * 0.48,
        r: Math.random() < 0.35 ? 2.2 : 1.5,
      }
    })

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const maxDist = 78
    let rafId = 0

    const draw = () => {
      ctx.clearRect(0, 0, w + pad * 2, h + pad * 2)

      // Draw crisp hairline links between nearby nodes
      ctx.lineWidth = 1
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i]
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j]
          const dist = Math.hypot(a.x - b.x, a.y - b.y)
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * (0.34 + boostRef.current * 0.25)
            ctx.strokeStyle = `rgba(245, 245, 247, ${alpha.toFixed(3)})`
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }

        // Link nearby nodes toward the cursor on hover
        if (pointerRef.current.active) {
          const pdist = Math.hypot(a.x - pointerRef.current.x, a.y - pointerRef.current.y)
          if (pdist < 110) {
            const alpha = (1 - pdist / 110) * 0.55
            ctx.strokeStyle = `rgba(144, 202, 249, ${alpha.toFixed(3)})`
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(pointerRef.current.x, pointerRef.current.y)
            ctx.stroke()
          }
        }
      }

      // Draw crisp flat circular nodes
      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i]
        ctx.fillStyle = `rgba(245, 245, 247, ${(0.55 + boostRef.current * 0.3).toFixed(3)})`
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const tick = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(tick)
        return
      }

      const speedMult = 1 + boostRef.current * 2.4
      boostRef.current *= 0.93
      if (boostRef.current < 0.01) boostRef.current = 0

      // Update positions and keep nodes drifting cleanly in the perimeter band
      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i]
        n.x += n.vx * speedMult
        n.y += n.vy * speedMult

        // Bounce gently inside outer canvas bounds
        if (n.x < 4 || n.x > w + pad * 2 - 4) n.vx *= -1
        if (n.y < 4 || n.y > h + pad * 2 - 4) n.vy *= -1

        // Keep nodes out of the deep center so they frame the card crisply
        const inX = n.x > pad + 6 && n.x < pad + w - 6
        const inY = n.y > pad + 6 && n.y < pad + h - 6
        if (inX && inY) {
          const dl = n.x - (pad + 6)
          const dr = pad + w - 6 - n.x
          const dt = n.y - (pad + 6)
          const db = pad + h - 6 - n.y
          const m = Math.min(dl, dr, dt, db)
          if (m === dl) {
            n.x = pad + 4
            n.vx = -Math.abs(n.vx)
          } else if (m === dr) {
            n.x = pad + w - 4
            n.vx = Math.abs(n.vx)
          } else if (m === dt) {
            n.y = pad + 4
            n.vy = -Math.abs(n.vy)
          } else {
            n.y = pad + h - 4
            n.vy = Math.abs(n.vy)
          }
        }
      }

      draw()
      rafId = requestAnimationFrame(tick)
    }

    if (reduceMotion) {
      draw()
    } else {
      rafId = requestAnimationFrame(tick)
    }
    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
    }
  }, [])

  return (
    <Box
      ref={wrapperRef}
      onMouseMove={(e) => {
        const rect = wrapperRef.current?.getBoundingClientRect()
        if (!rect) return
        pointerRef.current = {
          x: e.clientX - rect.left + pad,
          y: e.clientY - rect.top + pad,
          active: true,
        }
      }}
      onMouseLeave={() => {
        pointerRef.current.active = false
      }}
      onClick={onClick}
      sx={{
        position: 'relative',
        width: '100%',
        borderRadius: 2,
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: -pad,
          left: -pad,
          pointerEvents: 'none',
          zIndex: 3,
        }}
      />
      <Box
        sx={{
          position: 'relative',
          zIndex: 2,
          borderRadius: 2,
          overflow: 'hidden',
          bgcolor: '#121216',
          border: '1px solid rgba(255,255,255,0.16)',
        }}
      >
        {children}
      </Box>
    </Box>
  )
}

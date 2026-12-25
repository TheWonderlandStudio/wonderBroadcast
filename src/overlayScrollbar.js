const THUMB_SIZE = 6
const THUMB_REST = 'rgba(255, 255, 255, 0.28)'
const THUMB_DRAG = 'rgba(255, 255, 255, 0.45)'

let thumb = null
let activeEl = null
let hideAt = 0
let drag = null
let rafId = 0

function getScrollable(node) {
  let el = node instanceof Element ? node : null
  while (el && el !== document.body && el !== document.documentElement) {
    const overflowY = getComputedStyle(el).overflowY
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      el.scrollHeight > el.clientHeight + 1
    ) {
      return el
    }
    el = el.parentElement
  }
  return null
}

function startLoop() {
  if (rafId) return
  rafId = requestAnimationFrame(tick)
}

function hideThumb() {
  if (!thumb) return
  thumb.style.opacity = '0'
  thumb.style.pointerEvents = 'none'
  activeEl = null
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function positionThumb() {
  if (!activeEl || !activeEl.isConnected) return false
  const rect = activeEl.getBoundingClientRect()
  const trackH = rect.height - 8
  const maxScroll = activeEl.scrollHeight - activeEl.clientHeight
  if (trackH <= 0 || maxScroll <= 0 || rect.width <= 0) return false

  const thumbH = Math.max(
    24,
    Math.min(trackH, (activeEl.clientHeight / activeEl.scrollHeight) * trackH),
  )
  const top = rect.top + 4 + (activeEl.scrollTop / maxScroll) * (trackH - thumbH)
  const left = rect.right - THUMB_SIZE - 4

  thumb.style.height = `${thumbH}px`
  thumb.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`
  return true
}

function tick() {
  rafId = 0
  if (!activeEl || !activeEl.isConnected) {
    hideThumb()
    return
  }
  if (!drag && !activeEl.matches(':hover') && performance.now() > hideAt) {
    hideThumb()
    return
  }
  if (!positionThumb()) {
    hideThumb()
    return
  }
  thumb.style.opacity = '1'
  thumb.style.pointerEvents = 'auto'
  rafId = requestAnimationFrame(tick)
}

export function initOverlayScrollbar() {
  if (typeof document === 'undefined' || thumb) return

  thumb = document.createElement('div')
  thumb.setAttribute('aria-hidden', 'true')
  Object.assign(thumb.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: `${THUMB_SIZE}px`,
    height: '0px',
    borderRadius: '999px',
    background: THUMB_REST,
    opacity: '0',
    pointerEvents: 'none',
    zIndex: '2000',
    transition: 'opacity 180ms ease, background 120ms ease',
    willChange: 'transform',
  })
  document.body.appendChild(thumb)

  thumb.addEventListener('pointerdown', (e) => {
    if (!activeEl) return
    e.preventDefault()
    const rect = activeEl.getBoundingClientRect()
    drag = {
      startY: e.clientY,
      startScroll: activeEl.scrollTop,
      maxScroll: activeEl.scrollHeight - activeEl.clientHeight,
      trackH: rect.height - 8,
      thumbH: thumb.getBoundingClientRect().height,
    }
    thumb.setPointerCapture(e.pointerId)
    thumb.style.background = THUMB_DRAG
    hideAt = Infinity
    startLoop()
  })

  thumb.addEventListener('pointermove', (e) => {
    if (!drag || !activeEl) return
    const range = Math.max(1, drag.trackH - drag.thumbH)
    const delta = ((e.clientY - drag.startY) / range) * drag.maxScroll
    activeEl.scrollTop = drag.startScroll + delta
  })

  const endDrag = (e) => {
    if (!drag) return
    drag = null
    thumb.style.background = THUMB_REST
    hideAt = performance.now() + 900
    try {
      thumb.releasePointerCapture(e.pointerId)
    } catch (err) {
      // pointer capture may already be released
    }
    startLoop()
  }
  thumb.addEventListener('pointerup', endDrag)
  thumb.addEventListener('pointercancel', endDrag)

  document.addEventListener(
    'mousemove',
    (e) => {
      if (drag) return
      const el = getScrollable(e.target)
      if (el) {
        activeEl = el
        startLoop()
      }
    },
    { passive: true },
  )

  document.addEventListener(
    'scroll',
    (e) => {
      const target = e.target
      if (!(target instanceof Element)) return
      if (target === document.documentElement || target === document.body) return
      const overflowY = getComputedStyle(target).overflowY
      if (
        (overflowY === 'auto' || overflowY === 'scroll') &&
        target.scrollHeight > target.clientHeight + 1
      ) {
        activeEl = target
        hideAt = performance.now() + 1200
        startLoop()
      }
    },
    true,
  )

  window.addEventListener('resize', () => {
    if (activeEl) startLoop()
  })
}

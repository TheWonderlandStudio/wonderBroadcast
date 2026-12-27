import { useEffect, useRef } from 'react'
import Box from '@mui/material/Box'

// Transition shader from https://github.com/gl-transitions/gl-transitions
// File: transitions/RandomSquares.glsl
// Author: gre
// License: MIT
const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = (a_position + 1.0) * 0.5;
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `
precision mediump float;
uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float progress;
uniform ivec2 size;
uniform float smoothness;
varying vec2 v_uv;

vec4 getFromColor(vec2 uv) {
  return texture2D(u_from, uv);
}

vec4 getToColor(vec2 uv) {
  return texture2D(u_to, uv);
}

float rand(vec2 co) {
  return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

vec4 transition(vec2 p) {
  float r = rand(floor(vec2(size) * p));
  float m = 1.0 - smoothstep(-smoothness, 0.0, r - (progress * (1.0 + smoothness)));
  return mix(getFromColor(p), getToColor(p), m);
}

void main() {
  gl_FragColor = transition(v_uv);
}
`

function compileShader(gl, type, source) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function createTexture(gl, source) {
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  return tex
}

/**
 * WebGL transition frame powered by RandomSquares.glsl from gl-transitions/gl-transitions.
 * Plays a crisp square-particle dissolve whenever `activeId` or `replaySignal` changes.
 */
export default function GlTransitionFrame({
  activeId,
  canvasMap,
  version,
  replaySignal = 0,
  width = 1280,
  height = 720,
  onClick,
  children,
}) {
  const canvasRef = useRef(null)
  const glStateRef = useRef(null)
  const prevIdRef = useRef(activeId)
  const animRef = useRef(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const gl = canvas.getContext('webgl', { alpha: false, antialias: true })
    if (!gl) return undefined

    const onContextLost = (e) => {
      e.preventDefault()
      cancelAnimationFrame(animRef.current)
    }
    canvas.addEventListener('webglcontextlost', onContextLost)

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs)
      if (fs) gl.deleteShader(fs)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      return undefined
    }

    const program = gl.createProgram()
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      return undefined
    }

    gl.useProgram(program)

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    )

    const posLoc = gl.getAttribLocation(program, 'a_position')
    gl.enableVertexAttribArray(posLoc)
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

    const fromLoc = gl.getUniformLocation(program, 'u_from')
    const toLoc = gl.getUniformLocation(program, 'u_to')
    const progressLoc = gl.getUniformLocation(program, 'progress')
    const sizeLoc = gl.getUniformLocation(program, 'size')
    const smoothnessLoc = gl.getUniformLocation(program, 'smoothness')

    gl.uniform1i(fromLoc, 0)
    gl.uniform1i(toLoc, 1)
    gl.uniform2i(sizeLoc, 18, 10)
    gl.uniform1f(smoothnessLoc, 0.35)

    glStateRef.current = {
      gl,
      program,
      progressLoc,
      textures: {},
    }

    return () => {
      cancelAnimationFrame(animRef.current)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      Object.values(glStateRef.current?.textures || {}).forEach((tex) => gl.deleteTexture(tex))
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      glStateRef.current = null
    }
  }, [])

  useEffect(() => {
    const state = glStateRef.current
    if (!state || !canvasMap) return
    const { gl, progressLoc, textures } = state

    Object.entries(canvasMap).forEach(([key, source]) => {
      if (!source) return
      if (textures[key]) gl.deleteTexture(textures[key])
      textures[key] = createTexture(gl, source)
    })

    const activeTex = textures[activeId]
    if (!activeTex) return

    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, activeTex)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, activeTex)
    gl.uniform1f(progressLoc, 1.0)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }, [canvasMap, version, activeId])

  useEffect(() => {
    const state = glStateRef.current
    if (!state) return undefined
    const { gl, progressLoc, textures } = state

    const fromId = prevIdRef.current
    const fromTex = textures[fromId] || textures[activeId]
    const toTex = textures[activeId]
    prevIdRef.current = activeId

    if (!toTex) return undefined

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const shouldReplay = !reduceMotion && (fromId !== activeId || replaySignal > 0)
    if (!shouldReplay) {
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, toTex)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, toTex)
      gl.uniform1f(progressLoc, 1.0)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
      return undefined
    }

    cancelAnimationFrame(animRef.current)
    const duration = 680
    const start = performance.now()

    const step = (now) => {
      const elapsed = now - start
      const t = Math.min(1, elapsed / duration)
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, fromTex)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, toTex)
      gl.uniform1f(progressLoc, t)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
      if (t < 1) {
        animRef.current = requestAnimationFrame(step)
      }
    }

    animRef.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(animRef.current)
  }, [activeId, replaySignal])

  return (
    <Box
      onClick={onClick}
      role="button"
      tabIndex={0}
      aria-label="Click to replay GLSL square transition"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick?.()
        }
      }}
      sx={{
        position: 'relative',
        width: '100%',
        aspectRatio: `${width} / ${height}`,
        borderRadius: 2,
        overflow: 'hidden',
        bgcolor: '#121216',
        border: '1px solid rgba(255,255,255,0.14)',
        cursor: 'pointer',
      }}
    >
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
      {children}
    </Box>
  )
}

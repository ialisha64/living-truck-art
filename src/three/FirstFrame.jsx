import { useFrame } from '@react-three/fiber'
import { isHeld } from './shaderWarmup'
import { useEffect, useRef } from 'react'

/**
 * Reports once that the scene has drawn its first frame, i.e. WebGL is set up,
 * the shaders are compiled and the artwork is on screen. useFrame runs just
 * before that frame is rendered, so the report waits for the next tick.
 */
export default function FirstFrame({ onReady }) {
  const done = useRef(false)
  useFrame(({ gl }) => {
    if (done.current || isHeld(gl)) return // shaders still being prepared: nothing drawn yet
    done.current = true
    requestAnimationFrame(() => onReady?.())
  })
  return null
}

/** For scenes that render a non-WebGL fallback instead: there is nothing to wait for. */
export function ReadyNow({ onReady }) {
  useEffect(() => onReady?.(), [onReady])
  return null
}

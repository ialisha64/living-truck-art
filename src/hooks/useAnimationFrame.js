import { useEffect, useRef } from 'react'

/**
 * Run `callback(time, dt)` every animation frame while `active` is true.
 * The latest callback is always used, without restarting the loop — so
 * per-frame visuals never need React state updates.
 */
export function useAnimationFrame(callback, active = true) {
  const cb = useRef(callback)
  useEffect(() => {
    cb.current = callback
  })
  useEffect(() => {
    if (!active) return
    let raf
    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
      last = now
      cb.current(now, dt)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [active])
}

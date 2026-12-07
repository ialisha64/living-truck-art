import { useEffect, useState } from 'react'

/**
 * True while a 3D stage's canvas is preparing shaders for new artwork (it keeps
 * showing the previous image meanwhile). The canvas announces this with a
 * bubbling 'lta-preparing' event, so any ancestor element can listen.
 */
export function useStagePreparing(ref) {
  const [preparing, setPreparing] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const on = (e) => setPreparing(!!e.detail)
    el.addEventListener('lta-preparing', on)
    return () => el.removeEventListener('lta-preparing', on)
  }, [ref])
  return preparing
}

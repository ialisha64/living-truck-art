import { useCallback, useEffect, useState } from 'react'

/**
 * Fullscreen for an element using the Fullscreen API, with a CSS fallback
 * ("pseudo" fullscreen) for browsers such as iOS Safari that lack it.
 */
export function useFullscreen(ref) {
  const [native, setNative] = useState(false)
  const [pseudo, setPseudo] = useState(false)

  useEffect(() => {
    const onChange = () => setNative(document.fullscreenElement === ref.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [ref])

  useEffect(() => {
    if (!pseudo) return
    const onKey = (e) => e.key === 'Escape' && setPseudo(false)
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [pseudo])

  const toggle = useCallback(async () => {
    const el = ref.current
    if (!el) return
    if (document.fullscreenElement) return document.exitFullscreen()
    if (pseudo) return setPseudo(false)
    if (el.requestFullscreen) {
      try {
        await el.requestFullscreen()
        return
      } catch {
        /* fall through to CSS fallback */
      }
    }
    setPseudo(true)
  }, [ref, pseudo])

  return { isFullscreen: native || pseudo, isPseudo: pseudo, toggle }
}

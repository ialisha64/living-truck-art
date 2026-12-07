import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { FlowerMark } from './Ornaments'

/**
 * Covers a 3D stage until its scene has drawn the first frame, then fades out.
 * It lives inside the stage's error boundary, so a real rendering error replaces
 * it with the fallback instead of leaving a spinner up forever. If the first
 * frame is very slow, it says so rather than spinning silently.
 */
export default function StageLoader({ ready, label = 'Painting the bloom…' }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (ready) return
    const t = setTimeout(() => setSlow(true), 20000)
    return () => clearTimeout(t)
  }, [ready])

  return (
    <AnimatePresence>
      {!ready && (
        <motion.div
          key="stage-loader"
          role="status"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="pointer-events-none absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_50%,rgba(29,18,52,0.9)_0%,rgba(7,6,15,0.96)_70%)]"
        >
          <div className="flex flex-col items-center gap-4 px-6 text-center">
            <div className="relative grid place-items-center">
              <span className="absolute h-24 w-24 rounded-full bg-[radial-gradient(circle,rgba(255,46,136,0.35),transparent_70%)] blur-md" aria-hidden="true" />
              <FlowerMark size={56} spin />
            </div>
            <span className="font-title text-xs tracking-[0.3em] text-ivory/70 uppercase">{label}</span>
            {slow && (
              <span className="max-w-xs font-serif text-sm leading-relaxed text-ivory/60">
                This device is taking longer than usual to prepare the 3D artwork.
              </span>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

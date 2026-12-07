import { AnimatePresence, motion } from 'framer-motion'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import { useArt } from '../../context/ArtContext'

const ICON = { success: CircleCheck, error: CircleAlert, info: Info }
const TONE = {
  success: 'border-emerald/40 text-emerald',
  error: 'border-rose/40 text-rose',
  info: 'border-turquoise/40 text-turquoise',
}

/** Small notifications at the bottom of the screen (polite live region). */
export default function Toaster() {
  const { toasts, dismissToast } = useArt()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[300] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const Icon = ICON[t.type] ?? Info
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className={`glass pointer-events-auto flex max-w-md items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm ${TONE[t.type] ?? TONE.info}`}
            >
              <Icon size={16} className="mt-0.5 shrink-0" />
              <span className="flex-1 text-ivory/90">{t.text}</span>
              <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss notification" className="cursor-pointer text-ivory/50 hover:text-ivory">
                <X size={14} />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

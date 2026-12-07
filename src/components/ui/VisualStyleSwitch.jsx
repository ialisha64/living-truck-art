import { motion } from 'framer-motion'
import { Crown, Flower2, Zap } from 'lucide-react'
import { useId } from 'react'
import { useArt } from '../../context/ArtContext'

const STYLES = [
  { id: 'traditional', label: 'Traditional', icon: Flower2, hint: 'Saturated enamel & gold', bg: 'linear-gradient(135deg,#ff2e88,#ffd31a,#18d6c8)' },
  { id: 'neon', label: 'Neon Heritage', icon: Zap, hint: 'Glowing luminous borders', bg: 'linear-gradient(135deg,#00f0ff,#ff1fbf,#7b2bff)' },
  { id: 'royal', label: 'Royal Gold', icon: Crown, hint: 'Gold, emerald & royal blue', bg: 'linear-gradient(135deg,#ffc94a,#0e6b45,#1a2f9e)' },
]

/**
 * Visual mode selector. Switching updates the shared shader uniforms, the
 * lighting, the atmosphere and the bloom of every 3D scene.
 *  compact — icon-only pills (for the artwork control dock)
 */
export default function VisualStyleSwitch({ compact = false, className = '' }) {
  const { visualStyle, setVisualStyle } = useArt()
  const pillId = useId()
  return (
    <div className={`flex items-center gap-1 rounded-full ${compact ? '' : 'border border-white/10 bg-night/50 p-1 backdrop-blur-md'} ${className}`} role="radiogroup" aria-label="Visual mode">
      {STYLES.map((s) => {
        const on = visualStyle === s.id
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${s.label} visual mode`}
            title={`${s.label} — ${s.hint}`}
            onClick={() => setVisualStyle(s.id)}
            className={`relative flex cursor-pointer items-center gap-1.5 rounded-full text-[11px] font-semibold tracking-wide transition-colors ${
              compact ? 'h-9 w-9 justify-center' : 'px-3 py-1.5'
            } ${on ? 'text-night' : 'text-ivory/75 hover:text-ivory'}`}
          >
            {on && (
              <motion.span
                layoutId={`vstyle-${pillId}`}
                className="absolute inset-0 rounded-full shadow-[0_0_18px_-4px_rgba(255,255,255,0.6)]"
                style={{ background: s.bg }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
            <s.icon size={14} className="relative" />
            {!compact && <span className="relative hidden sm:inline">{s.label}</span>}
          </button>
        )
      })}
    </div>
  )
}

import { motion } from 'framer-motion'
import { FAMILY_LIST } from '../../generator'
import MotifArt from '../ui/MotifArt'

/** Six generative motif families, each with its hand-drawn emblem. */
export default function FamilyPicker({ value, onChange }) {
  const active = FAMILY_LIST.find((f) => f.id === value)
  return (
    <div>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Motif family">
        {FAMILY_LIST.map((f) => {
          const on = f.id === value
          return (
            <motion.button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${f.name} — ${f.tagline}`}
              onClick={() => onChange(f.id)}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.96 }}
              className={`group relative flex cursor-pointer flex-col items-center rounded-2xl border px-2 pt-2 pb-2.5 transition-colors ${
                on ? 'border-marigold/60 bg-marigold/10 shadow-[0_0_24px_-8px_rgba(255,211,26,0.8)]' : 'border-white/10 bg-white/[0.03] hover:border-white/25'
              }`}
            >
              <MotifArt id={f.motif} className="h-14 w-14 transition-transform duration-500 group-hover:rotate-12 sm:h-16 sm:w-16" />
              <span className={`mt-1 font-display text-sm font-bold ${on ? 'text-marigold' : 'text-ivory'}`}>{f.name}</span>
              <span className="text-[10px] tracking-[0.18em] text-ivory/50 uppercase">{f.tagline}</span>
            </motion.button>
          )
        })}
      </div>
      {active && (
        <p className="mt-4 flex items-start gap-3 rounded-2xl bg-white/[0.03] p-3 text-sm leading-relaxed text-ivory/70">
          <span lang="ur" dir="rtl" className="font-urdu text-xl leading-loose text-marigold">
            {active.urdu}
          </span>
          <span>{active.description}</span>
        </p>
      )}
    </div>
  )
}

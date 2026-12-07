import { Check, Hash } from 'lucide-react'
import { useState } from 'react'
import { PARAM_SPECS } from '../../generator'

const FORMAT = {
  density: (v) => `${Math.round(v * 100)}%`,
  randomness: (v) => `${Math.round(v * 100)}%`,
  scale: (v) => `${v.toFixed(2)}×`,
  rotation: (v) => `${Math.round(v)}°`,
  intensity: (v) => `${Math.round(v * 100)}%`,
}

const GROUPS = [
  { title: 'Structure', keys: ['complexity', 'petals', 'symmetry', 'density', 'feathers', 'randomness'] },
  { title: 'Presentation', keys: ['scale', 'rotation', 'intensity'] },
]

export function SliderRow({ id, spec, value, onChange }) {
  const pct = ((value - spec.min) / (spec.max - spec.min)) * 100
  return (
    <label className="block" htmlFor={`param-${id}`}>
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-ivory/85">{spec.label}</span>
        <span className="font-mono text-[11px] text-marigold tabular-nums">{FORMAT[id] ? FORMAT[id](value) : value}</span>
      </span>
      <input
        id={`param-${id}`}
        type="range"
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={value}
        onChange={(e) => onChange(id, Number(e.target.value))}
        className="lta-range lta-range-volume mt-1 w-full"
        style={{ '--fill': `${pct}%` }}
        aria-describedby={`param-${id}-hint`}
      />
      <span id={`param-${id}-hint`} className="block text-[10px] text-ivory/55">
        {spec.hint}
      </span>
    </label>
  )
}

/** Generation parameters + the reproducible seed. */
export default function ParamControls({ design, onParam, onSeed }) {
  const [seedDraft, setSeedDraft] = useState(null)
  const seedValue = seedDraft ?? design.seed
  const applySeed = () => {
    if (seedDraft != null) onSeed(seedDraft)
    setSeedDraft(null)
  }
  return (
    <div className="space-y-5">
      {GROUPS.map((g) => (
        <fieldset key={g.title}>
          <legend className="mb-2 text-[10px] tracking-[0.3em] text-turquoise uppercase">{g.title}</legend>
          <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
            {g.keys.map((k) => (
              <SliderRow key={k} id={k} spec={PARAM_SPECS[k]} value={design.params[k]} onChange={onParam} />
            ))}
          </div>
        </fieldset>
      ))}
      <div>
        <p className="mb-2 text-[10px] tracking-[0.3em] text-turquoise uppercase">Seed</p>
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-night/40 py-1 pr-1 pl-3">
          <Hash size={14} className="shrink-0 text-ivory/55" />
          <input
            value={seedValue}
            onChange={(e) => setSeedDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && applySeed()}
            onBlur={applySeed}
            maxLength={64}
            spellCheck={false}
            aria-label="Seed"
            className="min-w-0 flex-1 bg-transparent font-mono text-sm text-ivory outline-none"
          />
          <button
            type="button"
            onClick={applySeed}
            disabled={seedDraft == null}
            aria-label="Apply seed"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-marigold transition hover:bg-white/10 disabled:cursor-default disabled:opacity-30"
          >
            <Check size={15} />
          </button>
        </div>
        <p className="mt-1 text-[10px] text-ivory/55">The same seed and settings always recreate the same artwork.</p>
      </div>
    </div>
  )
}

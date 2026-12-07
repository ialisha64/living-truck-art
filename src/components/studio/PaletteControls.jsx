import { COLOR_ROLES, PALETTES } from '../../generator'

/** Eight truck-art palettes plus per-role colour customisation. */
export default function PaletteControls({ design, onPalette, onColor }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-[10px] tracking-[0.3em] text-turquoise uppercase">Palettes</p>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Colour palette">
          {PALETTES.map((p) => {
            const on = design.palette === p.id
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onPalette(p.id)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3 py-2 text-left transition ${
                  on ? 'border-marigold/60 bg-marigold/10' : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                }`}
              >
                <span className={`text-xs font-semibold ${on ? 'text-marigold' : 'text-ivory/85'}`}>{p.name}</span>
                <span className="flex -space-x-1" aria-hidden="true">
                  {COLOR_ROLES.slice(0, 6).map((r) => (
                    <span key={r.id} className="h-4 w-4 rounded-full ring-2 ring-night" style={{ background: p.colors[r.id] }} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <p className="mb-2 flex items-center justify-between text-[10px] tracking-[0.3em] text-turquoise uppercase">
          Customise colours
          {design.palette === 'custom' && <span className="tracking-normal text-marigold normal-case">Custom palette</span>}
        </p>
        <div className="grid grid-cols-4 gap-2">
          {COLOR_ROLES.map((r) => (
            <label key={r.id} className="group flex cursor-pointer flex-col items-center gap-1">
              <span
                className="relative h-10 w-10 overflow-hidden rounded-full ring-2 ring-white/15 transition group-hover:scale-110 group-hover:ring-marigold/60"
                style={{ background: design.colors[r.id], boxShadow: `0 0 18px -6px ${design.colors[r.id]}` }}
              >
                <input
                  type="color"
                  value={design.colors[r.id]}
                  onChange={(e) => onColor(r.id, e.target.value)}
                  aria-label={`${r.label} colour`}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </span>
              <span className="text-[10px] text-ivory/60">{r.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  )
}

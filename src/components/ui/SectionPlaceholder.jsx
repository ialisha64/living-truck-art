import { FlowerMark } from './Ornaments'

/** Keeps a lazily loaded section's anchor & space in place while its code loads. */
export default function SectionPlaceholder({ id, label }) {
  return (
    <section id={id} className="section-pad grid min-h-[70vh] place-items-center" aria-busy="true" aria-label={`${label} loading`}>
      <div className="flex flex-col items-center gap-3 text-ivory/50">
        <FlowerMark size={44} spin />
        <span className="font-title text-xs tracking-[0.3em] uppercase">Preparing {label}…</span>
      </div>
    </section>
  )
}

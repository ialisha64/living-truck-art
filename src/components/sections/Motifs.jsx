import { motion } from 'framer-motion'
import { Eye, WandSparkles } from 'lucide-react'
import { useArt } from '../../context/ArtContext'
import { MOTIFS } from '../../data/motifs'
import { PRESET_TO_FAMILY } from '../../generator'
import GlassButton from '../ui/GlassButton'
import MotifArt from '../ui/MotifArt'
import SectionHeading from '../ui/SectionHeading'

function MotifCard({ motif, index, onView, onRemix, isActive }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 50 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.8, delay: (index % 3) * 0.12, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -8 }}
      className="group glass relative flex flex-col overflow-hidden rounded-[1.75rem] p-6 sm:p-7"
      style={{ '--accent': motif.accent }}
    >
      {/* accent glow on hover */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full opacity-25 blur-3xl transition-opacity duration-500 group-hover:opacity-60"
        style={{ background: motif.accent }}
      />
      <div className="pointer-events-none absolute inset-0 rounded-[1.75rem] border border-transparent transition-colors duration-500 group-hover:border-[color:var(--accent)]/50" />

      <div className="relative mx-auto aspect-square w-full max-w-[220px]">
        <div className="absolute inset-3 rounded-full border border-dashed border-white/15 transition-transform duration-[2s] group-hover:rotate-90" />
        <MotifArt
          id={motif.id}
          className="relative h-full w-full drop-shadow-[0_0_18px_rgba(255,255,255,0.12)] transition-transform duration-700 ease-out group-hover:scale-105 group-hover:rotate-6"
        />
      </div>

      <div className="relative mt-6 flex items-baseline justify-between gap-3">
        <h3 className="font-display text-2xl font-bold text-ivory">{motif.title}</h3>
        <span lang="ur" dir="rtl" className="font-urdu text-xl leading-loose" style={{ color: motif.accent }}>
          {motif.urdu}
        </span>
      </div>
      <p className="relative font-title text-xs tracking-[0.25em] uppercase" style={{ color: motif.accent }}>
        {motif.tagline}
      </p>
      <p className="relative mt-3 flex-1 text-sm leading-relaxed text-ivory/70">{motif.description}</p>

      <div className="relative mt-6 flex flex-wrap gap-2">
        <GlassButton
          size="sm"
          variant="glass"
          active={isActive}
          className="relative"
          onClick={() => onView(motif)}
          aria-label={`View the ${motif.title} motif as a living 3D bloom`}
        >
          <Eye size={15} /> {isActive ? 'Blooming in 3D' : 'View in 3D'}
        </GlassButton>
        <GlassButton size="sm" variant="ghost" onClick={() => onRemix(motif)} aria-label={`Remix the ${motif.title} motif in the Pattern Studio`}>
          <WandSparkles size={15} /> Remix in Studio
        </GlassButton>
      </div>
    </motion.article>
  )
}

export default function Motifs() {
  const { presetId, setPresetId, triggerPulse, openInStudio, liveDesign } = useArt()

  const onView = (motif) => {
    setPresetId(motif.preset)
    document.getElementById('experience')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setTimeout(triggerPulse, 900)
  }

  return (
    <section id="motifs" className="section-pad relative">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_30%,rgba(255,138,31,0.08),transparent_50%),radial-gradient(ellipse_at_80%_70%,rgba(31,209,122,0.08),transparent_50%)]" />
      <SectionHeading kicker="Explore the Art" title="The Language of the Highway" urdu="سڑکوں کی زبان">
        Truck art is a moving gallery painted by master artisans in workshops across Pakistan. Each motif carries
        meaning — choose one to transform the living bloom.
      </SectionHeading>

      <div className="relative mx-auto mt-16 grid max-w-7xl 2xl:max-w-[90rem] gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {MOTIFS.map((m, i) => (
          <MotifCard
            key={m.id}
            motif={m}
            index={i}
            onView={onView}
            onRemix={(motif) => openInStudio(PRESET_TO_FAMILY[motif.preset])}
            isActive={!liveDesign && presetId === m.preset}
          />
        ))}
      </div>
    </section>
  )
}

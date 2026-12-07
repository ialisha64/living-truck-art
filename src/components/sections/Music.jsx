import { motion } from 'framer-motion'
import { useRef } from 'react'
import { useArt } from '../../context/ArtContext'
import { useInView } from '../../hooks/useInView'
import FloralSpectrum from '../music/FloralSpectrum'
import MusicConsole from '../music/MusicConsole'
import GlassButton from '../ui/GlassButton'
import SectionHeading from '../ui/SectionHeading'

const METERS = [
  { key: 'bass', label: 'Bass', hint: 'swells the bloom', color: '#ff2e88' },
  { key: 'mid', label: 'Mids', hint: 'lights the enamel', color: '#18d6c8' },
  { key: 'treble', label: 'Treble', hint: 'sparkles the beads', color: '#ffd31a' },
  { key: 'energy', label: 'Intensity', hint: 'drives the motion', color: '#2f5bff' },
]

const MODE_COPY = {
  dhol: 'Dhol mode — every drum hit punches the bloom outward, bursts sparks and sends rings radiating.',
  qawwali: 'Qawwali mode — the voice lights the enamel, waves flow through the petals and the peacock fan unfolds.',
}

export default function MusicSection() {
  const { engine, audio } = useArt()
  const ref = useRef()
  const inView = useInView(ref)
  const meters = useRef({})

  return (
    <section id="music" ref={ref} className="section-pad relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_50%,rgba(24,214,200,0.1),transparent_55%),radial-gradient(ellipse_at_15%_80%,rgba(255,46,136,0.08),transparent_50%)]" />
      <SectionHeading kicker="Music Visualization" title="Art That Listens" urdu="سُر اور رنگ">
        Truck art was always meant to move, down highways with chains chiming. Here it moves with sound. Upload your own
        Dhol or Qawwali recordings, play one of our generative pieces, or let the bloom listen through your microphone.
      </SectionHeading>

      <div className="relative mx-auto mt-16 grid max-w-7xl 2xl:max-w-[90rem] grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        >
          <MusicConsole />
          <p className="mt-3 px-2 text-xs text-ivory/55">
            Files and microphone audio are analysed locally in your browser and never uploaded or recorded.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center"
        >
          <div className="glass relative aspect-square w-full max-w-[520px] rounded-full">
            <div className="absolute inset-3 rounded-full border border-dashed border-marigold/25" />
            <div className="absolute inset-0 rounded-full shadow-[inset_0_0_80px_-20px_rgba(255,46,136,0.35)]" />
            <FloralSpectrum engine={engine} active={inView} metersRef={meters} />
            <span className="absolute bottom-[9%] left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-night/70 px-3 py-1 text-[10px] tracking-[0.3em] whitespace-nowrap text-ivory/70 uppercase">
              <span ref={(el) => (meters.current.beat = el)} className="h-1.5 w-1.5 rounded-full bg-rose shadow-[0_0_8px_#ff2e88]" style={{ opacity: 0.15 }} />
              {audio.mode === 'idle' || !audio.playing ? 'Waiting for sound' : audio.mode === 'mic' ? 'Listening' : 'Live spectrum'}
            </span>
          </div>

          {/* Band meters */}
          <div className="mt-6 grid w-full max-w-[520px] grid-cols-4 gap-2 sm:gap-3">
            {METERS.map((m) => (
              <div key={m.key} className="glass flex flex-col items-center rounded-2xl px-2 py-3">
                <div className="relative h-16 w-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    ref={(el) => (meters.current[m.key] = el)}
                    className="absolute inset-0 origin-bottom rounded-full"
                    style={{ background: `linear-gradient(to top, ${m.color}, #fff6)`, boxShadow: `0 0 12px ${m.color}`, transform: 'scaleY(0.03)' }}
                  />
                </div>
                <p className="mt-2 font-title text-[11px] font-bold tracking-wider text-ivory">{m.label}</p>
                <p className="hidden text-center text-[10px] leading-tight text-ivory/60 sm:block">{m.hint}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex min-h-[3rem] max-w-[520px] flex-col items-center gap-3 text-center">
            <p className="text-sm text-ivory/60">
              {audio.activeMode && audio.playing
                ? MODE_COPY[audio.activeMode]
                : 'Play something, then watch the living bloom respond in real time.'}
            </p>
            {audio.playing && (
              <GlassButton href="#experience" variant="primary" size="sm">
                Watch the bloom dance
              </GlassButton>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  )
}

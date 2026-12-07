import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, Layers, Library, Maximize2, Music, Palette, Pause, RotateCcw, Save, Shuffle, SlidersHorizontal, WandSparkles, X } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useArt } from '../../context/ArtContext'
import GpuLostOverlay from '../ui/GpuLostOverlay'
import SceneBoundary from '../ui/SceneBoundary'
import StageLoader from '../ui/StageLoader'
import { useStagePreparing } from '../../hooks/useStagePreparing'
import WebGLFallback from '../../three/WebGLFallback'
import { FAMILIES, generateBlueprint, resolveColors, structuralKey } from '../../generator'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { useDesignStudio } from '../../hooks/useDesignStudio'
import { useGpuStatus } from '../../hooks/useGpuStatus'
import { useInView } from '../../hooks/useInView'
import { usePageVisible } from '../../hooks/usePageVisible'
import { useIsMobile } from '../../hooks/useMediaQuery'
import { CornerFlourish } from '../ui/Ornaments'
import VisualStyleSwitch from '../ui/VisualStyleSwitch'
import SectionHeading from '../ui/SectionHeading'
import DesignLibrary from './DesignLibrary'
import FamilyPicker from './FamilyPicker'
import PaletteControls from './PaletteControls'
import ParamControls from './ParamControls'

const LivingArtScene = lazy(() => import('../../three/LivingArtScene'))

const TABS = [
  { id: 'motif', label: 'Motif', icon: Layers },
  { id: 'form', label: 'Form', icon: SlidersHorizontal },
  { id: 'colour', label: 'Colour', icon: Palette },
  { id: 'library', label: 'Library', icon: Library },
]

function ActionButton({ icon: Icon, label, onClick, primary, className = '' }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.95 }}
      className={`flex cursor-pointer items-center gap-2 rounded-full font-semibold tracking-wide transition-shadow ${
        primary
          ? 'bg-gradient-to-r from-rose via-saffron to-marigold px-5 py-3 text-sm text-night shadow-[0_0_34px_-6px_rgba(255,46,136,0.9)] hover:shadow-[0_0_44px_-4px_rgba(255,211,26,0.9)] sm:px-6'
          : 'glass px-3.5 py-2.5 text-xs text-ivory/85 hover:text-marigold sm:px-4'
      } ${className}`}
    >
      <Icon size={primary ? 18 : 15} />
      {label}
    </motion.button>
  )
}

export default function PatternStudio() {
  const { engine, audio, togglePlay, studioRequest, setLiveDesign, visualStyle } = useArt()
  const studio = useDesignStudio()
  const { design } = studio
  const isMobile = useIsMobile()
  const detail = isMobile ? 'low' : 'high'
  const [tab, setTab] = useState('motif')
  const [engaged, setEngaged] = useState(false)
  const [copied, setCopied] = useState(false)
  const stageRef = useRef()
  const apiRef = useRef()
  const inView = useInView(stageRef, '100px')
  const pageVisible = usePageVisible()
  const [gpuLost, onContextChange] = useGpuStatus()
  const [sceneReady, setSceneReady] = useState(false)
  const onReady = useCallback(() => setSceneReady(true), [])

  // Other sections (e.g. motif cards) can open the studio on a family.
  useEffect(() => {
    if (studioRequest?.design) studio.load(studioRequest.design)
    else if (studioRequest?.family) studio.setFamily(studioRequest.family)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studioRequest])

  // Geometry regenerates only when structural settings change (debounced while dragging).
  const structural = useDebouncedValue(design, 140)
  const sKey = structuralKey(structural, detail)
  // Feedback while a structural change is waiting to be rebuilt
  const preparing = useStagePreparing(stageRef)
  const generating = structuralKey(design, detail) !== sKey
  const busy = generating || (preparing && sceneReady)
  const blueprint = useMemo(
    () => generateBlueprint(structural, { detail }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sKey],
  )
  // Colours, scale and rotation update live without touching geometry.
  const colors = useMemo(() => resolveColors(design), [design])
  const transform = useMemo(() => ({ scale: design.params.scale, rotation: design.params.rotation }), [design.params.scale, design.params.rotation])
  const fam = FAMILIES[design.family]
  const getLevels = useMemo(() => () => engine.getLevels(), [engine])

  // Dev-only handle for automated testing in the browser console.
  useEffect(() => {
    if (import.meta.env.DEV) window.__ltaStudio = { design, blueprint, studio, scene: apiRef }
  })

  const copySeed = async () => {
    try {
      await navigator.clipboard.writeText(design.seed)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard unavailable */
    }
  }

  const showInArtwork = () => {
    setLiveDesign(design)
    document.getElementById('experience')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section id="studio" className="section-pad relative">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_40%,rgba(255,46,136,0.1),transparent_55%),radial-gradient(ellipse_at_80%_70%,rgba(47,91,255,0.1),transparent_55%)]" />
      <SectionHeading kicker="Pattern Studio" title="Generate Your Own Truck Art" urdu="اپنا نقش بنائیں">
        A generative engine that draws new ornaments with symmetry, polar curves and seeded randomness. Choose a motif
        family, shape it, colour it, and every design can be recreated from its seed.
      </SectionHeading>

      <div className="relative mx-auto mt-14 grid max-w-7xl 2xl:max-w-[90rem] grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {/* Preview */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        >
          <div
            ref={stageRef}
            data-testid="studio-stage"
            onPointerDown={() => setEngaged(true)}
            onPointerLeave={() => setEngaged(false)}
            className="relative h-[58svh] min-h-[420px] overflow-hidden rounded-[2rem] border border-white/10 bg-[radial-gradient(circle_at_50%_50%,#160f30_0%,#07060f_68%)] shadow-[0_0_80px_-25px_rgba(255,46,136,0.55)] lg:h-[74vh]"
          >
            <div className="absolute inset-0">
              <SceneBoundary fallback={<WebGLFallback />}>
<Suspense fallback={null}>
                <LivingArtScene
                  preset={colors}
                  blueprint={blueprint}
                  transform={transform}
                  getLevels={getLevels}
                  autoRotate={false}
                  zoomEnabled={engaged || isMobile}
                  active={inView && pageVisible}
                  onContextChange={onContextChange}
                  isMobile={isMobile}
                  apiRef={apiRef}
                  fitMargin={1.16}
                  look={visualStyle}
                  visible={pageVisible}
                  onReady={onReady}
                />
              </Suspense>
              <StageLoader ready={sceneReady} label="Preparing the studio…" />
</SceneBoundary>
              <GpuLostOverlay lost={gpuLost} />
            </div>
            <CornerFlourish className="pointer-events-none absolute top-3 left-3 h-12 w-12 opacity-70" />
            <CornerFlourish className="pointer-events-none absolute top-3 right-3 h-12 w-12 scale-x-[-1] opacity-70" color="#18d6c8" />

            {/* design title */}
            <div className="pointer-events-none absolute top-5 left-5 sm:top-7 sm:left-9">
              <AnimatePresence mode="wait">
                <motion.div
                  key={design.family}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="pl-9 sm:pl-10"
                >
                  <p className="text-[10px] tracking-[0.3em] text-turquoise uppercase">{fam.tagline} family</p>
                  <p className="font-display text-2xl font-bold text-ivory sm:text-3xl">
                    {fam.name}{' '}
                    <span lang="ur" dir="rtl" className="ml-1 inline-block font-urdu text-lg font-normal text-marigold sm:text-xl">
                      {fam.urdu}
                    </span>
                  </p>
                </motion.div>
              </AnimatePresence>
              <button
                type="button"
                onClick={copySeed}
                className="pointer-events-auto mt-2 ml-9 flex cursor-pointer items-center gap-1.5 rounded-full bg-night/60 px-3 py-1 font-mono text-[11px] text-ivory/75 backdrop-blur-sm transition hover:text-marigold sm:ml-10"
                aria-label={`Copy seed ${design.seed}`}
                title="Copy seed"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />} {design.seed}
              </button>
              <span
                className={`mt-2 ml-9 flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-marigold uppercase transition-opacity duration-300 sm:ml-10 ${
                  busy ? 'opacity-100' : 'opacity-0'
                }`}
                role="status"
                aria-live="polite"
              >
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-marigold" />
                {generating ? 'Generating pattern…' : busy ? 'Preparing pattern…' : ''}
              </span>
            </div>

            {/* top-right tools */}
            <div className="absolute top-4 right-4 flex items-center gap-2 sm:top-6 sm:right-7">
              <VisualStyleSwitch compact className="glass p-0.5" />
              <button
                type="button"
                onClick={togglePlay}
                aria-label={audio.playing ? 'Pause music' : 'Play music'}
                title={audio.playing ? 'Pause music' : 'Play music — the design reacts to sound'}
                className="glass grid h-10 w-10 cursor-pointer place-items-center rounded-full text-ivory/85 transition hover:text-marigold"
              >
                {audio.playing ? <Pause size={16} /> : <Music size={16} />}
              </button>
              <button
                type="button"
                onClick={showInArtwork}
                aria-label="Show this design in the Living Artwork"
                title="Show in the Living Artwork"
                className="glass grid h-10 w-10 cursor-pointer place-items-center rounded-full text-ivory/85 transition hover:text-marigold"
              >
                <Maximize2 size={16} />
              </button>
            </div>

            {/* actions */}
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-2 p-4 sm:gap-3 sm:p-6">
              <ActionButton icon={WandSparkles} label="GENERATE NEW ART" onClick={studio.generate} primary className="w-full justify-center sm:w-auto" />
              <ActionButton icon={Shuffle} label="Randomize" onClick={studio.randomize} />
              <ActionButton icon={RotateCcw} label="Reset" onClick={studio.reset} />
              <ActionButton
                icon={Save}
                label="Save"
                onClick={() => {
                  studio.save('')
                  setTab('library')
                }}
              />
            </div>
          </div>
        </motion.div>

        {/* Control panel */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.9, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="glass relative flex flex-col rounded-[2rem] p-4 sm:p-6 lg:max-h-[74vh]"
        >
          <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-marigold/60 to-transparent" />
          <div className="flex rounded-full border border-white/10 bg-night/40 p-1" role="tablist" aria-label="Studio controls">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`studio-panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 py-2 text-xs font-semibold transition-colors ${
                  tab === t.id ? 'text-night' : 'text-ivory/70 hover:text-ivory'
                }`}
              >
                {tab === t.id && (
                  <motion.span layoutId="studio-tab" className="absolute inset-0 rounded-full bg-marigold" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
                )}
                <t.icon size={14} className="relative" />
                <span className="relative">{t.label}</span>
              </button>
            ))}
          </div>

          <div id={`studio-panel-${tab}`} role="tabpanel" className="mt-5 min-h-0 flex-1 overflow-y-auto pr-1">
            <AnimatePresence mode="wait">
              <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
                {tab === 'motif' && <FamilyPicker value={design.family} onChange={studio.setFamily} />}
                {tab === 'form' && <ParamControls design={design} onParam={studio.setParam} onSeed={studio.setSeed} />}
                {tab === 'colour' && <PaletteControls design={design} onPalette={studio.setPalette} onColor={studio.setColor} />}
                {tab === 'library' && <DesignLibrary studio={studio} />}
              </motion.div>
            </AnimatePresence>
          </div>

          <AnimatePresence>
            {studio.message && (
              <motion.div
                role={studio.message.type === 'error' ? 'alert' : 'status'}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                  studio.message.type === 'error' ? 'border-rose/30 bg-rose/10 text-rose' : 'border-emerald/30 bg-emerald/10 text-emerald'
                }`}
              >
                <span className="flex-1">{studio.message.text}</span>
                <button type="button" onClick={studio.dismiss} aria-label="Dismiss" className="cursor-pointer opacity-70 hover:opacity-100">
                  <X size={14} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  )
}

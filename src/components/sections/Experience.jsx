import { AnimatePresence, motion } from 'framer-motion'
import {
  Hand,
  Maximize2,
  Minimize2,
  Music,
  Orbit,
  Pause,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useArt } from '../../context/ArtContext'
import GpuLostOverlay from '../ui/GpuLostOverlay'
import SceneBoundary from '../ui/SceneBoundary'
import StageLoader from '../ui/StageLoader'
import PreparingChip from '../ui/PreparingChip'
import { useStagePreparing } from '../../hooks/useStagePreparing'
import WebGLFallback from '../../three/WebGLFallback'
import { PRESET_LIST } from '../../data/presets'
import { useFullscreen } from '../../hooks/useFullscreen'
import { useGpuStatus } from '../../hooks/useGpuStatus'
import { useInView } from '../../hooks/useInView'
import { usePageVisible } from '../../hooks/usePageVisible'
import { useIsMobile } from '../../hooks/useMediaQuery'
import { useShowcaseArtwork } from '../../hooks/useShowcaseArtwork'
import GlassButton from '../ui/GlassButton'
import { CornerFlourish } from '../ui/Ornaments'
import VisualStyleSwitch from '../ui/VisualStyleSwitch'
import SectionHeading from '../ui/SectionHeading'

const LivingArtScene = lazy(() => import('../../three/LivingArtScene'))

function Divider() {
  return <span className="mx-1 hidden h-6 w-px bg-white/15 sm:block" aria-hidden="true" />
}

export default function Experience() {
  const { presetId, setPresetId, liveDesign, setLiveDesign, openInStudio, visualStyle, reducedMotion, engine, pulse, triggerPulse, audio, togglePlay, stopAudio } =
    useArt()
  const stageRef = useRef()
  const apiRef = useRef()
  const inView = useInView(stageRef, '100px')
  const isMobile = useIsMobile()
  const { isFullscreen, isPseudo, toggle } = useFullscreen(stageRef)

  // A design sent from the Pattern Studio replaces the classic preset here.
  const detail = isMobile ? 'low' : 'high'
  const { preset, blueprint, transform } = useShowcaseArtwork(detail)
  const pageVisible = usePageVisible()
  const [gpuLost, onContextChange] = useGpuStatus()
  const [sceneReady, setSceneReady] = useState(false)
  const onReady = useCallback(() => setSceneReady(true), [])
  const preparing = useStagePreparing(stageRef)
  const [autoRotate, setAutoRotate] = useState(!reducedMotion)
  const [engaged, setEngaged] = useState(false)

  // Wheel-zoom only after the visitor engages the canvas so page scrolling isn't hijacked.
  // Touch devices always allow pinch-zoom.
  const zoomEnabled = isFullscreen || engaged || isMobile

  // Dev-only handle for automated browser tests.
  useEffect(() => {
    if (import.meta.env.DEV) window.__ltaExperience = apiRef
  }, [])
  const playing = audio.playing
  const micOn = audio.mode === 'mic'
  const track = audio.tracks.find((t) => t.id === audio.trackId)

  return (
    <section id="experience" className="section-pad relative">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(47,91,255,0.12),transparent_60%)]" />
      <SectionHeading kicker="The Living Artwork" title="A Flower That Never Stops Blooming" urdu="کبھی نہ مرجھانے والا پھول">
        Every petal, bead and peacock feather below is generated in real time with code. Drag to turn it in
        space, tap the bloom to make it pulse, and play music to watch it dance.
      </SectionHeading>

      <motion.div
        initial={{ opacity: 0, y: 60, scale: 0.97 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, margin: '-100px' }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        className="relative mx-auto mt-14 max-w-7xl 2xl:max-w-[90rem]"
      >
        <div
          ref={stageRef}
          onPointerDown={() => setEngaged(true)}
          onPointerLeave={() => setEngaged(false)}
          className={`group relative overflow-hidden bg-[radial-gradient(circle_at_50%_50%,#140f2c_0%,#07060f_65%)] ${
            isPseudo
              ? 'fixed inset-0 z-[100] h-[100dvh] w-screen'
              : isFullscreen
                ? 'h-screen w-screen'
                : 'h-[72svh] min-h-[480px] rounded-[2rem] border border-white/10 shadow-[0_0_80px_-20px_rgba(255,46,136,0.45)] md:h-[82vh]'
          }`}
        >
          {/* 3D canvas */}
          <div className="absolute inset-0">
            <SceneBoundary fallback={<WebGLFallback />}>
<Suspense fallback={null}>
              <LivingArtScene
                preset={preset}
                blueprint={blueprint}
                transform={transform}
                getLevels={() => engine.getLevels()}
                pulse={pulse}
                onSelect={triggerPulse}
                autoRotate={autoRotate}
                zoomEnabled={zoomEnabled}
                active={(inView || isFullscreen) && pageVisible}
                visible={pageVisible}
                onReady={onReady}
                onContextChange={onContextChange}
                isMobile={isMobile}
                apiRef={apiRef}
                look={visualStyle}
              />
            </Suspense>
            <StageLoader ready={sceneReady} />
            <PreparingChip show={preparing && sceneReady} className="absolute top-5 left-1/2 -translate-x-1/2" />
</SceneBoundary>
            <GpuLostOverlay lost={gpuLost} />
          </div>

          {/* frame corners */}
          {!isFullscreen && (
            <>
              <CornerFlourish className="pointer-events-none absolute top-3 left-3 h-12 w-12 opacity-70 sm:h-16 sm:w-16" />
              <CornerFlourish className="pointer-events-none absolute top-3 right-3 h-12 w-12 scale-x-[-1] opacity-70 sm:h-16 sm:w-16" />
              <CornerFlourish className="pointer-events-none absolute bottom-3 left-3 hidden h-16 w-16 scale-y-[-1] opacity-70 sm:block" />
              <CornerFlourish className="pointer-events-none absolute right-3 bottom-3 hidden h-16 w-16 scale-[-1] opacity-70 sm:block" />
            </>
          )}

          {/* title overlay */}
          <div className="pointer-events-none absolute top-5 left-5 sm:top-8 sm:left-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={liveDesign ? `${liveDesign.family}-${liveDesign.seed}` : presetId}
                initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -12, filter: 'blur(6px)' }}
                transition={{ duration: 0.5 }}
                className="pl-10 sm:pl-12"
              >
                <p className="text-[10px] tracking-[0.3em] text-turquoise uppercase sm:text-xs">{liveDesign ? 'Studio design' : 'Now blooming'}</p>
                <p className="font-display text-2xl font-bold sm:text-3xl" style={{ color: preset.layers[0][0] }}>
                  {preset.name}
                </p>
                <p className="font-serif text-sm text-ivory/70 italic sm:text-base">{liveDesign ? `Seed ${liveDesign.seed}` : preset.subtitle}</p>
              </motion.div>
            </AnimatePresence>
            {liveDesign && (
              <div className="pointer-events-auto mt-2 ml-10 flex gap-2 sm:ml-12">
                <button
                  type="button"
                  onClick={() => openInStudio(liveDesign)}
                  className="cursor-pointer rounded-full bg-night/60 px-3 py-1 text-[10px] font-semibold tracking-[0.15em] text-turquoise uppercase backdrop-blur-sm hover:text-marigold"
                >
                  Edit in studio
                </button>
                <button
                  type="button"
                  onClick={() => setLiveDesign(null)}
                  className="cursor-pointer rounded-full bg-night/60 px-3 py-1 text-[10px] font-semibold tracking-[0.15em] text-ivory/70 uppercase backdrop-blur-sm hover:text-marigold"
                >
                  Back to presets
                </button>
              </div>
            )}
            <AnimatePresence>
              {playing && audio.activeMode && (
                <motion.p
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  className="mt-3 ml-10 inline-flex items-center gap-2 rounded-full bg-night/60 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] uppercase backdrop-blur-sm sm:ml-12"
                  style={{ color: audio.activeMode === 'dhol' ? '#ff8a1f' : '#18d6c8' }}
                >
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                  {audio.activeMode === 'dhol' ? 'Dhol mode' : 'Qawwali mode'}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          {/* fullscreen toggle */}
          <div className="absolute top-4 right-4 sm:top-7 sm:right-8">
            <GlassButton
              size="icon"
              onClick={toggle}
              aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
              title={isFullscreen ? 'Exit full screen (Esc)' : 'Full screen'}
            >
              {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </GlassButton>
          </div>

          {/* interaction hint */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[7.5rem] flex justify-center px-4 sm:bottom-24">
            <p className="flex items-center gap-2 rounded-full bg-night/50 px-4 py-1.5 text-center text-[11px] text-ivory/60 backdrop-blur-sm transition-opacity duration-500 group-hover:opacity-100 sm:text-xs md:opacity-0">
              <Hand size={14} className="shrink-0" />
              {isMobile
                ? 'Drag to rotate · Pinch to zoom · Tap the bloom'
                : zoomEnabled
                  ? 'Drag to rotate · Scroll to zoom · Click a petal to pulse'
                  : 'Drag to rotate · Click the artwork to enable scroll-zoom'}
            </p>
          </div>

          {/* control dock */}
          <div className="absolute inset-x-0 bottom-0 flex justify-center p-3 sm:p-5">
            <div className="glass flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-3xl p-2 sm:gap-2 sm:rounded-full">
              <div className="flex items-center gap-1.5 px-1" role="radiogroup" aria-label="Colour palette">
                {PRESET_LIST.map((p) => (
                  <motion.button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={!liveDesign && presetId === p.id}
                    aria-label={`${p.name} — ${p.subtitle}`}
                    title={`${p.name} — ${p.subtitle}`}
                    onClick={() => setPresetId(p.id)}
                    whileHover={{ scale: 1.18 }}
                    whileTap={{ scale: 0.9 }}
                    className={`relative h-7 w-7 cursor-pointer rounded-full ring-offset-2 ring-offset-night transition-shadow sm:h-8 sm:w-8 ${
                      !liveDesign && presetId === p.id ? 'ring-2 ring-marigold' : 'ring-1 ring-white/20'
                    }`}
                    style={{
                      background: `conic-gradient(${p.layers[0][0]}, ${p.layers[1][0]}, ${p.layers[2][0]}, ${p.layers[3][0]}, ${p.layers[0][0]})`,
                    }}
                  />
                ))}
              </div>
              <Divider />
              <VisualStyleSwitch compact />
              <Divider />
              <GlassButton
                size="icon"
                variant="ghost"
                active={autoRotate}
                onClick={() => setAutoRotate((v) => !v)}
                aria-pressed={autoRotate}
                aria-label="Auto-rotate"
                title="Auto-rotate"
              >
                <Orbit size={18} />
              </GlassButton>
              <GlassButton size="icon" variant="ghost" onClick={triggerPulse} aria-label="Bloom pulse" title="Bloom pulse">
                <Sparkles size={18} />
              </GlassButton>
              <GlassButton size="icon" variant="ghost" onClick={() => apiRef.current?.zoom(0.75)} aria-label="Zoom in" title="Zoom in">
                <ZoomIn size={18} />
              </GlassButton>
              <GlassButton size="icon" variant="ghost" onClick={() => apiRef.current?.zoom(1.3)} aria-label="Zoom out" title="Zoom out">
                <ZoomOut size={18} />
              </GlassButton>
              <GlassButton size="icon" variant="ghost" onClick={() => apiRef.current?.reset()} aria-label="Reset view" title="Reset view">
                <RotateCcw size={18} />
              </GlassButton>
              <Divider />
              <GlassButton
                size="sm"
                variant={playing ? 'glass' : 'primary'}
                onClick={micOn ? stopAudio : togglePlay}
                aria-label={micOn ? 'Stop microphone' : playing ? 'Pause music' : 'Play music'}
                title={micOn ? 'Stop microphone' : `${playing ? 'Pause' : 'Play'} · ${track?.name ?? ''}`}
                className="px-4"
              >
                {playing ? <Pause size={15} /> : <Music size={15} />}
                {micOn ? 'Stop mic' : playing ? 'Pause' : 'Play music'}
              </GlassButton>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  )
}

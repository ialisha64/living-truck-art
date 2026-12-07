import { AnimatePresence, motion } from 'framer-motion'
import {
  CircleCheck,
  CircleX,
  Crosshair,
  Glasses,
  Info,
  LoaderCircle,
  LogOut,
  Music,
  Pause,
  RotateCcw,
  Shuffle,
  Smartphone,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useArt } from '../../context/ArtContext'
import { PRESET_LIST } from '../../data/presets'
import { useGpuStatus } from '../../hooks/useGpuStatus'
import { useInView } from '../../hooks/useInView'
import { usePageVisible } from '../../hooks/usePageVisible'
import { useIsMobile } from '../../hooks/useMediaQuery'
import { useShowcaseArtwork } from '../../hooks/useShowcaseArtwork'
import WebGLFallback from '../../three/WebGLFallback'
import { detectXR, MODES, unavailableReason, xrErrorMessage } from '../../xr/support'
import { useXRStatus, xrArtwork, xrStatus } from '../../xr/xrStore'
import GlassButton from '../ui/GlassButton'
import { CornerFlourish } from '../ui/Ornaments'
import GpuLostOverlay from '../ui/GpuLostOverlay'
import SceneBoundary from '../ui/SceneBoundary'
import StageLoader from '../ui/StageLoader'
import PreparingChip from '../ui/PreparingChip'
import { useStagePreparing } from '../../hooks/useStagePreparing'
import SectionHeading from '../ui/SectionHeading'
import VisualStyleSwitch from '../ui/VisualStyleSwitch'

const ImmersiveScene = lazy(() => import('../../three/immersive/ImmersiveScene'))

const AR_HINT = {
  idle: 'Starting the camera…',
  scanning: 'Move your phone slowly to find a floor or table…',
  surface: 'Tap to place the artwork on the gold ring',
  'no-surface': 'No surface detected — tap the screen to place it in front of you',
  placed: 'Tap another surface to move it · use the buttons to turn and resize',
}

function Indicator({ ok, label, pending }) {
  return (
    <li className="flex items-center gap-2 text-xs text-ivory/70">
      {pending ? (
        <LoaderCircle size={14} className="animate-spin text-ivory/55" />
      ) : ok ? (
        <CircleCheck size={14} className="text-emerald" />
      ) : (
        <CircleX size={14} className="text-rose/80" />
      )}
      {label}
    </li>
  )
}

function XRCard({ icon: Icon, title, urdu, supported, support, reasonMode, steps, action, onStart, starting, ready, accent }) {
  const pending = support == null
  const disabled = !supported || !ready || !!starting
  return (
    <motion.article
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className="glass relative overflow-hidden rounded-[1.75rem] p-6"
    >
      <div className="pointer-events-none absolute -top-20 -right-20 h-48 w-48 rounded-full opacity-25 blur-3xl" style={{ background: accent }} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: `${accent}22`, color: accent }}>
            <Icon size={22} />
          </span>
          <div>
            <h3 className="font-display text-xl font-bold text-ivory">{title}</h3>
            <p lang="ur" dir="rtl" className="text-left font-urdu text-sm leading-loose text-marigold/80">
              {urdu}
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.15em] uppercase ${
            pending ? 'bg-white/5 text-ivory/50' : supported ? 'bg-emerald/15 text-emerald' : 'bg-rose/10 text-rose/80'
          }`}
        >
          {pending ? 'Checking…' : supported ? 'Supported' : 'Unavailable'}
        </span>
      </div>
      <ol className="relative mt-4 space-y-1.5 text-sm text-ivory/70">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-2">
            <span className="font-mono text-xs text-marigold/80">{i + 1}.</span>
            {s}
          </li>
        ))}
      </ol>
      {!pending && !supported && (
        <p className="relative mt-4 flex gap-2 rounded-xl bg-white/[0.04] p-3 text-xs leading-relaxed text-ivory/60">
          <Info size={14} className="mt-0.5 shrink-0 text-turquoise" />
          {unavailableReason(support, reasonMode)}
        </p>
      )}
      <GlassButton variant={supported ? 'primary' : 'glass'} className="relative mt-5" onClick={onStart} disabled={disabled} aria-disabled={disabled}>
        {starting ? <LoaderCircle size={16} className="animate-spin" /> : <Icon size={16} />}
        {starting ? 'Starting…' : !ready && supported ? 'Loading 3D…' : action}
      </GlassButton>
    </motion.article>
  )
}

/** Controls shown over the camera view during AR (WebXR DOM overlay). */
function AROverlay({ overlayRef, visible, onExit, onNextPreset, playing, onMusic }) {
  const { phase, hitTest } = useXRStatus()
  const controls = useRef()
  // Taps on the overlay buttons must not also place the artwork.
  useEffect(() => {
    const el = controls.current
    const stop = (e) => e.preventDefault()
    el?.addEventListener('beforexrselect', stop)
    return () => el?.removeEventListener('beforexrselect', stop)
  }, [])
  const btn =
    'grid h-12 w-12 place-items-center rounded-full border border-white/20 bg-night/70 text-ivory backdrop-blur-md active:scale-95'
  return (
    <div ref={overlayRef} className="fixed inset-0 z-[200] font-sans text-ivory" style={{ display: visible ? 'block' : 'none', pointerEvents: 'none' }} aria-live="polite">
      <div className="absolute inset-x-0 top-0 flex justify-center p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <p className="max-w-sm rounded-full bg-night/75 px-4 py-2 text-center text-sm backdrop-blur-md" data-testid="ar-hint">
          {AR_HINT[phase] ?? AR_HINT.idle}
          {hitTest === 'unavailable' && phase !== 'placed' ? ' (surface detection unavailable)' : ''}
        </p>
      </div>
      <div ref={controls} className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]" style={{ pointerEvents: 'auto' }}>
        <div className="flex gap-2">
          <button type="button" className={btn} aria-label="Turn left" onClick={() => xrArtwork.rotate(1)}>
            <RotateCcw size={18} />
          </button>
          <button type="button" className={btn} aria-label="Turn right" onClick={() => xrArtwork.rotate(-1)}>
            <RotateCcw size={18} className="scale-x-[-1]" />
          </button>
          <button type="button" className={btn} aria-label="Smaller" onClick={() => xrArtwork.zoom(-1)}>
            <ZoomOut size={18} />
          </button>
          <button type="button" className={btn} aria-label="Larger" onClick={() => xrArtwork.zoom(1)}>
            <ZoomIn size={18} />
          </button>
          <button type="button" className={btn} aria-label="Place in front of me" onClick={() => xrArtwork.placeRequest++}>
            <Crosshair size={18} />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={btn} aria-label="Next preset" onClick={onNextPreset}>
            <Shuffle size={18} />
          </button>
          <div className="rounded-full bg-night/70 p-1 backdrop-blur-md">
            <VisualStyleSwitch compact />
          </div>
          <button type="button" className={btn} aria-label={playing ? 'Pause music' : 'Play music'} onClick={onMusic}>
            {playing ? <Pause size={18} /> : <Music size={18} />}
          </button>
          <button type="button" className={btn} aria-label="Reset size and rotation" onClick={() => xrArtwork.reset()}>
            <span className="text-[10px] font-bold">RESET</span>
          </button>
          <button type="button" className={`${btn} border-rose/50 bg-rose/80 text-white`} aria-label="Exit AR" onClick={onExit}>
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Immersive() {
  const { notify, presetId, setPresetId, liveDesign, visualStyle, setVisualStyle, reducedMotion, engine, audio, togglePlay, pulse, triggerPulse } =
    useArt()
  const isMobile = useIsMobile()
  const stageRef = useRef()
  const overlayRef = useRef()
  const apiRef = useRef()
  const inView = useInView(stageRef, '200px')
  const [mounted, setMounted] = useState(false)
  const [ready, setReady] = useState(false)
  const [support, setSupport] = useState(null)
  const [mode, setMode] = useState(null)
  const [starting, setStarting] = useState(null)
  const [error, setError] = useState(null)

  // Mount the immersive renderer once the section approaches (then keep it, so XR can start instantly).
  useEffect(() => {
    if (inView) setMounted(true)
  }, [inView])
  // The scene's session API becomes available after the lazy chunk loads.
  useEffect(() => {
    if (!mounted || ready) return
    const t = setInterval(() => apiRef.current && (setReady(true), clearInterval(t)), 300)
    return () => clearInterval(t)
  }, [mounted, ready])

  // Dev-only handle for automated browser tests.
  useEffect(() => {
    if (import.meta.env.DEV) window.__ltaXR = { api: apiRef, status: xrStatus, artwork: xrArtwork }
  }, [])

  // Detect AR / VR support (and re-check when a headset is connected or removed).
  useEffect(() => {
    let alive = true
    const run = () => detectXR().then((s) => alive && setSupport(s))
    run()
    navigator.xr?.addEventListener?.('devicechange', run)
    return () => {
      alive = false
      navigator.xr?.removeEventListener?.('devicechange', run)
    }
  }, [])

  // Same artwork as the main experience: a Studio design if one was sent, else the classic preset.
  const detail = isMobile ? 'low' : 'high'
  const live = useShowcaseArtwork(detail)
  // While the gallery is off-screen it keeps the artwork it already shows and
  // catches up when it comes near (or a session starts). Rebuilding an unseen
  // copy on every change cost a full shader preparation for nothing.
  const [art, setArt] = useState(live)
  if ((inView || mode) && (art.preset !== live.preset || art.blueprint !== live.blueprint || art.transform !== live.transform)) setArt(live)
  const { preset, blueprint, transform } = art
  const pageVisible = usePageVisible()
  const [gpuLost, onContextChange] = useGpuStatus()
  const [sceneReady, setSceneReady] = useState(false)
  const onReady = useCallback(() => setSceneReady(true), [])
  const preparing = useStagePreparing(stageRef)
  const getLevels = useCallback(() => engine.getLevels(), [engine])

  const start = async (xrMode) => {
    setError(null)
    // Show the AR overlay root synchronously so the browser can use it as the DOM overlay.
    flushSync(() => setStarting(xrMode))
    try {
      await apiRef.current.start(xrMode, xrMode === MODES.AR ? overlayRef.current : null)
    } catch (e) {
      setError(xrErrorMessage(e, xrMode))
      setStarting(null)
    }
  }
  // Distinguish a visitor's exit from a session the browser/headset ended on its own.
  const userExit = useRef(false)
  const exit = useCallback(() => {
    userExit.current = true
    return apiRef.current?.end()
  }, [])
  const onSessionStart = useCallback((m) => {
    userExit.current = false
    setMode(m)
    setStarting(null)
  }, [])
  const onSessionEnd = useCallback(() => {
    if (!userExit.current) notify('The immersive session ended. You’re back on the website.', 'info')
    userExit.current = false
    setMode(null)
    setStarting(null)
  }, [notify])
  const nextPreset = useCallback(() => {
    const ids = PRESET_LIST.map((p) => p.id)
    setPresetId(ids[(ids.indexOf(presetId) + 1) % ids.length])
  }, [presetId, setPresetId])

  const vrProps = useMemo(
    () => ({
      presetIds: PRESET_LIST.map((p) => p.id),
      presetId: liveDesign ? null : presetId,
      onPreset: setPresetId,
      style: visualStyle,
      onStyle: setVisualStyle,
      playing: audio.playing,
      onMusic: togglePlay,
      onPulse: triggerPulse,
      onExit: exit,
    }),
    [liveDesign, presetId, setPresetId, visualStyle, setVisualStyle, audio.playing, togglePlay, triggerPulse, exit],
  )

  const pending = support == null
  return (
    <section id="immersive" className="section-pad relative">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,rgba(255,201,74,0.08),transparent_55%)]" />
      <SectionHeading kicker="Immersive Experience" title="Step Inside the Art" urdu="فن کے اندر قدم رکھیں">
        Place the living bloom in your room with augmented reality, or walk into a virtual truck-art gallery with a VR
        headset. Both use the same procedural artwork, materials, visual modes and music.
      </SectionHeading>

      <div className="relative mx-auto mt-14 grid max-w-7xl 2xl:max-w-[90rem] grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* live preview of the virtual exhibition */}
        <div
          ref={stageRef}
          data-testid="immersive-stage"
          className="relative h-[52svh] min-h-[380px] overflow-hidden rounded-[2rem] border border-white/10 bg-[radial-gradient(circle_at_50%_40%,#1d1607_0%,#07060f_70%)] shadow-[0_0_80px_-25px_rgba(255,201,74,0.5)] lg:h-auto lg:min-h-[560px]"
        >
          {mounted && (
            <SceneBoundary fallback={<WebGLFallback />}>
              <Suspense fallback={null}>
                <ImmersiveScene
                  apiRef={apiRef}
                  mode={mode}
                  preset={preset}
                  blueprint={blueprint}
                  transform={transform}
                  look={visualStyle}
                  getLevels={getLevels}
                  pulse={pulse}
                  active={inView && pageVisible}
                  onContextChange={onContextChange}
                  isMobile={isMobile}
                  reducedMotion={reducedMotion}
                  onSessionStart={onSessionStart}
                  onSessionEnd={onSessionEnd}
                  vr={vrProps}
                  visible={pageVisible}
                  onReady={onReady}
                />
              </Suspense>
              <StageLoader ready={sceneReady} label="Opening the gallery…" />
              <PreparingChip show={preparing && sceneReady} className="absolute bottom-20 left-1/2 -translate-x-1/2" />
            </SceneBoundary>
          )}
          {mounted && (
            <GpuLostOverlay lost={gpuLost} />
          )}
          <CornerFlourish className="pointer-events-none absolute top-3 left-3 h-12 w-12 opacity-70" />
          <CornerFlourish className="pointer-events-none absolute top-3 right-3 h-12 w-12 scale-x-[-1] opacity-70" color="#18d6c8" />
          <div className="pointer-events-none absolute top-5 left-5 pl-9 sm:top-7 sm:left-9 sm:pl-10">
            <p className="text-[10px] tracking-[0.2em] text-turquoise uppercase sm:tracking-[0.3em]">
              Virtual exhibition<span className="hidden sm:inline"> · live preview</span>
            </p>
            <p className="font-display text-xl font-bold text-ivory sm:text-2xl">Truck-Art Gallery</p>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-2 p-4">
            <VisualStyleSwitch className="glass" />
          </div>
          <AnimatePresence>
            {mode === MODES.VR && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-center bg-night/80 backdrop-blur-sm">
                <div className="text-center">
                  <Glasses size={32} className="mx-auto text-marigold" />
                  <p className="mt-3 font-display text-lg text-ivory">You’re in VR</p>
                  <p className="mt-1 text-sm text-ivory/60">Put on your headset. Use the floating panel or this button to leave.</p>
                  <GlassButton variant="glass" className="mt-4" onClick={exit}>
                    <LogOut size={16} /> Exit VR
                  </GlassButton>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* AR / VR cards */}
        <div className="flex flex-col gap-5">
          <XRCard
            icon={Smartphone}
            title="Augmented Reality"
            urdu="اپنے کمرے میں"
            accent="#18d6c8"
            supported={!!support?.ar}
            support={support}
            reasonMode={MODES.AR}
            ready={ready}
            starting={starting === MODES.AR}
            onStart={() => start(MODES.AR)}
            action="Start AR"
            steps={['Allow camera access when asked.', 'Point at a floor or table until the gold ring appears.', 'Tap to place; tap again to move it. Turn and resize with the buttons.']}
          />
          <XRCard
            icon={Glasses}
            title="Virtual Reality"
            urdu="ورچوئل گیلری"
            accent="#ffc94a"
            supported={!!support?.vr}
            support={support}
            reasonMode={MODES.VR}
            ready={ready}
            starting={starting === MODES.VR}
            onStart={() => start(MODES.VR)}
            action="Enter VR"
            steps={['Put on your headset and press Enter VR.', 'Point a controller at the floating panel and pull the trigger to choose presets and modes.', 'Thumbstick: left/right turns the art, up/down resizes it. Grip: bloom pulse.']}
          />
          <div className="glass rounded-[1.5rem] p-5">
            <p className="text-[10px] tracking-[0.3em] text-turquoise uppercase">This device</p>
            <ul className="mt-3 grid grid-cols-2 gap-2">
              <Indicator pending={pending} ok={support?.secure} label="Secure connection" />
              <Indicator pending={pending} ok={support?.api} label="WebXR available" />
              <Indicator pending={pending} ok={support?.ar} label="Immersive AR" />
              <Indicator pending={pending} ok={support?.vr} label="Immersive VR" />
            </ul>
            <p className="mt-3 text-[11px] leading-relaxed text-ivory/60">
              Music keeps driving the artwork in XR where the browser allows audio. Some headset browsers pause page
              audio in immersive mode; the art stays interactive either way.
            </p>
          </div>
          <AnimatePresence>
            {error && (
              <motion.p
                role="alert"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="rounded-xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose"
                data-testid="xr-error"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AROverlay
        overlayRef={overlayRef}
        visible={starting === MODES.AR || mode === MODES.AR}
        onExit={exit}
        onNextPreset={nextPreset}
        playing={audio.playing}
        onMusic={togglePlay}
      />
    </section>
  )
}

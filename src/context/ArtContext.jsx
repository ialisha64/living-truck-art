import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { AudioEngine } from '../audio/AudioEngine'
import { PRESETS } from '../data/presets'
import { usePrefersReducedMotion } from '../hooks/useMediaQuery'
import { setReducedMotion, setVisualStyle as applyVisualStyle } from '../three/audioUniforms'

const ArtContext = createContext(null)

/**
 * Shared state between the UI and the 3D scenes:
 * active preset, the audio engine (+ its status snapshot) and a "pulse" trigger.
 *
 * Audio status only changes on discrete events (play/pause/track/volume…);
 * per-frame audio features are read directly from `engine.getLevels()`.
 */
export function ArtProvider({ children }) {
  const engineRef = useRef(null)
  if (!engineRef.current) engineRef.current = new AudioEngine()
  const engine = engineRef.current
  if (import.meta.env.DEV) window.__livingTruckArt = engine // handy for debugging in the console

  const audio = useSyncExternalStore(engine.subscribe, engine.getStatus)
  const [presetId, setPresetIdRaw] = useState('gul')
  // A Pattern Studio design shown in the main Living Artwork (null = classic presets)
  const [liveDesign, setLiveDesign] = useState(null)
  // Requests from other sections to open the studio on a given family
  const [studioRequest, setStudioRequest] = useState(null)
  const setPresetId = useCallback((id) => {
    setLiveDesign(null)
    setPresetIdRaw(id)
  }, [])
  /** Open the Pattern Studio on a family id, or on a complete design object. */
  const openInStudio = useCallback((familyOrDesign) => {
    setStudioRequest(
      typeof familyOrDesign === 'string' ? { family: familyOrDesign, n: Date.now() } : { design: familyOrDesign, n: Date.now() },
    )
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])
  // Incrementing counter; the flower watches it and plays a bloom pulse.
  const [pulse, setPulse] = useState(0)

  // Release the AudioContext, microphone and media element on unmount.
  useEffect(() => () => engine.dispose(), [engine])
  useEffect(() => {
    const onHide = () => engine.dispose()
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [engine])

  const triggerPulse = useCallback(() => setPulse((p) => p + 1), [])

  // Global notifications (success / info / error), announced politely to screen readers.
  const [toasts, setToasts] = useState([])
  const toastSeq = useRef(0)
  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const notify = useCallback(
    (text, type = 'info', ms = 4500) => {
      const id = ++toastSeq.current
      setToasts((t) => [...t.filter((x) => x.text !== text), { id, text, type }].slice(-3))
      if (ms) setTimeout(() => dismissToast(id), ms)
      return id
    },
    [dismissToast],
  )
  // Surface audio notices (e.g. the browser paused audio) wherever the visitor is.
  useEffect(() => {
    if (audio.notice) notify(audio.notice, 'info')
  }, [audio.notice, notify])

  // Visual mode (Traditional / Neon Heritage / Royal Gold): shader uniforms, lights, bloom.
  const [visualStyle, setVisualStyleState] = useState(() => {
    try {
      const v = localStorage.getItem('living-truck-art.visualStyle')
      return ['traditional', 'neon', 'royal'].includes(v) ? v : 'traditional'
    } catch {
      return 'traditional'
    }
  })
  useEffect(() => {
    applyVisualStyle(visualStyle)
    try {
      localStorage.setItem('living-truck-art.visualStyle', visualStyle)
    } catch {
      /* storage unavailable */
    }
  }, [visualStyle])

  // Respect the operating system's reduced-motion preference.
  const reducedMotion = usePrefersReducedMotion()
  useEffect(() => setReducedMotion(reducedMotion), [reducedMotion])

  const actions = useMemo(
    () => ({
      play: () => engine.play(),
      pause: () => engine.pause(),
      togglePlay: () => engine.togglePlay(),
      stopAudio: () => engine.stop(),
      selectTrack: (id) => engine.selectTrack(id),
      addFiles: (files) => engine.addFiles(files),
      removeTrack: (id) => engine.removeTrack(id),
      setTrackKind: (id, kind) => engine.setTrackKind(id, kind),
      setVolume: (v) => engine.setVolume(v),
      toggleMute: () => engine.toggleMute(),
      setVisualMode: (m) => engine.setVisualMode(m),
      seek: (f) => engine.seek(f),
      startMic: () => engine.startMic(),
      playSynth: () => engine.startSynth(),
      clearAudioError: () => engine.clearError(),
    }),
    [engine],
  )

  const value = useMemo(
    () => ({
      preset: PRESETS[presetId],
      presetId,
      setPresetId,
      liveDesign,
      setLiveDesign,
      visualStyle,
      setVisualStyle: setVisualStyleState,
      toasts,
      notify,
      dismissToast,
      reducedMotion,
      studioRequest,
      openInStudio,
      engine,
      audio,
      ...actions,
      // legacy fields used by earlier components
      audioMode: audio.mode,
      audioError: audio.error,
      pulse,
      triggerPulse,
    }),
    [presetId, setPresetId, liveDesign, visualStyle, toasts, notify, dismissToast, reducedMotion, studioRequest, openInStudio, engine, audio, actions, pulse, triggerPulse],
  )

  return <ArtContext.Provider value={value}>{children}</ArtContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useArt() {
  const ctx = useContext(ArtContext)
  if (!ctx) throw new Error('useArt must be used inside <ArtProvider>')
  return ctx
}

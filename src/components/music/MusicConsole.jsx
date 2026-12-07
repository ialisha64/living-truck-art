import { AnimatePresence, motion } from 'framer-motion'
import {
  AudioLines,
  Drum,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { useArt } from '../../context/ArtContext'
import { useAnimationFrame } from '../../hooks/useAnimationFrame'
import { CornerFlourish } from '../ui/Ornaments'

const ACCEPT = 'audio/*,.mp3,.wav,.ogg,.oga,.opus,.m4a,.aac,.flac,.webm'
const KIND_LABEL = { auto: 'Auto', dhol: 'Dhol', qawwali: 'Qawwali' }
const KIND_NEXT = { auto: 'dhol', dhol: 'qawwali', qawwali: 'auto' }
const KIND_COLOR = { auto: '#f8f1e1', dhol: '#ff8a1f', qawwali: '#18d6c8' }

const fmt = (s) => {
  if (!Number.isFinite(s)) return '∞'
  const m = Math.floor(s / 60)
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

function KindIcon({ track, size = 16 }) {
  if (track.kind === 'dhol') return <Drum size={size} />
  if (track.kind === 'qawwali') return <AudioLines size={size} />
  return track.source === 'synth' ? <Sparkles size={size} /> : <Music2 size={size} />
}

/** Seekable progress with time readouts — updated per frame via refs, not state. */
function Progress({ engine, audio }) {
  const range = useRef()
  const cur = useRef()
  const dur = useRef()
  const fill = useRef()
  const dragging = useRef(false)
  const isFile = audio.mode === 'file' || (audio.mode === 'idle' && audio.tracks.find((t) => t.id === audio.trackId)?.source === 'file')

  useAnimationFrame(() => {
    const p = engine.getProgress()
    const frac = p.live || !p.duration ? 0 : p.current / p.duration
    if (!dragging.current && range.current) range.current.value = String(frac * 1000)
    if (fill.current) fill.current.style.transform = `scaleX(${p.live ? (audio.playing ? 1 : 0) : frac})`
    const c = fmt(p.current)
    const d = p.live ? 'LIVE' : fmt(p.duration)
    if (cur.current && cur.current.textContent !== c) cur.current.textContent = c
    if (dur.current && dur.current.textContent !== d) dur.current.textContent = d
  }, true)

  return (
    <div className="flex items-center gap-3">
      <span ref={cur} className="w-11 text-right font-mono text-[11px] text-ivory/60 tabular-nums">
        0:00
      </span>
      <div className="relative h-5 flex-1">
        <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-white/10">
          <div
            ref={fill}
            className={`h-full origin-left bg-gradient-to-r from-turquoise via-marigold to-rose ${
              isFile ? '' : 'animate-shimmer bg-[length:200%_100%] opacity-60'
            }`}
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
        <input
          ref={range}
          type="range"
          min="0"
          max="1000"
          step="1"
          defaultValue="0"
          disabled={!isFile}
          aria-label="Seek"
          onPointerDown={() => (dragging.current = true)}
          onPointerUp={() => (dragging.current = false)}
          onChange={(e) => engine.seek(Number(e.target.value) / 1000)}
          className="lta-range absolute inset-0 w-full disabled:cursor-default"
        />
      </div>
      <span ref={dur} className="w-11 font-mono text-[11px] text-ivory/60 tabular-nums">
        0:00
      </span>
    </div>
  )
}

export default function MusicConsole() {
  const { engine, audio, togglePlay, stopAudio, selectTrack, addFiles, removeTrack, setTrackKind, setVolume, toggleMute, setVisualMode, startMic, clearAudioError } =
    useArt()
  const fileInput = useRef()
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState(false)

  const track = audio.tracks.find((t) => t.id === audio.trackId) ?? audio.tracks[0]
  const micOn = audio.mode === 'mic'
  const VolIcon = audio.muted || audio.volume === 0 ? VolumeX : audio.volume < 0.5 ? Volume1 : Volume2
  const modeLabel = audio.activeMode ? KIND_LABEL[audio.activeMode] : audio.playing ? 'Listening…' : '—'

  const onFiles = async (files) => {
    if (!files?.length) return
    setBusy(true)
    await addFiles(files)
    setBusy(false)
    if (fileInput.current) fileInput.current.value = ''
  }

  return (
    <div
      className={`glass relative overflow-hidden rounded-[2rem] p-5 shadow-[0_0_60px_-25px_rgba(24,214,200,0.6)] transition-colors sm:p-7 ${
        dragOver ? '!border-marigold/70' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        onFiles(e.dataTransfer.files)
      }}
    >
      {/* ornament + neon edge */}
      <CornerFlourish className="pointer-events-none absolute top-2 left-2 h-12 w-12 opacity-60" />
      <CornerFlourish className="pointer-events-none absolute top-2 right-2 h-12 w-12 scale-x-[-1] opacity-60" color="#18d6c8" />
      <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-turquoise/70 to-transparent" />
      <div className="pointer-events-none absolute inset-x-10 bottom-0 h-px bg-gradient-to-r from-transparent via-rose/60 to-transparent" />

      {/* Now playing */}
      <div className="relative flex items-start justify-between gap-4 px-2 pt-2">
        <div className="min-w-0">
          <p className="text-[10px] tracking-[0.3em] text-turquoise uppercase">{micOn ? 'Live input' : 'Now playing'}</p>
          <AnimatePresence mode="wait">
            <motion.p
              key={micOn ? 'mic' : track.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
              className="mt-1 truncate font-display text-xl font-bold text-ivory sm:text-2xl"
            >
              {micOn ? 'Microphone' : track.name}
            </motion.p>
          </AnimatePresence>
          <p className="truncate font-serif text-sm text-ivory/60 italic">{micOn ? 'The art is listening to the room' : track.artist}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[10px] tracking-[0.25em] text-ivory/50 uppercase">Visual mode</p>
          <p className="mt-1 font-title text-sm font-bold" style={{ color: KIND_COLOR[audio.activeMode] ?? '#f8f1e1' }}>
            {modeLabel}
          </p>
        </div>
      </div>

      {/* Progress */}
      <div className="relative mt-5 px-1">
        <Progress engine={engine} audio={audio} />
      </div>

      {/* Transport */}
      <div className="relative mt-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={stopAudio}
            aria-label="Stop"
            title="Stop"
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-white/10 text-ivory/70 transition hover:border-marigold/50 hover:text-marigold"
          >
            <Square size={15} />
          </button>
          <motion.button
            type="button"
            onClick={togglePlay}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            aria-label={audio.playing && !micOn ? 'Pause' : 'Play'}
            title={audio.playing && !micOn ? 'Pause' : 'Play'}
            className="relative grid h-14 w-14 cursor-pointer place-items-center rounded-full bg-gradient-to-br from-rose via-saffron to-marigold text-night shadow-[0_0_35px_-6px_rgba(255,46,136,0.9)]"
          >
            {audio.playing && !micOn && <span className="absolute inset-0 animate-ping rounded-full bg-rose/30" />}
            {audio.playing && !micOn ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="ml-0.5" />}
          </motion.button>
          <button
            type="button"
            onClick={micOn ? stopAudio : startMic}
            aria-pressed={micOn}
            aria-label={micOn ? 'Stop microphone' : 'Use microphone'}
            title={micOn ? 'Stop microphone' : 'Use microphone'}
            className={`grid h-10 w-10 cursor-pointer place-items-center rounded-full border transition ${
              micOn
                ? 'border-rose/70 bg-rose/15 text-rose shadow-[0_0_20px_-4px_#ff2e88]'
                : 'border-white/10 text-ivory/70 hover:border-marigold/50 hover:text-marigold'
            }`}
          >
            {micOn ? <MicOff size={16} /> : <Mic size={16} />}
          </button>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={audio.muted}
            aria-label={audio.muted ? 'Unmute' : 'Mute'}
            title={audio.muted ? 'Unmute' : 'Mute'}
            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-ivory/70 transition hover:text-marigold"
          >
            <VolIcon size={18} />
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={audio.muted ? 0 : audio.volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Volume"
            className="lta-range lta-range-volume w-20 sm:w-28"
            style={{ '--fill': `${(audio.muted ? 0 : audio.volume) * 100}%` }}
          />
        </div>
      </div>

      {/* Visual mode */}
      <div className="relative mt-5 flex items-center gap-3">
        <span className="text-[10px] tracking-[0.25em] text-ivory/50 uppercase">Style</span>
        <div className="flex flex-1 rounded-full border border-white/10 bg-night/40 p-1" role="radiogroup" aria-label="Visual style">
          {['auto', 'dhol', 'qawwali'].map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={audio.visualMode === m}
              onClick={() => setVisualMode(m)}
              className={`relative flex-1 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors ${
                audio.visualMode === m ? 'text-night' : 'text-ivory/70 hover:text-ivory'
              }`}
            >
              {audio.visualMode === m && (
                <motion.span
                  layoutId="style-pill"
                  className="absolute inset-0 rounded-full"
                  style={{ background: m === 'auto' ? '#ffd31a' : KIND_COLOR[m] }}
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                />
              )}
              <span className="relative">
                {m === 'auto' ? (
                  <>
                    <span className="sm:hidden">Auto</span>
                    <span className="hidden sm:inline">Auto-detect</span>
                  </>
                ) : (
                  KIND_LABEL[m]
                )}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Track list */}
      <ul className="relative mt-5 max-h-60 space-y-1 overflow-y-auto pr-1" aria-label="Tracks">
        {audio.tracks.map((t) => {
          const selected = t.id === audio.trackId && !micOn
          return (
            <li key={t.id}>
              <div
                className={`group flex items-center gap-3 rounded-2xl border px-3 py-2 transition ${
                  selected ? 'border-marigold/40 bg-white/[0.06]' : 'border-transparent hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectTrack(t.id)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                  aria-current={selected}
                  data-track={t.id}
                >
                  <span className="sr-only">Play </span>
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full"
                    style={{ color: KIND_COLOR[t.kind], background: `${KIND_COLOR[t.kind]}1a` }}
                  >
                    {selected && audio.playing ? (
                      <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
                        {[0, 1, 2].map((i) => (
                          <span key={i} className="lta-eq w-[3px] rounded-full bg-current" style={{ animationDelay: `${i * 0.15}s` }} />
                        ))}
                      </span>
                    ) : (
                      <KindIcon track={t} size={15} />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className={`block truncate text-sm font-semibold ${selected ? 'text-marigold' : 'text-ivory/90'}`}>{t.name}</span>
                    <span className="block truncate text-[11px] text-ivory/60">
                      {t.artist}
                      {t.duration ? ` · ${fmt(t.duration)}` : ''}
                    </span>
                  </span>
                </button>
                {t.source === 'file' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setTrackKind(t.id, KIND_NEXT[t.kind])}
                      title="Tag this recording as Dhol, Qawwali or Auto-detect"
                      aria-label={`Style tag for ${t.name}: ${KIND_LABEL[t.kind]}. Click to change`}
                      className="shrink-0 cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase transition"
                      style={{ color: KIND_COLOR[t.kind], borderColor: `${KIND_COLOR[t.kind]}55` }}
                    >
                      {KIND_LABEL[t.kind]}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTrack(t.id)}
                      aria-label={`Remove ${t.name}`}
                      title="Remove"
                      className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full text-ivory/55 transition hover:text-rose"
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                ) : (
                  <span className="shrink-0 text-[10px] tracking-wide text-ivory/55 uppercase">{KIND_LABEL[t.kind] === 'Auto' ? 'Live' : KIND_LABEL[t.kind]}</span>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {/* Upload */}
      <input ref={fileInput} type="file" accept={ACCEPT} multiple className="hidden" onChange={(e) => onFiles(e.target.files)} data-testid="audio-upload" />
      <button
        type="button"
        onClick={() => fileInput.current?.click()}
        disabled={busy}
        className={`relative mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-3.5 text-sm transition ${
          dragOver ? 'border-marigold bg-marigold/10 text-marigold' : 'border-white/20 text-ivory/70 hover:border-turquoise/60 hover:text-turquoise'
        }`}
      >
        <Upload size={16} />
        {busy ? 'Checking your recording…' : dragOver ? 'Drop to add' : 'Add your Dhol or Qawwali recording'}
        <span className="hidden text-ivory/55 sm:inline">· MP3, WAV, OGG, M4A, FLAC</span>
      </button>

      <AnimatePresence>
        {(audio.error || audio.notice) && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="relative mt-3 flex items-start gap-2 rounded-xl border border-rose/30 bg-rose/10 px-3 py-2 text-xs text-rose"
          >
            <span className="flex-1">{audio.error || audio.notice}</span>
            <button type="button" onClick={clearAudioError} aria-label="Dismiss" className="cursor-pointer text-rose/70 hover:text-rose">
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

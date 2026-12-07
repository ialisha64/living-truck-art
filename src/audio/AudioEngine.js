import { AudioAnalyzer } from './AudioAnalyzer'
import { createOnsetNode } from './onsetWorklet'
import { STYLES } from './synths'

/**
 * AudioEngine — one AudioContext for the whole app.
 *
 *   synth voice ─┐
 *   <audio> file ─┴─► inputBus ─┬─► analysisBus ─┬─► analyser      (spectrum & levels)
 *                               │       ▲        └─► onset worklet (beats, audio thread)
 *                               │   microphone  (never routed to speakers: no feedback)
 *                               └─► outGain (volume / mute) ─► speakers
 *
 * Analysis happens before the volume stage, so muting never freezes the art.
 *
 * UI state lives in an immutable `status` snapshot that only changes on
 * discrete events (play, pause, track change…) — subscribe with
 * useSyncExternalStore. Per-frame data (levels, progress) is pulled with
 * getLevels() / getProgress() and never goes through React state.
 */

export const GENERATED_TRACKS = [
  { id: 'gen-raag', name: 'Raag Yaman', artist: 'Generative · tanpura, sitar & dholak', source: 'synth', style: 'raag', kind: 'auto' },
  { id: 'gen-dhol', name: 'Dhol Chaal', artist: 'Generative · dhol & tumbi', source: 'synth', style: 'dhol', kind: 'dhol' },
  { id: 'gen-qawwali', name: 'Qawwali Mehfil', artist: 'Generative · voice, harmonium & taali', source: 'synth', style: 'qawwali', kind: 'qawwali' },
]

const AUDIO_EXT = /\.(mp3|wav|wave|ogg|oga|opus|m4a|aac|flac|webm|weba|mp4)$/i
const MAX_BYTES = 200 * 1024 * 1024

const guessKind = (name) => (/dhol|bhangra|drum|dhamal/i.test(name) ? 'dhol' : /qaw+al+i|sufi|naat|kalam|ghazal/i.test(name) ? 'qawwali' : 'auto')
const prettyName = (file) =>
  file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim() || 'Untitled recording'

export class AudioEngine {
  constructor() {
    this.ctx = null
    this._listeners = new Set()
    this._synth = null
    this._mic = null
    this._synthElapsed = 0
    this._synthStartedAt = 0
    this._loadedTrackId = null
    this._lastRead = 0
    this._idleLevels = new AudioAnalyzer(
      { frequencyBinCount: 1024, fftSize: 2048, getByteFrequencyData() {}, getFloatTimeDomainData() {} },
      48000,
    )
    this.status = {
      mode: 'idle', // 'idle' | 'synth' | 'file' | 'mic'
      playing: false,
      trackId: GENERATED_TRACKS[0].id,
      tracks: GENERATED_TRACKS,
      volume: 0.8,
      muted: false,
      visualMode: 'auto', // 'auto' | 'dhol' | 'qawwali'
      detected: null,
      activeMode: null,
      error: null,
      notice: null,
    }
    this.subscribe = this.subscribe.bind(this)
    this.getStatus = this.getStatus.bind(this)
  }

  /* ================================================================ */
  /* Status store                                                      */
  /* ================================================================ */
  subscribe(fn) {
    this._listeners.add(fn)
    return () => this._listeners.delete(fn)
  }
  getStatus() {
    return this.status
  }
  /** Legacy listener API (receives the mode string). */
  onChange(fn) {
    return this.subscribe(() => fn(this.status.mode))
  }
  get mode() {
    return this.status.mode
  }
  get currentTrack() {
    return this.status.tracks.find((t) => t.id === this.status.trackId) ?? this.status.tracks[0]
  }

  _set(patch) {
    const next = { ...this.status, ...patch }
    next.activeMode = this._resolveMode(next)
    this.status = next
    this._listeners.forEach((fn) => fn())
  }

  /** Visual mode actually in use: explicit UI choice → track tag → live detection. */
  _resolveMode(s = this.status) {
    if (s.visualMode !== 'auto') return s.visualMode
    if (s.mode !== 'mic') {
      const t = s.tracks.find((x) => x.id === s.trackId)
      if (t && t.kind !== 'auto') return t.kind
    }
    return s.detected
  }

  clearError() {
    if (this.status.error || this.status.notice) this._set({ error: null, notice: null })
  }

  /* ================================================================ */
  /* Audio graph                                                       */
  /* ================================================================ */
  _ensureContext() {
    if (this.ctx) return
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) throw new Error('Web Audio is not supported in this browser.')
    const ctx = new Ctx()
    this.ctx = ctx
    this.analyser = ctx.createAnalyser()
    this.analyser.fftSize = 2048
    this.analyser.smoothingTimeConstant = 0.3 // keep transients; smoothing happens in the analyzer
    this.inputBus = ctx.createGain()
    this.outGain = ctx.createGain()
    this.outGain.gain.value = this.status.muted ? 0 : this.status.volume
    this.analysisBus = ctx.createGain()
    this.inputBus.connect(this.analysisBus)
    this.analysisBus.connect(this.analyser)
    this.inputBus.connect(this.outGain)
    this.outGain.connect(ctx.destination)
    const analyzer = new AudioAnalyzer(this.analyser, ctx.sampleRate)
    this.analyzer = analyzer
    // The browser may suspend audio (another tab took the device, iOS interruption…).
    ctx.addEventListener('statechange', () => {
      if (this.ctx !== ctx || ctx.state === 'running' || ctx.state === 'closed') return
      if (this.status.playing && this.status.mode !== 'idle') {
        if (this.status.mode === 'file') this.mediaEl?.pause()
        this._stopSynth()
        this._set({ playing: false, notice: 'The browser paused the audio. Press play to resume.' })
      }
    })
    // Audio-thread beat detection (falls back to per-frame detection if unsupported).
    createOnsetNode(ctx, (strength) => analyzer.pushBeat(strength)).then((node) => {
      if (!node || this.ctx !== ctx) return
      const sink = ctx.createGain()
      sink.gain.value = 0
      this.analysisBus.connect(node)
      node.connect(sink).connect(ctx.destination)
      this.onsetNode = node
      analyzer.externalBeats = true
    })
  }

  async _resume() {
    this._ensureContext()
    if (this.ctx.state !== 'running') {
      const resumed = this.ctx.resume()
      resumed.catch(() => {}) // a rejection is still surfaced by the await below; this only avoids an unhandled one
      // Chrome keeps resume() pending (rather than rejecting) while autoplay is blocked, so
      // without a user activation stop waiting after a moment and explain instead of hanging.
      // After an interaction resume is allowed but can be slow (or never settle if the audio
      // device is unavailable): allow it generous time, then explain rather than hang.
      const ua = navigator.userActivation
      const patience = ua?.hasBeenActive ? 8000 : ua ? 1000 : 3000
      await Promise.race([resumed, new Promise((r) => setTimeout(r, patience))])
    }
    // Autoplay policies can leave the context suspended without a user gesture.
    if (this.ctx.state !== 'running') {
      throw new Error('The browser blocked audio playback. Tap play again to allow sound.')
    }
  }

  _ensureMediaElement() {
    if (this.mediaEl) return
    const el = new Audio()
    el.preload = 'auto'
    el.addEventListener('ended', () => {
      if (this.status.mode === 'file') this._set({ playing: false })
    })
    el.addEventListener('pause', () => {
      if (this.status.mode === 'file' && this.status.playing) this._set({ playing: false })
    })
    el.addEventListener('play', () => {
      if (this.status.mode === 'file' && !this.status.playing) this._set({ playing: true })
    })
    el.addEventListener('error', () => {
      if (!el.getAttribute('src') || this.status.mode !== 'file') return
      this._set({ playing: false, error: 'This recording could not be played — the file may be damaged or in an unsupported format.' })
    })
    this.mediaEl = el
    this.mediaSrc = this.ctx.createMediaElementSource(el)
    this.mediaSrc.connect(this.inputBus)
  }

  /* ================================================================ */
  /* Generative synth                                                  */
  /* ================================================================ */
  _startSynth(styleId) {
    const ctx = this.ctx
    const style = STYLES[styleId]
    const master = ctx.createGain()
    master.gain.setValueAtTime(0, ctx.currentTime)
    master.gain.linearRampToValueAtTime(0.85, ctx.currentTime + 0.8)
    const comp = ctx.createDynamicsCompressor()
    master.connect(comp).connect(this.inputBus)
    const delay = ctx.createDelay(1)
    delay.delayTime.value = (60 / style.bpm) * 0.75
    const feedback = ctx.createGain()
    feedback.gain.value = 0.3
    const wet = ctx.createGain()
    wet.gain.value = 0.3
    delay.connect(feedback).connect(delay)
    delay.connect(wet).connect(master)

    const voice = { styleId, master, delay, oscs: [], nodes: [master, comp, delay, feedback, wet] }
    style.setup(ctx, voice)

    this._synthPos ??= {}
    const pos = (this._synthPos[styleId] ??= { step: 0 })
    const stepDur = 60 / style.bpm / style.stepsPerBeat
    let next = ctx.currentTime + 0.06
    const tick = () => {
      while (next < ctx.currentTime + 0.15) {
        style.step(ctx, voice, pos.step, next, pos)
        pos.step++
        next += stepDur
      }
    }
    voice.timer = setInterval(tick, 25)
    tick()
    this._synth = voice
    this._synthStartedAt = ctx.currentTime
  }

  _stopSynth() {
    const v = this._synth
    if (!v) return
    this._synthElapsed += this.ctx.currentTime - this._synthStartedAt
    clearInterval(v.timer)
    const t = this.ctx.currentTime
    v.master.gain.cancelScheduledValues(t)
    v.master.gain.setValueAtTime(v.master.gain.value, t)
    v.master.gain.linearRampToValueAtTime(0, t + 0.25)
    setTimeout(() => {
      v.oscs.forEach((o) => {
        try {
          o.stop()
        } catch {
          /* already stopped */
        }
      })
      v.nodes.forEach((n) => n.disconnect())
    }, 350)
    this._synth = null
  }

  /* ================================================================ */
  /* Microphone                                                        */
  /* ================================================================ */
  async startMic() {
    this.clearError()
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      this._set({ error: 'Microphone access needs a secure (https) connection and a supported browser.' })
      return false
    }
    let stream
    try {
      await this._resume()
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
    } catch (e) {
      const msg =
        e?.name === 'NotAllowedError' || e?.name === 'SecurityError'
          ? 'Microphone permission was denied. Allow it in your browser’s site settings to let the art listen.'
          : e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError'
            ? 'No microphone was found on this device.'
            : e?.name === 'NotReadableError'
              ? 'The microphone is being used by another app.'
              : e?.message || 'The microphone could not be started.'
      this._set({ error: msg })
      return false
    }
    this._stopSources()
    const src = this.ctx.createMediaStreamSource(stream)
    src.connect(this.analysisBus)
    this._mic = { stream, src }
    // If the user revokes access or unplugs the mic, fall back to idle.
    stream.getAudioTracks().forEach((t) => t.addEventListener('ended', () => this._mic?.stream === stream && this.stop()))
    this.analyzer.resetDetection()
    this._set({ mode: 'mic', playing: true, detected: null })
    return true
  }

  _stopMic() {
    if (!this._mic) return
    this._mic.src.disconnect()
    this._mic.stream.getTracks().forEach((t) => t.stop())
    this._mic = null
  }

  /* ================================================================ */
  /* Transport                                                         */
  /* ================================================================ */
  _stopSources({ keepFile = false } = {}) {
    this._stopSynth()
    this._stopMic()
    if (!keepFile && this.mediaEl && !this.mediaEl.paused) this.mediaEl.pause()
  }

  /** Play (or resume) the selected track. */
  async play() {
    this.clearError()
    try {
      await this._resume()
    } catch (e) {
      this._set({ error: e.message })
      return
    }
    const track = this.currentTrack
    if (this._mic) this._stopMic()

    if (this.status.mode !== (track.source === 'synth' ? 'synth' : 'file') && this.status.mode !== 'idle') this.analyzer.resetDetection()
    if (track.source === 'synth') {
      if (this.mediaEl && !this.mediaEl.paused) this.mediaEl.pause()
      if (this._synth?.styleId !== track.style) {
        this._stopSynth()
        this._startSynth(track.style)
      }
      this._set({ mode: 'synth', playing: true })
      return
    }

    this._stopSynth()
    this._ensureMediaElement()
    if (this._loadedTrackId !== track.id) {
      this.mediaEl.src = track.url
      this._loadedTrackId = track.id
    }
    this._set({ mode: 'file', playing: true })
    try {
      await this.mediaEl.play()
    } catch (e) {
      if (e?.name === 'AbortError') return // superseded by another play/pause
      this._set({
        playing: false,
        error: e?.name === 'NotSupportedError' ? 'This browser cannot play that audio format.' : 'Playback could not start. Please try again.',
      })
    }
  }

  pause() {
    const { mode } = this.status
    if (mode === 'synth') this._stopSynth()
    else if (mode === 'file') this.mediaEl?.pause()
    else if (mode === 'mic') return this.stop()
    this._set({ playing: false })
  }

  togglePlay() {
    return this.status.playing ? this.pause() : this.play()
  }

  /** Stop everything and rewind. */
  stop() {
    this._stopSources()
    this._synthElapsed = 0
    if (this.mediaEl) {
      this.mediaEl.pause()
      if (this.mediaEl.getAttribute('src')) this.mediaEl.currentTime = 0
    }
    this._set({ mode: 'idle', playing: false })
  }

  async selectTrack(id, { autoplay = true } = {}) {
    if (!this.status.tracks.some((t) => t.id === id)) return
    const changed = id !== this.status.trackId
    if (changed) {
      this._stopSources()
      this._synthElapsed = 0
      this.analyzer?.resetDetection()
      this._set({ trackId: id, playing: false, mode: 'idle', detected: null })
    }
    if (autoplay) await this.play()
  }

  /** Legacy helper: play the generative raag. */
  async startSynth() {
    await this.selectTrack(GENERATED_TRACKS[0].id)
  }

  seek(fraction) {
    const el = this.mediaEl
    if (this.status.mode !== 'file' || !el || !Number.isFinite(el.duration)) return
    el.currentTime = Math.max(0, Math.min(1, fraction)) * el.duration
  }

  /** Per-frame progress (read in rAF, not React state). */
  getProgress() {
    const { mode } = this.status
    if (mode === 'file' && this.mediaEl) {
      const d = this.mediaEl.duration
      return { current: this.mediaEl.currentTime || 0, duration: Number.isFinite(d) ? d : this.currentTrack.duration || 0, live: false }
    }
    if (mode === 'synth' || (this.currentTrack.source === 'synth' && this._synthElapsed > 0)) {
      const running = this._synth ? this.ctx.currentTime - this._synthStartedAt : 0
      return { current: this._synthElapsed + running, duration: Infinity, live: true }
    }
    if (mode === 'mic') return { current: 0, duration: Infinity, live: true }
    return { current: 0, duration: this.currentTrack.duration || 0, live: this.currentTrack.source === 'synth' }
  }

  /* ================================================================ */
  /* Volume & visual mode                                              */
  /* ================================================================ */
  _applyVolume() {
    if (!this.outGain) return
    const v = this.status.muted ? 0 : this.status.volume
    this.outGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03)
  }
  setVolume(v) {
    const volume = Math.max(0, Math.min(1, v))
    this._set({ volume, muted: volume === 0 ? this.status.muted : false })
    this._applyVolume()
  }
  toggleMute() {
    this._set({ muted: !this.status.muted })
    this._applyVolume()
  }
  setVisualMode(visualMode) {
    this._set({ visualMode })
  }
  setTrackKind(id, kind) {
    this._set({ tracks: this.status.tracks.map((t) => (t.id === id ? { ...t, kind } : t)) })
  }

  /* ================================================================ */
  /* Uploads                                                           */
  /* ================================================================ */
  /** Validate and add audio files. Resolves to { added, rejected }. */
  async addFiles(fileList) {
    this.clearError()
    const files = Array.from(fileList || [])
    const added = []
    const rejected = []
    for (const file of files) {
      if (!file.type.startsWith('audio/') && !AUDIO_EXT.test(file.name)) {
        rejected.push(`${file.name} is not an audio file`)
        continue
      }
      if (file.size === 0) {
        rejected.push(`${file.name} is empty`)
        continue
      }
      if (file.size > MAX_BYTES) {
        rejected.push(`${file.name} is larger than 200 MB`)
        continue
      }
      const url = URL.createObjectURL(file)
      const duration = await probeAudio(url)
      if (duration == null) {
        URL.revokeObjectURL(url)
        rejected.push(`${file.name} could not be decoded`)
        continue
      }
      added.push({
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: prettyName(file),
        artist: 'Your recording',
        source: 'file',
        url,
        duration,
        kind: guessKind(file.name),
      })
    }
    if (added.length) this._set({ tracks: [...this.status.tracks, ...added] })
    if (rejected.length) {
      this._set({ error: `Couldn’t add ${rejected.join('; ')}. Supported formats include MP3, WAV, OGG, M4A/AAC and FLAC.` })
    }
    if (added.length) await this.selectTrack(added[0].id)
    return { added, rejected }
  }

  removeTrack(id) {
    const t = this.status.tracks.find((x) => x.id === id)
    if (!t || t.source !== 'file') return
    if (this.status.trackId === id) {
      this.stop()
      if (this.mediaEl) {
        this.mediaEl.removeAttribute('src')
        this.mediaEl.load()
      }
      this._loadedTrackId = null
    }
    URL.revokeObjectURL(t.url)
    const tracks = this.status.tracks.filter((x) => x.id !== id)
    this._set({ tracks, trackId: this.status.trackId === id ? tracks[0].id : this.status.trackId })
  }

  /* ================================================================ */
  /* Analysis                                                          */
  /* ================================================================ */
  /** Smoothed musical features (see AudioAnalyzer). Cached so many consumers per frame share one read. */
  getLevels() {
    const now = performance.now()
    const a = this.analyzer || this._idleLevels
    if (now - this._lastRead < 8) return a.f
    this._lastRead = now
    const live = !!this.analyzer && this.status.playing && this.ctx?.state === 'running'
    const { visualMode } = this.status
    const explicit = visualMode !== 'auto' ? visualMode : this._trackKindForced() ? this.currentTrack.kind : null
    a.update(now, live, explicit)
    // Publish live detection only when it changes (a discrete, rare event).
    if (!explicit && this.analyzer && this.analyzer.detected !== this.status.detected) {
      this._set({ detected: this.analyzer.detected })
    }
    return a.f
  }

  _trackKindForced() {
    return this.status.mode !== 'mic' && this.currentTrack.kind !== 'auto'
  }

  /** Byte spectrum of the latest analysis frame (call getLevels() first). */
  getFrequencyData() {
    return (this.analyzer || this._idleLevels).freqData
  }

  get bins() {
    return (this.analyzer || this._idleLevels).bins
  }

  /* ================================================================ */
  /* Cleanup                                                           */
  /* ================================================================ */
  /** Release the audio graph, microphone and media element. Safe to call repeatedly. */
  dispose() {
    this._stopSources()
    if (this.mediaEl) {
      this.mediaEl.pause()
      this.mediaEl.removeAttribute('src')
      this.mediaEl.load()
      this.mediaEl = null
      this.mediaSrc = null
    }
    this._loadedTrackId = null
    if (this.ctx) {
      this.onsetNode?.port.close()
      this.onsetNode = null
      this.ctx.close().catch(() => {})
      this.ctx = null
      this.analyser = null
      this.analyzer = null
      this.outGain = null
      this.inputBus = null
      this.analysisBus = null
    }
    if (this.status.mode !== 'idle' || this.status.playing) this._set({ mode: 'idle', playing: false })
  }

  /** Also revoke uploaded file URLs (page teardown). */
  destroy() {
    this.dispose()
    this.status.tracks.forEach((t) => t.url && URL.revokeObjectURL(t.url))
  }
}

/** Load metadata to check the browser can decode the file. Resolves to duration (s) or null. */
function probeAudio(url) {
  return new Promise((resolve) => {
    const a = new Audio()
    a.preload = 'metadata'
    let done = false
    const finish = (v) => {
      if (done) return
      done = true
      clearTimeout(timer)
      a.removeAttribute('src')
      a.load()
      resolve(v)
    }
    const timer = setTimeout(() => finish(null), 10000)
    a.addEventListener('loadedmetadata', () => finish(Number.isFinite(a.duration) ? a.duration : 0))
    a.addEventListener('error', () => finish(null))
    a.src = url
  })
}

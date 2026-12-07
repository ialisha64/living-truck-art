/**
 * Real-time musical feature extraction from an AnalyserNode.
 *
 * Everything is normalised to 0..1 and smoothed with separate attack/release
 * rates (fast rise, gentle fall) so visuals feel punchy without flickering.
 * Per-band adaptive gain (a slowly decaying peak tracker) makes quiet phone
 * recordings and loud mastered tracks drive the visuals equally well.
 *
 * Features (all on one reused object — read them, don't store them):
 *   bass, lowMid, mid, high        band energies
 *   energy                         overall loudness (RMS)
 *   beat                           beat envelope: jumps on a detected beat, decays smoothly
 *   beatId, lastBeatTime, lastBeatStrength   for triggering one-shot effects
 *   surge                          sudden volume increase
 *   vocal                          slow, sustained mid-range intensity (voices, harmonium)
 *   swell                          slow overall intensity (musical peaks / phrases)
 *   activity                       0 when silent/stopped → 1 while sound is playing
 *   dhol, qawwali                  smoothed visual-mode weights (sum ≈ 1)
 *   level, treble                  legacy aliases of energy and high
 */

const BANDS = {
  bass: [30, 150],
  lowMid: [150, 500],
  mid: [500, 2000],
  high: [2000, 10000],
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const approach = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt))

export class AudioAnalyzer {
  constructor(analyser, sampleRate) {
    this.analyser = analyser
    this.freqData = new Uint8Array(analyser.frequencyBinCount)
    this.prevFreq = new Uint8Array(analyser.frequencyBinCount)
    this.timeData = new Float32Array(analyser.fftSize)
    const hz = sampleRate / analyser.fftSize
    const bin = (f) => Math.max(1, Math.min(analyser.frequencyBinCount - 1, Math.round(f / hz)))
    this.bins = Object.fromEntries(Object.entries(BANDS).map(([k, [a, b]]) => [k, [bin(a), Math.max(bin(a) + 1, bin(b))]]))
    this.peaks = { bass: 0.2, lowMid: 0.2, mid: 0.2, high: 0.1, energy: 0.05 }
    this.raw = { bass: 0, lowMid: 0, mid: 0, high: 0 }
    this.lowPrev = 0
    this.lowAvg = 0
    this.lowDev = 0.02
    // Beats from the audio-thread onset detector (AudioWorklet), when available.
    this.externalBeats = false
    this.beatQueue = []
    this.beatTimes = []
    this.eFast = 0
    this.eSlow = 0
    this.score = 0.5
    this.detected = null
    this.lastTime = 0
    this.lastBeatMs = 0
    this.f = {
      bass: 0, lowMid: 0, mid: 0, high: 0, energy: 0, beat: 0, beatId: 0,
      lastBeatTime: -100, lastBeatStrength: 0, surge: 0, vocal: 0, swell: 0,
      activity: 0, dhol: 0.4, qawwali: 0.6, level: 0, treble: 0, beatRate: 0,
    }
  }

  _band(key) {
    const [a, b] = this.bins[key]
    let s = 0
    for (let i = a; i < b; i++) s += this.freqData[i]
    return s / ((b - a) * 255)
  }

  /**
   * @param {number} nowMs     performance.now()
   * @param {boolean} live     whether a source is currently producing sound
   * @param {'dhol'|'qawwali'|null} forcedMode   explicit visual mode (from UI or track tag)
   */
  update(nowMs, live, forcedMode) {
    const f = this.f
    const dt = Math.min(0.25, Math.max(0.001, (nowMs - (this.lastTime || nowMs - 16)) / 1000))
    this.lastTime = nowMs
    f.activity = approach(f.activity, live ? 1 : 0, live ? 4 : 2, dt)
    f.beat *= Math.exp(-dt * 4.5)
    f.surge *= Math.exp(-dt * 3)

    if (!live) {
      this.beatQueue.length = 0
      const k = Math.exp(-dt * 4)
      for (const key of ['bass', 'lowMid', 'mid', 'high', 'energy', 'vocal', 'swell']) f[key] *= k
      this._legacy()
      this._weights(dt, forcedMode)
      return f
    }

    this.analyser.getByteFrequencyData(this.freqData)
    this.analyser.getFloatTimeDomainData(this.timeData)

    // ---- band energies with adaptive normalisation --------------------
    for (const key of ['bass', 'lowMid', 'mid', 'high']) {
      const raw = this._band(key)
      this.raw[key] = raw
      this.peaks[key] = Math.max(raw, this.peaks[key] * Math.exp(-dt * 0.12), 0.06)
      const n = clamp01(raw / this.peaks[key]) ** 1.6 // expand contrast
      f[key] = approach(f[key], n, n > f[key] ? 28 : 6, dt)
    }

    // ---- overall energy (RMS) ------------------------------------------
    let sum = 0
    for (let i = 0; i < this.timeData.length; i++) sum += this.timeData[i] * this.timeData[i]
    const rms = Math.sqrt(sum / this.timeData.length)
    this.peaks.energy = Math.max(rms, this.peaks.energy * Math.exp(-dt * 0.12), 0.01)
    const e = clamp01(rms / this.peaks.energy)
    f.energy = approach(f.energy, e, e > f.energy ? 20 : 5, dt)

    // ---- sudden volume change -------------------------------------------
    this.eFast = approach(this.eFast, e, 20, dt)
    this.eSlow = approach(this.eSlow, e, 0.8, dt)
    f.surge = Math.max(f.surge, clamp01((this.eFast - this.eSlow - 0.08) * 3))

    // ---- slow envelopes ----------------------------------------------------
    f.vocal = approach(f.vocal, clamp01(f.mid * 0.65 + f.lowMid * 0.35), 3, dt)
    f.swell = approach(f.swell, e, 1.6, dt)

    // ---- beat detection ---------------------------------------------------
    // Preferred: onsets found on the audio thread (exact, frame-rate independent).
    if (this.externalBeats) {
      if (this.beatQueue.length) {
        let strongest = 0
        for (const b of this.beatQueue) {
          strongest = Math.max(strongest, b)
          this.beatTimes.push(nowMs)
        }
        this.beatQueue.length = 0
        if (f.bass > 0.1) this._beat(strongest, nowMs)
      }
    }
    // Fallback (no AudioWorklet): per-frame detection on the low band.
    // Low-band energy compared with its own recent average and spread. This is
    // robust to frame rate (works at 20 fps as well as 120 fps): a beat is a
    // rising low-end that jumps clearly above the running level.
    const low = this.raw.bass * 0.75 + this.raw.lowMid * 0.25
    const rising = low - this.lowPrev
    this.lowPrev = low
    const threshold = this.lowAvg + Math.max(0.035, this.lowDev * 1.4)
    if (!this.externalBeats && low > threshold && rising > 0.012 && nowMs - this.lastBeatMs > 170 && f.bass > 0.15) {
      this.beatTimes.push(nowMs)
      this._beat(clamp01(0.45 + ((low - this.lowAvg) / (this.lowAvg + 0.05)) * 0.6), nowMs)
    }
    this.lowAvg = approach(this.lowAvg, low, 1.2, dt)
    this.lowDev = approach(this.lowDev, Math.abs(low - this.lowAvg), 1.2, dt)
    while (this.beatTimes.length && nowMs - this.beatTimes[0] > 5000) this.beatTimes.shift()
    f.beatRate = this.beatTimes.length / 5

    // ---- style classification (percussive dhol vs voice-led qawwali) -----
    // Uses the *raw* spectral balance (normalised bands would hide it) plus beat rate.
    const perc = clamp01((f.beatRate - 0.8) / 1.6)
    const r = this.raw
    const bassDominance = r.bass / (r.bass + r.mid + r.high + 1e-3)
    const score = clamp01(perc * 0.55 + clamp01((bassDominance - 0.4) / 0.35) * 0.45)
    this.score = approach(this.score, score, 0.6, dt)
    if (this.score > 0.58) this.detected = 'dhol'
    else if (this.score < 0.42) this.detected = 'qawwali'

    this._legacy()
    this._weights(dt, forcedMode)
    return f
  }

  _beat(strength, nowMs) {
    const f = this.f
    f.beat = Math.max(f.beat, strength)
    f.beatId++
    f.lastBeatTime = nowMs / 1000
    f.lastBeatStrength = strength
    this.lastBeatMs = nowMs
  }

  /** Called from the AudioWorklet message handler. */
  pushBeat(strength) {
    if (this.beatQueue.length < 32) this.beatQueue.push(strength)
  }

  _weights(dt, forcedMode) {
    const mode = forcedMode || this.detected
    const tD = mode === 'dhol' ? 1 : mode === 'qawwali' ? 0 : 0.4
    this.f.dhol = approach(this.f.dhol, tD, 1.4, dt)
    this.f.qawwali = approach(this.f.qawwali, 1 - tD, 1.4, dt)
  }

  _legacy() {
    this.f.level = this.f.energy
    this.f.treble = this.f.high
  }

  resetDetection() {
    this.detected = null
    this.score = 0.5
    this.beatTimes.length = 0
    this.lowAvg = 0
    this.lowPrev = 0
    this.beatQueue.length = 0
    // forget the previous source's loudness so a quiet mic or recording isn't
    // judged against a loud track that played before it
    this.peaks = { bass: 0.2, lowMid: 0.2, mid: 0.2, high: 0.1, energy: 0.05 }
  }
}

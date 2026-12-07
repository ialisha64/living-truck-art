/**
 * Generative music styles rendered live with Web Audio — no audio files.
 * Each style exposes `setup(voice)` for continuous sounds (drones, voices)
 * and `step(voice, step, time, state)` called by a lookahead scheduler.
 *
 *  raag     — tanpura drone + plucked melody in Raag Yaman + dholak
 *  dhol     — bhangra-style dhol "chaal" (dagga bass + tilli treble) with tumbi riff
 *  qawwali  — harmonium chords, a gliding formant "voice", tabla theka and hand claps
 */

const YAMAN = [1, 9 / 8, 5 / 4, 45 / 32, 3 / 2, 27 / 16, 15 / 8]
const BILAWAL = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8]
const KAFI = [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 5 / 3, 9 / 5]

const freqOf = (sa, scale, degree) => {
  const oct = Math.floor(degree / scale.length)
  const idx = ((degree % scale.length) + scale.length) % scale.length
  return sa * scale[idx] * 2 ** oct
}

/* ------------------------------------------------------------------ */
/* Percussion & instrument helpers                                     */
/* ------------------------------------------------------------------ */
function noiseBuffer(ctx, seconds, shape = 3) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds))
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** shape
  return buf
}

/** Pitched membrane hit (dhol dagga, dholak, tabla bayan). */
function drum(ctx, out, t, { from = 150, to = 55, decay = 0.35, gain = 0.6, type = 'sine' }) {
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + decay * 0.6)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + decay + 0.05)
}

/** Filtered noise burst (tilli stick, claps, tabla "ka"). */
function noiseHit(ctx, out, t, { freq = 2400, q = 3, gain = 0.4, length = 0.08, type = 'bandpass' }) {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx, length)
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = ctx.createGain()
  g.gain.value = gain
  src.connect(f).connect(g).connect(out)
  src.start(t)
}

/** Plucked string (sitar-ish / tumbi). */
function pluck(ctx, voice, t, freq, { gain = 0.14, decay = 1.1, type = 'triangle', send = true }) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.001, t + decay)
  const o1 = ctx.createOscillator()
  o1.type = type
  o1.frequency.setValueAtTime(freq * 1.01, t)
  o1.frequency.exponentialRampToValueAtTime(freq, t + 0.06) // tiny meend
  const o2 = ctx.createOscillator()
  o2.type = 'sine'
  o2.frequency.value = freq * 2
  const g2 = ctx.createGain()
  g2.gain.value = 0.3
  o1.connect(g)
  o2.connect(g2).connect(g)
  g.connect(voice.master)
  if (send) g.connect(voice.delay)
  o1.start(t)
  o2.start(t)
  o1.stop(t + decay + 0.1)
  o2.stop(t + decay + 0.1)
}

/** Tanpura-like drone on Sa and Pa with a slowly sweeping filter. */
function drone(ctx, voice, sa, { gain = 0.05, cutoff = 700 } = {}) {
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = cutoff
  f.Q.value = 6
  const g = ctx.createGain()
  g.gain.value = gain
  f.connect(g).connect(voice.master)
  const lfo = ctx.createOscillator()
  const lfoGain = ctx.createGain()
  lfo.frequency.value = 0.18
  lfoGain.gain.value = cutoff * 0.5
  lfo.connect(lfoGain).connect(f.frequency)
  lfo.start()
  const oscs = [sa / 2, (sa * 3) / 4, sa / 2 + 0.6, sa].map((fr) => {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = fr
    o.connect(f)
    o.start()
    return o
  })
  voice.oscs.push(lfo, ...oscs)
  voice.nodes.push(f, g, lfoGain)
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */
const RAAG_RHYTHM = ['D', null, 'n', 'D', 'n', null, 'D', 'n']

// 16-step dhol chaal: dagga (bass) accents + tilli (treble) fills
const DAGGA = [1, 0, 0, 0.6, 0, 0, 1, 0, 0, 0, 0.9, 0, 0, 0.55, 0, 0]
const TILLI = [0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1]
const TUMBI = [7, null, 9, null, 7, 8, 7, null, 4, null, 7, null, 6, 7, 4, null]

// Keherwa theka for tabla
const THEKA = ['dha', 'ge', 'na', 'ti', 'na', 'ka', 'dhi', 'na']
const CHORDS = [
  [0, 2, 4],
  [3, 5, 7],
  [4, 6, 8],
  [0, 2, 4],
]

export const STYLES = {
  raag: {
    bpm: 96,
    stepsPerBeat: 2,
    sa: 146.83,
    setup(ctx, v) {
      drone(ctx, v, this.sa)
    },
    step(ctx, v, step, t, st) {
      if (Math.random() < (step % 2 === 0 ? 0.85 : 0.45)) {
        const move = [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]
        st.degree = Math.max(-3, Math.min(10, (st.degree ?? 0) + move))
        pluck(ctx, v, t, freqOf(this.sa * 2, YAMAN, st.degree), {})
      }
      const hit = RAAG_RHYTHM[step % RAAG_RHYTHM.length]
      if (hit === 'D') drum(ctx, v.master, t, { from: 150, to: 55, decay: 0.35, gain: 0.55 })
      else if (hit === 'n') noiseHit(ctx, v.master, t, { freq: 2400, q: 3, gain: 0.5 })
    },
  },

  dhol: {
    bpm: 108,
    stepsPerBeat: 4,
    sa: 110,
    setup(ctx, v) {
      drone(ctx, v, this.sa, { gain: 0.025, cutoff: 500 })
    },
    step(ctx, v, step, t) {
      const s = step % 16
      const bar = Math.floor(step / 16) % 4
      const fill = bar === 3 && s >= 8
      // dagga — the deep bass side, played with a heavy stick
      const accent = fill ? (s % 2 === 0 ? 0.8 : 0) : DAGGA[s]
      if (accent) {
        drum(ctx, v.master, t, { from: 110, to: 46, decay: 0.5, gain: 0.95 * accent })
        noiseHit(ctx, v.master, t, { freq: 180, q: 0.7, gain: 0.5 * accent, length: 0.05, type: 'lowpass' })
      }
      // tilli — the bright side, played with a thin cane
      if (fill || TILLI[s]) {
        const g = fill ? 0.18 + (s - 8) * 0.04 : 0.32
        noiseHit(ctx, v.master, t, { freq: 3200, q: 2.5, gain: g, length: 0.05 })
        drum(ctx, v.master, t, { from: 620, to: 480, decay: 0.07, gain: g * 0.5, type: 'triangle' })
      }
      // tumbi riff (only on the first two bars of each phrase)
      if (bar < 2 && TUMBI[s] != null) {
        pluck(ctx, v, t, freqOf(this.sa * 2, BILAWAL, TUMBI[s]), { gain: 0.06, decay: 0.28, type: 'square', send: false })
      }
    },
  },

  qawwali: {
    bpm: 84,
    stepsPerBeat: 2,
    sa: 130.81,
    setup(ctx, v) {
      drone(ctx, v, this.sa, { gain: 0.03, cutoff: 600 })
      // A gliding, vowel-filtered "voice" (sawtooth through formant filters)
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = this.sa * 2
      const vib = ctx.createOscillator()
      const vibGain = ctx.createGain()
      vib.frequency.value = 5.4
      vibGain.gain.value = 4
      vib.connect(vibGain).connect(o.frequency)
      const env = ctx.createGain()
      env.gain.value = 0
      const formants = [
        [800, 9, 1],
        [1150, 10, 0.6],
        [2900, 12, 0.25],
      ].map(([f, q, g]) => {
        const bp = ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.value = f
        bp.Q.value = q
        const gg = ctx.createGain()
        gg.gain.value = g * 2.2
        o.connect(bp).connect(gg).connect(env)
        return [bp, gg]
      })
      env.connect(v.master)
      env.connect(v.delay)
      o.start()
      vib.start()
      v.oscs.push(o, vib)
      v.nodes.push(vibGain, env, ...formants.flat())
      v.voice = { osc: o, env }
      // Harmonium bus
      const hf = ctx.createBiquadFilter()
      hf.type = 'lowpass'
      hf.frequency.value = 1500
      const hg = ctx.createGain()
      hg.gain.value = 0.5
      hf.connect(hg).connect(v.master)
      v.harmonium = hf
      v.nodes.push(hf, hg)
    },
    step(ctx, v, step, t, st) {
      const s = step % 8
      const bar = Math.floor(step / 8)
      const stepDur = 60 / this.bpm / this.stepsPerBeat

      // Harmonium chord every 2 bars
      if (s === 0 && bar % 2 === 0) {
        const chord = CHORDS[(bar / 2) % CHORDS.length]
        const len = stepDur * 16
        chord.forEach((deg) => {
          ;[0, 2.5].forEach((detune) => {
            const o = ctx.createOscillator()
            o.type = 'sawtooth'
            o.frequency.value = freqOf(this.sa, KAFI, deg) + detune * 0.3
            const g = ctx.createGain()
            g.gain.setValueAtTime(0, t)
            g.gain.linearRampToValueAtTime(0.03, t + 0.12)
            g.gain.setValueAtTime(0.03, t + len - 0.3)
            g.gain.linearRampToValueAtTime(0, t + len)
            o.connect(g).connect(v.harmonium)
            o.start(t)
            o.stop(t + len + 0.05)
          })
        })
      }

      // Voice: sing for 3 bars, breathe for 1; intensity builds across phrases
      const phraseBar = bar % 4
      const env = v.voice.env.gain
      if (s === 0) {
        if (phraseBar === 0) {
          const peak = 0.12 + ((Math.floor(bar / 4) % 3) * 0.05)
          env.cancelScheduledValues(t)
          env.setTargetAtTime(peak, t, 0.35)
        } else if (phraseBar === 3) {
          env.cancelScheduledValues(t)
          env.setTargetAtTime(0, t, 0.25)
        }
      }
      if (phraseBar < 3 && (s % 2 === 0 || Math.random() < 0.25)) {
        const move = [-2, -1, 0, 1, 1, 2][Math.floor(Math.random() * 6)]
        st.degree = Math.max(0, Math.min(11, (st.degree ?? 7) + move))
        // meend — glide into the next note
        v.voice.osc.frequency.setTargetAtTime(freqOf(this.sa * 2, KAFI, st.degree), t, 0.07)
      }

      // Tabla theka
      const bol = THEKA[s]
      if (bol === 'dha' || bol === 'dhi') {
        drum(ctx, v.master, t, { from: 130, to: 70, decay: 0.4, gain: 0.55 })
        drum(ctx, v.master, t, { from: 700, to: 660, decay: 0.18, gain: 0.12 })
      } else if (bol === 'ge') {
        drum(ctx, v.master, t, { from: 100, to: 75, decay: 0.3, gain: 0.3 })
      } else if (bol === 'na') {
        drum(ctx, v.master, t, { from: 690, to: 650, decay: 0.16, gain: 0.14 })
        noiseHit(ctx, v.master, t, { freq: 4000, q: 4, gain: 0.08, length: 0.03 })
      } else {
        noiseHit(ctx, v.master, t, { freq: 2600, q: 3, gain: 0.15, length: 0.04 })
      }

      // Taali — hand claps on beats 2 and 4, a few hands slightly apart
      if (s === 2 || s === 6) {
        for (let k = 0; k < 3; k++) {
          noiseHit(ctx, v.master, t + k * 0.011, { freq: 1300 + k * 200, q: 1.6, gain: 0.22, length: 0.06 })
        }
      }
    },
  },
}

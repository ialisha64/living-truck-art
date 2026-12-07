import { useRef } from 'react'
import { useAnimationFrame } from '../../hooks/useAnimationFrame'

/**
 * A circular, truck-art inspired spectrum: each frequency band is a ring
 * of the flower.
 *   bass     → 8 broad inner petals          (rose / saffron)
 *   low-mid  → 12 petals                     (marigold / rose)
 *   mid      → 24 slender petals             (turquoise / emerald)
 *   treble   → a garland of 48 beads         (gold / royal blue)
 *   energy   → the gilded outer arc, beats → a radiating ring
 * Petals are mirrored so the flower stays symmetrical.
 */
const RINGS = [
  { band: 'bass', n: 8, base: 0.13, len: 0.24, width: 0.11, colors: ['#ff2e88', '#ff8a1f'] },
  { band: 'lowMid', n: 12, base: 0.17, len: 0.26, width: 0.065, colors: ['#ffd31a', '#ff2e88'], offset: 0.5 },
  { band: 'mid', n: 24, base: 0.27, len: 0.24, width: 0.03, colors: ['#18d6c8', '#1fd17a'] },
]
const BEADS = 48
const BEAD_COLORS = ['#ffd31a', '#2f5bff', '#ff2e88', '#18d6c8']

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)

function petalPath(ctx, base, len, w) {
  ctx.beginPath()
  ctx.moveTo(0, -base)
  ctx.bezierCurveTo(w, -base - len * 0.3, w * 0.8, -base - len * 0.8, 0, -base - len)
  ctx.bezierCurveTo(-w * 0.8, -base - len * 0.8, -w, -base - len * 0.3, 0, -base)
  ctx.closePath()
}

export default function FloralSpectrum({ engine, active, metersRef }) {
  const canvasRef = useRef()
  const smooth = useRef({
    bass: new Float32Array(4),
    lowMid: new Float32Array(6),
    mid: new Float32Array(12),
    high: new Float32Array(BEADS / 2),
    rot: 0,
  })

  useAnimationFrame((now, dt) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    const f = engine.getLevels()
    const data = engine.getFrequencyData()
    const bins = engine.bins
    const peaks = engine.analyzer?.peaks
    const act = f.activity
    const S = smooth.current
    const R = Math.min(w, h) / 2
    const cx = w / 2
    const cy = h / 2
    const t = now / 1000

    // Sample a band into n mirrored values, normalised by the analyser's adaptive peak
    const sample = (band, out) => {
      const [a, b] = bins[band]
      const n = out.length
      const peak = peaks ? peaks[band] : 0.5
      for (let j = 0; j < n; j++) {
        const lo = a + Math.floor(((b - a) * j) / n)
        const hi = Math.max(lo + 1, a + Math.floor(((b - a) * (j + 1)) / n))
        let s = 0
        for (let i = lo; i < hi; i++) s += data[i]
        const v = act > 0.02 ? clamp01(s / ((hi - lo) * 255) / Math.max(peak, 0.05)) ** 1.3 * act : 0
        // gentle idle shimmer so the flower never looks dead
        const idle = (1 - act) * (0.12 + 0.06 * Math.sin(t * 1.6 + j * 0.8))
        const target = Math.max(v, idle)
        out[j] += (target - out[j]) * (target > out[j] ? 1 - Math.exp(-dt * 30) : 1 - Math.exp(-dt * 7))
      }
    }
    sample('bass', S.bass)
    sample('lowMid', S.lowMid)
    sample('mid', S.mid)
    sample('high', S.high)
    S.rot += dt * (0.05 + f.energy * 0.25 * act)

    ctx.save()
    ctx.translate(cx, cy)

    // Static ornament: dotted guide circles
    ctx.setLineDash([2, 6])
    ctx.strokeStyle = 'rgba(255, 211, 26, 0.28)'
    ;[0.3, 0.55, 0.72].forEach((k) => {
      ctx.beginPath()
      ctx.arc(0, 0, R * k, 0, Math.PI * 2)
      ctx.stroke()
    })
    ctx.setLineDash([])

    // Beat ripple
    const since = t - f.lastBeatTime
    if (since >= 0 && since < 1.2 && act > 0.1) {
      const p = since / 1.2
      ctx.strokeStyle = `rgba(255, 46, 136, ${(1 - p) ** 2 * f.lastBeatStrength * 0.9})`
      ctx.lineWidth = 2 + (1 - p) * 4
      ctx.beginPath()
      ctx.arc(0, 0, R * (0.15 + p * 0.75), 0, Math.PI * 2)
      ctx.stroke()
      ctx.lineWidth = 1
    }

    ctx.globalCompositeOperation = 'lighter'
    ctx.rotate(S.rot)

    // Petal rings (outermost first so inner petals sit on top)
    for (let r = RINGS.length - 1; r >= 0; r--) {
      const ring = RINGS[r]
      const vals = S[ring.band]
      const half = vals.length
      for (let i = 0; i < ring.n; i++) {
        const k = i < half ? i : ring.n - 1 - i // mirror
        const v = vals[Math.min(k, half - 1)]
        const a = ((i + (ring.offset ?? 0)) / ring.n) * Math.PI * 2
        ctx.save()
        ctx.rotate(a)
        const len = R * (0.05 + v * ring.len)
        const base = R * ring.base
        const g = ctx.createLinearGradient(0, -base, 0, -base - len)
        g.addColorStop(0, ring.colors[i % 2])
        g.addColorStop(1, ring.colors[(i + 1) % 2] + '22')
        ctx.fillStyle = g
        ctx.globalAlpha = 0.55 + v * 0.45
        petalPath(ctx, base, len, R * ring.width * (0.7 + v * 0.3))
        ctx.fill()
        ctx.restore()
      }
    }
    ctx.globalAlpha = 1

    // Treble bead garland
    for (let i = 0; i < BEADS; i++) {
      const k = i < BEADS / 2 ? i : BEADS - 1 - i
      const v = S.high[k]
      const a = (i / BEADS) * Math.PI * 2
      const rr = R * (0.6 + v * 0.07)
      ctx.fillStyle = BEAD_COLORS[i % BEAD_COLORS.length]
      ctx.globalAlpha = 0.45 + v * 0.55
      ctx.beginPath()
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, Math.max(0.5, R * (0.008 + v * 0.02)), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.rotate(-S.rot)

    // Energy arc: gilded, opening symmetrically from the top
    const e = clamp01(f.energy * act)
    ctx.lineCap = 'round'
    ctx.lineWidth = Math.max(2, R * 0.018)
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'
    ctx.beginPath()
    ctx.arc(0, 0, R * 0.8, 0, Math.PI * 2)
    ctx.stroke()
    if (e > 0.01) {
      const grad = ctx.createLinearGradient(-R, 0, R, 0)
      grad.addColorStop(0, '#18d6c8')
      grad.addColorStop(0.5, '#ffd31a')
      grad.addColorStop(1, '#ff2e88')
      ctx.strokeStyle = grad
      ctx.beginPath()
      ctx.arc(0, 0, R * 0.8, -Math.PI / 2 - e * Math.PI, -Math.PI / 2 + e * Math.PI)
      ctx.stroke()
    }
    ctx.lineCap = 'butt'
    ctx.lineWidth = 1

    // Central jewel swelling with bass and beats
    const jr = Math.max(1, R * (0.07 + f.bass * 0.04 * act + f.beat * 0.05))
    const jg = ctx.createRadialGradient(0, 0, 0, 0, 0, jr * 1.8)
    jg.addColorStop(0, '#fff3c4')
    jg.addColorStop(0.35, '#ffd31a')
    jg.addColorStop(0.7, '#ff2e88aa')
    jg.addColorStop(1, '#ff2e8800')
    ctx.fillStyle = jg
    ctx.beginPath()
    ctx.arc(0, 0, jr * 1.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
    ctx.restore()

    // DOM meters (no React state)
    const m = metersRef?.current
    if (m) {
      const set = (el, v) => el && (el.style.transform = `scaleY(${Math.max(0.03, clamp01(v))})`)
      set(m.bass, f.bass * act)
      set(m.mid, ((f.lowMid + f.mid) / 2) * act)
      set(m.treble, f.high * act)
      set(m.energy, f.energy * act)
      if (m.beat) m.beat.style.opacity = String(0.15 + f.beat * 0.85 * act)
    }
  }, active)

  return <canvas ref={canvasRef} className="h-full w-full" aria-hidden="true" />
}

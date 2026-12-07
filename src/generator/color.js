/** Small, dependency-free colour helpers (hex ⇄ HSL) for palette processing. */

const clamp01 = (v) => Math.min(1, Math.max(0, v))

export const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

export function rgbToHex([r, g, b]) {
  const h = (v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0')
  return `#${h(r)}${h(g)}${h(b)}`
}

export function rgbToHsl([r, g, b]) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h / 6, s, l]
}

export function hslToRgb([h, s, l]) {
  if (s === 0) return [l, l, l]
  const hue = (p, q, t) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  return [hue(p, q, h + 1 / 3), hue(p, q, h), hue(p, q, h - 1 / 3)]
}

/**
 * Colour intensity: < 1 softens toward muted pastel enamel, > 1 pushes
 * saturation and a touch of brightness for a vivid, freshly painted look.
 */
export function applyIntensity(hex, k) {
  if (k === 1) return hex
  const [h, s, l] = rgbToHsl(hexToRgb(hex))
  const s2 = clamp01(k < 1 ? s * (0.35 + 0.65 * k) : s + (1 - s) * (k - 1) * 0.9)
  const l2 = clamp01(k < 1 ? l + (0.62 - l) * (1 - k) * 0.5 : l * (1 + (k - 1) * 0.08))
  return rgbToHex(hslToRgb([h, s2, l2]))
}

export function mixHex(a, b, t) {
  const A = hexToRgb(a)
  const B = hexToRgb(b)
  return rgbToHex(A.map((v, i) => v + (B[i] - v) * t))
}

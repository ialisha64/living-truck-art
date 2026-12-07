import { applyIntensity, isHex } from './color'
import { FAMILIES } from './families'
import { PALETTE_BY_ID, PALETTES, COLOR_ROLES } from './palettes'
import { createRng, hashString } from './random'

/**
 * The procedural pattern engine.
 *
 *   design    — small, serialisable description chosen by the user:
 *               { version, family, seed, palette, colors, params }
 *   blueprint — the full geometric arrangement generated from a design
 *               (petal layers, ornament rings, feathers, core). Rendering
 *               components turn a blueprint into real 3D geometry.
 *
 * Generation is pure and deterministic: the same design always yields the
 * same blueprint. Only *structural* parameters affect the blueprint; scale,
 * rotation, colour intensity and colours are applied live by the renderer.
 */

export const DESIGN_VERSION = 1

export const PARAM_SPECS = {
  complexity: { label: 'Complexity', min: 1, max: 5, step: 1, structural: true, hint: 'Petal layers & ornament richness' },
  petals: { label: 'Petals', min: 6, max: 24, step: 1, structural: true, hint: 'Petals in the outer ring' },
  symmetry: { label: 'Symmetry', min: 4, max: 16, step: 1, structural: true, hint: 'Rotational segments' },
  density: { label: 'Ornament density', min: 0, max: 1, step: 0.05, structural: true, hint: 'Beads, stars, links & leaves' },
  feathers: { label: 'Feathers', min: 0, max: 24, step: 1, structural: true, hint: 'Peacock feathers around the bloom' },
  randomness: { label: 'Randomness', min: 0, max: 1, step: 0.05, structural: true, hint: 'Variation within the seed' },
  scale: { label: 'Scale', min: 0.6, max: 1.3, step: 0.01, structural: false, hint: 'Overall size' },
  rotation: { label: 'Rotation', min: -180, max: 180, step: 1, structural: false, hint: 'Degrees' },
  intensity: { label: 'Colour intensity', min: 0.4, max: 1.5, step: 0.05, structural: false, hint: 'Muted ↔ vivid' },
}
export const STRUCTURAL_PARAMS = Object.keys(PARAM_SPECS).filter((k) => PARAM_SPECS[k].structural)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
/** Round to a multiple of the symmetry so every ring repeats evenly. */
const multipleOf = (sym, target, min = 1) => sym * Math.max(min, Math.round(target / sym))

/* ================================================================== */
/* Designs                                                             */
/* ================================================================== */
export function createDesign(familyId = 'gul', seed) {
  const fam = FAMILIES[familyId] ?? FAMILIES.gul
  return {
    version: DESIGN_VERSION,
    family: fam.id,
    seed: seed ?? fam.seed,
    palette: fam.palette,
    colors: { ...PALETTE_BY_ID[fam.palette].colors },
    params: { ...fam.defaults },
  }
}

/** Random parameters & palette (same family) — reproducible from the seed. */
export function randomizeDesign(design, seed) {
  const rng = createRng(`${seed}|randomize`)
  const pal = rng.pick(PALETTES)
  const sym = rng.pick([5, 6, 7, 8, 8, 9, 10, 12, 12, 16])
  return {
    ...design,
    seed,
    palette: pal.id,
    colors: { ...pal.colors },
    params: {
      complexity: rng.int(2, 5),
      petals: clamp(multipleOf(sym, rng.int(8, 22)), 6, 24),
      symmetry: sym,
      density: Math.round(rng.range(0.3, 1) * 20) / 20,
      feathers: design.family === 'mor' ? rng.int(12, 24) : rng.chance(0.45) ? rng.int(8, 20) : 0,
      randomness: Math.round(rng.range(0.15, 0.7) * 20) / 20,
      scale: 1,
      rotation: 0,
      intensity: Math.round(rng.range(0.9, 1.25) * 20) / 20,
    },
  }
}

/** Validate & clamp untrusted input (imports, localStorage). Throws on unusable data. */
export function normalizeDesign(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('This file does not contain a design.')
  const d = raw.design && typeof raw.design === 'object' ? raw.design : raw
  if (!FAMILIES[d.family]) throw new Error(`Unknown motif family “${String(d.family).slice(0, 30)}”.`)
  const base = createDesign(d.family)
  const seed = typeof d.seed === 'string' && d.seed.trim() ? d.seed.trim().slice(0, 64) : base.seed
  const palette = typeof d.palette === 'string' && (PALETTE_BY_ID[d.palette] || d.palette === 'custom') ? d.palette : base.palette
  const fallback = PALETTE_BY_ID[palette]?.colors ?? base.colors
  const colors = {}
  for (const { id } of COLOR_ROLES) colors[id] = isHex(d.colors?.[id]) ? d.colors[id].toLowerCase() : fallback[id]
  const params = {}
  for (const [k, spec] of Object.entries(PARAM_SPECS)) {
    const v = Number(d.params?.[k])
    params[k] = Number.isFinite(v) ? clamp(Math.round(v / spec.step) * spec.step, spec.min, spec.max) : base.params[k]
    if (spec.step < 1) params[k] = Math.round(params[k] * 1000) / 1000
  }
  return { version: DESIGN_VERSION, family: d.family, seed, palette, colors, params }
}

/** Key that changes only when the geometry must be regenerated. */
export function structuralKey(design, detail = 'high') {
  const p = design.params
  return [design.family, design.seed, detail, ...STRUCTURAL_PARAMS.map((k) => p[k])].join('|')
}

/* ================================================================== */
/* Colour resolution                                                   */
/* ================================================================== */
/**
 * Turn a design's palette into the colour object used by the renderer.
 * It also fills the classic preset fields (layers, rings, beads…) so every
 * existing component (halo, particles, lighting, beat effects) just works.
 */
export function resolveColors(design) {
  const k = design.params.intensity ?? 1
  const c = {}
  for (const { id } of COLOR_ROLES) c[id] = applyIntensity(design.colors[id], k)
  const fam = FAMILIES[design.family]
  return {
    id: `design-${hashString(JSON.stringify(c))}`,
    name: fam.name,
    subtitle: fam.tagline,
    shape: 'pointed',
    roles: c,
    layers: [
      [c.primary, c.secondary],
      [c.highlight, c.accent],
      [c.jewel, c.primary],
      [c.leaf, c.highlight],
    ],
    insets: [c.highlight, c.jewel, c.highlight, c.primary],
    rings: [c.gold, c.accent, c.primary],
    beads: [c.gold, c.primary, c.accent, c.leaf, c.jewel],
    core: c.gold,
    glow: c.glow,
    particles: [c.gold, c.primary, c.accent, c.secondary],
  }
}

/* ================================================================== */
/* Blueprint generation                                                */
/* ================================================================== */
export function generateBlueprint(design, { detail = 'high' } = {}) {
  const fam = FAMILIES[design.family]
  const P = design.params
  const R = P.randomness
  const sym = Math.round(P.symmetry)
  const low = detail === 'low'
  const rng = createRng(`${design.seed}|${fam.id}`)

  /* ---- petal layers ------------------------------------------------ */
  const lr = rng.fork('layers')
  const nLayers = clamp(fam.baseLayers + Math.round(P.complexity) - 2, 2, low ? 4 : 6)
  const outerLen = 2.05 * (1 + lr.jitter(0.1 * R))
  const innerLen = 0.62 * (1 + lr.jitter(0.12 * R))
  const layers = []
  for (let i = 0; i < nLayers; i++) {
    const t = nLayers === 1 ? 0 : i / (nLayers - 1) // 0 = outer, 1 = inner
    const length = outerLen * (innerLen / outerLen) ** t
    const count = Math.min(48, multipleOf(sym, P.petals * (1 - 0.5 * t)))
    const crowd = Math.sqrt(clamp(16 / count, 0.55, 1.3))
    const width = length * lerp(fam.widthRatio[0], fam.widthRatio[1], t) * crowd * (1 + lr.jitter(0.15 * R))
    const template = fam.shapes[i % fam.shapes.length]
    const c = template.map((v) => +(v * (1 + lr.jitter(0.18 * R))).toFixed(3))
    const dir = i % 2 ? -1 : 1
    layers.push({
      count,
      radius: lerp(0.5, 0.22, t),
      length: +length.toFixed(3),
      width: +width.toFixed(3),
      tilt: +(lerp(fam.tilt[0], fam.tilt[1], t ** 1.1) + lr.jitter(0.12 * R)).toFixed(3),
      z: +lerp(-0.3, 0.1, t).toFixed(3),
      speed: dir * (0.05 + t * 0.15) * (1 + lr.jitter(0.3 * R)),
      offset: i % 2 ? Math.PI / count : 0,
      shape: { c, key: c.join(',') },
      colorRoles: fam.roles[i % fam.roles.length],
      insetRole: fam.insets[i % fam.insets.length],
      edgeColor: i % 2 ? '#ffffff' : '#fff2b0',
    })
  }

  /* ---- ornaments ---------------------------------------------------- */
  const orn = buildOrnaments(fam.id, rng.fork('ornaments'), { sym, d: P.density, c: Math.round(P.complexity), R, low, feathers: P.feathers > 0 })

  /* ---- peacock feathers --------------------------------------------- */
  const fr = rng.fork('feathers')
  const featherCount = Math.round(P.feathers * (low ? 0.75 : 1))
  const feathers =
    featherCount > 0
      ? {
          count: featherCount,
          base: fam.id === 'mor' ? 2.45 : 2.55,
          length: +(1.5 * (1 + fr.jitter(0.12 * R))).toFixed(3),
          width: +(0.42 * clamp(14 / featherCount, 0.7, 1.15) * (1 + fr.jitter(0.1 * R))).toFixed(3),
        }
      : null

  /* ---- core --------------------------------------------------------- */
  const starPoints = fam.id === 'chamak' || fam.id === 'shahkar' ? 8 : clamp(sym, 5, 12)

  return {
    id: structuralKey(design, detail),
    structKey: structuralKey(design, detail),
    family: fam.id,
    symmetry: sym,
    layers,
    ornaments: orn,
    feathers,
    core: { starPoints },
  }
}

/**
 * Ornament rings for each family. Every ring repeats a multiple of the
 * symmetry count, so the whole composition stays balanced.
 * Radii (world units): petals reach ≈ 2.5, feathers start ≈ 2.5, frame ≈ 4.15.
 */
function buildOrnaments(family, rng, { sym, d, c, R, low, feathers }) {
  const list = []
  const k = low ? 0.7 : 1
  const n = (target, min = 1) => multipleOf(sym, target * k, min)
  const frame = feathers ? 4.15 : 3.6

  const beads = (radius, target, size = 0.055, z = -0.28) =>
    list.push({ type: 'beads', radius, count: n(target), size, z, roles: ['gold', 'primary', 'accent', 'leaf', 'jewel'] })
  const circle = (radius, role, z = -0.3) => list.push({ type: 'circle', radius, role, z })
  const scallop = (inner, outer, role, target = 28) => list.push({ type: 'scallop', inner, outer, scallops: n(target), role, z: -0.42 })
  const vines = (opts) =>
    list.push({
      type: 'vines',
      count: sym,
      inner: 1.75,
      outer: 3.3,
      curl: 0.35 + rng.range(0, 0.35) + R * rng.jitter(0.15),
      wave: rng.range(0.4, 1.1),
      leaves: Math.round(2 + d * 3),
      leafSize: rng.range(0.15, 0.21),
      leafShape: 'almond',
      thickness: 0.022,
      z: -0.36,
      vineRole: 'leaf',
      leafRoles: ['leaf', 'accent'],
      tipRole: 'gold',
      ...opts,
    })

  switch (family) {
    case 'gul':
      scallop(2.62, 2.86, 'primary')
      vines()
      beads(2.42, 28 + d * 28)
      circle(2.32, 'accent')
      if (c >= 3) circle(3.38, 'gold', -0.4)
      beads(0.62, 24, 0.035, 0.18)
      break

    case 'mor':
      vines({ inner: 1.9, outer: 3.45, curl: 0.7 + rng.range(0, 0.4), leaves: 0, tipRole: 'jewel', vineRole: 'accent', thickness: 0.018, wave: 1.3 })
      scallop(2.6, 2.78, 'jewel', 36)
      beads(2.42, 32 + d * 24, 0.05)
      circle(2.3, 'gold')
      beads(0.62, 18, 0.035, 0.18)
      break

    case 'kanwal':
      for (let i = 0; i < 2 + c; i++) circle(2.3 + i * 0.19, i % 2 ? 'jewel' : 'accent', -0.34 - i * 0.02)
      vines({ inner: 2.15, outer: 2.95, curl: 0.12, wave: 0.3, leaves: 1, leafSize: 0.34 + d * 0.08, leafShape: 'pad', vineRole: 'leaf', leafRoles: ['leaf', 'leaf'], tipRole: 'primary' })
      beads(2.52, 20 + d * 30, 0.045, -0.3)
      if (c >= 4) scallop(3.25, 3.42, 'secondary', 40)
      break

    case 'chamak':
      list.push({ type: 'border', radius: 2.42, sides: n(32, 2), amp: 0.09, style: 'zigzag', role: 'gold', z: -0.3 })
      list.push({ type: 'stars', radius: 2.82, count: n(8 + d * 16), points: 8, size: 0.19 - d * 0.04, z: -0.34, roles: ['gold', 'highlight', 'primary', 'accent'] })
      list.push({ type: 'diamonds', radius: 3.22, count: n(16 + d * 24, 2), size: 0.085, z: -0.36 })
      list.push({ type: 'border', radius: 3.5, sides: sym * 2, amp: 0.18, style: 'polygon', role: 'accent', z: -0.38 })
      circle(2.3, 'highlight')
      if (c >= 4) list.push({ type: 'stars', radius: 0.64, count: sym, points: 4, size: 0.07, z: 0.16, roles: ['gold', 'highlight'] })
      break

    case 'zanjeer':
      list.push({ type: 'chain', radius: 2.5, links: 2 * Math.round((28 + d * 36) * k * 0.5), role: 'gold', z: -0.3 })
      list.push({ type: 'bells', radius: 3.02, count: n(sym), size: 0.24, role: 'gold', clapperRole: 'primary', z: -0.32 })
      beads(2.3, 24 + d * 20, 0.045)
      list.push({ type: 'border', radius: 3.4, sides: sym * 4, amp: 0.07, style: 'wave', role: 'secondary', z: -0.38 })
      if (c >= 4) list.push({ type: 'chain', radius: 3.62, links: 2 * Math.round((40 + d * 30) * k * 0.5), role: 'gold', z: -0.4 })
      break

    case 'shahkar':
    default:
      scallop(2.62, 2.88, 'primary', 32)
      vines({ inner: 1.8, outer: 3.15, leaves: Math.round(1 + d * 2) })
      beads(2.42, 32 + d * 24)
      list.push({ type: 'stars', radius: 3.08, count: n(sym), points: 8, size: 0.15, z: -0.36, roles: ['gold', 'highlight', 'jewel'] })
      list.push({ type: 'chain', radius: 3.42, links: 2 * Math.round((44 + d * 20) * k * 0.5), role: 'gold', z: -0.4 })
      if (!feathers || c >= 5) list.push({ type: 'diamonds', radius: 3.72, count: n(sym * 2, 2), size: 0.08, z: -0.42 })
      circle(2.3, 'gold')
      beads(0.62, 24, 0.035, 0.18)
      break
  }

  list.push({ type: 'frame', radius: frame, role: 'primary', z: -0.55 })
  return list
}

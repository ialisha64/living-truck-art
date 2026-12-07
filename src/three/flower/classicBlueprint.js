/**
 * The original hand-tuned flower (Stage 1), expressed as a blueprint so the
 * six classic motif presets render through the same pipeline as generated
 * designs — and look exactly as before.
 */
const LAYERS = [
  { count: 16, radius: 0.5, length: 2.05, width: 0.5, tilt: 0.1, z: -0.3, speed: 0.06 },
  { count: 12, radius: 0.42, length: 1.6, width: 0.52, tilt: 0.32, z: -0.16, speed: -0.09 },
  { count: 10, radius: 0.34, length: 1.12, width: 0.42, tilt: 0.58, z: -0.02, speed: 0.13 },
  { count: 8, radius: 0.24, length: 0.72, width: 0.32, tilt: 0.95, z: 0.08, speed: -0.2 },
]
const EDGE = ['#fff2b0', '#ffffff', '#fff2b0', '#ffffff']

export function classicBlueprint(shape, detail = 'high') {
  const key = `classic|${shape}|${detail}`
  return {
    id: key,
    structKey: key,
    family: 'classic',
    symmetry: 0, // 0 = classic free-form beat effects
    layers: LAYERS.map((l, i) => ({ ...l, shape, offset: i % 2 ? Math.PI / l.count : 0, edgeColor: EDGE[i] })),
    ornaments: [{ type: 'classic' }],
    feathers: { count: detail === 'high' ? 16 : 12, base: 2.5, length: 1.55, width: 0.42 },
    core: { starPoints: 8 },
  }
}

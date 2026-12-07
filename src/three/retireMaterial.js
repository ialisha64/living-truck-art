/**
 * Three.js destroys a shader program as soon as the last material using it is
 * disposed. Swapping designs disposed the old flower's materials, so going
 * back (e.g. "Back to presets") had to compile the same programs again — the
 * most expensive step of an artwork change.
 *
 * Replaced materials are therefore retired rather than disposed at once: the
 * most recent ones stay alive (they hold no geometry or textures, only their
 * compiled programs), and the oldest are disposed when the queue is full.
 */
const LIMIT = 240 // ≈ the materials of the last few designs across all canvases
const retired = []

export function retireMaterial(material) {
  if (!material || retired.includes(material)) return
  if (import.meta.env.DEV && window.__ltaCompare?.noRetire) return material.dispose() // A/B measurement only
  retired.push(material)
  while (retired.length > LIMIT) retired.shift().dispose()
}

/** Retire materials, dispose everything else (geometries, textures). */
export function release(resource) {
  if (!resource) return
  if (resource.isMaterial) retireMaterial(resource)
  else resource.dispose?.()
}

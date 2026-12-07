import { normalizeDesign } from './generate'

/**
 * Saved designs (localStorage) and JSON import/export.
 * All stored or imported data is validated with normalizeDesign before use.
 */
const KEY = 'living-truck-art.designs.v1'
const LAST_KEY = 'living-truck-art.lastDesign.v1'
const MAX_SAVED = 60

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

export function listSaved() {
  const raw = read(KEY)
  if (!Array.isArray(raw)) return []
  const out = []
  for (const e of raw) {
    try {
      out.push({ id: String(e.id), name: String(e.name || 'Untitled').slice(0, 60), createdAt: Number(e.createdAt) || 0, design: normalizeDesign(e.design) })
    } catch {
      /* skip corrupted entries */
    }
  }
  return out
}

function writeSaved(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    throw new Error('Your browser’s storage is full or disabled, so the design could not be saved.')
  }
}

export function saveDesign(name, design) {
  const list = listSaved()
  const entry = {
    id: `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: (name || '').trim().slice(0, 60) || `${design.family} · ${design.seed}`,
    createdAt: Date.now(),
    design: normalizeDesign(design),
  }
  writeSaved([entry, ...list].slice(0, MAX_SAVED))
  return entry
}

export function deleteSaved(id) {
  writeSaved(listSaved().filter((e) => e.id !== id))
}

export function rememberLast(design) {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify(design))
  } catch {
    /* non-critical */
  }
}

export function loadLast() {
  const raw = read(LAST_KEY)
  if (!raw) return null
  try {
    return normalizeDesign(raw)
  } catch {
    return null
  }
}

/** Serialise a design as a self-describing JSON document. */
export function exportDesignJSON(design, name) {
  return JSON.stringify(
    { app: 'living-truck-art', type: 'design', version: design.version, name: name || `${design.family} ${design.seed}`, exportedAt: new Date().toISOString(), design },
    null,
    2,
  )
}

/** Parse an exported JSON document (or a bare design object). Throws a readable error. */
export function parseDesignJSON(text) {
  if (typeof text !== 'string' || text.length > 200_000) throw new Error('That file is too large to be a design.')
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('That file is not valid JSON.')
  }
  if (data && data.app && data.app !== 'living-truck-art') throw new Error('That JSON was not exported from Living Truck Art.')
  return { name: typeof data?.name === 'string' ? data.name.slice(0, 60) : null, design: normalizeDesign(data) }
}

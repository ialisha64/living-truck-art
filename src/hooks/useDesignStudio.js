import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  createDesign,
  deleteSaved,
  exportDesignJSON,
  listSaved,
  loadLast,
  newSeed,
  normalizeDesign,
  PALETTE_BY_ID,
  parseDesignJSON,
  randomizeDesign,
  rememberLast,
  saveDesign,
} from '../generator'

/**
 * State & actions for the Pattern Studio. The design is a small JSON object;
 * the 3D geometry is derived from it by the generator.
 */
export function useDesignStudio() {
  const [design, setDesign] = useState(() => loadLast() ?? createDesign('gul'))
  const [saved, setSaved] = useState(() => listSaved())
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error', text }

  // Remember the working design between visits (debounced).
  useEffect(() => {
    const t = setTimeout(() => rememberLast(design), 400)
    return () => clearTimeout(t)
  }, [design])

  // Auto-dismiss success messages
  useEffect(() => {
    if (message?.type !== 'ok') return
    const t = setTimeout(() => setMessage(null), 3500)
    return () => clearTimeout(t)
  }, [message])

  const actions = useMemo(
    () => ({
      /** Switch motif family: its signature seed, defaults and palette. */
      setFamily: (family) => setDesign((d) => (d.family === family ? d : createDesign(family))),
      /** GENERATE NEW ART: same settings, new seed → a brand-new arrangement. */
      generate: () => setDesign((d) => ({ ...d, seed: newSeed() })),
      /** RANDOMIZE: new seed, parameters and palette within the current family. */
      randomize: () => setDesign((d) => randomizeDesign(d, newSeed())),
      /** RESET: the family's signature design. */
      reset: () => setDesign((d) => createDesign(d.family)),
      setParam: (key, value) => setDesign((d) => ({ ...d, params: { ...d.params, [key]: value } })),
      setPalette: (id) => setDesign((d) => ({ ...d, palette: id, colors: { ...PALETTE_BY_ID[id].colors } })),
      setColor: (role, hex) => setDesign((d) => ({ ...d, palette: 'custom', colors: { ...d.colors, [role]: hex } })),
      setSeed: (seed) => {
        const s = String(seed).trim().slice(0, 64)
        if (s) setDesign((d) => ({ ...d, seed: s }))
      },
      load: (raw) => setDesign(normalizeDesign(raw)),
      dismiss: () => setMessage(null),
    }),
    [],
  )

  const save = useCallback(
    (name) => {
      try {
        const entry = saveDesign(name, design)
        setSaved(listSaved())
        setMessage({ type: 'ok', text: `Saved “${entry.name}”.` })
        return entry
      } catch (e) {
        setMessage({ type: 'error', text: e.message })
        return null
      }
    },
    [design],
  )

  const remove = useCallback((id) => {
    try {
      deleteSaved(id)
      setSaved(listSaved())
    } catch (e) {
      setMessage({ type: 'error', text: e.message })
    }
  }, [])

  const restore = useCallback((entry) => {
    setDesign(entry.design)
    setMessage({ type: 'ok', text: `Restored “${entry.name}”.` })
  }, [])

  const exportJSON = useCallback(
    (name) => {
      const json = exportDesignJSON(design, name)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `living-truck-art-${design.family}-${design.seed}.json`.replace(/[^\w.-]+/g, '-')
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage({ type: 'ok', text: 'Design exported as JSON.' })
      return json
    },
    [design],
  )

  const importFile = useCallback(async (file) => {
    if (!file) return
    try {
      const { name, design: d } = parseDesignJSON(await file.text())
      setDesign(d)
      setMessage({ type: 'ok', text: `Imported ${name ? `“${name}”` : 'design'}.` })
    } catch (e) {
      setMessage({ type: 'error', text: e.message || 'That file could not be imported.' })
    }
  }, [])

  return { design, saved, message, ...actions, save, remove, restore, exportJSON, importFile }
}

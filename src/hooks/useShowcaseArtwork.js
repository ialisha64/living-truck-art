import { useMemo } from 'react'
import { useArt } from '../context/ArtContext'
import { generateBlueprint, resolveColors } from '../generator'

// The main experience and the immersive gallery show the same design at the
// same detail: generate each blueprint once and share it.
const blueprints = new WeakMap() // design → Map(detail → blueprint)
function sharedBlueprint(design, detail) {
  let byDetail = blueprints.get(design)
  if (!byDetail) blueprints.set(design, (byDetail = new Map()))
  if (!byDetail.has(detail)) byDetail.set(detail, generateBlueprint(design, { detail }))
  return byDetail.get(detail)
}

/**
 * The artwork currently on show: a Pattern Studio design sent to the
 * Living Artwork, otherwise the selected classic preset. Shared by the main
 * experience and the immersive (AR/VR) scene so both always match.
 */
export function useShowcaseArtwork(detail) {
  const { preset: classicPreset, liveDesign } = useArt()
  const blueprint = useMemo(() => (liveDesign ? sharedBlueprint(liveDesign, detail) : undefined), [liveDesign, detail])
  const preset = useMemo(() => (liveDesign ? resolveColors(liveDesign) : classicPreset), [liveDesign, classicPreset])
  const transform = useMemo(
    () => (liveDesign ? { scale: liveDesign.params.scale, rotation: liveDesign.params.rotation } : undefined),
    [liveDesign],
  )
  return { preset, blueprint, transform }
}

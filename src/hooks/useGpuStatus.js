import { useCallback, useRef, useState } from 'react'
import { useArt } from '../context/ArtContext'

/**
 * Tracks GPU context loss for one canvas. Returns [lost, onContextChange];
 * pass onContextChange to the scene so it can report loss / restoration.
 */
export function useGpuStatus() {
  const { notify } = useArt()
  const [lost, setLost] = useState(false)
  const wasLost = useRef(false)
  const onContextChange = useCallback(
    (isLost) => {
      setLost(isLost)
      if (!isLost && wasLost.current) notify('Graphics restored.', 'success', 3000)
      wasLost.current = isLost
    },
    [notify],
  )
  return [lost, onContextChange]
}

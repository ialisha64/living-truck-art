import { useSyncExternalStore } from 'react'

/**
 * XR state shared between the 3D scenes and the HTML controls.
 *
 *  xrStatus  — discrete, React-visible state (mode, AR placement phase…),
 *              changed only on events, never per frame.
 *  xrArtwork — mutable transform targets read in useFrame (no re-renders).
 */
const listeners = new Set()
const INITIAL = {
  mode: null, //            null | 'immersive-ar' | 'immersive-vr'
  phase: 'idle', //          AR: 'scanning' | 'surface' | 'no-surface' | 'placed'
  hitTest: 'unknown', //     'unknown' | 'available' | 'unavailable'
  domOverlay: false,
  visibility: 'visible', //  XR session visibility ('visible' | 'visible-blurred' | 'hidden')
  floor: true, //            local-floor reference space granted
}
let status = INITIAL

export const xrStatus = {
  get: () => status,
  set(patch) {
    let changed = false
    for (const k in patch) if (status[k] !== patch[k]) changed = true
    if (!changed) return
    status = { ...status, ...patch }
    listeners.forEach((fn) => fn())
  },
  reset() {
    status = INITIAL
    listeners.forEach((fn) => fn())
  },
  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}

export function useXRStatus() {
  return useSyncExternalStore(xrStatus.subscribe, xrStatus.get)
}

const ROT_STEP = Math.PI / 8
export const xrArtwork = {
  scale: 1, //        multiplier of the mode's base size
  rotation: 0, //     extra yaw (radians)
  placeRequest: 0, // increments ask the AR scene to re-place in front of the viewer
  rotate(dir) {
    this.rotation += dir * ROT_STEP
  },
  zoom(dir) {
    this.scale = Math.min(3, Math.max(0.35, this.scale * (dir > 0 ? 1.2 : 1 / 1.2)))
  },
  reset() {
    this.scale = 1
    this.rotation = 0
  },
}

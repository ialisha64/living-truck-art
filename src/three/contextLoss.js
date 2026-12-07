/**
 * GPU context loss & restore.
 * Calling preventDefault() on `webglcontextlost` tells the browser we can
 * restore; three.js then re-creates its GPU state and re-uploads geometry,
 * textures and programs on `webglcontextrestored`.
 * `onChange(lost)` lets the page show a short "restoring graphics" note.
 */
export function guardContextLoss(gl, onChange) {
  const canvas = gl.domElement
  const lost = (e) => {
    e.preventDefault()
    onChange?.(true)
  }
  const restored = () => onChange?.(false)
  canvas.addEventListener('webglcontextlost', lost, false)
  canvas.addEventListener('webglcontextrestored', restored, false)
  return () => {
    canvas.removeEventListener('webglcontextlost', lost, false)
    canvas.removeEventListener('webglcontextrestored', restored, false)
  }
}

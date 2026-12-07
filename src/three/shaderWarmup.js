/**
 * Staged shader preparation.
 *
 * Three.js links shader programs lazily and then waits for the result
 * synchronously on first use. A new design can need dozens of programs, and
 * where the browser compiles slowly (software WebGL, low-end GPUs) that wait
 * became one main-thread block lasting many seconds: clicks, scrolling and
 * paints all queued behind it.
 *
 * warmUp() instead:
 *   1. issues every new program at once with renderer.compile() (no waiting),
 *   2. finishes them one per task, yielding to the browser in between, so input
 *      and paint are handled between programs rather than after all of them,
 *   3. holds this canvas's drawing meanwhile, so it keeps showing the previous
 *      image (never a blank one) and draws once everything is ready.
 * When the browser supports KHR_parallel_shader_compile it first waits, without
 * blocking, for the programs to finish compiling in the background.
 */

const states = new WeakMap() // renderer → { held, token }

const stateOf = (gl) => {
  let s = states.get(gl)
  if (!s) states.set(gl, (s = { held: false, token: 0 }))
  return s
}

/** Is this renderer waiting for shaders? (Rendering is skipped while it is.) */
export const isHeld = (gl) => states.get(gl)?.held === true

function setHeld(gl, held) {
  const s = stateOf(gl)
  if (s.held === held) return
  s.held = held
  // Bubbles to the stage element, which can show a "preparing" state.
  gl.domElement.dispatchEvent(new CustomEvent('lta-preparing', { bubbles: true, detail: held }))
}

/** Skip draws while shaders are being prepared, so the last image stays on screen. */
export function installRenderGate(gl) {
  if (gl.__ltaGate) return
  gl.__ltaGate = true
  const render = gl.render.bind(gl)
  gl.render = (scene, camera) => {
    if (isHeld(gl) && !gl.xr.isPresenting) return
    render(scene, camera)
  }
}

const nextTask = () => new Promise((r) => setTimeout(r, 0))

/**
 * Prepare every shader program the scene needs, without one long block.
 * Objects are prepared one at a time and each new program is finished before
 * the next is issued: WebGL processes commands in order, so issuing everything
 * at once would make the first wait cover all of them again.
 * `onDone` runs when drawing may resume (e.g. to request a frame).
 */
export async function warmUp(gl, scene, camera, onDone) {
  if (gl.xr.isPresenting) return // XR frames can't be paused; three compiles as usual
  if (import.meta.env.DEV && window.__ltaCompare?.noWarmup) return // A/B measurement only
  const s = stateOf(gl)
  const token = ++s.token
  const ctx = gl.getContext()
  const parallel = gl.extensions.has('KHR_parallel_shader_compile') // has(): no console warning when absent

  const objects = []
  scene.traverseVisible((o) => {
    if (o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) objects.push(o)
  })

  // Shader variants depend on the render target (post-processing draws into an
  // off-screen buffer without tone mapping), so compile against the same one.
  const compileOne = (o) => {
    const previous = gl.getRenderTarget()
    gl.setRenderTarget(gl.__ltaRenderTarget ?? null)
    try {
      return gl.compile(o, camera, scene)
    } catch {
      return null // let the normal render path report the problem
    } finally {
      gl.setRenderTarget(previous)
    }
  }

  let held = false
  try {
    for (const o of objects) {
      if (s.token !== token || ctx.isContextLost()) return
      if (!o.parent) continue // removed while we were waiting
      const materials = compileOne(o)
      if (!materials) continue
      for (const m of materials) {
        const p = gl.properties.get(m).currentProgram
        if (!p || p.__ltaReady) continue
        if (!held) {
          held = true
          setHeld(gl, true)
        }
        // With background compilation, wait for it without blocking.
        if (parallel) while (s.token === token && !p.isReady()) await new Promise((r) => setTimeout(r, 16))
        await nextTask() // let input, scrolling and paint run between programs
        if (s.token !== token || ctx.isContextLost()) return
        try {
          p.getUniforms() // first use: waits for this one program only
        } catch {
          /* a broken shader is reported by three when it is drawn */
        }
        p.__ltaReady = true
      }
    }
  } finally {
    if (held && s.token === token) {
      setHeld(gl, false)
      onDone?.()
    } else if (!held && s.token === token && s.held) {
      setHeld(gl, false) // a superseded run had held the canvas
      onDone?.()
    }
  }
}

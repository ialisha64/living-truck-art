import { useFrame, useThree } from '@react-three/fiber'
import { isHeld } from '../shaderWarmup'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { getBloomStrength } from '../audioUniforms'

/** Can this renderer use HDR (half-float) render targets for bloom? */
function supportsHDRTargets(gl) {
  const ext = gl.extensions
  return !!(gl.capabilities?.isWebGL2 && (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float')))
}

/**
 * Controlled bloom: RenderPass → UnrealBloomPass → OutputPass (tone mapping +
 * sRGB). Only bright emissive light (rims, glints, sparks) passes the
 * threshold, so the artwork glows without washing out. Strength follows the
 * visual mode and the music (see getBloomStrength).
 *
 * Fallbacks: without HDR render targets it uses 8-bit targets; if the
 * composer can't be created at all, the scene renders normally.
 */
export default function PostFX({ enabled = true, threshold = 1.1, radius = 0.45, samples = 4 }) {
  const { gl, scene, camera, size, viewport } = useThree()

  const fx = useMemo(() => {
    if (!enabled) return null
    try {
      const hdr = supportsHDRTargets(gl)
      const target = new THREE.WebGLRenderTarget(1, 1, {
        type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
        samples: hdr ? samples : 0,
      })
      const composer = new EffectComposer(gl, target)
      const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), getBloomStrength(), radius, threshold)
      composer.addPass(new RenderPass(scene, camera))
      composer.addPass(bloom)
      composer.addPass(new OutputPass())
      // Published right away (before any effect runs) so shader warm-up compiles
      // the variants used when drawing into this buffer, not the on-screen ones.
      gl.__ltaRenderTarget = target
      return { composer, bloom }
    } catch (e) {
      console.info('[LivingTruckArt] Bloom disabled:', e?.message)
      return null
    }
  }, [enabled, gl, scene, camera, threshold, radius, samples])

  useEffect(() => {
    scene.userData.bloom = !!fx
    if (!fx) return
    fx.composer.setPixelRatio(viewport.dpr)
    fx.composer.setSize(size.width, size.height)
  }, [fx, scene, size.width, size.height, viewport.dpr])

  useEffect(() => {
    if (!fx) gl.__ltaRenderTarget = null
    return () => {
      gl.__ltaRenderTarget = null
    }
  }, [gl, fx])

  useEffect(
    () => () => {
      if (!fx) return
      fx.composer.passes.forEach((p) => p.dispose?.())
      fx.composer.dispose()
    },
    [fx],
  )

  // Priority 1 takes over rendering from R3F.
  useFrame((_, dt) => {
    // Shaders still being prepared: keep the previous image on screen.
    if (isHeld(gl) && !gl.xr.isPresenting) return
    // Post-processing can't render into an XR framebuffer: draw directly while presenting.
    if (gl.xr.isPresenting) {
      gl.render(scene, camera)
      return
    }
    if (fx) {
      fx.bloom.strength = getBloomStrength()
      fx.composer.render(dt)
    } else {
      gl.render(scene, camera)
    }
  }, 1)

  return null
}

import * as THREE from 'three'
import { applyLook, audioUniforms, LOW_QUALITY } from './audioUniforms'
import { LTA_COMMON, LTA_WAVE_FN } from './shaders/chunks'

/**
 * Reusable shader materials for the truck-art geometry.
 * Built on three's physically based materials (so lights, environment
 * reflections, instancing and instance colours all work) with custom GLSL
 * injected through the shared look system in audioUniforms.js.
 *
 * On phones (LOW_QUALITY) the physical extensions (clearcoat, iridescence)
 * are skipped and the costlier procedural details are compiled out.
 */

/** Adds the per-instance glow term (uGlow) used by hover, pulse and music. */
function withInstanceGlow(mat, glow) {
  const uniforms = { uGlow: { value: glow } }
  mat.userData.uniforms = uniforms
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = uniforms.uGlow
    shader.fragmentShader =
      'uniform float uGlow;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
  totalEmissiveRadiance += vColor.rgb * uGlow;
#endif`,
      )
  }
  return mat
}

/**
 * A. ENAMEL — glossy painted enamel: saturated colour, clearcoat highlights,
 * subtle reflections, a living flowing gradient, paint grain, an ornamental
 * highlight sweeping along each petal, and an audio-reactive Fresnel edge.
 */
export function createEnamelMaterial({
  glow = 0.2,
  physical = true,
  side = THREE.FrontSide,
  metalness = 0.12,
  roughness = 0.3,
  audioScale = 1,
} = {}) {
  const usePhysical = physical && !LOW_QUALITY
  const Mat = usePhysical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial
  const mat = new Mat({
    color: '#ffffff',
    roughness,
    metalness,
    side,
    envMapIntensity: 0.7,
    ...(usePhysical ? { clearcoat: 1, clearcoatRoughness: 0.12 } : {}),
  })
  withInstanceGlow(mat, glow)
  mat.customProgramCacheKey = () => `enamel-${usePhysical ? 'p' : 's'}-${side}`
  return applyLook(mat, { kind: 'enamel', scale: audioScale, glow: true, tint: true })
}

/**
 * B. IRIDESCENT — peacock thin-film: hue shifts with viewing angle through
 * turquoise, royal blue, violet and emerald, with holographic highlights.
 */
export function createIridescentMaterial({ glow = 0.3, side = THREE.FrontSide, metalness = 0.35, roughness = 0.2, audioScale = 1 } = {}) {
  const physical = !LOW_QUALITY
  const Mat = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial
  const mat = new Mat({
    color: '#ffffff',
    metalness,
    roughness,
    side,
    envMapIntensity: 1.4,
    ...(physical
      ? { iridescence: 1, iridescenceIOR: 1.35, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 640, clearcoat: 0.3, clearcoatRoughness: 0.28 }
      : {}),
  })
  withInstanceGlow(mat, glow)
  mat.customProgramCacheKey = () => `iri-${physical ? 'p' : 's'}-${side}`
  return applyLook(mat, { kind: 'iridescent', scale: audioScale, glow: true })
}

/** Gold shades used across ornaments. */
export const GOLD = {
  yellow: '#ffc94a',
  rose: '#f0a27a',
  antique: '#c99a3e',
  pale: '#f4e2a1',
}

/**
 * C. ORNAMENTAL GOLD — polished metal with warm reflections, engraved
 * guilloché lines that break up the highlights, and fine twinkling glints.
 */
export function createGoldMaterial({ shade = 'yellow', roughness = 0.24, side = THREE.FrontSide, audioScale = 1, emissiveIntensity = 0.08 } = {}) {
  const physical = !LOW_QUALITY
  const Mat = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial
  const color = GOLD[shade] ?? shade
  const mat = new Mat({
    color,
    metalness: 1,
    roughness,
    side,
    envMapIntensity: 1.8,
    emissive: color,
    emissiveIntensity,
    ...(physical ? { clearcoat: 0.3, clearcoatRoughness: 0.2 } : {}),
  })
  mat.customProgramCacheKey = () => `gold-${physical ? 'p' : 's'}-${side}`
  return applyLook(mat, { kind: 'gold', scale: audioScale })
}

/**
 * D. GLOWING EDGE — a Fresnel shell: the geometry inflated slightly along its
 * normals and drawn additively, bright only where the surface turns away from
 * the viewer. Works with InstancedMesh (uses instance matrices & colours) and
 * follows the same music waves as the surface underneath.
 */
export function createGlowEdgeMaterial({ intensity = 0.6, power = 2.2, thickness = 0.012, color = '#ffffff', instanceTint = 0.7, audioScale = 1 } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...audioUniforms,
      uAudioScale: { value: audioScale },
      uIntensity: { value: intensity },
      uPower: { value: power },
      uThickness: { value: thickness },
      uEdgeColor: { value: new THREE.Color(color) },
      uInstanceTint: { value: instanceTint },
    },
    vertexShader: /* glsl */ `
      ${LTA_COMMON}
      ${LTA_WAVE_FN}
      uniform float uThickness;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vC;
      void main() {
        vec4 p = vec4(position + normal * uThickness, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        vC = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #endif
        vLtaLocal = position;
        vAudioGlow = 0.0;
        p = lta_wave(p, uAudioScale);
        vec4 mv = modelViewMatrix * p;
        vN = normalize(normalMatrix * n);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${LTA_COMMON}
      uniform float uIntensity;
      uniform float uPower;
      uniform vec3 uEdgeColor;
      uniform float uInstanceTint;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vC;
      void main() {
        float f = pow(1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), uPower);
        vec3 col = mix(uEdgeColor, vC, uInstanceTint);
        col = mix(col, uRimColor, 0.3 + uNeon * 0.4);
        float a = f * uIntensity * (0.6 + uFresnel * 0.8 + uAudioGlow * 1.2 + uBeat * 1.0 + uNeon * 0.8);
        gl_FragColor = vec4(col * a, a);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  return mat
}

/** Additive glowing line material for petal outlines and borders. */
export function createGlowLineMaterial(color, opacity = 0.9, audioScale = 1) {
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  return applyLook(mat, { kind: 'basic', scale: audioScale })
}

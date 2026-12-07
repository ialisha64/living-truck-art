import * as THREE from 'three'
import { COLOR_STAGE, EMISSIVE_STAGE, LTA_COMMON, LTA_WAVE_VERTEX, ROUGHNESS_STAGE } from './shaders/chunks'

/**
 * Shared shader uniforms for the whole sculpture.
 *
 * Every material samples the same uniform objects, so one update per frame
 * animates everything on the GPU:
 *   uWave / uRipple(R)    surface waves and the Dhol beat ripple
 *   uTint / uTintAmt      Qawwali colour drift
 *   uAudioGlow, uBeat, uSparkle, uFresnel   smoothed audio-driven light
 *   uFlowTime             integrated "living pattern" clock (faster with Qawwali, slower with reduced motion)
 *   uNeon / uRoyal / uSat / uRimColor       visual-mode look (animated weights)
 *   uMotion               1 = normal, ~0.25 = prefers-reduced-motion
 *
 * Updates are integrated with real elapsed time, so several canvases can call
 * updateAudioUniforms() in the same frame without speeding anything up.
 */
export const audioUniforms = {
  uTime: { value: 0 },
  uFlowTime: { value: 0 },
  uMotion: { value: 1 },
  uWave: { value: 0 },
  uRipple: { value: 0 },
  uRippleR: { value: 0 },
  uTint: { value: new THREE.Color('#18d6c8') },
  uTintAmt: { value: 0 },
  uAudioGlow: { value: 0 },
  uBeat: { value: 0 },
  uSparkle: { value: 0 },
  uFresnel: { value: 0.28 },
  uNeon: { value: 0 },
  uRoyal: { value: 0 },
  uSat: { value: 1.12 },
  uRimColor: { value: new THREE.Color('#fff1c9') },
  uQ: { value: 0 },
  uD: { value: 0 },
}
/** Alias with a clearer name for new code. */
export const shaderUniforms = audioUniforms

/* ------------------------------------------------------------------ */
/* Visual modes                                                        */
/* ------------------------------------------------------------------ */
export const LOOKS = {
  traditional: {
    id: 'traditional',
    name: 'Traditional',
    neon: 0,
    royal: 0,
    sat: 1.12,
    fresnel: 0.28,
    rim: '#fff1c9',
    bloom: 0.32,
    exposure: 0.95,
    atmosphere: { center: '#1b1033', edge: '#05040a', accent: '#ff3d8b' },
    key: '#ffe0b3',
    rimLight: '#7fd8ff',
    fill: '#ff4f9a',
  },
  neon: {
    id: 'neon',
    name: 'Neon Heritage',
    neon: 1,
    royal: 0,
    sat: 1.3,
    fresnel: 0.75,
    rim: '#3ef6ff',
    bloom: 0.7,
    exposure: 0.88,
    atmosphere: { center: '#0e0b33', edge: '#020208', accent: '#18d6c8' },
    key: '#c9b8ff',
    rimLight: '#ff2ee0',
    fill: '#00e5ff',
  },
  royal: {
    id: 'royal',
    name: 'Royal Gold',
    neon: 0,
    royal: 1,
    sat: 1.05,
    fresnel: 0.34,
    rim: '#ffd98a',
    bloom: 0.42,
    exposure: 0.98,
    atmosphere: { center: '#1d1607', edge: '#040304', accent: '#ffc94a' },
    key: '#ffd394',
    rimLight: '#4f6dff',
    fill: '#1fae6a',
  },
}

const state = {
  look: LOOKS.traditional,
  rim: new THREE.Color(LOOKS.traditional.rim),
  last: 0,
  bloom: 0.32,
}

/** Switch the global visual mode. Uniforms ease toward the new look over ~0.6 s. */
export function setVisualStyle(id) {
  state.look = LOOKS[id] ?? LOOKS.traditional
  state.rim.set(state.look.rim)
}
export const getLook = () => state.look

/** prefers-reduced-motion: slow every animated pattern and soften audio motion. */
export function setReducedMotion(reduced) {
  audioUniforms.uMotion.value = reduced ? 0.25 : 1
}

/** Current bloom strength (look + music), read by the post-processing pass. */
export const getBloomStrength = () => state.bloom

/** Lower shader complexity on phones / touch devices (decided once, at load). */
export const LOW_QUALITY =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px), (pointer: coarse)').matches

/* ------------------------------------------------------------------ */
const QAWWALI_TINTS = ['#18d6c8', '#2f5bff', '#ff2e88', '#ffd31a', '#1fd17a'].map((c) => new THREE.Color(c))
const smooth = (x) => x * x * (3 - 2 * x)
const approach = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt))

export function updateAudioUniforms(f) {
  const t = performance.now() / 1000
  const U = audioUniforms
  const dt = state.last ? Math.min(0.1, Math.max(0, t - state.last)) : 0.016
  state.last = t
  U.uTime.value = t
  const motion = U.uMotion.value
  const act = f.activity ?? 0
  const Q = (f.qawwali ?? 0) * act
  const D = (f.dhol ?? 0) * act
  U.uQ.value = approach(U.uQ.value, Q, 2, dt)
  U.uD.value = approach(U.uD.value, D, 2, dt)

  // Living-pattern clock: always flowing gently, faster and more graceful with Qawwali.
  U.uFlowTime.value += dt * motion * (0.6 + Q * 1.2 + act * 0.3)

  // Surface waves: a subtle idle breath, swelling with Qawwali melody.
  U.uWave.value = (0.035 + Q * (0.18 + f.lowMid * 0.55 + f.vocal * 0.7) + act * 0.05 * f.energy) * motion

  // Radiating ripple from the latest beat.
  const since = t - (f.lastBeatTime ?? -100)
  U.uRippleR.value = since * 5.5
  U.uRipple.value = (since >= 0 && since < 1.6 ? (0.3 + 0.7 * D) * act * f.lastBeatStrength * Math.exp(-since * 2.2) : 0) * motion

  // Qawwali colour drift, deepening with vocal intensity.
  const phase = (t / 3.2) % QAWWALI_TINTS.length
  const i = Math.floor(phase)
  U.uTint.value.lerpColors(QAWWALI_TINTS[i], QAWWALI_TINTS[(i + 1) % QAWWALI_TINTS.length], smooth(phase - i))
  U.uTintAmt.value = Q * (0.04 + f.vocal * 0.08) // subtle: keeps the multi-colour palette readable

  // Audio light — smoothed with fast attack / slow release to avoid flicker.
  const glowT = act * (0.25 * f.energy + 0.45 * Q * f.vocal + 0.35 * D * f.beat)
  U.uAudioGlow.value = approach(U.uAudioGlow.value, glowT, glowT > U.uAudioGlow.value ? 10 : 3, dt)
  U.uBeat.value = approach(U.uBeat.value, D * f.beat, D * f.beat > U.uBeat.value ? 30 : 6, dt)
  U.uSparkle.value = approach(U.uSparkle.value, f.high * act, 8, dt)

  // Visual-mode look (eases smoothly between modes).
  const L = state.look
  U.uNeon.value = approach(U.uNeon.value, L.neon, 3, dt)
  U.uRoyal.value = approach(U.uRoyal.value, L.royal, 3, dt)
  U.uSat.value = approach(U.uSat.value, L.sat, 3, dt)
  U.uRimColor.value.lerp(state.rim, 1 - Math.exp(-3 * dt))
  U.uFresnel.value = approach(U.uFresnel.value, L.fresnel + U.uAudioGlow.value * 0.3 + U.uBeat.value * 0.6, 6, dt)
  // music adds a little bloom, capped so loud passages never wash the artwork out
  state.bloom = approach(state.bloom, L.bloom + Math.min(0.22, U.uAudioGlow.value * 0.12 + U.uBeat.value * 0.25), 5, dt)
}

/* ------------------------------------------------------------------ */
/* Material patching                                                   */
/* ------------------------------------------------------------------ */
/**
 * Inject the shared look into a built-in material (Standard / Physical / Basic).
 *
 *  kind  'enamel' | 'iridescent' | 'gold' | 'plain' | 'basic'
 *  scale how strongly vertices ride the music waves
 *  glow  add emissive light along wave crests
 *  tint  blend toward the Qawwali colour drift
 *
 * Programs are cached per kind, so dozens of materials share a handful of
 * compiled shaders; visual modes only change uniforms.
 */
export function applyLook(material, { kind = 'plain', scale = 1, glow = false, tint = false, key = '' } = {}) {
  const own = { uAudioScale: { value: scale } }
  const prev = material.onBeforeCompile
  const lit = kind !== 'basic'
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer)
    Object.assign(shader.uniforms, audioUniforms, own)
    const header = (LOW_QUALITY ? '#define LTA_LOW\n' : '') + LTA_COMMON
    shader.vertexShader =
      header +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', LTA_WAVE_VERTEX),
      )
    let frag = header + shader.fragmentShader
    if (lit) {
      const colorStage = (tint ? '\n  diffuseColor.rgb = mix(diffuseColor.rgb, uTint, uTintAmt);' : '') + (COLOR_STAGE[kind] ?? COLOR_STAGE.plain)
      frag = frag.replace('#include <color_fragment>', `#include <color_fragment>\n${colorStage}`)
      if (ROUGHNESS_STAGE[kind]) frag = frag.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${ROUGHNESS_STAGE[kind]}`)
      const crest = glow
        ? `
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
  totalEmissiveRadiance += vColor.rgb * min(vAudioGlow, 0.6) * 0.3;
#else
  totalEmissiveRadiance += diffuseColor.rgb * min(vAudioGlow, 0.6) * 0.25;
#endif`
        : ''
      frag = frag.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${EMISSIVE_STAGE[kind] ?? EMISSIVE_STAGE.plain}${crest}`)
    }
    shader.fragmentShader = frag
  }
  const prevKey = material.customProgramCacheKey?.bind(material)
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : material.type}|lta-${kind}-${glow ? 'g' : ''}${tint ? 't' : ''}${LOW_QUALITY ? 'L' : ''}${key}`
  material.userData.audio = own
  material.userData.look = kind
  material.needsUpdate = true
  return material
}

/** Backwards-compatible helper used by ornaments: plain look + music waves. */
export function applyAudioReactive(material, opts = {}) {
  return applyLook(material, { kind: material.isLineBasicMaterial ? 'basic' : 'plain', ...opts })
}

// Dev-only handle for automated browser tests.
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__ltaUniforms = { uniforms: audioUniforms, getBloomStrength, getLook }

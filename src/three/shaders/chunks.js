/**
 * Shared GLSL used by every Living Truck Art material.
 *
 * All materials declare the same uniform block (fed by `shaderUniforms`), so
 * the music, visual mode and reduced-motion setting reach the whole sculpture
 * through uniforms — no shader recompilation when they change.
 */

export const LTA_COMMON = /* glsl */ `
uniform float uTime;
uniform float uFlowTime;
uniform float uMotion;
uniform float uWave;
uniform float uRipple;
uniform float uRippleR;
uniform vec3 uTint;
uniform float uTintAmt;
uniform float uAudioGlow;
uniform float uBeat;
uniform float uSparkle;
uniform float uFresnel;
uniform float uNeon;
uniform float uRoyal;
uniform float uSat;
uniform vec3 uRimColor;
uniform float uAudioScale;
varying vec3 vLtaLocal;
varying float vAudioGlow;

float lta_hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float lta_luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 lta_saturate(vec3 c, float s) { return max(mix(vec3(lta_luma(c)), c, s), 0.0); }

// Royal Gold: pull hues toward warm gold, deep emerald and rich royal blue.
vec3 lta_royal(vec3 c) {
  vec3 gold = vec3(0.80, 0.52, 0.12);
  vec3 emerald = vec3(0.01, 0.32, 0.16);
  vec3 royal = vec3(0.03, 0.08, 0.50);
  float warm = smoothstep(-0.08, 0.22, c.r - c.b);
  float green = smoothstep(0.04, 0.25, c.g - max(c.r, c.b));
  vec3 target = mix(mix(royal, gold, warm), emerald, green);
  return target * (0.55 + lta_luma(c) * 1.1);
}

// Visual-mode colour grading (uNeon / uRoyal are smoothly animated weights).
vec3 lta_grade(vec3 c) {
  c = lta_saturate(c, uSat);
  c = mix(c, lta_royal(c), uRoyal * 0.8);
  c = mix(c, lta_saturate(c, 1.5) * 0.55, uNeon * 0.75);
  return c;
}

// Peacock iridescence: turquoise → royal blue → violet → emerald.
vec3 lta_peacock(float t) {
  t = fract(t) * 4.0;
  vec3 a = vec3(0.03, 0.72, 0.66);
  vec3 b = vec3(0.06, 0.20, 1.00);
  vec3 c = vec3(0.42, 0.10, 0.95);
  vec3 d = vec3(0.04, 0.70, 0.30);
  if (t < 1.0) return mix(a, b, t);
  if (t < 2.0) return mix(b, c, t - 1.0);
  if (t < 3.0) return mix(c, d, t - 2.0);
  return mix(d, a, t - 3.0);
}

// Neon Heritage self-illumination colour for a surface.
vec3 lta_neonGlow(vec3 base) {
  return mix(lta_saturate(base, 1.8), uRimColor, 0.25);
}
`

/**
 * Vertex: radially symmetric surface waves (Qawwali / idle breathing) plus the
 * Dhol beat ripple. Radial waves keep every n-fold symmetry intact.
 * Replaces the `mvPosition = modelViewMatrix * mvPosition;` line of
 * three's project_vertex chunk, where `mvPosition` is still in model space.
 */
export const LTA_WAVE_VERTEX = /* glsl */ `
  vLtaLocal = transformed;
  {
    float wr = length(mvPosition.xy);
    float w = sin(wr * 2.3 - uFlowTime * 1.6) * 0.6 + sin(wr * 3.9 + uFlowTime * 1.05) * 0.4;
    float ring = exp(-pow(wr - uRippleR, 2.0) * 5.0) * uRipple;
    float k = uAudioScale;
    mvPosition.z += (uWave * min(wr, 2.4) * 0.1 * w + ring * 0.45) * k;
    // in-plane motion fades with radius so large outer rings stay round
    mvPosition.xy *= 1.0 + (uWave * 0.035 * w / (1.0 + wr * 0.6) + ring * 0.07) * k;
    vAudioGlow = max(0.0, uWave * w * 0.7 + ring) * k;
  }
  mvPosition = modelViewMatrix * mvPosition;`

/** Same deformation as a reusable function for custom ShaderMaterials. */
export const LTA_WAVE_FN = /* glsl */ `
vec4 lta_wave(vec4 p, float k) {
  float wr = length(p.xy);
  float w = sin(wr * 2.3 - uFlowTime * 1.6) * 0.6 + sin(wr * 3.9 + uFlowTime * 1.05) * 0.4;
  float ring = exp(-pow(wr - uRippleR, 2.0) * 5.0) * uRipple;
  p.z += (uWave * min(wr, 2.4) * 0.1 * w + ring * 0.45) * k;
  p.xy *= 1.0 + (uWave * 0.035 * w / (1.0 + wr * 0.6) + ring * 0.07) * k;
  return p;
}
`

/* ------------------------------------------------------------------ */
/* Fragment snippets per material kind                                 */
/* ------------------------------------------------------------------ */

// Base surface colour used by emissive effects.
const BASE = /* glsl */ `
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
  vec3 ltaBase = vColor.rgb;
#else
  vec3 ltaBase = diffuseColor.rgb;
#endif`

/** Colour stage (after <color_fragment>). */
export const COLOR_STAGE = {
  // A. Enamel: rich saturated paint, living flowing gradient & fine paint grain.
  enamel: /* glsl */ `
  {
    float flow = 0.5 + 0.5 * sin(vLtaLocal.y * 2.6 - uFlowTime * 1.2);
    diffuseColor.rgb *= 0.9 + 0.2 * flow;
    #ifndef LTA_LOW
      diffuseColor.rgb *= 1.0 + (lta_hash(floor(vLtaLocal.xy * 140.0)) - 0.5) * 0.04;
    #endif
    diffuseColor.rgb = lta_grade(diffuseColor.rgb);
  }`,
  plain: /* glsl */ `
  diffuseColor.rgb = lta_grade(diffuseColor.rgb);`,
  // B. Iridescent: hue shifts with viewing angle through the peacock spectrum.
  iridescent: /* glsl */ `
  {
    vec3 ltaV = normalize(vViewPosition);
    float ltaF = 1.0 - clamp(abs(dot(normalize(vNormal), ltaV)), 0.0, 1.0);
    vec3 pea = lta_peacock(ltaF * 1.3 + vLtaLocal.y * 0.35 + uFlowTime * 0.04);
    diffuseColor.rgb = mix(lta_grade(diffuseColor.rgb), pea, 0.42 + 0.25 * ltaF);
  }`,
  // C. Gold: warm metal, a touch richer in Royal Gold mode.
  gold: /* glsl */ `
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.12, 1.0, 0.78), uRoyal);
  diffuseColor.rgb = mix(diffuseColor.rgb, lta_saturate(diffuseColor.rgb, 1.3), uNeon * 0.5);`,
}

/** Roughness stage (after <roughnessmap_fragment>). */
export const ROUGHNESS_STAGE = {
  // Fine engraved guilloché lines give gold its decorative glints.
  gold: /* glsl */ `
  #ifndef LTA_LOW
  {
    float eng = sin(atan(vLtaLocal.y, vLtaLocal.x) * 24.0) * sin(length(vLtaLocal.xy) * 38.0);
    roughnessFactor = clamp(roughnessFactor * (0.7 + 0.6 * smoothstep(-0.2, 0.6, eng)), 0.05, 1.0);
  }
  #endif`,
}

/** Emissive stage (after <emissivemap_fragment>). `normal` is the view-space normal here. */
export const EMISSIVE_STAGE = {
  enamel: /* glsl */ `
  {
    ${BASE}
    float ltaF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.5);
    // D. Fresnel glowing edge (audio-reactive via uFresnel)
    totalEmissiveRadiance += mix(ltaBase, uRimColor, 0.35) * ltaF * uFresnel;
    #ifndef LTA_LOW
      // ornamental highlight that sweeps along every petal in unison (keeps symmetry)
      float sweep = exp(-pow((vLtaLocal.y - (fract(uFlowTime * 0.11) * 3.4 - 0.5)) * 3.0, 2.0));
      totalEmissiveRadiance += ltaBase * sweep * (0.05 + uAudioGlow * 0.18);
    #endif
    totalEmissiveRadiance += lta_neonGlow(ltaBase) * uNeon * (0.22 + ltaF * 1.1 + uAudioGlow * 0.3);
  }`,
  plain: /* glsl */ `
  {
    ${BASE}
    float ltaF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.5);
    totalEmissiveRadiance += mix(ltaBase, uRimColor, 0.35) * ltaF * uFresnel * 0.8;
    totalEmissiveRadiance += lta_neonGlow(ltaBase) * uNeon * (0.18 + ltaF * 0.9);
  }`,
  iridescent: /* glsl */ `
  {
    float ltaF = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
    vec3 pea = lta_peacock(ltaF * 1.3 + vLtaLocal.y * 0.35 + uFlowTime * 0.04 + 0.5);
    totalEmissiveRadiance += pea * pow(ltaF, 3.0) * (0.3 + uSparkle * 0.45 + uNeon * 0.6);
    #ifndef LTA_LOW
      // thin holographic bands
      float band = smoothstep(0.92, 1.0, sin((ltaF * 3.0 + vLtaLocal.x * 2.0) * 9.0 + uFlowTime * 0.8));
      totalEmissiveRadiance += pea * band * 0.12 * (1.0 + uSparkle);
    #endif
  }`,
  gold: /* glsl */ `
  {
    float ltaF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
    totalEmissiveRadiance += diffuseColor.rgb * ltaF * (0.25 + uBeat * 0.6 + uRoyal * 0.15);
    #ifndef LTA_LOW
      // tiny twinkling glints on the engraving
      vec2 cell = floor(vLtaLocal.xy * 55.0 + vLtaLocal.z * 13.0);
      float h = lta_hash(cell);
      float tw = 0.5 + 0.5 * sin(uFlowTime * (2.0 + h * 5.0) + h * 40.0);
      totalEmissiveRadiance += diffuseColor.rgb * step(0.975, h) * tw * (0.8 + uSparkle * 2.5 + uBeat * 2.0);
    #endif
    totalEmissiveRadiance += vec3(1.0, 0.75, 0.3) * uNeon * ltaF * 0.8;
  }`,
}

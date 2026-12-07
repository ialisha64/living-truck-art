import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { audioUniforms } from '../audioUniforms'
import { createStarGeometry } from '../geometry'
import { createEnamelMaterial, createGoldMaterial } from '../materials'
import { LTA_COMMON } from '../shaders/chunks'

/**
 * A small digital truck-art exhibition: a dark polished floor inlaid with a
 * procedural mandala, a central display platform with an ornamental gold rim,
 * arched panels painted procedurally with truck-art medallions and scalloped
 * borders, and a ring of slowly turning gold stars. All patterns are drawn in
 * shaders (no textures), so the room costs only a handful of draw calls.
 *
 * Units are metres; the gallery's centre (platform) is at the group origin.
 */

const PASS_VARYINGS = /* glsl */ `
  varying vec3 vLtaLocal;
  varying float vAudioGlow;
`

const floorVertex = /* glsl */ `
  varying vec2 vP;
  ${PASS_VARYINGS}
  void main() {
    vP = position.xy;
    vLtaLocal = position;
    vAudioGlow = 0.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const floorFragment = /* glsl */ `
  ${LTA_COMMON}
  uniform vec3 uGold;
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec2 vP;
  float ring(float r, float c, float w) { return smoothstep(w, 0.0, abs(r - c)); }
  void main() {
    float r = length(vP);
    float a = atan(vP.y, vP.x);
    vec3 col = mix(vec3(0.035, 0.028, 0.06), vec3(0.012, 0.01, 0.02), smoothstep(1.0, 7.0, r));
    // inlaid mandala: petal rings + fine gold circles (radially symmetric)
    float petals = 0.5 + 0.5 * cos(a * 16.0);
    float band = smoothstep(1.25, 1.35, r) * smoothstep(2.3, 2.15, r);
    float petalShape = smoothstep(0.55, 0.9, petals * (1.0 - abs((r - 1.75) / 0.45)));
    col += mix(uA, uB, 0.5 + 0.5 * cos(a * 8.0)) * petalShape * band * 0.35;
    float lines = ring(r, 1.15, 0.012) + ring(r, 2.35, 0.012) + ring(r, 2.45, 0.006) + ring(r, 4.2, 0.01);
    float dots = smoothstep(0.05, 0.0, length(vec2(mod(a * 2.4 * 8.0 / 6.2831, 1.0) - 0.5, (r - 2.9) * 6.0)) - 0.2);
    col += uGold * (lines * (0.55 + uAudioGlow * 0.6) + dots * 0.35);
    // warm pool of light under the platform
    col += uGold * 0.08 * exp(-r * r * 0.25) * (1.0 + uBeat);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

const panelVertex = /* glsl */ `
  varying vec2 vUv;
  ${PASS_VARYINGS}
  void main() {
    vUv = uv;
    vLtaLocal = position;
    vAudioGlow = 0.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const panelFragment = /* glsl */ `
  ${LTA_COMMON}
  uniform vec3 uGold;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    // arched panel: rectangle with a semicircular top (aspect 1:2)
    vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y * 4.0);       // x in [-1,1], y in [0,4]
    float arch = p.y < 3.0 ? abs(p.x) : length(p - vec2(0.0, 3.0));
    if (arch > 1.0) discard;
    vec3 col = mix(vec3(0.05, 0.03, 0.09), vec3(0.02, 0.05, 0.08), vUv.y);
    // scalloped gold border
    float edge = smoothstep(0.86, 0.9, arch) * smoothstep(1.0, 0.95, arch);
    float scallop = smoothstep(0.78, 0.8, arch + 0.03 * sin((p.y + p.x) * 18.0)) * smoothstep(0.84, 0.82, arch);
    col += uGold * (edge * 1.1 + scallop * 0.5);
    // central medallion: layered petals in polar coordinates
    vec2 m = p - vec2(0.0, 2.35);
    float r = length(m) / 0.62;
    float a = atan(m.y, m.x) + uFlowTime * 0.05 * (mod(uSeed, 2.0) * 2.0 - 1.0);
    float n = 8.0 + floor(mod(uSeed * 3.0, 3.0)) * 2.0;
    float pet1 = smoothstep(0.02, 0.0, r - (0.55 + 0.4 * pow(abs(cos(a * n * 0.5)), 0.6)));
    float pet2 = smoothstep(0.02, 0.0, r - (0.32 + 0.2 * pow(abs(cos(a * n * 0.5 + 0.8)), 0.6)));
    col = mix(col, uA * (0.75 + 0.25 * cos(r * 9.0)), pet1 * 0.9);
    col = mix(col, uB, pet2 * 0.95);
    col = mix(col, uGold, smoothstep(0.12, 0.08, r));
    // small floral repeats down the panel
    vec2 q = vec2(p.x * 2.6, mod(p.y * 2.6, 1.3) - 0.65);
    float fr = length(q);
    float fa = atan(q.y, q.x);
    float flower = smoothstep(0.02, 0.0, fr - (0.18 + 0.1 * abs(cos(fa * 3.0)))) * step(p.y, 1.45);
    col = mix(col, uC, flower * 0.85);
    // living shimmer
    col *= 1.0 + 0.08 * sin(vUv.y * 12.0 - uFlowTime * 1.3) + uAudioGlow * 0.25;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

function useSharedPalette(materials, preset) {
  useLayoutEffect(() => {
    const roles = preset.roles
    const A = roles?.primary ?? preset.layers[0][0]
    const B = roles?.accent ?? preset.rings[1]
    const C = roles?.highlight ?? preset.insets[0]
    materials.forEach((m) => {
      m.uniforms.uA.value.set(A)
      m.uniforms.uB.value.set(B)
      if (m.uniforms.uC) m.uniforms.uC.value.set(C)
    })
  }, [materials, preset])
}

function makeShader(vertexShader, fragmentShader, extra = {}) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      ...audioUniforms,
      uAudioScale: { value: 0 },
      uGold: { value: new THREE.Color('#ffc94a') },
      uA: { value: new THREE.Color('#ff2e88') },
      uB: { value: new THREE.Color('#18d6c8') },
      uC: { value: new THREE.Color('#ffd31a') },
      ...extra,
    },
  })
}

export default function Gallery({ preset, panels = 6, lowDetail = false }) {
  const stars = useRef()
  const starRing = useRef()
  // spot-light target must live in the scene graph for its aim to update
  const spotTarget = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(0, 1.6, 0)
    return o
  }, [])

  const floorMat = useMemo(() => makeShader(floorVertex, floorFragment), [])
  const panelMats = useMemo(
    () => Array.from({ length: panels }, (_, i) => makeShader(panelVertex, panelFragment, { uSeed: { value: i + 1 } })),
    [panels],
  )
  const geos = useMemo(
    () => ({
      floor: new THREE.CircleGeometry(7, lowDetail ? 64 : 128),
      panel: new THREE.PlaneGeometry(1.6, 3.2),
      plinth: new THREE.CylinderGeometry(0.95, 1.05, 0.55, lowDetail ? 32 : 64),
      plinthTop: new THREE.CircleGeometry(0.95, lowDetail ? 32 : 64),
      rim: new THREE.TorusGeometry(0.97, 0.03, 12, lowDetail ? 48 : 96),
      star: createStarGeometry(8, 0.09, 0.045, 0.02),
    }),
    [lowDetail],
  )
  const mats = useMemo(
    () => ({
      plinth: createEnamelMaterial({ glow: 0.02, physical: !lowDetail, roughness: 0.35, audioScale: 0 }),
      plinthTop: createEnamelMaterial({ glow: 0.05, physical: !lowDetail, roughness: 0.2, audioScale: 0 }),
      gold: createGoldMaterial({ shade: 'yellow', audioScale: 0, emissiveIntensity: 0.3 }),
      starGold: createGoldMaterial({ shade: 'pale', audioScale: 0, emissiveIntensity: 0.5 }),
    }),
    [lowDetail],
  )
  useSharedPalette([floorMat, ...panelMats], preset)

  useEffect(
    () => () => {
      floorMat.dispose()
      panelMats.forEach((m) => m.dispose())
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
    },
    [floorMat, panelMats, geos, mats],
  )

  useLayoutEffect(() => {
    mats.plinth.color.set('#120c22')
    mats.plinthTop.color.set(preset.roles?.jewel ?? preset.layers[2]?.[0] ?? '#2f5bff').multiplyScalar(0.35)
  }, [mats, preset])

  // floating ornamental stars
  const STAR_COUNT = lowDetail ? 12 : 20
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    for (let i = 0; i < STAR_COUNT; i++) {
      const a = (i / STAR_COUNT) * Math.PI * 2
      q.setFromEuler(new THREE.Euler(0, -a + Math.PI / 2, 0))
      m.compose(new THREE.Vector3(Math.cos(a) * 2.6, 2.9 + Math.sin(i * 1.7) * 0.15, Math.sin(a) * 2.6), q, new THREE.Vector3(1, 1, 1))
      stars.current.setMatrixAt(i, m)
    }
    stars.current.instanceMatrix.needsUpdate = true
  }, [STAR_COUNT, geos])

  useFrame((_, dt) => {
    starRing.current.rotation.y += dt * 0.05 * audioUniforms.uMotion.value
  })

  // panels on an arc behind and beside the platform (the visitor's side stays open)
  const panelPlacements = useMemo(
    () =>
      Array.from({ length: panels }, (_, i) => {
        const a = Math.PI * (0.15 + (0.7 * i) / Math.max(1, panels - 1)) + Math.PI // back arc
        return { pos: [Math.cos(a) * 4.2, 1.75, Math.sin(a) * 4.2], rotY: -a - Math.PI / 2 }
      }),
    [panels],
  )

  return (
    <group>
      <mesh geometry={geos.floor} material={floorMat} rotation-x={-Math.PI / 2} />
      {/* display platform */}
      <mesh geometry={geos.plinth} material={mats.plinth} position-y={0.275} />
      <mesh geometry={geos.plinthTop} material={mats.plinthTop} rotation-x={-Math.PI / 2} position-y={0.552} />
      <mesh geometry={geos.rim} material={mats.gold} rotation-x={-Math.PI / 2} position-y={0.55} />
      <mesh geometry={geos.rim} material={mats.gold} rotation-x={-Math.PI / 2} position-y={0.03} scale={1.08} />
      {/* arched truck-art panels */}
      {panelPlacements.map((p, i) => (
        <group key={i} position={p.pos} rotation-y={p.rotY}>
          <mesh geometry={geos.panel} material={panelMats[i]} />
        </group>
      ))}
      {/* floating ornamental stars */}
      <group ref={starRing}>
        <instancedMesh ref={stars} args={[geos.star, mats.starGold, STAR_COUNT]} />
      </group>
      {/* warm gallery light */}
      <primitive object={spotTarget} />
      <spotLight position={[0, 4.2, 1.2]} angle={0.55} penumbra={0.7} intensity={45} distance={12} color="#ffd39a" target={spotTarget} />
      <pointLight position={[-3, 2.4, -2]} intensity={6} distance={7} color="#ffb347" />
      <pointLight position={[3, 2.4, -2]} intensity={6} distance={7} color="#ffb347" />
    </group>
  )
}

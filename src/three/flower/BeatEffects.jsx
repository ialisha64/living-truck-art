import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { retireMaterial } from '../retireMaterial'

const _c = new THREE.Color()

/* ------------------------------------------------------------------ */
/* Particle explosions                                                 */
/* ------------------------------------------------------------------ */
const burstVertex = /* glsl */ `
  attribute float aAlpha;
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uSize;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aSize * (0.4 + aAlpha * 0.8) / -mv.z;
    vColor = aColor;
    vAlpha = aAlpha;
  }
`
const burstFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float g = pow(smoothstep(0.5, 0.0, d), 2.0);
    if (g * vAlpha < 0.01) discard;
    gl_FragColor = vec4(vColor * (0.8 + g * 1.4), g * vAlpha);
  }
`

const trailVertex = /* glsl */ `
  attribute float aAlpha;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const trailFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    if (vAlpha < 0.01) discard;
    gl_FragColor = vec4(vColor * 1.6, vAlpha);
  }
`

/**
 * A pooled burst of glowing sparks with light trails, fired on each detected drum impact
 * (weighted by the Dhol mode) and on manual bloom pulses.
 */
export function BeatBurst({ preset, state, max = 900, symmetry = 0 }) {
  const pool = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(max * 3), 3))
    g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(max), 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(max).fill(1), 1))
    // spark trails: a segment per spark from its head back along its velocity
    const tg = new THREE.BufferGeometry()
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 6), 3))
    tg.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(max * 6), 3))
    tg.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(max * 2), 1))
    return { g, tg, vel: new Float32Array(max * 3), life: new Float32Array(max), maxLife: new Float32Array(max).fill(1), cursor: 0 }
  }, [max])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: burstVertex,
        fragmentShader: burstFragment,
        uniforms: { uSize: { value: 130 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  const trailMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: trailVertex,
        fragmentShader: trailFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  useEffect(
    () => () => {
      pool.g.dispose()
      pool.tg.dispose()
    },
    [pool],
  )
  useEffect(() => () => retireMaterial(material), [material])
  useEffect(() => () => retireMaterial(trailMat), [trailMat])

  const seen = useRef({ beatId: -1, burst: 0, alive: 0 })
  const colors = useMemo(() => [...preset.particles, ...preset.beads], [preset])

  const emit = (n, power) => {
    const pos = pool.g.attributes.position.array
    const col = pool.g.attributes.aColor.array
    const size = pool.g.attributes.aSize.array
    for (let k = 0; k < n; k++) {
      const i = pool.cursor
      pool.cursor = (pool.cursor + 1) % max
      // Follow the design's symmetry: sparks fly out along its radial axes.
      const a = symmetry
        ? (Math.floor(Math.random() * symmetry) / symmetry) * Math.PI * 2 + (Math.random() - 0.5) * (0.5 / symmetry)
        : Math.random() * Math.PI * 2
      const r = 0.35 + Math.random() * 0.5
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = Math.sin(a) * r
      pos[i * 3 + 2] = 0.3
      // sharp, energetic launch that decelerates quickly (drag below)
      const sp = (3.2 + Math.random() * 5.5) * (0.6 + power * 0.7)
      pool.vel[i * 3] = Math.cos(a) * sp
      pool.vel[i * 3 + 1] = Math.sin(a) * sp
      pool.vel[i * 3 + 2] = (Math.random() - 0.3) * 2.5
      const life = 0.55 + Math.random() * 0.6
      pool.life[i] = life
      pool.maxLife[i] = life
      size[i] = 0.6 + Math.random() * 1.2
      _c.set(colors[(Math.random() * colors.length) | 0])
      col[i * 3] = _c.r
      col[i * 3 + 1] = _c.g
      col[i * 3 + 2] = _c.b
      const tc = pool.tg.attributes.aColor.array
      for (let v = 0; v < 2; v++) {
        tc[i * 6 + v * 3] = _c.r
        tc[i * 6 + v * 3 + 1] = _c.g
        tc[i * 6 + v * 3 + 2] = _c.b
      }
    }
    pool.g.attributes.aColor.needsUpdate = true
    pool.tg.attributes.aColor.needsUpdate = true
    pool.g.attributes.aSize.needsUpdate = true
    seen.current.alive = 2
  }

  useFrame((three, dt) => {
    const s = state.current
    const f = s.levels
    const act = f.activity ?? 0
    const D = (f.dhol ?? 0) * act
    const seenState = seen.current
    material.uniforms.uSize.value = 130 * Math.min(three.viewport.dpr, 2)

    if (seenState.beatId === -1) seenState.beatId = f.beatId
    if (f.beatId !== seenState.beatId) {
      seenState.beatId = f.beatId
      const strength = f.lastBeatStrength
      if (D > 0.25 && strength > 0.4) emit(Math.round((25 + 95 * strength) * Math.min(1, D * 1.2)), strength)
    }
    if ((s.burst ?? 0) !== seenState.burst) {
      seenState.burst = s.burst ?? 0
      emit(110, 1)
    }

    if (seenState.alive <= 0) return
    const pos = pool.g.attributes.position.array
    const alpha = pool.g.attributes.aAlpha.array
    const tpos = pool.tg.attributes.position.array
    const talpha = pool.tg.attributes.aAlpha.array
    const drag = Math.exp(-dt * 2.6)
    let any = false
    for (let i = 0; i < max; i++) {
      if (pool.life[i] <= 0) {
        if (alpha[i] !== 0) {
          alpha[i] = 0
          talpha[i * 2] = 0
          talpha[i * 2 + 1] = 0
        }
        continue
      }
      any = true
      pool.life[i] -= dt
      pool.vel[i * 3] *= drag
      pool.vel[i * 3 + 1] *= drag
      pool.vel[i * 3 + 2] *= drag
      pos[i * 3] += pool.vel[i * 3] * dt
      pos[i * 3 + 1] += pool.vel[i * 3 + 1] * dt
      pos[i * 3 + 2] += pool.vel[i * 3 + 2] * dt
      alpha[i] = Math.max(0, pool.life[i] / pool.maxLife[i]) ** 1.5
      // trail: head at the spark, tail trailing behind by its speed
      const k = 0.075
      tpos[i * 6] = pos[i * 3]
      tpos[i * 6 + 1] = pos[i * 3 + 1]
      tpos[i * 6 + 2] = pos[i * 3 + 2]
      tpos[i * 6 + 3] = pos[i * 3] - pool.vel[i * 3] * k
      tpos[i * 6 + 4] = pos[i * 3 + 1] - pool.vel[i * 3 + 1] * k
      tpos[i * 6 + 5] = pos[i * 3 + 2] - pool.vel[i * 3 + 2] * k
      talpha[i * 2] = alpha[i] * 0.9
      talpha[i * 2 + 1] = 0
    }
    pool.tg.attributes.position.needsUpdate = true
    pool.tg.attributes.aAlpha.needsUpdate = true
    pool.g.attributes.position.needsUpdate = true
    pool.g.attributes.aAlpha.needsUpdate = true
    // keep updating one extra frame after the last spark dies so it fully clears
    seenState.alive = any ? 2 : seenState.alive - 1
  })

  return (
    <>
      <lineSegments geometry={pool.tg} material={trailMat} frustumCulled={false} renderOrder={5} />
      <points geometry={pool.g} material={material} frustumCulled={false} renderOrder={5} />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Radiating geometric rings                                           */
/* ------------------------------------------------------------------ */
function starRingGeometry(points = 16, inner = 0.86, segs = 8) {
  const pts = []
  const total = points * 2
  for (let i = 0; i <= total * segs; i++) {
    const t = i / segs
    const a = (t / total) * Math.PI * 2
    // smooth scalloped star: alternates between outer and inner radius
    const r = inner + (1 - inner) * (0.5 + 0.5 * Math.cos(t * Math.PI))
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0))
  }
  return new THREE.BufferGeometry().setFromPoints(pts)
}

/**
 * Truck-art star rosettes that expand outward from the centre and fade —
 * "geometric patterns radiating outward" on drum impacts.
 */
export function ShockRings({ preset, state, count = 6, symmetry = 0 }) {
  // Ring outlines echo the design's symmetry (k, 2k and 3k-pointed stars).
  const geos = useMemo(
    () =>
      symmetry
        ? [starRingGeometry(symmetry * 2, 0.86), starRingGeometry(symmetry, 0.78), starRingGeometry(symmetry * 3, 0.92)]
        : [starRingGeometry(16, 0.86), starRingGeometry(12, 0.78), starRingGeometry(24, 0.92)],
    [symmetry],
  )
  const rings = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        geo: geos[i % geos.length],
        mat: new THREE.LineBasicMaterial({
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
        age: 99,
        life: 1,
        strength: 0,
        spin: 0,
      })),
    [count, geos],
  )
  const refs = useRef([])
  const cursor = useRef(0)
  const seen = useRef({ beatId: -1, burst: 0 })
  const colors = useMemo(() => [preset.rings[0], preset.glow, preset.rings[1], ...preset.beads], [preset])

  useEffect(
    () => () => {
      geos.forEach((g) => g.dispose())
      rings.forEach((r) => retireMaterial(r.mat))
    },
    [geos, rings],
  )

  const spawn = (strength) => {
    const r = rings[cursor.current]
    cursor.current = (cursor.current + 1) % count
    r.age = 0
    r.life = 1.1 + strength * 0.5
    r.strength = strength
    r.spin = (Math.random() - 0.5) * 0.8
    r.mat.color.set(colors[(Math.random() * colors.length) | 0])
  }

  useFrame((_, dt) => {
    const s = state.current
    const f = s.levels
    const D = (f.dhol ?? 0) * (f.activity ?? 0)
    if (seen.current.beatId === -1) seen.current.beatId = f.beatId
    if (f.beatId !== seen.current.beatId) {
      seen.current.beatId = f.beatId
      if (D > 0.2 && f.lastBeatStrength > 0.35) spawn(f.lastBeatStrength * Math.min(1, D * 1.3))
    }
    if ((s.burst ?? 0) !== seen.current.burst) {
      seen.current.burst = s.burst ?? 0
      spawn(1)
    }
    rings.forEach((r, i) => {
      const obj = refs.current[i]
      if (!obj) return
      if (r.age > r.life) {
        if (obj.visible) obj.visible = false
        return
      }
      r.age += dt
      const p = Math.min(1, r.age / r.life)
      const ease = 1 - (1 - p) ** 3
      obj.visible = true
      obj.scale.setScalar(0.5 + ease * 4.2)
      obj.rotation.z += dt * r.spin
      r.mat.opacity = (1 - p) ** 1.6 * (0.35 + r.strength * 0.65)
    })
  })

  return (
    <group position-z={0.05}>
      {rings.map((r, i) => (
        <lineLoop key={i} ref={(el) => (refs.current[i] = el)} geometry={r.geo} material={r.mat} visible={false} />
      ))}
    </group>
  )
}

import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createScallopRingGeometry } from '../geometry'
import { applyAudioReactive } from '../audioUniforms'
import { createEnamelMaterial, createGlowLineMaterial, createGoldMaterial, createIridescentMaterial } from '../materials'
import { retireMaterial } from '../retireMaterial'

const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _s = new THREE.Vector3()
const _p = new THREE.Vector3()
const _e = new THREE.Euler()
const _c = new THREE.Color()

/**
 * Concentric decorative rings: a scalloped rosette border, bead garlands,
 * mirror "chamak" chips and fine glowing circles.
 */
export default function OrnamentRings({ preset, detail, state }) {
  const hi = detail === 'high'
  const root = useRef()
  const scallop = useRef()
  const beads = useRef()
  const chips = useRef()
  const innerBeads = useRef()

  const BEADS = hi ? 56 : 32
  const CHIPS = hi ? 28 : 16
  const INNER = hi ? 36 : 20

  const geos = useMemo(
    () => ({
      scallop: createScallopRingGeometry({ inner: 2.62, outer: 2.86, scallops: 28, segments: hi ? 8 : 4 }),
      bead: new THREE.SphereGeometry(0.055, hi ? 14 : 8, hi ? 10 : 6),
      chip: new THREE.OctahedronGeometry(0.09, 0),
      torus: new THREE.TorusGeometry(1, 0.012, 8, hi ? 160 : 90),
    }),
    [hi],
  )

  const mats = useMemo(
    () => ({
      scallop: applyAudioReactive(
        new THREE.MeshPhysicalMaterial({ roughness: 0.35, metalness: 0.3, clearcoat: 1, emissiveIntensity: 0.25 }),
        { glow: true, key: 'scallop' },
      ),
      bead: createEnamelMaterial({ glow: 0.45, physical: false, metalness: 0.3, roughness: 0.2 }),
      // the outermost frame ring stays perfectly round (not wave-reactive)
      // C. ornamental gold frame (perfectly round — not wave-reactive)
      frame: createGoldMaterial({ shade: 'yellow', audioScale: 0, emissiveIntensity: 0.25 }),
      // B. iridescent mirror "chamak" chips
      chip: createIridescentMaterial({ glow: 0.1, metalness: 0.9, roughness: 0.08 }),
      lineA: createGlowLineMaterial('#ffffff', 0.7),
      lineB: createGlowLineMaterial('#ffffff', 0.5),
    }),
    [],
  )

  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos])
  useEffect(() => () => Object.values(mats).forEach(retireMaterial), [mats])

  // Circle line geometry for thin glowing rings
  const circle = useMemo(() => {
    const pts = new THREE.EllipseCurve(0, 0, 1, 1, 0, Math.PI * 2).getPoints(hi ? 180 : 90)
    return new THREE.BufferGeometry().setFromPoints(pts)
  }, [hi])
  useEffect(() => () => circle.dispose(), [circle])

  useLayoutEffect(() => {
    for (let i = 0; i < BEADS; i++) {
      const a = (i / BEADS) * Math.PI * 2
      _m.makeTranslation(Math.cos(a) * 2.42, Math.sin(a) * 2.42, -0.28)
      beads.current.setMatrixAt(i, _m)
    }
    for (let i = 0; i < CHIPS; i++) {
      const a = (i / CHIPS) * Math.PI * 2 + Math.PI / CHIPS
      _q.setFromEuler(_e.set(0, 0, a))
      _s.set(0.7, 1.4, 0.35)
      _p.set(Math.cos(a) * 3.12, Math.sin(a) * 3.12, -0.32)
      chips.current.setMatrixAt(i, _m.compose(_p, _q, _s))
    }
    for (let i = 0; i < INNER; i++) {
      const a = (i / INNER) * Math.PI * 2
      _s.setScalar(0.65)
      _p.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.18)
      innerBeads.current.setMatrixAt(i, _m.compose(_p, _q.identity(), _s))
    }
    beads.current.instanceMatrix.needsUpdate = true
    chips.current.instanceMatrix.needsUpdate = true
    innerBeads.current.instanceMatrix.needsUpdate = true
  }, [BEADS, CHIPS, INNER])

  useLayoutEffect(() => {
    for (let i = 0; i < BEADS; i++) beads.current.setColorAt(i, _c.set(preset.beads[i % preset.beads.length]))
    for (let i = 0; i < INNER; i++) innerBeads.current.setColorAt(i, _c.set(preset.beads[(i + 1) % preset.beads.length]))
    beads.current.instanceColor.needsUpdate = true
    innerBeads.current.instanceColor.needsUpdate = true
    mats.scallop.color.set(preset.rings[2]).multiplyScalar(0.75)
    mats.scallop.emissive.set(preset.rings[2])
    mats.frame.color.set(preset.rings[0]).lerp(_c.set('#ffc94a'), 0.6)
    mats.frame.emissive.copy(mats.frame.color)
    mats.lineA.color.set(preset.rings[0])
    mats.lineB.color.set(preset.rings[1])
  }, [preset, mats, BEADS, INNER])

  // Base bead positions (kept so beads can dance around them each frame)
  const beadAngles = useMemo(() => Array.from({ length: BEADS }, (_, i) => (i / BEADS) * Math.PI * 2), [BEADS])

  useFrame((_, dt) => {
    const s = state.current
    const lv = s.levels
    const act = lv.activity ?? 0
    const D = (lv.dhol ?? 0) * act
    const Q = (lv.qawwali ?? 0) * act
    const intro = s.intro[7]?.v ?? 1
    // Rings pulse with every drum hit and breathe with musical phrases.
    const ring = 1 + s.pulse.v * 0.06 + lv.bass * 0.025 * act + D * lv.beat * 0.09 + Q * lv.swell * 0.03
    root.current.scale.setScalar(Math.max(intro * ring, 0.0001))
    scallop.current.rotation.z -= dt * (0.05 + Q * lv.vocal * 0.08)
    beads.current.rotation.z += dt * (0.08 + lv.energy * 0.4 + Q * lv.high * 0.5)
    chips.current.rotation.z -= dt * (0.04 + lv.energy * 0.25 + D * lv.beat * 0.6)
    innerBeads.current.rotation.z -= dt * (0.3 + D * lv.beat * 1.5)

    // High frequencies make the bead garland shimmer: a travelling swell of size.
    const t = s.time
    const hiAmt = lv.high * act * (0.5 + Q * 0.9)
    for (let i = 0; i < BEADS; i++) {
      const a = beadAngles[i]
      const k = 1 + hiAmt * (0.55 + 0.45 * Math.sin(t * 7 + i * 0.9)) + D * lv.beat * 0.35
      _s.setScalar(k)
      _p.set(Math.cos(a) * 2.42, Math.sin(a) * 2.42, -0.28 + hiAmt * 0.06 * Math.sin(t * 5 + i))
      beads.current.setMatrixAt(i, _m.compose(_p, _q.identity(), _s))
    }
    beads.current.instanceMatrix.needsUpdate = true

    mats.bead.userData.uniforms.uGlow.value = 0.4 + lv.high * (1.2 + Q * 1.4) + D * lv.beat * 1.2 + s.pulse.v
    mats.scallop.emissiveIntensity = 0.18 + lv.mid * 0.3 * act + D * lv.beat * 1.1 + Q * lv.vocal * 0.45 + s.pulse.v * 0.5
    mats.frame.emissiveIntensity = 0.1 + mats.scallop.emissiveIntensity * 0.4
    mats.lineA.opacity = 0.5 + lv.energy * 0.6 + D * lv.beat * 0.8
  })

  return (
    <group ref={root}>
      <mesh ref={scallop} geometry={geos.scallop} material={mats.scallop} position-z={-0.42} />
      <instancedMesh ref={beads} args={[geos.bead, mats.bead, BEADS]} />
      <instancedMesh ref={chips} args={[geos.chip, mats.chip, CHIPS]} />
      <instancedMesh ref={innerBeads} args={[geos.bead, mats.bead, INNER]} />
      <lineLoop geometry={circle} material={mats.lineA} scale={2.52} position-z={-0.3} />
      <lineLoop geometry={circle} material={mats.lineB} scale={2.32} position-z={-0.3} />
      <lineLoop geometry={circle} material={mats.lineA} scale={3.32} position-z={-0.36} />
      <mesh geometry={geos.torus} material={mats.frame} scale={4.15} position-z={-0.55} />
    </group>
  )
}

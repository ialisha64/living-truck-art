import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createFeatherGeometry } from '../geometry'
import { createIridescentMaterial } from '../materials'
import { retireMaterial } from '../retireMaterial'

const _m = new THREE.Matrix4()
const _r = new THREE.Matrix4()
const _base = new THREE.Matrix4()
const _tilt = new THREE.Matrix4()
const _feather = new THREE.Matrix4()
const _local = new THREE.Matrix4()
const _c = new THREE.Color()

/**
 * A full circle of peacock feathers behind the bloom. Each feather is a vane
 * plus a jewelled "eye" of four concentric discs — all instanced.
 */
export default function PeacockFan({ preset, detail, state, count = 14, base = 2.5, length = 1.55, width = 0.42 }) {
  const hi = detail === 'high'
  const root = useRef()
  const vanes = useRef()
  const eyeRefs = [useRef(), useRef(), useRef(), useRef()]

  const LEN = length
  const BASE = base
  const EYE_Y = BASE + LEN * 0.68

  const geos = useMemo(
    () => ({
      vane: createFeatherGeometry(LEN, width, hi ? 24 : 12),
      disc: new THREE.CircleGeometry(1, hi ? 40 : 20),
    }),
    [hi, LEN, width],
  )
  const mats = useMemo(
    () => ({
      // B. iridescent peacock plumage
      vane: createIridescentMaterial({ glow: 0.25, side: THREE.DoubleSide, metalness: 0.25, roughness: 0.35 }),
      eye: createIridescentMaterial({ glow: 0.45, side: THREE.DoubleSide, metalness: 0.4, roughness: 0.2 }),
    }),
    [],
  )
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos])
  useEffect(() => () => Object.values(mats).forEach(retireMaterial), [mats])

  // eye discs: [radius, ovalness, z-lift]
  const EYE = [
    [0.27, 1.25, 0.01],
    [0.2, 1.22, 0.02],
    [0.13, 1.18, 0.03],
    [0.06, 1.1, 0.04],
  ]

  const fold = useRef(0)

  /**
   * Position every feather. `vib` = per-feather angular jitter (drum hits),
   * `foldAmt` = how far feathers lean back and shorten (0 = fully open fan).
   */
  const placeFeathers = (t, vib, foldAmt) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.PI / count + vib * Math.sin(t * 38 + i * 1.7)
      // feathers unfold in a gentle travelling wave around the circle
      const f = foldAmt * (0.75 + 0.25 * Math.sin(t * 0.8 + i * 0.6))
      const len = 1 - f * 0.25
      _r.makeRotationZ(a)
      _base.makeTranslation(0, BASE, -0.5)
      _tilt.makeRotationX(-f)
      _feather.multiplyMatrices(_r, _base).multiply(_tilt)
      vanes.current.setMatrixAt(i, _m.copy(_feather).multiply(_local.makeScale(1, len, 1)))
      EYE.forEach(([rad, oval, lift], k) => {
        _m.copy(_feather)
          .multiply(_local.makeTranslation(0, (EYE_Y - BASE) * len, 0.02 + lift))
          .multiply(_local.makeScale(rad, rad * oval, 1))
        eyeRefs[k].current.setMatrixAt(i, _m)
      })
    }
    vanes.current.instanceMatrix.needsUpdate = true
    eyeRefs.forEach((r) => (r.current.instanceMatrix.needsUpdate = true))
  }

  useLayoutEffect(() => {
    placeFeathers(0, 0, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, geos, BASE])

  useLayoutEffect(() => {
    // Generated palettes supply their own roles; classic presets keep the peacock colours.
    const r = preset.roles
    const eyeColors = r ? [r.gold, r.accent, r.jewel, '#0a0a2a'] : [preset.rings[0], '#18d6c8', '#2f5bff', '#0a0a2a']
    const vaneColors = r ? [r.leaf, r.accent] : ['#118a7e', '#0e9f6e']
    for (let i = 0; i < count; i++) {
      vanes.current.setColorAt(i, _c.set(vaneColors[i % 2]))
      eyeColors.forEach((col, k) => eyeRefs[k].current.setColorAt(i, _c.set(col)))
    }
    vanes.current.instanceColor.needsUpdate = true
    eyeRefs.forEach((r) => (r.current.instanceColor.needsUpdate = true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, count, geos])

  useFrame((_, dt) => {
    const s = state.current
    const lv = s.levels
    const act = lv.activity ?? 0
    const D = (lv.dhol ?? 0) * act
    const Q = (lv.qawwali ?? 0) * act
    const intro = s.intro[8]?.v ?? 1
    root.current.rotation.z -= dt * (0.025 + lv.energy * 0.1 + Q * lv.vocal * 0.08)
    const fan = intro * (1 + Math.sin(s.time * 0.6) * 0.02 + lv.bass * 0.05 * act + D * lv.beat * 0.06 + s.pulse.v * 0.08)
    root.current.scale.setScalar(Math.max(fan, 0.0001))

    // Qawwali: quiet passages fold the fan back; rising phrases unfold it gracefully.
    const targetFold = Q * 0.8 * (1 - Math.min(1, lv.swell * 1.4))
    fold.current += (targetFold - fold.current) * (1 - Math.exp(-dt * 1.5))
    // Dhol: a subtle shiver through the feathers on each drum hit.
    // Qawwali: high frequencies make the feathers flutter gently.
    const vib = D * lv.beat * 0.035 + Q * lv.high * 0.018
    if (fold.current > 0.002 || vib > 0.0005 || s.featherDirty) {
      placeFeathers(s.time, vib, fold.current)
      s.featherDirty = fold.current > 0.002 || vib > 0.0005
    }

    mats.eye.userData.uniforms.uGlow.value = 0.22 + lv.high * (1 + Q) * 0.4 + D * lv.beat * 0.5 + s.pulse.v * 0.6
    mats.vane.userData.uniforms.uGlow.value = 0.15 + lv.mid * 0.15 * act + Q * lv.vocal * 0.2
  })

  return (
    <group ref={root}>
      <instancedMesh ref={vanes} args={[geos.vane, mats.vane, count]} />
      {EYE.map((_, k) => (
        <instancedMesh key={k} ref={eyeRefs[k]} args={[geos.disc, mats.eye, count]} />
      ))}
    </group>
  )
}

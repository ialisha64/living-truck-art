import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { applyLook } from '../audioUniforms'
import { createStarGeometry } from '../geometry'
import { createGoldMaterial, createIridescentMaterial } from '../materials'
import { retireMaterial } from '../retireMaterial'

/** The jewelled heart of the flower: a glossy dome, an eight-pointed star and a halo ring. */
export default function FlowerCore({ preset, detail, state, starPoints = 8 }) {
  const hi = detail === 'high'
  const root = useRef()
  const star = useRef()

  const geos = useMemo(
    () => ({
      dome: new THREE.SphereGeometry(0.34, hi ? 48 : 24, hi ? 32 : 16, 0, Math.PI * 2, 0, Math.PI / 2),
      star: createStarGeometry(starPoints, 0.27, starPoints > 10 ? 0.16 : 0.13, 0.03),
      gem: new THREE.IcosahedronGeometry(0.075, hi ? 2 : 1),
      ring: new THREE.TorusGeometry(0.42, 0.03, 12, hi ? 64 : 32),
    }),
    [hi, starPoints],
  )
  const mats = useMemo(
    () => ({
      dome: applyLook(new THREE.MeshPhysicalMaterial({ roughness: 0.18, metalness: 0.55, clearcoat: 1, emissiveIntensity: 0.4 }), { kind: 'plain', scale: 0 }),
      star: applyLook(new THREE.MeshPhysicalMaterial({ roughness: 0.25, metalness: 0.2, clearcoat: 1, emissiveIntensity: 0.5 }), { kind: 'plain', scale: 0 }),
      gem: createIridescentMaterial({ glow: 0, metalness: 0.3, roughness: 0.05, audioScale: 0 }),
      ring: createGoldMaterial({ shade: 'yellow', roughness: 0.2, audioScale: 0, emissiveIntensity: 0.25 }),
    }),
    [],
  )
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos])
  useEffect(() => () => Object.values(mats).forEach(retireMaterial), [mats])

  useEffect(() => {
    mats.dome.color.set(preset.core)
    mats.dome.emissive.set(preset.core)
    mats.star.color.set(preset.insets[1])
    mats.star.emissive.set(preset.insets[1])
    mats.gem.color.set(preset.glow)
    mats.gem.emissive.set(preset.glow)
  }, [preset, mats])

  useFrame((_, dt) => {
    const s = state.current
    const lv = s.levels
    const act = lv.activity ?? 0
    const D = (lv.dhol ?? 0) * act
    const Q = (lv.qawwali ?? 0) * act
    const intro = s.intro[6]?.v ?? 1
    // Strong bass beats expand the heart of the flower; the beat envelope eases it back.
    const k = 1 + lv.bass * 0.1 * act + D * lv.beat * 0.55 + Q * lv.vocal * 0.12 + s.pulse.v * 0.25
    root.current.scale.setScalar(Math.max(intro * k, 0.0001))
    star.current.rotation.z += dt * (0.4 + lv.energy * 1.5 + D * lv.beat * 4)
    mats.gem.emissiveIntensity = 0.8 + lv.high * 2.5 + D * lv.beat * 3 + s.pulse.v * 3
    mats.dome.emissiveIntensity = 0.3 + lv.bass * 0.6 * act + D * lv.beat * 1.2 + Q * lv.vocal * 0.6
  })

  return (
    <group ref={root} position-z={0.12}>
      <mesh geometry={geos.dome} material={mats.dome} rotation-x={Math.PI / 2} scale-y={0.55} />
      <mesh ref={star} geometry={geos.star} material={mats.star} position-z={0.17} />
      <mesh geometry={geos.gem} material={mats.gem} position-z={0.24} />
      <mesh geometry={geos.ring} material={mats.ring} position-z={0.02} />
    </group>
  )
}

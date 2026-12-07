import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createInsetGeometry, createOutlineGeometry, createPetalGeometry, petalMatrix, petalOutline, shapeKey } from '../geometry'
import { createEnamelMaterial, createGlowEdgeMaterial, createGlowLineMaterial } from '../materials'
import { retireMaterial } from '../retireMaterial'

const _color = new THREE.Color()

/**
 * One ring of petals rendered with instancing:
 *  - glossy extruded petals (1 draw call)
 *  - painted inset petals (1 draw call)
 *  - dots along each petal's spine (1 draw call)
 *  - glowing outlines (1 draw call)
 */
export default function PetalLayer({
  index,
  layerCount = 4,
  shape,
  count,
  radius,
  length,
  width,
  tilt,
  z,
  offset = 0,
  speed,
  colors,
  insetColor,
  edgeColor,
  detail,
  state,
  interactive,
}) {
  const group = useRef()
  const petals = useRef()
  const insets = useRef()
  const dots = useRef()
  const edges = useRef()
  const hover = useRef(0)
  const hi = detail === 'high'
  const segs = hi ? 24 : 12
  // geometry is rebuilt only when the silhouette or size actually changes
  const sKey = shapeKey(shape)

  const geos = useMemo(
    () => ({
      petal: createPetalGeometry(shape, width, length, { segments: segs }),
      inset: createInsetGeometry(shape, width, length, segs),
      dot: new THREE.SphereGeometry(Math.min(width, length) * 0.07, hi ? 12 : 6, hi ? 8 : 4),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sKey, width, length, segs, hi],
  )

  const matrices = useMemo(
    () => Array.from({ length: count }, (_, i) => petalMatrix((i / count) * Math.PI * 2 + offset, radius, z, tilt)),
    [count, radius, z, tilt, offset],
  )

  const outlineGeo = useMemo(
    () => createOutlineGeometry(petalOutline(shape, width, length, hi ? 48 : 24), matrices, 0.075),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sKey, width, length, matrices, hi],
  )

  const mats = useMemo(
    () => ({
      petal: createEnamelMaterial({ glow: 0.18, physical: hi }),
      inset: createEnamelMaterial({ glow: 0.3, physical: false, side: THREE.DoubleSide, roughness: 0.4 }),
      dot: createEnamelMaterial({ glow: 0.5, physical: false, metalness: 0.4, roughness: 0.25 }),
      line: createGlowLineMaterial('#ffffff', 0.85),
      // D. Fresnel glowing-edge shell around every petal (desktop quality only)
      edge: hi ? createGlowEdgeMaterial({ intensity: 0.5, power: 2.4, thickness: 0.014 }) : null,
    }),
    [hi],
  )

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose())
      outlineGeo.dispose()
    },
    [geos, outlineGeo],
  )
  useEffect(() => () => Object.values(mats).forEach(retireMaterial), [mats])

  // Place instances
  useLayoutEffect(() => {
    const dotM = new THREE.Matrix4()
    const lift = new THREE.Matrix4()
    matrices.forEach((m, i) => {
      petals.current.setMatrixAt(i, m)
      edges.current?.setMatrixAt(i, m)
      insets.current.setMatrixAt(i, lift.makeTranslation(0, 0, 0.072).premultiply(m))
      for (let d = 0; d < 3; d++) {
        dotM.makeTranslation(0, length * (0.12 + d * 0.11) + (d === 2 ? length * 0.5 : 0), 0.075).premultiply(m)
        dots.current.setMatrixAt(i * 3 + d, dotM)
      }
    })
    petals.current.instanceMatrix.needsUpdate = true
    if (edges.current) edges.current.instanceMatrix.needsUpdate = true
    insets.current.instanceMatrix.needsUpdate = true
    dots.current.instanceMatrix.needsUpdate = true
    petals.current.computeBoundingSphere()
  }, [matrices, length, geos, mats])

  // Colour instances. A fresh mesh is coloured immediately; a palette change on
  // the same mesh cross-fades smoothly in useFrame (no geometry rebuild).
  const colorAnim = useRef({ active: false, geos: null, targets: null })
  useLayoutEffect(() => {
    const tP = new Float32Array(count * 3)
    const tI = new Float32Array(count * 3)
    const tD = new Float32Array(count * 9)
    const put = (arr, i, hex) => {
      _color.set(hex)
      arr[i * 3] = _color.r
      arr[i * 3 + 1] = _color.g
      arr[i * 3 + 2] = _color.b
    }
    for (let i = 0; i < count; i++) {
      put(tP, i, colors[i % colors.length])
      put(tI, i, insetColor)
      for (let d = 0; d < 3; d++) put(tD, i * 3 + d, d === 1 ? colors[(i + 1) % colors.length] : insetColor)
    }
    const meshes = [petals.current, insets.current, dots.current, edges.current].filter(Boolean)
    const targets = [tP, tI, tD, tP]
    const ca = colorAnim.current
    const fresh = ca.geos !== geos || !meshes[0].instanceColor
    if (fresh) {
      meshes.forEach((m, k) => {
        if (!m.instanceColor) m.setColorAt(0, _color.setRGB(1, 1, 1))
        m.instanceColor.array.set(targets[k])
        m.instanceColor.needsUpdate = true
      })
      ca.active = false
    } else {
      ca.targets = targets
      ca.active = true
    }
    ca.geos = geos
    mats.line.color.set(edgeColor)
  }, [colors, insetColor, edgeColor, count, mats, geos])

  useFrame((_, dt) => {
    const s = state.current
    const lv = s.levels
    const target = s.hovered === index ? 1 : 0
    hover.current += (target - hover.current) * Math.min(1, dt * 8)
    const h = hover.current
    const intro = s.intro[index]?.v ?? 1

    // Palette cross-fade (~0.6 s)
    const ca = colorAnim.current
    if (ca.active) {
      const k = Math.min(1, dt * 7)
      let done = true
      ;[petals.current, insets.current, dots.current, edges.current].filter(Boolean).forEach((m, idx) => {
        const arr = m.instanceColor.array
        const tgt = ca.targets[idx]
        for (let j = 0; j < arr.length; j++) {
          const diff = tgt[j] - arr[j]
          if (Math.abs(diff) > 0.002) done = false
          arr[j] += diff * k
        }
        m.instanceColor.needsUpdate = true
      })
      if (done) ca.active = false
    }

    // Style weights (0..1), already smoothed by the analyser; faded out when silent.
    const act = lv.activity ?? 0
    const D = (lv.dhol ?? 0) * act
    const Q = (lv.qawwali ?? 0) * act
    const inner = layerCount > 1 ? index / (layerCount - 1) : 1 // 0 = outermost ring, 1 = innermost
    const growth = s.growth ?? 0 // Qawwali: slowly accumulated musical intensity

    const g = group.current
    g.rotation.z += dt * speed * (1 + lv.energy * 1.5 + D * lv.beat * 2.5 + Q * lv.vocal * 0.8 + h * 1.5 + s.pulse.v * 3)
    const breathe = Math.sin(s.time * 0.8 + index * 0.9) * 0.015
    const scale =
      intro *
      (1 +
        breathe +
        h * 0.07 +
        s.pulse.v * (0.1 + index * 0.03) +
        lv.bass * 0.03 * act +
        // Dhol: each drum hit punches the centre of the bloom outward, then it eases back
        D * lv.beat * (0.05 + inner * 0.2) +
        // Qawwali: musical peaks open the petals; sudden swells give an extra bloom
        Q * (lv.swell * (0.05 + (1 - inner) * 0.05) + lv.surge * 0.08) +
        // Qawwali: sustained intensity gradually grows the outer floral rings
        growth * (1 - inner) * 0.1)
    g.scale.setScalar(Math.max(scale, 0.0001))
    g.position.z = h * 0.18 + s.pulse.v * 0.2 + D * lv.beat * inner * 0.15

    // Vocal intensity lights the enamel from within (Qawwali); drum hits flash it (Dhol).
    const glow = Math.min(1.1, 0.1 + h * 0.45 + s.pulse.v * 0.7 + lv.mid * 0.1 * act + Q * lv.vocal * 0.14 + D * lv.beat * 0.4)
    mats.petal.userData.uniforms.uGlow.value = glow
    mats.inset.userData.uniforms.uGlow.value = glow + 0.15
    mats.dot.userData.uniforms.uGlow.value = 0.4 + lv.high * (1 + Q) * 1.4 + D * lv.beat + h
    mats.line.opacity = 0.55 + h * 0.45 + lv.high * 0.5 + D * lv.beat * 0.4
    if (mats.edge) mats.edge.uniforms.uIntensity.value = 0.45 + h * 0.7 + s.pulse.v * 0.8
  })

  const handlers = interactive
    ? {
        onPointerOver: (e) => {
          e.stopPropagation()
          state.current.hovered = index
          document.body.style.cursor = 'pointer'
        },
        onPointerOut: () => {
          if (state.current.hovered === index) state.current.hovered = -1
          document.body.style.cursor = ''
        },
      }
    : {}

  return (
    <group ref={group}>
      <instancedMesh ref={petals} args={[geos.petal, mats.petal, count]} {...handlers} />
      <instancedMesh ref={insets} args={[geos.inset, mats.inset, count]} />
      <instancedMesh ref={dots} args={[geos.dot, mats.dot, count * 3]} />
      <lineSegments geometry={outlineGeo} material={mats.line} />
      {mats.edge && <instancedMesh ref={edges} args={[geos.petal, mats.edge, count]} renderOrder={2} />}
    </group>
  )
}

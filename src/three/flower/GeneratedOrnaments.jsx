import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { applyAudioReactive } from '../audioUniforms'
import {
  borderLoops,
  createBellGeometry,
  createLeafGeometry,
  createLinkGeometry,
  createScallopRingGeometry,
  createStarGeometry,
  createVineGeometry,
} from '../geometry'
import { createEnamelMaterial, createGlowLineMaterial, createGoldMaterial, createIridescentMaterial } from '../materials'
import OrnamentRings from './OrnamentRings'
import { release } from '../retireMaterial'

/**
 * Renders the ornament rings of a generated blueprint: beads, stars, mirror
 * diamonds, scalloped rosettes, geometric borders, chains, bells and growing
 * vines with leaves. Everything is real instanced geometry; per-frame work only
 * updates transforms and uniforms — geometry is rebuilt only when the
 * blueprint's structure changes.
 */

const _m = new THREE.Matrix4()
const _r = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()
const _e = new THREE.Euler()
const _c = new THREE.Color()
const nowSec = () => performance.now() / 1000

/** Dispose geometries/materials when they are replaced or the component unmounts. */
function useDispose(...resources) {
  useEffect(
    () => () =>
      resources.forEach((r) => {
        if (!r) return
        if (Array.isArray(r)) r.forEach(release)
        else release(r)
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    resources,
  )
}

/**
 * Shared ornament motion:
 *  - intro bloom
 *  - Dhol: strong beats trigger an expansion that cascades outward ring by ring
 *  - Qawwali: sustained intensity ("growth") slowly enlarges the ornaments
 * `onFrame` receives the drive values for material/instance updates.
 */
function useOrnamentMotion(ref, state, { order = 0, spin = 0, expand = 0.14, onFrame } = {}) {
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const s = state.current
    const f = s.levels
    const act = f.activity ?? 0
    const D = (f.dhol ?? 0) * act
    const Q = (f.qawwali ?? 0) * act
    const x = nowSec() - f.lastBeatTime - order * 0.06
    const env = x >= 0 && x < 1.5 ? Math.exp(-x * 5) : 0
    const strong = Math.max(0, (f.lastBeatStrength - 0.5) * 2)
    const burst = D * strong * env
    const intro = s.intro[7]?.v ?? 1
    g.scale.setScalar(Math.max(1e-4, intro * (1 + burst * expand + Q * (s.growth ?? 0) * 0.05 + s.pulse.v * 0.06)))
    g.rotation.z += dt * spin * (1 + f.energy * act * 0.8 + D * f.beat * 1.5)
    onFrame?.({ s, f, D, Q, burst, act, dt })
  })
}

/* ------------------------------------------------------------------ */
function BeadsOrn({ spec, roles, detail, state, order }) {
  const group = useRef()
  const mesh = useRef()
  const dirty = useRef(false)
  const hi = detail === 'high'
  const geo = useMemo(() => new THREE.SphereGeometry(spec.size, hi ? 12 : 6, hi ? 8 : 5), [spec.size, hi])
  const mat = useMemo(() => createEnamelMaterial({ glow: 0.45, physical: false, metalness: 0.3, roughness: 0.2 }), [])
  useDispose(geo)
  useDispose(mat)

  const place = (t = 0, amp = 0, beat = 0) => {
    for (let i = 0; i < spec.count; i++) {
      const a = (i / spec.count) * Math.PI * 2
      const k = 1 + amp * (0.55 + 0.45 * Math.sin(t * 7 + i * 0.9)) + beat
      _p.set(Math.cos(a) * spec.radius, Math.sin(a) * spec.radius, spec.z + amp * 0.05 * Math.sin(t * 5 + i))
      mesh.current.setMatrixAt(i, _m.compose(_p, _q.identity(), _s.setScalar(k)))
    }
    mesh.current.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => {
    place()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, geo])
  useLayoutEffect(() => {
    for (let i = 0; i < spec.count; i++) mesh.current.setColorAt(i, _c.set(roles[spec.roles[i % spec.roles.length]]))
    mesh.current.instanceColor.needsUpdate = true
  }, [roles, spec, geo])

  useOrnamentMotion(group, state, {
    order,
    spin: order % 2 ? -0.08 : 0.08,
    onFrame: ({ s, f, D, Q, burst, act }) => {
      // High frequencies make the beads shimmer in a travelling wave.
      const amp = f.high * act * (0.5 + Q * 0.9)
      const active = amp > 0.01 || D * f.beat > 0.01 || burst > 0.01
      if (active || dirty.current) {
        place(s.time, amp, D * f.beat * 0.35 + burst * 0.4)
        dirty.current = active // one extra update to settle back to rest
      }
      mat.userData.uniforms.uGlow.value = 0.4 + f.high * act * (1.2 + Q * 1.4) + D * f.beat * 1.2 + burst
    },
  })
  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[geo, mat, spec.count]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
function StarsOrn({ spec, roles, detail, state, order }) {
  const group = useRef()
  const mesh = useRef()
  const geo = useMemo(() => createStarGeometry(spec.points, spec.size, spec.size * (spec.points > 4 ? 0.45 : 0.35), 0.035), [spec.points, spec.size])
  const mat = useMemo(() => createEnamelMaterial({ glow: 0.35, physical: detail === 'high', metalness: 0.35, roughness: 0.22 }), [detail])
  useDispose(geo)
  useDispose(mat)
  useLayoutEffect(() => {
    for (let i = 0; i < spec.count; i++) {
      const a = (i / spec.count) * Math.PI * 2
      _p.set(Math.cos(a) * spec.radius, Math.sin(a) * spec.radius, spec.z)
      _q.setFromEuler(_e.set(0, 0, a - Math.PI / 2))
      mesh.current.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(1)))
      mesh.current.setColorAt(i, _c.set(roles[spec.roles[i % spec.roles.length]]))
    }
    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.instanceColor.needsUpdate = true
  }, [spec, roles, geo, mat])
  useOrnamentMotion(group, state, {
    order,
    spin: order % 2 ? 0.05 : -0.05,
    expand: 0.18,
    onFrame: ({ f, D, Q, burst, act }) => {
      // Drum impacts light up the geometric stars.
      mat.userData.uniforms.uGlow.value = 0.3 + burst * 1.6 + D * f.beat * 0.8 + Q * f.high * act * 0.8
    },
  })
  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[geo, mat, spec.count]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
function DiamondsOrn({ spec, roles, state, order }) {
  const group = useRef()
  const mesh = useRef()
  const geo = useMemo(() => new THREE.OctahedronGeometry(1, 0), [])
  // B. iridescent mirror chips (reflective "chamak" tape)
  const mat = useMemo(() => createIridescentMaterial({ glow: 0, metalness: 0.9, roughness: 0.07 }), [])
  useDispose(geo)
  useDispose(mat)
  useLayoutEffect(() => {
    const k = spec.size / 0.09
    for (let i = 0; i < spec.count; i++) {
      const a = (i / spec.count) * Math.PI * 2 + Math.PI / spec.count
      _p.set(Math.cos(a) * spec.radius, Math.sin(a) * spec.radius, spec.z)
      _q.setFromEuler(_e.set(0, 0, a))
      mesh.current.setMatrixAt(i, _m.compose(_p, _q, _s.set(0.063 * k, 0.126 * k, 0.032 * k)))
    }
    mesh.current.instanceMatrix.needsUpdate = true
    mat.color.set('#ffffff').lerp(_c.set(roles.highlight), 0.25)
    mat.emissive.set(roles.gold)
  }, [spec, roles, geo, mat])
  useOrnamentMotion(group, state, {
    order,
    spin: order % 2 ? -0.04 : 0.04,
    onFrame: ({ f, D, burst }) => {
      mat.emissiveIntensity = burst * 1.2 + D * f.beat * 0.4
    },
  })
  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[geo, mat, spec.count]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
function ScallopOrn({ spec, roles, detail, state, order }) {
  const group = useRef()
  const geo = useMemo(
    () => createScallopRingGeometry({ inner: spec.inner, outer: spec.outer, scallops: spec.scallops, segments: detail === 'high' ? 8 : 4 }),
    [spec.inner, spec.outer, spec.scallops, detail],
  )
  const mat = useMemo(
    () => applyAudioReactive(new THREE.MeshPhysicalMaterial({ roughness: 0.35, metalness: 0.3, clearcoat: 1, emissiveIntensity: 0.25 }), { glow: true, key: 'gen-scallop' }),
    [],
  )
  useDispose(geo)
  useDispose(mat)
  useLayoutEffect(() => {
    mat.color.set(roles[spec.role]).multiplyScalar(0.75)
    mat.emissive.set(roles[spec.role])
  }, [roles, spec.role, mat])
  useOrnamentMotion(group, state, {
    order,
    spin: -0.05,
    onFrame: ({ f, D, Q, burst, act }) => {
      mat.emissiveIntensity = 0.18 + f.mid * 0.3 * act + D * f.beat * 1.1 + Q * f.vocal * 0.45 + burst
    },
  })
  return (
    <group ref={group}>
      <mesh geometry={geo} material={mat} position-z={spec.z} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
function LinesOrn({ loops, z, color, state, order, spin = 0, baseOpacity = 0.6 }) {
  const group = useRef()
  const geos = useMemo(() => loops.map((pts) => new THREE.BufferGeometry().setFromPoints(pts)), [loops])
  const mat = useMemo(() => createGlowLineMaterial('#ffffff', baseOpacity), [baseOpacity])
  useDispose(geos)
  useDispose(mat)
  useLayoutEffect(() => {
    mat.color.set(color)
  }, [color, mat])
  useOrnamentMotion(group, state, {
    order,
    spin,
    expand: 0.1,
    onFrame: ({ f, D, burst, act }) => {
      mat.opacity = Math.min(1, baseOpacity + f.energy * act * 0.4 + D * f.beat * 0.5 + burst)
    },
  })
  return (
    <group ref={group} position-z={z}>
      {geos.map((g, i) => (
        <lineLoop key={i} geometry={g} material={mat} />
      ))}
    </group>
  )
}

function BorderOrn({ spec, roles, state, order }) {
  const loops = useMemo(() => borderLoops(spec), [spec])
  return <LinesOrn loops={loops} z={spec.z} color={roles[spec.role]} state={state} order={order} spin={order % 2 ? 0.03 : -0.03} baseOpacity={0.7} />
}

function CircleOrn({ spec, roles, detail, state, order }) {
  const loops = useMemo(
    () => [new THREE.EllipseCurve(0, 0, spec.radius, spec.radius, 0, Math.PI * 2).getPoints(detail === 'high' ? 160 : 80).map((p) => new THREE.Vector3(p.x, p.y, 0))],
    [spec.radius, detail],
  )
  return <LinesOrn loops={loops} z={spec.z} color={roles[spec.role]} state={state} order={order} baseOpacity={0.55} />
}

/* ------------------------------------------------------------------ */
function FrameOrn({ spec, roles, detail }) {
  const geo = useMemo(() => new THREE.TorusGeometry(spec.radius, 0.012 * (spec.radius / 1), 8, detail === 'high' ? 160 : 90), [spec.radius, detail])
  // C. ornamental gold frame, tinted toward the palette
  const mat = useMemo(() => createGoldMaterial({ shade: 'yellow', audioScale: 0, emissiveIntensity: 0.22 }), [])
  useDispose(geo)
  useDispose(mat)
  useLayoutEffect(() => {
    mat.color.set(roles.gold).lerp(_c.set(roles[spec.role]), 0.35)
    mat.emissive.copy(mat.color)
  }, [roles, spec.role, mat])
  return <mesh geometry={geo} material={mat} position-z={spec.z} />
}

/* ------------------------------------------------------------------ */
function ChainOrn({ spec, roles, detail, state, order }) {
  const group = useRef()
  const mesh = useRef()
  const geo = useMemo(() => createLinkGeometry(detail), [detail])
  // C. polished gold links
  const mat = useMemo(() => createGoldMaterial({ shade: 'yellow', roughness: 0.22, emissiveIntensity: 0.15 }), [])
  useDispose(geo)
  useDispose(mat)
  useLayoutEffect(() => {
    const n = spec.links
    const arc = (Math.PI * 2 * spec.radius) / n
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      // alternate links stand perpendicular so neighbours interlock
      _m.makeRotationZ(a + Math.PI / 2)
      if (i % 2) _m.multiply(_r.makeRotationX(Math.PI / 2))
      _m.multiply(_r.makeScale(arc * 0.62, arc * 0.36, arc * 0.36))
      _m.setPosition(Math.cos(a) * spec.radius, Math.sin(a) * spec.radius, spec.z)
      mesh.current.setMatrixAt(i, _m)
    }
    mesh.current.instanceMatrix.needsUpdate = true
    mat.color.set(roles[spec.role])
    mat.emissive.set(roles[spec.role])
  }, [spec, roles, geo, mat])
  useOrnamentMotion(group, state, {
    order,
    spin: order % 2 ? 0.06 : -0.06,
    onFrame: ({ f, D, burst }) => {
      mat.emissiveIntensity = 0.12 + D * f.beat * 0.6 + burst * 1.2
    },
  })
  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[geo, mat, spec.links]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
function BellsOrn({ spec, roles, detail, state, order }) {
  const group = useRef()
  const bells = useRef()
  const clappers = useRef()
  const dirty = useRef(false)
  const hi = detail === 'high'
  const geos = useMemo(() => ({ bell: createBellGeometry(hi ? 18 : 10), clapper: new THREE.SphereGeometry(0.16, 8, 6) }), [hi])
  const mats = useMemo(
    () => ({
      // C. antique-gold bells with enamel clappers
      bell: createGoldMaterial({ shade: 'antique', roughness: 0.28, side: THREE.DoubleSide, emissiveIntensity: 0.12 }),
      clapper: applyAudioReactive(new THREE.MeshStandardMaterial({ metalness: 0.4, roughness: 0.3, emissiveIntensity: 0.4 })),
    }),
    [],
  )
  useDispose(geos.bell, geos.clapper)
  useDispose(mats.bell, mats.clapper)

  const place = (swing = 0, t = 0) => {
    for (let i = 0; i < spec.count; i++) {
      const a = (i / spec.count) * Math.PI * 2 + Math.PI / spec.count
      const sw = swing * Math.sin(t * 16 + i * 1.3)
      // crown toward the centre, mouth facing outward; swings side to side
      _m.makeRotationZ(a + Math.PI / 2 + sw)
      _m.multiply(_r.makeScale(spec.size, spec.size * 1.15, spec.size))
      _m.setPosition(Math.cos(a) * spec.radius, Math.sin(a) * spec.radius, spec.z)
      bells.current.setMatrixAt(i, _m)
      _m.multiply(_r.makeTranslation(0, -0.08 - Math.abs(sw) * 0.3, 0))
      clappers.current.setMatrixAt(i, _m)
    }
    bells.current.instanceMatrix.needsUpdate = true
    clappers.current.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => {
    place()
    mats.bell.color.set('#c99a3e').lerp(_c.set(roles[spec.role]), 0.4)
    mats.bell.emissive.copy(mats.bell.color)
    mats.clapper.color.set(roles[spec.clapperRole])
    mats.clapper.emissive.set(roles[spec.clapperRole])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, roles, geos, mats])
  useOrnamentMotion(group, state, {
    order,
    onFrame: ({ s, f, D, burst }) => {
      const swing = D * f.beat * 0.35 + burst * 0.2
      if (swing > 0.002 || dirty.current) {
        place(swing, s.time)
        dirty.current = swing > 0.002
      }
      mats.bell.emissiveIntensity = 0.12 + burst * 1.2 + D * f.beat * 0.4
    },
  })
  return (
    <group ref={group}>
      <instancedMesh ref={bells} args={[geos.bell, mats.bell, spec.count]} />
      <instancedMesh ref={clappers} args={[geos.clapper, mats.clapper, spec.count]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/** Vine material that hides fragments beyond the current growth (aGrow > uGrowth). */
function createVineMaterial(growth) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.15, emissiveIntensity: 0.25 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrowth = growth
    shader.vertexShader = 'attribute float aGrow;\nvarying float vGrow;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGrow = aGrow;')
    shader.fragmentShader = 'uniform float uGrowth;\nvarying float vGrow;\n' + shader.fragmentShader.replace('void main() {', 'void main() {\n  if (vGrow > uGrowth) discard;')
  }
  mat.customProgramCacheKey = () => 'vine-growth'
  return applyAudioReactive(mat, { key: 'vine' })
}

function VinesOrn({ spec, roles, detail, state, order }) {
  const group = useRef()
  const leaves = useRef()
  const tips = useRef()
  const growth = useRef({ value: 1 })
  const shown = useRef(-1)
  const vine = useMemo(() => createVineGeometry({ ...spec, detail }), [spec, detail])
  const geos = useMemo(() => ({ leaf: createLeafGeometry(spec.leafShape, detail === 'high' ? 12 : 6), tip: new THREE.SphereGeometry(0.05, 10, 8) }), [spec.leafShape, detail])
  const mats = useMemo(
    () => ({
      vine: createVineMaterial(growth.current),
      leaf: createEnamelMaterial({ glow: 0.25, physical: false, side: THREE.DoubleSide, roughness: 0.4 }),
      tip: createIridescentMaterial({ glow: 0.6, metalness: 0.4, roughness: 0.15 }),
    }),
    [],
  )
  useDispose(vine.geometry)
  useDispose(geos.leaf, geos.tip)
  useDispose(mats.vine, mats.leaf, mats.tip)
  const leafCount = Math.max(1, vine.leafSpots.length)

  // Leaves and tip buds appear only once the vine has grown past them.
  const place = (g) => {
    vine.leafSpots.forEach((sp, i) => {
      const k = Math.min(1, Math.max(0, (g - sp.u) * 6)) * spec.leafSize
      _q.setFromEuler(_e.set(0, 0, sp.angle))
      _p.set(sp.x, sp.y, sp.z)
      leaves.current.setMatrixAt(i, _m.compose(_p, _q, _s.set(spec.leafShape === 'pad' ? k : k * 0.62, k, k)))
    })
    if (!vine.leafSpots.length) leaves.current.setMatrixAt(0, _m.makeScale(0, 0, 0))
    vine.tips.forEach((tp, i) => {
      const k = Math.min(1, Math.max(0, (g - 0.95) * 20))
      tips.current.setMatrixAt(i, _m.compose(_p.set(tp.x, tp.y, tp.z), _q.identity(), _s.setScalar(Math.max(k, 1e-4))))
    })
    leaves.current.instanceMatrix.needsUpdate = true
    tips.current.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => {
    shown.current = -1
    place(growth.current.value)
    for (let i = 0; i < leafCount; i++) leaves.current.setColorAt(i, _c.set(roles[spec.leafRoles[i % spec.leafRoles.length]]))
    for (let i = 0; i < vine.tips.length; i++) tips.current.setColorAt(i, _c.set(roles[spec.tipRole]))
    leaves.current.instanceColor.needsUpdate = true
    tips.current.instanceColor.needsUpdate = true
    mats.vine.color.set(roles[spec.vineRole])
    mats.vine.emissive.set(roles[spec.vineRole])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vine, roles, spec, geos, mats])

  useOrnamentMotion(group, state, {
    order,
    spin: 0.02,
    onFrame: ({ s, f, D, Q, burst, act }) => {
      // Qawwali: vines grow with the music's sustained intensity; otherwise fully grown.
      const target = 1 - Q * (1 - (0.3 + 0.7 * (s.growth ?? 0)))
      const g = growth.current
      g.value += (target - g.value) * 0.05
      if (Math.abs(g.value - shown.current) > 0.004) {
        place(g.value)
        shown.current = g.value
      }
      mats.vine.emissiveIntensity = 0.2 + Q * f.vocal * 0.4 + D * f.beat * 0.4 + burst
      mats.tip.userData.uniforms.uGlow.value = 0.5 + f.high * act * 1.5 + burst * 1.5
    },
  })
  return (
    <group ref={group}>
      <mesh geometry={vine.geometry} material={mats.vine} />
      <instancedMesh ref={leaves} args={[geos.leaf, mats.leaf, leafCount]} />
      <instancedMesh ref={tips} args={[geos.tip, mats.tip, vine.tips.length]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
const COMPONENTS = {
  beads: BeadsOrn,
  stars: StarsOrn,
  diamonds: DiamondsOrn,
  scallop: ScallopOrn,
  border: BorderOrn,
  circle: CircleOrn,
  frame: FrameOrn,
  chain: ChainOrn,
  bells: BellsOrn,
  vines: VinesOrn,
}

/** Fallback colour roles for classic presets that don't define them. */
export function rolesFromPreset(preset) {
  return (
    preset.roles ?? {
      primary: preset.layers[0][0],
      secondary: preset.layers[0][1],
      accent: preset.rings[1],
      highlight: preset.insets[0],
      leaf: preset.layers[3]?.[0] ?? preset.rings[1],
      jewel: preset.layers[2]?.[0] ?? preset.rings[2],
      gold: preset.rings[0],
      glow: preset.glow,
    }
  )
}

export default function GeneratedOrnaments({ ornaments, preset, detail, state }) {
  const roles = useMemo(() => rolesFromPreset(preset), [preset])
  return ornaments.map((spec, i) => {
    if (spec.type === 'classic') return <OrnamentRings key={`classic-${i}`} preset={preset} detail={detail} state={state} />
    const C = COMPONENTS[spec.type]
    return C ? <C key={`${i}-${spec.type}`} spec={spec} roles={roles} detail={detail} state={state} order={i} /> : null
  })
}

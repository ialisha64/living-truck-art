import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { updateAudioUniforms } from '../audioUniforms'
import { warmUp } from '../shaderWarmup'
import ChaseLights from '../particles/ChaseLights'
import FlowTrails from '../particles/FlowTrails'
import { BeatBurst, ShockRings } from './BeatEffects'
import { classicBlueprint } from './classicBlueprint'
import FlowerCore from './FlowerCore'
import GeneratedOrnaments from './GeneratedOrnaments'
import PeacockFan from './PeacockFan'
import PetalLayer from './PetalLayer'

// Intro/bloom slots: 0-5 petal layers (outer → inner), 6 core, 7 ornaments, 8 feathers.
const SLOTS = 9
const bloomOrder = (bp) => [6, ...bp.layers.map((_, i) => bp.layers.length - 1 - i), 7, 8]
const DEG = Math.PI / 180

/**
 * The procedural Pakistani truck-art flower, rendered from a blueprint.
 *
 *  preset     colours (a classic motif preset, or a generated design's resolved palette)
 *  blueprint  generated geometry description — omitted for the six classic presets
 *  transform  { scale, rotation } live adjustments that never rebuild geometry
 *  detail     'high' | 'low'
 *  getLevels  () => audio features from the AudioEngine
 *  pulse      increments trigger a bloom pulse
 *
 * When the blueprint's structure changes, the old bloom folds away and the
 * new one unfolds; colour-only changes cross-fade without rebuilding.
 */
export default function TruckArtFlower({
  preset,
  blueprint: incoming,
  transform,
  detail = 'high',
  getLevels,
  pulse = 0,
  interactive = false,
  onSelect,
  ...props
}) {
  const classic = useMemo(() => classicBlueprint(preset.shape, detail), [preset.shape, detail])
  const target = incoming ?? classic
  const [shown, setShown] = useState(target)
  const inner = useRef()

  const state = useRef({
    time: 0,
    hovered: -1,
    growth: 0,
    // placeholder until the first frame reads the engine's feature object
    levels: {
      level: 0, bass: 0, lowMid: 0, mid: 0, high: 0, treble: 0, energy: 0, beat: 0, beatId: 0,
      lastBeatTime: -100, lastBeatStrength: 0, surge: 0, vocal: 0, swell: 0, activity: 0, dhol: 0, qawwali: 0,
    },
    pulse: { v: 0 },
    intro: Array.from({ length: SLOTS }, () => ({ v: 0 })),
  })

  // New geometry or colours can need new shader programs. Prepare them in
  // small steps (the canvas keeps its previous image meanwhile) instead of one
  // long main-thread block on the next frame. Runs after the commit, before it is drawn.
  const { gl, scene, camera, invalidate } = useThree()
  useLayoutEffect(() => {
    warmUp(gl, scene, camera, invalidate)
  }, [gl, scene, camera, invalidate, shown, preset])

  // Opening bloom: unfolds from the centre outward.
  useEffect(() => {
    const s = state.current
    const tl = gsap.to(bloomOrder(shown).map((i) => s.intro[i]), { v: 1, duration: 1.8, ease: 'elastic.out(1, 0.55)', stagger: 0.12, delay: 0.15 })
    return () => tl.kill()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Structural change → fold the current bloom away, swap geometry, bloom again.
  useEffect(() => {
    if (target === shown) return
    if (target.structKey === shown.structKey) {
      setShown(target)
      return
    }
    const s = state.current
    gsap.killTweensOf(s.intro)
    const avg = s.intro.reduce((a, o) => a + o.v, 0) / SLOTS
    const tween = gsap.to(s.intro, {
      v: 0.05,
      duration: 0.12 + 0.28 * Math.min(1, avg),
      ease: 'power2.in',
      onComplete: () => {
        setShown(target)
        gsap.to(bloomOrder(target).map((i) => s.intro[i]), { v: 1, duration: 1.4, ease: 'elastic.out(1, 0.55)', stagger: 0.07, delay: 0.04 })
      },
    })
    return () => tween.kill()
  }, [target, shown])

  // Classic presets: gentle re-bloom when only the colours change.
  const firstPreset = useRef(true)
  useEffect(() => {
    if (firstPreset.current) {
      firstPreset.current = false
      return
    }
    if (incoming) return
    const s = state.current
    if (gsap.isTweening(s.intro[0])) return
    s.intro.forEach((o) => (o.v = Math.min(o.v, 0.55)))
    gsap.to(bloomOrder(shown).map((i) => s.intro[i]), { v: 1, duration: 1.4, ease: 'elastic.out(1, 0.5)', stagger: 0.07 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset.id])

  // Bloom pulse
  useEffect(() => {
    if (!pulse) return
    const p = state.current.pulse
    state.current.burst = (state.current.burst ?? 0) + 1 // spark burst + radiating ring
    gsap.killTweensOf(p)
    gsap.fromTo(p, { v: 0 }, { v: 1, duration: 0.35, ease: 'power2.out', yoyo: true, repeat: 1 })
  }, [pulse])

  useFrame((_, dt) => {
    const s = state.current
    s.time += dt
    const lv = getLevels?.()
    if (lv) {
      s.levels = lv // the engine's live feature object (bass, beat, vocal, dhol/qawwali weights…)
      updateAudioUniforms(lv) // GPU waves, ripples and colour drift shared by all materials
      // Qawwali "growth": sustained musical intensity accumulates slowly and recedes slowly.
      const act = lv.activity ?? 0
      const g = (lv.qawwali ?? 0) * act * Math.min(1, lv.swell * 1.1 + lv.vocal * 0.25)
      s.growth += (g - s.growth) * (1 - Math.exp(-dt * 0.35))
    }
    // Live transform (scale / rotation) eases toward its target — no geometry work.
    const g = inner.current
    if (g) {
      const sc = transform?.scale ?? 1
      const rot = (transform?.rotation ?? 0) * DEG
      g.scale.setScalar(g.scale.x + (sc - g.scale.x) * Math.min(1, dt * 6))
      g.rotation.z += (rot - g.rotation.z) * Math.min(1, dt * 6)
    }
  })

  // Decorative lights sit just outside the design's frame; trails echo its symmetry.
  const frameRadius = shown.ornaments.find((o) => o.type === 'frame')?.radius ?? 4.15
  const sym = shown.symmetry || 8
  const lightColors = useMemo(() => [preset.rings[0], preset.glow, preset.rings[1]], [preset])
  const trailColors = useMemo(() => [preset.rings[1], preset.rings[0], preset.glow, preset.layers[0][0]], [preset])

  const roles = preset.roles
  const layers = useMemo(
    () =>
      shown.layers.map((l, i) => ({
        ...l,
        colors: roles && l.colorRoles ? l.colorRoles.map((r) => roles[r]) : preset.layers[i % preset.layers.length],
        insetColor: roles && l.insetRole ? roles[l.insetRole] : preset.insets[i % preset.insets.length],
      })),
    [shown, preset, roles],
  )

  return (
    <group
      {...props}
      onClick={
        interactive
          ? (e) => {
              e.stopPropagation()
              onSelect?.()
            }
          : undefined
      }
    >
      <group ref={inner}>
        {shown.feathers && (
          <PeacockFan
            key={`fan-${shown.structKey}`}
            preset={preset}
            detail={detail}
            state={state}
            count={shown.feathers.count}
            base={shown.feathers.base}
            length={shown.feathers.length}
            width={shown.feathers.width}
          />
        )}
        <GeneratedOrnaments key={`orn-${shown.structKey}`} ornaments={shown.ornaments} preset={preset} detail={detail} state={state} />
        {layers.map((l, i) => (
          <PetalLayer
            key={`${shown.structKey}-${i}`}
            index={i}
            layerCount={layers.length}
            detail={detail}
            state={state}
            interactive={interactive}
            {...l}
          />
        ))}
        <FlowerCore preset={preset} detail={detail} state={state} starPoints={shown.core?.starPoints ?? 8} />
        <ShockRings preset={preset} state={state} count={detail === 'high' ? 6 : 4} symmetry={shown.symmetry} />
        <ChaseLights
          radius={frameRadius + 0.16}
          count={detail === 'high' ? sym * 8 : sym * 5}
          heads={Math.max(2, Math.round(sym / 2))}
          colors={lightColors}
          z={-0.5}
        />
        <FlowTrails
          symmetry={sym}
          ribbons={detail === 'high' ? 12 : 8}
          samples={detail === 'high' ? 64 : 32}
          radius={Math.min(3.1, frameRadius - 0.6)}
          colors={trailColors}
        />
        <BeatBurst preset={preset} state={state} max={detail === 'high' ? 900 : 360} symmetry={shown.symmetry} />
      </group>
    </group>
  )
}

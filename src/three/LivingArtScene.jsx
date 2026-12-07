import { OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import * as THREE from 'three'
import FirstFrame, { ReadyNow } from './FirstFrame'
import { guardContextLoss } from './contextLoss'
import { installRenderGate } from './shaderWarmup'
import { audioUniforms, LOOKS } from './audioUniforms'
import Atmosphere from './effects/Atmosphere'
import PostFX from './effects/PostFX'
import GlowParticles from './GlowParticles'
import GoldDust from './particles/GoldDust'
import WebGLFallback from './WebGLFallback'
import { WEBGL_AVAILABLE } from './webgl'
import HaloGlow from './HaloGlow'
import SceneLighting from './SceneLighting'
import TruckArtFlower from './flower/TruckArtFlower'

const ART_RADIUS = 4.3 // world-space radius the camera frames
const FOV = 42

/** Distance needed so the full artwork fits in the viewport for any aspect ratio. */
function fitDistance(aspect, margin = 1.02) {
  const halfV = THREE.MathUtils.degToRad(FOV / 2)
  const halfH = Math.atan(Math.tan(halfV) * aspect)
  return (ART_RADIUS / Math.tan(Math.min(halfV, halfH))) * margin
}

/**
 * Exposes zoom / reset to the HTML controls and keeps the default framing
 * correct when the canvas is resized (e.g. entering fullscreen, rotating a phone).
 */
function CameraRig({ apiRef, controlsRef, margin }) {
  const { camera, size, scene, gl } = useThree()
  const home = useRef(fitDistance(size.width / size.height, margin))

  useEffect(() => {
    const prev = home.current
    home.current = fitDistance(size.width / size.height, margin)
    // keep the user's relative zoom when the aspect changes
    const ratio = camera.position.length() / prev
    camera.position.setLength(home.current * ratio)
    controlsRef.current?.update()
  }, [size.width, size.height, camera, controlsRef])

  // Cinematic fly-in on first mount
  useEffect(() => {
    camera.position.set(0, -2.5, home.current * 1.9)
    const tween = gsap.to(camera.position, {
      x: 0,
      y: 0,
      z: home.current,
      duration: 2.6,
      ease: 'power3.out',
      onUpdate: () => controlsRef.current?.update(),
    })
    return () => tween.kill()
  }, [camera, controlsRef])

  useImperativeHandle(apiRef, () => ({
    zoom(factor) {
      const target = controlsRef.current?.target ?? new THREE.Vector3()
      const offset = camera.position.clone().sub(target)
      const len = THREE.MathUtils.clamp(offset.length() * factor, home.current * 0.4, home.current * 2)
      const dest = target.clone().add(offset.setLength(len))
      gsap.to(camera.position, { ...dest, duration: 0.7, ease: 'power2.out', onUpdate: () => controlsRef.current?.update() })
    },
    reset() {
      const c = controlsRef.current
      if (c) gsap.to(c.target, { x: 0, y: 0, z: 0, duration: 1 })
      gsap.to(camera.position, { x: 0, y: 0, z: home.current, duration: 1.2, ease: 'power3.inOut', onUpdate: () => c?.update() })
    },
    homeDistance: () => home.current,
    /** Scene statistics (used by tests to verify real, procedurally built geometry). */
    stats() {
      let meshes = 0
      let instanced = 0
      let instances = 0
      let triangles = 0
      let colorSum = 0
      const geometries = new Set()
      scene.traverse((o) => {
        if (!o.isMesh || !o.visible) return
        meshes++
        geometries.add(o.geometry.uuid)
        const g = o.geometry
        const tris = (g.index ? g.index.count : g.attributes.position.count) / 3
        if (o.isInstancedMesh) {
          if (o.instanceColor) for (const v of o.instanceColor.array) colorSum += v
          instanced++
          instances += o.count
          triangles += tris * o.count
        } else triangles += tris
      })
      return { meshes, instanced, instances, triangles: Math.round(triangles), colorSum: Math.round(colorSum * 100) / 100, geometries: [...geometries].sort().join(',') }
    },
    /** Live GPU resource counts (dev diagnostics for leak tests). */
    memory() {
      return { geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs?.length ?? 0, frames: gl.info.render.frame }
    },
    /** Shader diagnostics: material kinds in the scene, compiled programs, bloom state. */
    shaders() {
      const kinds = {}
      let custom = 0
      scene.traverse((o) => {
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []
        for (const m of mats) {
          if (m.userData?.look) kinds[m.userData.look] = (kinds[m.userData.look] ?? 0) + 1
          if (m.isShaderMaterial) custom++
          if (m.isMeshPhysicalMaterial && m.iridescence > 0) kinds.iridescenceExt = (kinds.iridescenceExt ?? 0) + 1
        }
      })
      return { kinds, customShaders: custom, programs: gl.info.programs?.length ?? 0, bloom: !!scene.userData.bloom, exposure: +gl.toneMappingExposure.toFixed(2) }
    },
  }))

  return null
}

/**
 * Eases tone-mapping exposure toward the active visual mode, with gentle
 * compensation as the music's glow rises — so loud passages brighten the art
 * without the tone mapper rolling saturated enamel off to white.
 */
function Exposure({ look }) {
  const { gl } = useThree()
  const base = (LOOKS[look] ?? LOOKS.traditional).exposure
  useFrame((_, dt) => {
    const target = base / (1 + audioUniforms.uAudioGlow.value * 0.55)
    gl.toneMappingExposure += (target - gl.toneMappingExposure) * Math.min(1, dt * 3)
  })
  return null
}

/**
 * The main interactive artwork. Mouse/touch drag rotates, wheel/pinch zooms
 * (wheel only once the visitor has engaged the canvas, so page scroll isn't hijacked).
 */
export default function LivingArtScene({
  preset,
  blueprint,
  transform,
  getLevels,
  pulse,
  onSelect,
  autoRotate,
  zoomEnabled,
  active,
  isMobile,
  apiRef,
  fitMargin = 1.02,
  look = 'traditional',
  onContextChange,
  visible = true, // false while the browser tab is hidden
  onReady,
}) {
  const controlsRef = useRef()
  const [dpr, setDpr] = useState(isMobile ? 1.25 : 1.75)

  if (!WEBGL_AVAILABLE)
    return (
      <>
        <WebGLFallback />
        <ReadyNow onReady={onReady} />
      </>
    )

  return (
    <Canvas
      // Off-screen: draw only on demand (first frame, resize, prop change), so the
      // artwork is already prepared on arrival and a resized canvas is never left blank.
      // Hidden tab: draw nothing.
      frameloop={active ? 'always' : visible ? 'demand' : 'never'}
      dpr={dpr}
      camera={{ fov: FOV, position: [0, 0, 11], near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        guardContextLoss(gl, onContextChange)
        installRenderGate(gl)
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 0.95
      }}
      style={{ touchAction: 'none' }}
      fallback={
        <>
          <WebGLFallback />
          <ReadyNow onReady={onReady} />
        </>
      }
    >
      <FirstFrame onReady={onReady} />
      <Atmosphere look={look} />
      <Exposure look={look} />
      {/* Only while animating: occasional on-demand frames would read as a low frame rate. */}
      {active && (
        <PerformanceMonitor
          onDecline={() => setDpr((d) => Math.max(1, d - 0.25))}
          onIncline={() => setDpr((d) => Math.min(isMobile ? 1.5 : 2, d + 0.25))}
        />
      )}
      <SceneLighting preset={preset} look={look} />
      <HaloGlow color={preset.glow} secondary={preset.rings[1]} getLevels={getLevels} size={14} />
      <TruckArtFlower
        preset={preset}
        blueprint={blueprint}
        transform={transform}
        detail={isMobile ? 'low' : 'high'}
        getLevels={getLevels}
        pulse={pulse}
        interactive
        onSelect={onSelect}
      />
      <GlowParticles
        count={isMobile ? 700 : 1800}
        colors={preset.particles}
        getLevels={getLevels}
        inner={2.4}
        outer={9}
      />
      <GoldDust count={isMobile ? 450 : 1400} />
      {/* Controlled bloom on desktop; phones render directly for performance */}
      <PostFX enabled={!isMobile} />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        // Auto-rotate and damping keep requesting frames, so they must stop when the
        // scene is paused (off-screen / hidden tab) or frameloop="never" never idles.
        enableDamping={active}
        dampingFactor={0.08}
        enableZoom={zoomEnabled}
        zoomSpeed={0.6}
        rotateSpeed={0.7}
        minDistance={3}
        maxDistance={22}
        autoRotate={autoRotate && active}
        autoRotateSpeed={0.8}
        minPolarAngle={Math.PI * 0.18}
        maxPolarAngle={Math.PI * 0.82}
      />
      <CameraRig apiRef={apiRef} controlsRef={controlsRef} margin={fitMargin} />
    </Canvas>
  )
}

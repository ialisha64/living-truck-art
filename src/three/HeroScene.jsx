import { Canvas, useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { guardContextLoss } from './contextLoss'
import { installRenderGate } from './shaderWarmup'
import GlowParticles from './GlowParticles'
import HaloGlow from './HaloGlow'
import SceneLighting from './SceneLighting'
import TruckArtFlower from './flower/TruckArtFlower'
import { WEBGL_AVAILABLE } from './webgl'

/** Slowly turning ornament that leans toward the pointer (parallax). */
function DriftingOrnament({ preset, getLevels, isMobile }) {
  const ref = useRef()
  useFrame((state, dt) => {
    const g = ref.current
    const { x, y } = state.pointer
    g.rotation.z += dt * 0.05
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, -y * 0.35 - 0.15, 0.04)
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, x * 0.45, 0.04)
  })
  return (
    <group position={isMobile ? [0, 2.5, -1] : [4.35, 0, 0]} scale={isMobile ? 0.56 : 0.88}>
      <group ref={ref}>
        <TruckArtFlower preset={preset} detail="low" getLevels={getLevels} />
      </group>
    </group>
  )
}

/** Background 3D ornament for the hero section — decorative, not interactive. */
export default function HeroScene({ preset, getLevels, active, visible = true, isMobile, look = 'traditional', onContextChange }) {
  if (!WEBGL_AVAILABLE) return null // decorative only — the hero text stands on its own
  return (
    <Canvas
      frameloop={active ? 'always' : visible ? 'demand' : 'never'}
      dpr={isMobile ? [1, 1.25] : [1, 1.5]}
      camera={{ fov: 40, position: [0, 0, 13] }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        guardContextLoss(gl, onContextChange)
        installRenderGate(gl)
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 0.95
      }}
      eventSource={typeof document !== 'undefined' ? document.body : undefined}
      eventPrefix="client"
      fallback={null}
    >
      <SceneLighting preset={preset} env={!isMobile} look={look} />
      <group position={isMobile ? [0, 2.5, -2] : [4.35, 0, -0.5]}>
        <HaloGlow color={preset.glow} secondary={preset.rings[1]} getLevels={getLevels} size={14} intensity={0.8} />
      </group>
      <DriftingOrnament preset={preset} getLevels={getLevels} isMobile={isMobile} />
      <GlowParticles count={isMobile ? 400 : 900} colors={preset.particles} getLevels={getLevels} inner={1} outer={14} size={60} />
    </Canvas>
  )
}

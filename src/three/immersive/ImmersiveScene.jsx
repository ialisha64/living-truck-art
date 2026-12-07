import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'
import { guardContextLoss } from '../contextLoss'
import { installRenderGate } from '../shaderWarmup'
import FirstFrame, { ReadyNow } from '../FirstFrame'
import { MODES, sessionInit } from '../../xr/support'
import { useXRStatus, xrArtwork, xrStatus } from '../../xr/xrStore'
import Atmosphere from '../effects/Atmosphere'
import TruckArtFlower from '../flower/TruckArtFlower'
import GoldDust from '../particles/GoldDust'
import SceneLighting from '../SceneLighting'
import WebGLFallback from '../WebGLFallback'
import { WEBGL_AVAILABLE } from '../webgl'
import ARContent from './ARContent'
import Gallery from './Gallery'
import VRControls from './VRControls'

/**
 * One renderer for the whole immersive section:
 *   - inline (no session): an orbitable preview of the virtual exhibition
 *   - immersive-vr: the same exhibition around the visitor, with controllers
 *   - immersive-ar: the artwork alone, placed into the real world
 *
 * React Three Fiber switches to the XR animation loop when a session starts
 * and back when it ends; this component only requests/ends sessions and
 * swaps scene content. The artwork is the existing TruckArtFlower with the
 * shared materials — there is no second engine.
 */

// The exhibition sits in front of the visitor's starting position (metres).
const GALLERY_Z = -2.4
const ART_Y = 1.62 // centre at standing eye level, clear of the platform (top at 0.55 m)
const ART_SCALE = 0.22 // ≈ 95 cm radius in VR

/** Starts/ends sessions with the canvas' own renderer. */
function SessionManager({ apiRef, onSessionStart, onSessionEnd }) {
  const { gl, scene } = useThree()
  useImperativeHandle(apiRef, () => ({
    async start(mode, overlayRoot) {
      if (gl.xr.getSession()) throw Object.assign(new Error('A session is already active'), { name: 'InvalidStateError' })
      const session = await navigator.xr.requestSession(mode, sessionInit(mode, overlayRoot))
      const features = session.enabledFeatures
      const floor = mode === MODES.VR && (!features || features.includes('local-floor'))
      gl.xr.setReferenceSpaceType(mode === MODES.AR ? 'local' : floor ? 'local-floor' : 'local')
      try {
        await gl.xr.setSession(session)
      } catch (e) {
        await session.end().catch(() => {})
        throw e
      }
      xrArtwork.reset()
      xrStatus.set({
        mode,
        floor,
        phase: mode === MODES.AR ? 'scanning' : 'idle',
        domOverlay: !!session.domOverlayState,
        visibility: session.visibilityState ?? 'visible',
      })
      const onVisibility = () => xrStatus.set({ visibility: session.visibilityState })
      const onEnd = () => {
        session.removeEventListener('visibilitychange', onVisibility)
        xrStatus.reset()
        onSessionEnd?.()
      }
      session.addEventListener('visibilitychange', onVisibility)
      session.addEventListener('end', onEnd, { once: true })
      onSessionStart?.(mode)
      return session
    },
    async end() {
      await gl.xr.getSession()?.end()
    },
    isPresenting: () => gl.xr.isPresenting,
    /** Diagnostics for automated tests. */
    info() {
      let meshes = 0
      const hovered = []
      scene.traverse((o) => {
        if (o.isMesh && o.visible) meshes++
        if (o.userData?.hovered) hovered.push(o.userData.label)
      })
      const session = gl.xr.getSession()
      return {
        presenting: gl.xr.isPresenting,
        session: !!session,
        blend: session?.environmentBlendMode ?? null,
        features: session?.enabledFeatures ? [...session.enabledFeatures] : null,
        meshes,
        hovered,
        controllers: scene.children.filter((c) => c.type === 'Group' && c.getObjectByName('laser')).length,
      }
    },
  }))

  // End any session if the section unmounts (e.g. navigation, hot reload).
  useEffect(() => () => gl.xr.getSession()?.end().catch(() => {}), [gl])
  return null
}

/** The centerpiece: eased scale/rotation from the shared XR store. */
function Centerpiece({ preset, blueprint, transform, getLevels, pulse, detail }) {
  const ref = useRef()
  useFrame((_, dt) => {
    const g = ref.current
    const k = Math.min(1, dt * 6)
    const s = ART_SCALE * xrArtwork.scale
    g.scale.setScalar(g.scale.x + (s - g.scale.x) * k)
    g.rotation.y += (xrArtwork.rotation - g.rotation.y) * k
  })
  return (
    <group ref={ref} position={[0, ART_Y, 0]} scale={ART_SCALE}>
      <TruckArtFlower preset={preset} blueprint={blueprint} transform={transform} detail={detail} getLevels={getLevels} pulse={pulse} />
    </group>
  )
}

/** Inline preview camera: a gentle orbit of the exhibition (disabled in XR). */
function PreviewControls({ presenting, reducedMotion, active }) {
  return (
    <OrbitControls
      enabled={!presenting}
      makeDefault
      target={[0, ART_Y - 0.25, GALLERY_Z]}
      enablePan={false}
      enableDamping={active}
      minDistance={1.6}
      maxDistance={7.5}
      minPolarAngle={Math.PI * 0.3}
      maxPolarAngle={Math.PI * 0.55}
      autoRotate={!presenting && !reducedMotion && active}
      autoRotateSpeed={0.35}
    />
  )
}

export default function ImmersiveScene({
  apiRef,
  mode, // null | 'immersive-ar' | 'immersive-vr'
  preset,
  blueprint,
  transform,
  look,
  getLevels,
  pulse,
  active,
  isMobile,
  reducedMotion,
  onSessionStart,
  onSessionEnd,
  onContextChange,
  visible = true, // false while the browser tab is hidden
  onReady,
  vr, // { presetIds, presetId, onPreset, style, onStyle, playing, onMusic, onPulse, onExit }
}) {
  if (!WEBGL_AVAILABLE)
    return (
      <>
        <WebGLFallback />
        <ReadyNow onReady={onReady} />
      </>
    )
  const ar = mode === MODES.AR
  const inVR = mode === MODES.VR
  const detail = isMobile ? 'low' : 'high'

  return (
    <Canvas
      // XR sessions and the on-screen preview animate; off-screen, draw only on demand
      // (resize, prop change) so the preview is never left blank; hidden tab: nothing.
      frameloop={active || mode ? 'always' : visible ? 'demand' : 'never'}
      dpr={isMobile ? [1, 1.25] : [1, 1.5]}
      camera={{ fov: 55, position: [0, 1.85, 1.9], near: 0.02, far: 80 }}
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
      <SessionManager apiRef={apiRef} onSessionStart={onSessionStart} onSessionEnd={onSessionEnd} />
      {ar ? (
        <ARContent preset={preset} blueprint={blueprint} transform={transform} getLevels={getLevels} />
      ) : (
        <ExhibitionRoot inVR={inVR}>
          <Atmosphere look={look} radius={30} />
          <SceneLighting preset={preset} look={look} env={!isMobile} />
          <group position={[0, 0, GALLERY_Z]}>
            <Gallery preset={preset} lowDetail={isMobile || inVR} />
            <Centerpiece preset={preset} blueprint={blueprint} transform={transform} getLevels={getLevels} pulse={pulse} detail={inVR ? 'low' : detail} />
            <group position={[0, 1.2, 0]}>
              <GoldDust count={isMobile ? 300 : 700} radius={3.6} height={4} />
            </group>
          </group>
          {inVR && vr && <VRControls {...vr} panelPosition={[0, 1.0, -0.7]} />}
          <PreviewControls presenting={!!mode} reducedMotion={reducedMotion} active={active} />
        </ExhibitionRoot>
      )}
    </Canvas>
  )
}

/**
 * Without a floor-level reference space the origin is at head height, so
 * lower the whole exhibition by a typical standing eye height.
 */
function ExhibitionRoot({ inVR, children }) {
  const { floor } = useXRStatus()
  return <group position-y={inVR && !floor ? -1.6 : 0}>{children}</group>
}

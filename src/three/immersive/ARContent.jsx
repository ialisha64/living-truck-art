import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { xrArtwork, xrStatus } from '../../xr/xrStore'
import TruckArtFlower from '../flower/TruckArtFlower'

/**
 * Augmented reality: place the living artwork on a real surface.
 *
 *  - hit-test from the viewer's gaze/screen centre drives a gold reticle
 *  - "select" (screen tap) places the artwork at the reticle; tapping again moves it
 *  - scale / rotation come from the shared xrArtwork store (DOM-overlay buttons)
 *  - without hit-test (or if no surface is found for a few seconds) the
 *    artwork is placed 1.2 m in front of the viewer instead
 *
 * The camera image shows through the transparent canvas; no backdrop,
 * atmosphere or bloom are drawn in AR.
 */
const BASE_SCALE = 0.075 // the flower's ~4.3-unit radius → ≈ 32 cm
const NO_SURFACE_AFTER = 5 // seconds of scanning before offering the fallback

const _v = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _s = new THREE.Vector3()
const _identity = new THREE.Quaternion()

export default function ARContent({ preset, blueprint, transform, getLevels }) {
  const { gl } = useThree()
  const reticle = useRef()
  const artwork = useRef()
  const placedAt = useRef(null) // THREE.Vector3 of the base point
  const faceYaw = useRef(0)
  const hit = useRef({ source: null, visible: false, scanning: 0 })
  const lastPlaceRequest = useRef(xrArtwork.placeRequest)

  const reticleGeo = useMemo(() => {
    const ring = new THREE.RingGeometry(0.07, 0.085, 48).rotateX(-Math.PI / 2)
    return ring
  }, [])
  const reticleDot = useMemo(() => new THREE.CircleGeometry(0.012, 16).rotateX(-Math.PI / 2), [])
  const reticleMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffd31a', transparent: true, opacity: 0.95, depthWrite: false }), [])
  // soft contact shadow so the artwork feels grounded
  const shadowMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.45 * smoothstep(1.0, 0.1, d)); }',
      }),
    [],
  )
  const shadowGeo = useMemo(() => new THREE.PlaneGeometry(0.7, 0.7).rotateX(-Math.PI / 2), [])
  useEffect(
    () => () => {
      ;[reticleGeo, reticleDot, shadowGeo].forEach((g) => g.dispose())
      reticleMat.dispose()
      shadowMat.dispose()
    },
    [reticleGeo, reticleDot, shadowGeo, reticleMat, shadowMat],
  )

  /** Put the artwork's base at `point`, turned to face the viewer. */
  const placeAt = (point) => {
    const cam = gl.xr.getCamera()
    cam.getWorldPosition(_v)
    placedAt.current = point.clone()
    faceYaw.current = Math.atan2(_v.x - point.x, _v.z - point.z)
    xrStatus.set({ phase: 'placed' })
  }
  /** Fallback placement: 1.2 m ahead of the viewer, slightly below eye level. */
  const placeInFront = () => {
    const cam = gl.xr.getCamera()
    cam.getWorldPosition(_v)
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(_q))
    dir.y = 0
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1)
    dir.normalize()
    placeAt(_v.clone().addScaledVector(dir, 1.2).add(new THREE.Vector3(0, -0.55, 0)))
  }

  // Hit-test source + tap-to-place
  useEffect(() => {
    const session = gl.xr.getSession()
    if (!session) return
    let cancelled = false
    const h = hit.current
    const features = session.enabledFeatures
    const hitGranted = !features || features.includes('hit-test')
    if (hitGranted && typeof session.requestHitTestSource === 'function') {
      session
        .requestReferenceSpace('viewer')
        .then((space) => session.requestHitTestSource({ space }))
        .then((source) => {
          if (cancelled) return source.cancel()
          h.source = source
          xrStatus.set({ hitTest: 'available', phase: 'scanning' })
        })
        .catch(() => xrStatus.set({ hitTest: 'unavailable', phase: 'no-surface' }))
    } else {
      xrStatus.set({ hitTest: 'unavailable', phase: 'no-surface' })
    }

    const onSelect = () => {
      if (h.visible) placeAt(new THREE.Vector3().setFromMatrixPosition(reticle.current.matrix))
      else if (xrStatus.get().phase === 'no-surface' || xrStatus.get().phase === 'placed') placeInFront()
    }
    session.addEventListener('select', onSelect)
    return () => {
      cancelled = true
      session.removeEventListener('select', onSelect)
      h.source?.cancel?.()
      h.source = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl])

  useFrame((state, dt, frame) => {
    const h = hit.current
    // ---- reticle from hit-test results
    if (frame && h.source) {
      const results = frame.getHitTestResults(h.source)
      const ref = gl.xr.getReferenceSpace()
      const pose = results.length && ref ? results[0].getPose(ref) : null
      if (pose) {
        reticle.current.matrix.fromArray(pose.transform.matrix)
        // keep the reticle flat (ignore surface tilt for a calm look)
        reticle.current.matrix.decompose(_v, _q, _s)
        reticle.current.matrix.compose(_v, _identity, _s.set(1, 1, 1))
        h.visible = true
        h.scanning = 0
        if (xrStatus.get().phase !== 'placed') xrStatus.set({ phase: 'surface' })
      } else {
        h.visible = false
        h.scanning += dt
        const ph = xrStatus.get().phase
        if (ph === 'surface') xrStatus.set({ phase: 'scanning' })
        if (ph === 'scanning' && h.scanning > NO_SURFACE_AFTER) xrStatus.set({ phase: 'no-surface' })
      }
    }
    reticle.current.visible = h.visible
    reticleMat.opacity = 0.65 + 0.3 * Math.sin(state.clock.elapsedTime * 4)

    // ---- "place in front" requests from the overlay
    if (xrArtwork.placeRequest !== lastPlaceRequest.current) {
      lastPlaceRequest.current = xrArtwork.placeRequest
      placeInFront()
    }

    // ---- artwork transform (eased; never moves the camera)
    const g = artwork.current
    if (!placedAt.current) {
      g.visible = false
      return
    }
    g.visible = true
    const sc = BASE_SCALE * xrArtwork.scale
    const k = Math.min(1, dt * 8)
    const current = g.userData.scale ?? sc
    g.userData.scale = current + (sc - current) * k
    g.scale.setScalar(g.userData.scale)
    // base sits on the surface: lift by the artwork's radius
    g.position.set(placedAt.current.x, placedAt.current.y + 4.4 * g.userData.scale, placedAt.current.z)
    const yaw = faceYaw.current + xrArtwork.rotation
    g.rotation.y += (yaw - g.rotation.y) * k
  })

  const placed = placedAt.current

  return (
    <>
      <hemisphereLight args={['#fff4e0', '#3a2a1a', 1.1]} />
      <directionalLight position={[1, 3, 2]} intensity={1.6} color="#fff1d6" />
      <group ref={reticle} matrixAutoUpdate={false} visible={false}>
        <mesh geometry={reticleGeo} material={reticleMat} />
        <mesh geometry={reticleDot} material={reticleMat} />
      </group>
      <group ref={artwork} visible={!!placed}>
        <TruckArtFlower preset={preset} blueprint={blueprint} transform={transform} detail="low" getLevels={getLevels} />
      </group>
      {/* contact shadow follows the artwork's base */}
      <ShadowFollower artwork={artwork} placedAt={placedAt} geometry={shadowGeo} material={shadowMat} />
    </>
  )
}

function ShadowFollower({ artwork, placedAt, geometry, material }) {
  const ref = useRef()
  useFrame(() => {
    const p = placedAt.current
    ref.current.visible = !!p
    if (!p) return
    ref.current.position.set(p.x, p.y + 0.002, p.z)
    const s = (artwork.current.userData.scale ?? BASE_SCALE) / BASE_SCALE
    ref.current.scale.setScalar(s)
  })
  return <mesh ref={ref} geometry={geometry} material={material} visible={false} />
}

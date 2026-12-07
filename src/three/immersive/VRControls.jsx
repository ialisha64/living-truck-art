import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { xrArtwork } from '../../xr/xrStore'

/**
 * VR interaction:
 *  - laser pointers on both controllers (or hands, via their target-ray space)
 *  - a floating control panel: presets, visual modes, rotate, scale, reset,
 *    music and exit — pressed with the trigger / pinch
 *  - thumbstick: left/right turns the artwork, up/down scales it
 *  - grip (squeeze): a bloom pulse
 * The camera is never moved programmatically (comfort): only the artwork turns.
 */

const BTN_W = 0.16
const BTN_H = 0.075

function drawButton(label, { active = false, hover = false, accent = '#ffd31a' } = {}) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 120
  const g = c.getContext('2d')
  const r = 28
  g.clearRect(0, 0, 256, 120)
  g.beginPath()
  if (g.roundRect) g.roundRect(6, 6, 244, 108, r)
  else g.rect(6, 6, 244, 108)
  g.fillStyle = active ? accent : hover ? 'rgba(255,255,255,0.22)' : 'rgba(10,8,24,0.82)'
  g.fill()
  g.lineWidth = 5
  g.strokeStyle = active ? '#fff3c4' : hover ? accent : 'rgba(255,211,26,0.55)'
  g.stroke()
  g.fillStyle = active ? '#07060f' : '#f8f1e1'
  g.font = '600 38px system-ui, -apple-system, "Segoe UI", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(label, 128, 62)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function PanelButton({ spec, registry }) {
  const mesh = useRef()
  const textures = useMemo(
    () => ({
      idle: drawButton(spec.label, { active: spec.active, accent: spec.accent }),
      hover: drawButton(spec.label, { active: spec.active, hover: true, accent: spec.accent }),
    }),
    [spec.label, spec.active, spec.accent],
  )
  const material = useMemo(() => new THREE.MeshBasicMaterial({ map: textures.idle, transparent: true, toneMapped: false }), [textures])
  const geometry = useMemo(() => new THREE.PlaneGeometry(spec.w ?? BTN_W, BTN_H), [spec.w])
  useEffect(
    () => () => {
      textures.idle.dispose()
      textures.hover.dispose()
      material.dispose()
      geometry.dispose()
    },
    [textures, material, geometry],
  )
  useEffect(() => {
    const m = mesh.current
    m.userData.action = spec.action
    m.userData.label = spec.label
    m.userData.setHover = (on) => {
      m.userData.hovered = on
      material.map = on ? textures.hover : textures.idle
      m.scale.setScalar(on ? 1.06 : 1)
    }
    registry.add(m)
    return () => registry.delete(m)
  }, [spec.action, spec.label, registry, material, textures])
  return <mesh ref={mesh} geometry={geometry} material={material} position={spec.pos} />
}

const PRESET_SHORT = { gul: 'Gul', mor: 'Mor', chamak: 'Chamak', kanwal: 'Kanwal', zanjeer: 'Zanjeer', shairi: 'Shairi' }

export default function VRControls({ presetIds, presetId, onPreset, style, onStyle, playing, onMusic, onPulse, onExit, panelPosition }) {
  const { gl, scene } = useThree()
  const registry = useMemo(() => new Set(), [])
  const hovered = useRef([null, null])

  // ---- ray picking against the panel buttons
  const ray = useMemo(() => new THREE.Raycaster(), [])
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), meshes: [] }), [])
  const pick = (controller) => {
    controller.updateMatrixWorld()
    tmp.meshes.length = 0
    registry.forEach((m) => tmp.meshes.push(m))
    tmp.m.identity().extractRotation(controller.matrixWorld)
    ray.ray.origin.setFromMatrixPosition(controller.matrixWorld)
    ray.ray.direction.set(0, 0, -1).applyMatrix4(tmp.m)
    return ray.intersectObjects(tmp.meshes, false)[0] ?? null
  }

  // ---- controllers with laser pointers
  const controllers = useMemo(() => [gl.xr.getController(0), gl.xr.getController(1)], [gl])
  const laser = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)])
    const mat = new THREE.LineBasicMaterial({ color: '#ffd31a', transparent: true, opacity: 0.8 })
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff3c4' }))
    return { geo, mat, tip }
  }, [])
  useEffect(() => {
    const lines = controllers.map((c) => {
      const line = new THREE.Line(laser.geo, laser.mat)
      line.name = 'laser'
      line.scale.z = 2
      const tip = laser.tip.clone()
      tip.name = 'tip'
      c.add(line, tip)
      scene.add(c)
      return { line, tip }
    })
    // Pick at the moment of the press (current pose); fall back to what the
    // pointer was hovering if the pose hasn't been refreshed yet.
    const onSelectStart = (e) => {
      const idx = controllers.indexOf(e.target)
      const target = pick(e.target)?.object ?? hovered.current[idx]
      if (target?.userData.action) target.userData.action()
    }
    const onSqueeze = () => onPulse?.()
    controllers.forEach((c) => {
      c.addEventListener('selectstart', onSelectStart)
      c.addEventListener('squeezestart', onSqueeze)
    })
    return () => {
      controllers.forEach((c, i) => {
        c.removeEventListener('selectstart', onSelectStart)
        c.removeEventListener('squeezestart', onSqueeze)
        c.remove(lines[i].line, lines[i].tip)
        scene.remove(c)
      })
    }
  }, [controllers, laser, scene, onPulse])
  useEffect(
    () => () => {
      laser.geo.dispose()
      laser.mat.dispose()
      laser.tip.geometry.dispose()
      laser.tip.material.dispose()
    },
    [laser],
  )

  // ---- pointer hover + thumbsticks (no React state per frame)
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1) // guard against long frames (e.g. after the headset menu)
    const session = gl.xr.getSession()
    if (!session || session.visibilityState === 'hidden') return
    controllers.forEach((c, i) => {
      const hit = pick(c)
      const target = hit?.object ?? null
      if (hovered.current[i] !== target) {
        hovered.current[i]?.userData.setHover?.(false)
        target?.userData.setHover?.(true)
        hovered.current[i] = target
      }
      const laserLine = c.getObjectByName('laser')
      const tip = c.getObjectByName('tip')
      const len = hit ? hit.distance : 2
      if (laserLine) laserLine.scale.z = len
      if (tip) tip.position.set(0, 0, -len)
    })
    // thumbsticks: turn & scale the artwork smoothly
    for (const src of session.inputSources) {
      const axes = src.gamepad?.axes
      if (!axes || axes.length < 4) continue
      const x = Math.abs(axes[2]) > 0.2 ? axes[2] : 0
      const y = Math.abs(axes[3]) > 0.2 ? axes[3] : 0
      xrArtwork.rotation += x * dt * 1.2
      if (y) xrArtwork.scale = Math.min(3, Math.max(0.35, xrArtwork.scale * (1 - y * dt * 0.8)))
    }
  })

  // ---- panel layout
  const buttons = useMemo(() => {
    const list = []
    const col = (i, n, w = BTN_W) => (i - (n - 1) / 2) * (w + 0.02)
    presetIds.forEach((id, i) =>
      list.push({ key: `p-${id}`, label: PRESET_SHORT[id] ?? id, active: id === presetId, pos: [col(i, presetIds.length, 0.13), 0.27, 0], w: 0.13, action: () => onPreset(id) }),
    )
    ;[
      ['traditional', 'Traditional', '#ffd31a'],
      ['neon', 'Neon', '#00e5ff'],
      ['royal', 'Royal Gold', '#ffc94a'],
    ].forEach(([id, label, accent], i) => list.push({ key: `s-${id}`, label, accent, active: id === style, pos: [col(i, 3, 0.24), 0.17, 0], w: 0.24, action: () => onStyle(id) }))
    ;[
      ['⟲ Turn', () => xrArtwork.rotate(1)],
      ['Turn ⟳', () => xrArtwork.rotate(-1)],
      ['− Size', () => xrArtwork.zoom(-1)],
      ['+ Size', () => xrArtwork.zoom(1)],
      ['Reset', () => xrArtwork.reset()],
    ].forEach(([label, action], i) => list.push({ key: `t-${label}`, label, pos: [col(i, 5, 0.15), 0.07, 0], w: 0.15, action }))
    list.push({ key: 'music', label: playing ? '■ Music' : '▶ Music', active: playing, pos: [-0.2, -0.03, 0], w: 0.24, action: onMusic })
    list.push({ key: 'pulse', label: '✦ Pulse', pos: [0.06, -0.03, 0], w: 0.18, action: onPulse })
    list.push({ key: 'exit', label: 'Exit VR', accent: '#ff2e88', pos: [0.3, -0.03, 0], w: 0.2, action: onExit })
    return list
  }, [presetIds, presetId, style, playing, onPreset, onStyle, onMusic, onPulse, onExit])

  const backing = useMemo(
    () => ({
      geo: new THREE.PlaneGeometry(0.98, 0.44),
      mat: new THREE.MeshBasicMaterial({ color: '#07060f', transparent: true, opacity: 0.72 }),
    }),
    [],
  )
  useEffect(
    () => () => {
      backing.geo.dispose()
      backing.mat.dispose()
    },
    [backing],
  )

  return (
    <group position={panelPosition} rotation={[-0.35, 0, 0]}>
      <mesh geometry={backing.geo} material={backing.mat} position={[0, 0.12, -0.005]} />
      {buttons.map((b) => (
        <PanelButton key={b.key} spec={b} registry={registry} />
      ))}
    </group>
  )
}

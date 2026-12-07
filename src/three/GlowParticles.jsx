import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { audioUniforms } from './audioUniforms'

const vertex = /* glsl */ `
  uniform float uT;
  uniform float uSwirl;
  uniform float uSize;
  uniform float uBeat;
  uniform float uSparkle;
  uniform float uAudio;
  attribute float aSize;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aShape;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vShape;

  void main() {
    vec3 p = position;
    float r = length(p.xy);
    // orbit at a per-particle speed; Qawwali adds a graceful swirl, faster near the centre
    float a = uT * aSpeed + uSwirl * (1.6 / max(r, 1.0)) * sign(aSpeed);
    float c = cos(a), s = sin(a);
    p.xy = mat2(c, -s, s, c) * p.xy;
    p.z += sin(uT * 0.6 + aPhase) * 0.25;
    // Dhol: beats push the particles outward in a breath
    p.xy *= 1.0 + uAudio * 0.1 + uBeat * (0.1 + aSize * 0.08);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    vTwinkle = 0.55 + 0.45 * sin(uT * 2.2 + aPhase * 6.0);
    float boost = 1.0 + uAudio * 1.2 + uBeat * 0.9 + uSparkle * (aShape > 0.5 ? 1.2 : 0.4);
    gl_PointSize = uSize * aSize * boost * vTwinkle / -mv.z;
    vColor = aColor;
    vShape = aShape;
  }
`

const fragment = /* glsl */ `
  uniform float uSparkle;
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vShape;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float shape;
    if (vShape < 0.5) {
      // soft round glow
      shape = pow(smoothstep(0.5, 0.0, d), 2.2);
    } else if (vShape < 1.5) {
      // four-point sparkle star
      float cx = smoothstep(0.07, 0.0, abs(uv.x)) * smoothstep(0.5, 0.0, abs(uv.y));
      float cy = smoothstep(0.07, 0.0, abs(uv.y)) * smoothstep(0.5, 0.0, abs(uv.x));
      shape = max(max(cx, cy), pow(smoothstep(0.22, 0.0, d), 2.0));
    } else {
      // tiny eight-petal flower — an ornamental mote
      float ang = atan(uv.y, uv.x);
      float pr = 0.3 + 0.14 * cos(ang * 8.0);
      shape = smoothstep(pr, pr - 0.07, d) * 0.8 + pow(smoothstep(0.18, 0.0, d), 2.0);
    }
    if (shape < 0.01) discard;
    vec3 col = vColor * (0.6 + shape * 1.5) * (1.0 + uSparkle * 0.6);
    gl_FragColor = vec4(col, shape * vTwinkle);
  }
`

/**
 * Thousands of twinkling ornamental motes — one draw call, all motion on the GPU.
 * Reads the shared audio uniforms for Dhol pushes, Qawwali swirls and highs.
 */
export default function GlowParticles({ count = 1500, colors, inner = 2.2, outer = 8, getLevels, size = 70 }) {
  const ref = useRef()

  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const speeds = new Float32Array(count)
    const phases = new Float32Array(count)
    const shapes = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const r = inner + Math.pow(Math.random(), 1.6) * (outer - inner)
      const a = Math.random() * Math.PI * 2
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = Math.sin(a) * r
      pos[i * 3 + 2] = (Math.random() - 0.5) * 4.5
      const kind = Math.random()
      shapes[i] = kind < 0.7 ? 0 : kind < 0.88 ? 1 : 2
      sizes[i] = (0.35 + Math.random() * 1.1) * (shapes[i] > 0 ? 1.8 : 1)
      speeds[i] = (Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.random() * 0.08)
      phases[i] = Math.random() * Math.PI * 2
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    g.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1))
    g.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    g.setAttribute('aShape', new THREE.BufferAttribute(shapes, 1))
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    return g
  }, [count, inner, outer])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uT: { value: 0 },
          uSwirl: { value: 0 },
          uSize: { value: size },
          uAudio: { value: 0 },
          uBeat: audioUniforms.uBeat,
          uSparkle: audioUniforms.uSparkle,
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [size],
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  // Recolour on palette change
  useEffect(() => {
    const attr = geometry.getAttribute('aColor')
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      c.set(colors[i % colors.length])
      attr.setXYZ(i, c.r, c.g, c.b)
    }
    attr.needsUpdate = true
  }, [colors, geometry, count])

  useFrame((state, dt) => {
    const u = material.uniforms
    const motion = audioUniforms.uMotion.value
    u.uT.value += dt * motion
    u.uSwirl.value += dt * motion * audioUniforms.uQ.value * 0.5
    const lv = getLevels?.()
    const act = lv?.activity ?? 0
    const drive = lv ? lv.energy * act * 1.2 : 0
    u.uAudio.value += (drive - u.uAudio.value) * 0.15
    u.uSize.value = size * Math.min(state.viewport.dpr, 2)
  })

  return <points ref={ref} geometry={geometry} material={material} frustumCulled={false} />
}

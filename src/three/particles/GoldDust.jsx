import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { audioUniforms } from '../audioUniforms'

/**
 * Floating golden dust: fine motes that rise slowly, swirl around the
 * artwork and flicker. Fully GPU-animated (no per-frame CPU work besides a
 * clock) — highs make the dust sparkle, Dhol beats flash it.
 */
export default function GoldDust({ count = 1400, radius = 7, height = 10 }) {
  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const r = 0.6 + Math.sqrt(Math.random()) * radius
      const a = Math.random() * Math.PI * 2
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = (Math.random() - 0.5) * height
      pos[i * 3 + 2] = Math.sin(a) * r * 0.45 - 0.5
      seed[i] = Math.random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [count, radius, height])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uT: { value: 0 },
          uH: { value: height },
          uPx: { value: 1 },
          uSparkle: audioUniforms.uSparkle,
          uBeat: audioUniforms.uBeat,
          uRoyal: audioUniforms.uRoyal,
          uNeon: audioUniforms.uNeon,
        },
        vertexShader: /* glsl */ `
          uniform float uT;
          uniform float uH;
          uniform float uPx;
          uniform float uSparkle;
          uniform float uBeat;
          attribute float aSeed;
          varying float vA;
          varying float vSeed;
          void main() {
            vec3 p = position;
            p.y = mod(p.y + uH * 0.5 + uT * (0.08 + aSeed * 0.12), uH) - uH * 0.5;
            float a = uT * (0.03 + aSeed * 0.04);
            float c = cos(a), s = sin(a);
            p.xz = mat2(c, -s, s, c) * p.xz;
            p.x += sin(uT * 0.5 + aSeed * 40.0) * 0.08;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            float flick = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uT * (1.5 + aSeed * 4.0) + aSeed * 60.0), 3.0);
            float edge = smoothstep(0.5, 0.35, abs(p.y) / uH); // fade at top & bottom
            vA = flick * edge * (0.55 + uSparkle * 1.2 + uBeat * 0.8);
            vSeed = aSeed;
            gl_PointSize = uPx * (14.0 + aSeed * 22.0) / -mv.z;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uRoyal;
          uniform float uNeon;
          varying float vA;
          varying float vSeed;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float g = pow(smoothstep(0.5, 0.0, d), 2.4);
            if (g * vA < 0.01) discard;
            vec3 gold = mix(vec3(1.0, 0.78, 0.36), vec3(1.0, 0.92, 0.65), vSeed);
            gold = mix(gold, vec3(1.0, 0.7, 0.25), uRoyal * 0.5);
            gold = mix(gold, vec3(0.5, 1.0, 0.95), uNeon * 0.35);
            gl_FragColor = vec4(gold * (0.8 + g), g * vA);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [height],
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame((state, dt) => {
    material.uniforms.uT.value += dt * audioUniforms.uMotion.value
    material.uniforms.uPx.value = Math.min(state.viewport.dpr, 2) * 3
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}

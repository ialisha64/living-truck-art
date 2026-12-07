import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { audioUniforms } from '../audioUniforms'

const DEFAULT_COLORS = ['#ffd31a', '#ff2e88', '#18d6c8']

/**
 * Tiny decorative light points around the frame, like the chasing bulbs on a
 * painted truck. `heads` bright pulses run evenly around the ring (so the
 * pattern keeps the design's symmetry); Dhol beats flash every bulb and
 * Qawwali slows the chase into a gentle shimmer. GPU-only animation.
 */
export default function ChaseLights({ radius = 4.3, count = 72, heads = 4, colors = DEFAULT_COLORS, z = -0.5 }) {
  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const idx = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2
      pos[i * 3] = Math.cos(a) * radius
      pos[i * 3 + 1] = Math.sin(a) * radius
      pos[i * 3 + 2] = z
      idx[i] = i
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aIdx', new THREE.BufferAttribute(idx, 1))
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    return g
  }, [count, radius, z])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uT: { value: 0 },
          uN: { value: count },
          uHeads: { value: heads },
          uPx: { value: 1 },
          uBeat: audioUniforms.uBeat,
          uQ: audioUniforms.uQ,
          uSparkle: audioUniforms.uSparkle,
          uNeon: audioUniforms.uNeon,
        },
        vertexShader: /* glsl */ `
          uniform float uT;
          uniform float uN;
          uniform float uHeads;
          uniform float uPx;
          uniform float uBeat;
          uniform float uQ;
          uniform float uSparkle;
          attribute float aIdx;
          attribute vec3 aColor;
          varying vec3 vColor;
          varying float vB;
          void main() {
            float phase = aIdx / uN * 6.2831853 * uHeads - uT * 3.2;
            float chase = pow(0.5 + 0.5 * cos(phase), 8.0);
            float shimmer = 0.5 + 0.5 * sin(uT * 1.3 + aIdx * 0.7);
            vB = 0.22 + mix(chase, shimmer * 0.6, uQ) * 0.9 + uBeat * 0.9 + uSparkle * 0.25;
            vColor = aColor;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = uPx * (0.9 + vB * 0.6) * 26.0 / -mv.z;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uNeon;
          varying vec3 vColor;
          varying float vB;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float bulb = smoothstep(0.22, 0.12, d);
            float halo = pow(smoothstep(0.5, 0.0, d), 2.5);
            float a = (bulb * 0.9 + halo * 0.6) * vB;
            if (a < 0.01) discard;
            vec3 col = mix(vColor, vec3(1.0), bulb * 0.45) * (1.0 + uNeon * 0.4);
            gl_FragColor = vec4(col, a);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [count, heads],
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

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
    const U = audioUniforms
    // the chase slows to a graceful drift with Qawwali, quickens with Dhol
    material.uniforms.uT.value += dt * U.uMotion.value * (1 - U.uQ.value * 0.6 + U.uD.value * 0.6)
    material.uniforms.uPx.value = Math.min(state.viewport.dpr, 2) * 3
  })

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />
}

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { audioUniforms } from '../audioUniforms'

const DEFAULT_COLORS = ['#18d6c8', '#ffd31a', '#ff2e88', '#2f5bff']

/**
 * Qawwali luminous trails: comets of light gliding around the bloom along
 * rose curves whose lobes match the design's symmetry. Each trail is a
 * strip of points whose positions are computed entirely in the vertex
 * shader from (ribbon, u), so there is no per-frame CPU work. They fade in
 * with the Qawwali weight and stay invisible otherwise.
 */
export default function FlowTrails({ ribbons = 12, samples = 64, symmetry = 8, radius = 3.0, colors = DEFAULT_COLORS }) {
  const geometry = useMemo(() => {
    const n = ribbons * samples
    const rib = new Float32Array(n)
    const u = new Float32Array(n)
    const col = new Float32Array(n * 3)
    const c = new THREE.Color()
    for (let r = 0; r < ribbons; r++) {
      c.set(colors[r % colors.length])
      for (let s = 0; s < samples; s++) {
        const i = r * samples + s
        rib[i] = r
        u[i] = s / (samples - 1)
        col[i * 3] = c.r
        col[i * 3 + 1] = c.g
        col[i * 3 + 2] = c.b
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)) // computed in shader
    g.setAttribute('aRibbon', new THREE.BufferAttribute(rib, 1))
    g.setAttribute('aU', new THREE.BufferAttribute(u, 1))
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    return g
  }, [ribbons, samples, colors])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uT: { value: 0 },
          uAmt: { value: 0 },
          uRibbons: { value: ribbons },
          uLobes: { value: symmetry },
          uRadius: { value: radius },
          uPx: { value: 1 },
          uAudioGlow: audioUniforms.uAudioGlow,
        },
        vertexShader: /* glsl */ `
          uniform float uT;
          uniform float uAmt;
          uniform float uRibbons;
          uniform float uLobes;
          uniform float uRadius;
          uniform float uPx;
          uniform float uAudioGlow;
          attribute float aRibbon;
          attribute float aU;
          attribute vec3 aColor;
          varying vec3 vColor;
          varying float vA;
          void main() {
            float dir = mod(aRibbon, 2.0) < 0.5 ? 1.0 : -1.0;
            float th = aRibbon / uRibbons * 6.2831853 + dir * (uT * 0.35 - aU * 1.15);
            float r = uRadius + 0.3 * sin(uLobes * th + uT * 0.5) + 0.12 * sin(th * 2.0 - uT * 0.3);
            vec3 p = vec3(cos(th) * r, sin(th) * r, 0.3 + 0.18 * sin(th * 3.0 + uT * 0.4));
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            float tail = pow(1.0 - aU, 1.6);
            vA = tail * uAmt * (0.55 + uAudioGlow * 0.8);
            vColor = aColor;
            gl_PointSize = uPx * (6.0 + 26.0 * tail) / -mv.z;
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vColor;
          varying float vA;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float g = pow(smoothstep(0.5, 0.0, d), 2.0);
            if (g * vA < 0.005) discard;
            gl_FragColor = vec4(vColor * (0.7 + g), g * vA);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [ribbons, symmetry, radius],
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame((state, dt) => {
    const U = audioUniforms
    const u = material.uniforms
    u.uT.value += dt * U.uMotion.value * (0.5 + U.uQ.value * 0.8)
    u.uAmt.value += (U.uQ.value - u.uAmt.value) * Math.min(1, dt * 1.5)
    u.uPx.value = Math.min(state.viewport.dpr, 2) * 3
  })

  return <points geometry={geometry} material={material} frustumCulled={false} visible renderOrder={3} />
}

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { audioUniforms } from './audioUniforms'

/**
 * A soft radial glow plane behind the artwork — a cheap stand-in for bloom
 * post-processing that also pulses with the music.
 */
export default function HaloGlow({ color = '#ff3d8b', secondary = '#18d6c8', size = 13, z = -1.4, getLevels, intensity = 1 }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uColor2: { value: new THREE.Color(secondary) },
          uTime: { value: 0 },
          uAudio: { value: 0 },
          uIntensity: { value: intensity },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; uniform vec3 uColor2; uniform float uTime; uniform float uAudio; uniform float uIntensity;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv - 0.5;
            float d = length(p) * 2.0;
            float ang = atan(p.y, p.x);
            float rays = 0.5 + 0.5 * sin(ang * 16.0 + uTime * 0.4);
            float inner = exp(-d * d * 9.0);
            float outer = exp(-d * d * 3.0) * (0.75 + 0.25 * rays);
            vec3 col = uColor * inner * 0.9 + uColor2 * outer * 0.35;
            float a = (inner * 0.55 + outer * 0.35) * (0.75 + uAudio) * uIntensity;
            gl_FragColor = vec4(col, a);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  useEffect(() => () => material.dispose(), [material])

  useEffect(() => {
    material.uniforms.uColor2.value.set(secondary)
    material.uniforms.uIntensity.value = intensity
  }, [color, secondary, intensity, material])

  const base = useMemo(() => new THREE.Color(color), [color])
  useFrame((_, dt) => {
    const m = material.uniforms
    m.uTime.value += dt
    const lv = getLevels?.()
    if (!lv) return
    const act = lv.activity ?? 0
    const target = lv.bass * 0.5 * act + (lv.dhol ?? 0) * act * lv.beat * 1.2 + (lv.qawwali ?? 0) * act * lv.vocal * 0.8
    m.uAudio.value += (target - m.uAudio.value) * 0.15
    // Qawwali colour drift also tints the halo
    m.uColor.value.copy(base).lerp(audioUniforms.uTint.value, Math.min(1, audioUniforms.uTintAmt.value * 2.5))
  })

  return (
    <mesh position-z={z} material={material}>
      <planeGeometry args={[size, size]} />
    </mesh>
  )
}

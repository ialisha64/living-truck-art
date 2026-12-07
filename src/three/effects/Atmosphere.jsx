import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { audioUniforms, LOOKS, LOW_QUALITY } from '../audioUniforms'
import { LTA_COMMON } from '../shaders/chunks'

/**
 * A volumetric-style backdrop: a large inside-out sphere with a radial glow
 * behind the artwork, slow drifting haze and soft light shafts. Colours ease
 * between visual modes; the glow breathes with the music.
 */
export default function Atmosphere({ look = 'traditional', radius = 45 }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...audioUniforms,
          uAudioScale: { value: 0 },
          uCenter: { value: new THREE.Color(LOOKS.traditional.atmosphere.center) },
          uEdge: { value: new THREE.Color(LOOKS.traditional.atmosphere.edge) },
          uAccent: { value: new THREE.Color(LOOKS.traditional.atmosphere.accent) },
          uRays: { value: 1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          varying vec3 vLtaLocal;
          varying float vAudioGlow;
          void main() {
            vDir = position;
            vLtaLocal = position;
            vAudioGlow = 0.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          ${LOW_QUALITY ? '#define LTA_LOW' : ''}
          ${LTA_COMMON}
          uniform vec3 uCenter;
          uniform vec3 uEdge;
          uniform vec3 uAccent;
          uniform float uRays;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float r = acos(clamp(-d.z, -1.0, 1.0)); // 0 = straight behind the artwork
            vec3 col = mix(uCenter, uEdge, smoothstep(0.0, 1.25, r));
            #ifndef LTA_LOW
              float ang = atan(d.y, d.x);
              float rays = pow(max(0.0, sin(ang * 9.0 + uFlowTime * 0.05) * sin(ang * 5.0 - uFlowTime * 0.035)), 2.0);
              rays *= exp(-r * 1.6) * uRays;
              float haze = 0.5 + 0.5 * sin(d.x * 6.0 + uFlowTime * 0.07) * sin(d.y * 5.0 - uFlowTime * 0.05);
              col += uAccent * (rays * (0.12 + uAudioGlow * 0.22) + haze * 0.03 * (1.0 - smoothstep(0.0, 1.5, r)));
            #endif
            col += uAccent * exp(-r * 3.0) * (0.05 + uAudioGlow * 0.1 + uBeat * 0.08);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])

  const target = useMemo(() => {
    const a = (LOOKS[look] ?? LOOKS.traditional).atmosphere
    return { center: new THREE.Color(a.center), edge: new THREE.Color(a.edge), accent: new THREE.Color(a.accent) }
  }, [look])

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-3 * dt)
    const u = material.uniforms
    u.uCenter.value.lerp(target.center, k)
    u.uEdge.value.lerp(target.edge, k)
    u.uAccent.value.lerp(target.accent, k)
  })

  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[radius, 48, 24]} />
    </mesh>
  )
}

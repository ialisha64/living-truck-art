import { Environment, Lightformer } from '@react-three/drei'
import { LOOKS } from './audioUniforms'

/**
 * Cinematic lighting:
 *   ambient   hemisphere light (cool sky / warm ground)
 *   key       warm directional light from upper front-right
 *   rim       two cool lights from behind that catch petal edges and bevels
 *   fill      soft decorative colour highlights from the palette
 *   reflections  an offline Lightformer environment (no HDR download) for
 *             clearcoat enamel, gold and iridescent surfaces
 * Colours follow the active visual mode.
 */
export default function SceneLighting({ preset, look = 'traditional', env = true }) {
  const L = LOOKS[look] ?? LOOKS.traditional
  return (
    <>
      <hemisphereLight args={['#bcd4ff', '#3a1a10', 0.22]} />
      <directionalLight position={[3, 5, 8]} intensity={1.25} color={L.key} />
      <directionalLight position={[-6, 4, -6]} intensity={2.2} color={L.rimLight} />
      <directionalLight position={[6, -3, -5]} intensity={1.4} color={L.rimLight} />
      <pointLight position={[-5, 2, 4]} intensity={16} color={preset.layers[0][0]} distance={18} />
      <pointLight position={[5, -3, 4]} intensity={16} color={preset.rings[1]} distance={18} />
      <pointLight position={[0, 0, 3]} intensity={7} color={preset.core} distance={8} />
      {/* Kept mounted (no key): drei re-captures whenever the Lightformers change, and three
          re-filters into the same PMREM target. Remounting per preset/look leaked one PMREM
          texture each time — three never frees the PMREM of a render-target environment. */}
      {env && (
        <Environment resolution={128} frames={1}>
          <Lightformer form="ring" intensity={1.6} color={preset.rings[0]} position={[0, 0, 6]} scale={6} />
          <Lightformer form="rect" intensity={1.5} color={L.key} position={[-5, 4, 3]} scale={[6, 2, 1]} rotation-y={Math.PI / 4} />
          <Lightformer form="rect" intensity={1.6} color={L.fill} position={[5, -2, 2]} scale={[4, 4, 1]} rotation-y={-Math.PI / 4} />
          <Lightformer form="circle" intensity={1.4} color={L.rimLight} position={[0, -6, -2]} scale={5} />
          <Lightformer form="rect" intensity={0.8} color="#ffffff" position={[0, 6, -4]} scale={[8, 1, 1]} />
        </Environment>
      )}
    </>
  )
}

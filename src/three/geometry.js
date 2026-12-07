import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Procedural geometry for the truck-art flower.
 * All petals are drawn along +Y with their base at the origin.
 */

/** Bezier control points for each petal silhouette, relative to (width, length). */
const SHAPES = {
  pointed: (w, l) => [
    [w * 1.05, l * 0.22, w * 0.95, l * 0.72, 0, l],
    [-w * 0.95, l * 0.72, -w * 1.05, l * 0.22, 0, 0],
  ],
  round: (w, l) => [
    [w * 1.25, l * 0.25, w * 0.95, l * 1.02, 0, l],
    [-w * 0.95, l * 1.02, -w * 1.25, l * 0.25, 0, 0],
  ],
  lotus: (w, l) => [
    [w * 1.45, l * 0.45, w * 0.35, l * 0.78, 0, l],
    [-w * 0.35, l * 0.78, -w * 1.45, l * 0.45, 0, 0],
  ],
  feather: (w, l) => [
    [w * 0.7, l * 0.15, w * 1.05, l * 0.88, 0, l],
    [-w * 1.05, l * 0.88, -w * 0.7, l * 0.15, 0, 0],
  ],
}

/**
 * `kind` is either a named silhouette ('pointed', 'round', …) or a generated
 * descriptor { c: [c1x, c1y, c2x, c2y] } — Bézier control points as fractions
 * of (width, length), mirrored for a symmetrical petal.
 */
function controlsFor(kind) {
  if (kind && typeof kind === 'object' && Array.isArray(kind.c)) {
    const [ax, ay, bx, by] = kind.c
    return (w, l) => [
      [w * ax, l * ay, w * bx, l * by, 0, l],
      [-w * bx, l * by, -w * ax, l * ay, 0, 0],
    ]
  }
  return SHAPES[kind] || SHAPES.pointed
}

/** Stable cache key for a petal silhouette. */
export const shapeKey = (kind) => (kind && typeof kind === 'object' ? kind.key ?? kind.c.join(',') : String(kind))

export function petalShape(kind, width, length, yOffset = 0) {
  const [a, b] = controlsFor(kind)(width, length)
  const s = new THREE.Shape()
  s.moveTo(0, yOffset)
  s.bezierCurveTo(a[0], a[1] + yOffset, a[2], a[3] + yOffset, a[4], a[5] + yOffset)
  s.bezierCurveTo(b[0], b[1] + yOffset, b[2], b[3] + yOffset, b[4], b[5] + yOffset)
  return s
}

/** A thick, bevelled enamel petal. */
export function createPetalGeometry(kind, width, length, { depth = 0.04, segments = 24 } = {}) {
  const geo = new THREE.ExtrudeGeometry(petalShape(kind, width, length), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: segments > 12 ? 3 : 1,
    curveSegments: segments,
  })
  geo.computeVertexNormals()
  return geo
}

/** Flat inner petal painted on top of the main petal (the classic nested outline). */
export function createInsetGeometry(kind, width, length, segments = 24) {
  const shape = petalShape(kind, width * 0.5, length * 0.58, length * 0.2)
  return new THREE.ShapeGeometry(shape, segments)
}

/** Outline points of a petal (for glowing edges). */
export function petalOutline(kind, width, length, segments = 40) {
  return petalShape(kind, width * 1.08, length * 1.04, -length * 0.02).getPoints(segments)
}

/** Matrix placing a petal: rotate around the centre, push out to radius, then tilt toward the viewer. */
const _m1 = new THREE.Matrix4()
const _m2 = new THREE.Matrix4()
export function petalMatrix(angle, radius, z, tilt, target = new THREE.Matrix4()) {
  target.makeRotationZ(angle)
  _m1.makeTranslation(0, radius, z)
  _m2.makeRotationX(tilt)
  return target.multiply(_m1).multiply(_m2)
}

/** Merge many transformed outlines into one LineSegments geometry (one draw call per layer). */
export function createOutlineGeometry(points, matrices, zLift = 0.08) {
  const positions = []
  const v = new THREE.Vector3()
  for (const m of matrices) {
    for (let i = 0; i < points.length; i++) {
      const p0 = points[i]
      const p1 = points[(i + 1) % points.length]
      v.set(p0.x, p0.y, zLift).applyMatrix4(m)
      positions.push(v.x, v.y, v.z)
      v.set(p1.x, p1.y, zLift).applyMatrix4(m)
      positions.push(v.x, v.y, v.z)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  return geo
}

/** Scalloped rosette ring — a 3D version of the painted ornamental borders. */
export function createScallopRingGeometry({ inner = 2.65, outer = 2.95, scallops = 28, depth = 0.05, segments = 6 }) {
  const shape = new THREE.Shape()
  const step = (Math.PI * 2) / scallops
  const bump = (outer - inner) * 0.9
  for (let i = 0; i <= scallops * segments; i++) {
    const t = i / segments
    const a = t * step
    const local = t % 1
    const r = outer + Math.sin(local * Math.PI) * bump
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  const hole = new THREE.Path()
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true)
  shape.holes.push(hole)
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
    curveSegments: 64,
  })
}

/** Eight-pointed star (a recurring truck-art centre motif). */
export function createStarGeometry(points = 8, outer = 0.3, inner = 0.15, depth = 0.04) {
  const shape = new THREE.Shape()
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
  })
}

/** A peacock-feather vane: long tapering shape that widens around the "eye". */
export function createFeatherGeometry(length = 1.6, width = 0.32, segments = 20) {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(width * 0.15, length * 0.4, width * 1.3, length * 0.62, 0, length)
  s.bezierCurveTo(-width * 1.3, length * 0.62, -width * 0.15, length * 0.4, 0, 0)
  return new THREE.ShapeGeometry(s, segments)
}

/* ================================================================== */
/* Generative ornament geometry                                        */
/* ================================================================== */

/**
 * Curling vines in polar coordinates, one per symmetry segment plus a mirrored
 * twin (bilateral symmetry). Each vine is a parametric curve:
 *   r(u) = inner + (outer − inner)·u − hook(u)
 *   θ(u) = θ0 ± [curl·u + wave·0.12·sin(2πu) + curl·1.6·hook(u)]
 * ending in a tight spiral hook. All tubes are merged into one geometry with
 * an `aGrow` attribute (0 at the root → 1 at the tip) so a shader can grow them.
 * Returns the geometry plus leaf and tip placements along the curves.
 */
export function createVineGeometry({ count, inner, outer, curl, wave, thickness, z, leaves, detail = 'high' }) {
  const hi = detail === 'high'
  const tubular = hi ? 56 : 28
  const radial = hi ? 5 : 3
  const parts = []
  const leafSpots = []
  const tips = []
  const v = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    const theta0 = (i / count) * Math.PI * 2 + Math.PI / count
    for (const side of [1, -1]) {
      const pts = []
      for (let k = 0; k <= 24; k++) {
        const u = k / 24
        const hook = Math.max(0, (u - 0.72) / 0.28) ** 2
        const r = inner + (outer - inner) * u - hook * 0.28
        const th = theta0 + side * (curl * u + wave * 0.12 * Math.sin(u * Math.PI * 2) + curl * 1.6 * hook)
        pts.push(new THREE.Vector3(Math.cos(th) * r, Math.sin(th) * r, z + 0.05 * Math.sin(u * Math.PI)))
      }
      const curve = new THREE.CatmullRomCurve3(pts)
      const tube = new THREE.TubeGeometry(curve, tubular, thickness, radial, false)
      const n = tube.attributes.position.count
      const grow = new Float32Array(n)
      for (let j = 0; j < n; j++) grow[j] = Math.floor(j / (radial + 1)) / tubular
      tube.setAttribute('aGrow', new THREE.BufferAttribute(grow, 1))
      tube.deleteAttribute('uv')
      parts.push(tube)
      for (let k = 0; k < leaves; k++) {
        const u = 0.18 + (k / Math.max(1, leaves)) * 0.62
        curve.getPointAt(u, v)
        const t = curve.getTangentAt(u)
        const leafSide = k % 2 ? 1 : -1
        leafSpots.push({ x: v.x, y: v.y, z: v.z + 0.01, angle: Math.atan2(t.y, t.x) - Math.PI / 2 + leafSide * 0.95 * side, u })
      }
      curve.getPointAt(1, v)
      tips.push({ x: v.x, y: v.y, z: v.z + 0.02, u: 1 })
    }
  }
  const geometry = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return { geometry, leafSpots, tips }
}

/** Leaf silhouettes along +Y with the stem at the origin. */
export function createLeafGeometry(kind = 'almond', segments = 12) {
  const s = new THREE.Shape()
  if (kind === 'pad') {
    // lotus pad: a disc with a narrow notch to the centre
    const notch = 0.18
    s.moveTo(0, 0.5)
    s.absarc(0, 0.5, 0.5, -Math.PI / 2 + notch, (Math.PI * 3) / 2 - notch, false)
    s.lineTo(0, 0.5)
  } else {
    s.moveTo(0, 0)
    s.bezierCurveTo(0.42, 0.25, 0.32, 0.8, 0, 1)
    s.bezierCurveTo(-0.32, 0.8, -0.42, 0.25, 0, 0)
  }
  return new THREE.ShapeGeometry(s, segments)
}

/** Small temple bell (lathe) — closed crown at +Y, open mouth at y = 0. */
export function createBellGeometry(segments = 16) {
  const pts = [
    [0.0, 1.0],
    [0.18, 0.98],
    [0.3, 0.85],
    [0.36, 0.6],
    [0.4, 0.3],
    [0.5, 0.08],
    [0.56, 0.0],
    [0.5, 0.0],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const g = new THREE.LatheGeometry(pts, segments)
  g.computeVertexNormals()
  return g
}

/** One oval chain link (unit size; scaled per instance). */
export function createLinkGeometry(detail = 'high') {
  return new THREE.TorusGeometry(1, 0.26, detail === 'high' ? 8 : 5, detail === 'high' ? 20 : 12)
}

/**
 * Geometric border outlines in polar form.
 *   zigzag  — alternating inner/outer points (a sawtooth crown)
 *   wave    — a smooth sinusoidal band
 *   polygon — two interlaced regular polygons (a star border)
 * Returns an array of closed point loops.
 */
export function borderLoops({ radius, sides, amp, style }) {
  const loops = []
  if (style === 'polygon') {
    const n = Math.max(3, Math.round(sides / 2))
    for (const rot of [0, Math.PI / n]) {
      const loop = []
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rot
        loop.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0))
      }
      loops.push(loop)
    }
    return loops
  }
  const loop = []
  const steps = style === 'wave' ? sides * 8 : sides * 2
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const r = style === 'wave' ? radius + amp * Math.sin(a * sides) : radius + (i % 2 ? -amp : amp)
    loop.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0))
  }
  loops.push(loop)
  return loops
}

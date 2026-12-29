import {
  angleDelta,
  course,
  projectTrack,
  sampleTrack,
  snowWidth,
  tracks,
  type TrackId,
} from '../../../shared/games/kart'
import { BufferGeometry, Float32BufferAttribute, Shape, ShapeGeometry, Vector2 } from 'three'

export function sceneryLimit(track: TrackId, radius: number) {
  const { halfWidth, edge } = tracks[track]
  return halfWidth + (edge === 'snow' ? snowWidth : 0) + 5 + radius
}

// projectTrack checks complete line segments (including the seam) on the
// 1024-point spline. A prop must clear every part of the course at any height.
export function clear(track: TrackId, x: number, z: number, radius: number) {
  return Math.abs(projectTrack(track, x, z).lane) >= sceneryLimit(track, radius)
}

export const roadSteps = 640
export const shoulderWidth = 1.7
export const lakeLevel = -0.85

// The flat lake has a continuous low layer of powder under the tapered
// banks. Cut the road out of it entirely, including the shoulders. This
// avoids steep drops where a tight turn leaves no room for a berm.
export function lakeSnow() {
  const loop = (side: number) =>
    new Shape(
      Array.from({ length: roadSteps }, (_, i) => {
        const p = sampleTrack(
          'frostbite',
          i / roadSteps,
          side * (tracks.frostbite.halfWidth + shoulderWidth),
        )
        return new Vector2(p.x, -p.z)
      }),
    )
  const shore = new Shape([
    new Vector2(-675, -675),
    new Vector2(-675, 675),
    new Vector2(675, 675),
    new Vector2(675, -675),
  ])
  shore.holes.push(loop(-1))
  return new ShapeGeometry([shore, loop(1)])
}

// Bound the whole cross-section, not just the far end. A long skirt could
// otherwise pass through another road and come out clear on the other side.
function snowLimit(track: TrackId, u: number, side: number) {
  const { samples, length } = course(track)
  const bank = tracks[track].halfWidth + snowWidth
  const p = sampleTrack(track, u)
  const dx = side * Math.cos(p.angle),
    dz = side * Math.sin(p.angle)
  const step = 1 / roadSteps
  const curvature =
    (side *
      angleDelta(sampleTrack(track, u + step / 2).angle - sampleTrack(track, u - step / 2).angle)) /
    (length * step)
  let limit = Math.min(bank + 6, 0.72 / Math.max(0.001, curvature))
  // Intersect this lateral ray with a disc at each non-local sample. Include
  // half a sample of padding so the discs also cover the segments in between.
  const spacing = length / samples.length
  const radius = bank + 2 + spacing / 2
  for (let i = 0; i < samples.length; i++) {
    const du = Math.abs(i / samples.length - u)
    if (Math.min(du, 1 - du) < 0.04 - 0.5 / samples.length) continue
    const x = samples[i].x - p.x,
      z = samples[i].z - p.z
    const along = dx * x + dz * z
    const across = dx * z - dz * x
    if (Math.abs(across) > radius) continue
    const reach = Math.sqrt(radius * radius - across * across)
    if (along + reach > 0) limit = Math.min(limit, along - reach)
  }
  return limit
}

export function snowGeometry(track: TrackId, side: number) {
  const { halfWidth: w, edge } = tracks[track]
  if (edge !== 'snow') return null
  const bank = w + snowWidth
  const limits = Array.from({ length: roadSteps }, (_, i) => snowLimit(track, i / roadSteps, side))
  const xyz: number[] = [],
    indices: number[] = []
  const profile = [w + shoulderWidth, bank, bank + 1.4, bank + 2.6, bank + 6]
  const stride = profile.length
  for (let i = 0; i <= roadSteps; i++) {
    // Taper into and out of tight corners without ever widening the safe limit.
    let limit = limits[i % roadSteps]
    for (let j = -16; j <= 16; j++)
      limit = Math.min(limit, limits[(i + j + roadSteps) % roadSteps] + Math.abs(j) * 1.5)
    const u = i / roadSteps
    // Compress each strip proportionally. Clamping each vertex separately
    // would collapse the outer strips into a ragged vertical wall.
    const scale = Math.max(0, (limit - profile[0]) / (profile[stride - 1] - profile[0]))
    for (const [j, target] of profile.entries()) {
      const lane = Math.min(limit, profile[0] + (target - profile[0]) * scale)
      const p = sampleTrack(track, u, side * lane)
      // Where there is only room for powder, omit the crest completely.
      // Bury the skirt below the floor when even the shoulder won't fit.
      const powder = p.y - 0.029 * (Math.min(lane, bank) - w)
      const crest = Math.min(1, Math.max(0, (lane - bank) / 2.6)) * 0.65
      let height = powder + crest
      if (limit < profile[0]) height = -4
      else if (j === stride - 1) height = track === 'frostbite' ? lakeLevel - 0.01 : -4
      xyz.push(p.x, height, p.z)
      const base = i * stride + j
      if (i < roadSteps && j + 1 < stride)
        indices.push(base, base + 1, base + stride, base + stride, base + 1, base + stride + 1)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

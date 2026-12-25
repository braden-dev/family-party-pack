import { Color, Group, InstancedMesh, Object3D, Vector3, type Scene } from 'three'
import {
  course,
  driftLevel,
  giftLanes,
  giftRows,
  sampleTrack,
  tracks,
  wrap,
  type Driver,
  type Projectile,
  type TrackId,
} from '../../../shared/games/kart'
import { candy, cream, half, Palette, pi, red, Shapes } from './Shapes'
import { sparkTints } from './Sleigh'

function present(palette: Palette, tint: string) {
  const b = new Shapes(palette)
  b.add('soft', tint, 0, 0, 0, 1.65, 1.58, 1.65, 0, 0, 0, 'glass')
  b.add('soft', tint, 0, 0.66, 0, 1.78, 0.33, 1.78)
  for (const s of [-1, 1]) {
    b.add('ring', '#ffee65', s * 0.297, 1.015, 0, 0.337, 0.196, 0.51, 0, 0, s * 0.47, 'bright')
    b.box('#fff4a6', 0, 0, s * 0.839, 0.25, 1.65, 0.067, 0, 'bright')
    b.box('#fff4a6', s * 0.839, 0, 0, 0.067, 1.65, 0.25, 0, 'bright')
    b.add('star', '#ffde39', 0, -0.048, s * 0.89, 0.48, 0.48, 0.3, 0, 0, 0, 'bright')
    b.add('star', cream, s * 0.89, -0.048, 0, 0.48, 0.48, 0.3, 0, half, 0, 'bright')
  }
  b.add('ring', '#82ffed', 0, -1.27, 0, 0.98, 0.98, 0.2, half, 0, 0, 'bright')
  return b.build()
}
function itemModel(palette: Palette, kind: Projectile['kind']) {
  const b = new Shapes(palette)
  if (kind === 'snowball') {
    b.ball('#ffffff', 0, 0, 0, 0.63)
    for (let i = 1; i < 5; i++) b.glow('#b6f8ff', 0, 0, i * 0.57, 0.46 - i * 0.08)
  } else if (kind === 'cane') {
    for (let i = 0; i < 7; i++)
      b.add('pole', i % 2 ? red : cream, 0, i * 0.22 - 0.74, 0, 0.156, 0.231, 0.156)
    for (let i = 0; i < 7; i++) {
      const a = (i * pi) / 7
      b.add(
        'pole',
        i % 2 ? cream : red,
        0.39 - Math.cos(a) * 0.39,
        0.73 + Math.sin(a) * 0.39,
        0,
        0.158,
        0.25,
        0.158,
        0,
        0,
        -a,
      )
    }
  } else {
    b.add('soft', '#8d3b27', 0, 0, 0, 1.65, 0.85, 1.41)
    b.add('soft', cream, 0, 0.41, 0, 1.73, 0.28, 1.44)
    b.box(red, 0, 0, 0, 0.26, 1.18, 1.471)
    b.box(red, 0, 0, 0, 1.76, 1.19, 0.26)
    for (const s of [-1, 1]) b.ball('#0db477', s * 0.23, 0.67, 0, 0.33, 0.116, 0.19)
    b.ball(red, 0, 0.82, 0, 0.172)
  }
  return b.build()
}
export function raceEffects(scene: Scene, palette: Palette, track: TrackId) {
  const gifts = giftRows.flatMap((at, j) =>
    giftLanes.map((lane, i) => {
      const box = present(palette, candy[(i + 2 * j) % 6])
      const p = sampleTrack(track, at, lane * tracks[track].halfWidth)
      scene.add(box)
      return { box, p, at, lane: lane * tracks[track].halfWidth, hideUntil: 0 }
    }),
  )
  const pool: Record<Projectile['kind'], Object3D[]> = { snowball: [], cane: [], fruitcake: [] }
  const sparks = new InstancedMesh(palette.geometry.rock, palette.finish.bright, 6 * 18)
  const glow = new InstancedMesh(palette.geometry.plane, palette.finish.glow, 12)
  const marks = new InstancedMesh(palette.geometry.cube, palette.finish.shade, 650)
  sparks.frustumCulled = marks.frustumCulled = glow.frustumCulled = false
  marks.count = 0
  const root = new Group()
  root.add(sparks, marks, glow)
  scene.add(root)
  let nextMark = 0
  const last = Array.from({ length: 12 }, () => new Vector3())
  const next = new Vector3(),
    delta = new Vector3(),
    forward = new Vector3(0, 0, 1)
  const t = new Object3D(),
    colors = sparkTints.map((color) => new Color(color))
  const length = course(track).length
  return (drivers: Driver[], shots: Projectile[], now: number) => {
    const time = now * 0.001
    for (const list of Object.values(pool)) for (const o of list) o.visible = false
    for (const shot of shots) {
      let o = pool[shot.kind].find((model) => !model.visible)
      if (!o) {
        o = itemModel(palette, shot.kind)
        pool[shot.kind].push(o)
        scene.add(o)
      }
      const p = sampleTrack(track, shot.travel, shot.lane)
      o.visible = true
      o.position.set(p.x, p.y + (shot.kind === 'fruitcake' ? 0.49 : 1.1), p.z)
      o.rotation.set(p.slope, -p.angle, shot.kind === 'cane' ? time * 11 : p.bank)
    }
    gifts.forEach((g, i) => {
      const { p, box } = g
      if (
        drivers.some(
          (d) =>
            Math.abs(wrap(d.travel - g.at + 0.5) - 0.5) * length < 1.94 &&
            Math.abs(d.lane - g.lane) < 2.35 &&
            d.readyAt > now,
        )
      )
        g.hideUntil = now + 860
      box.visible = g.hideUntil < now
      box.position.set(p.x, p.y + 1.53 + Math.sin(time * 3 + i) * 0.17, p.z)
      box.rotation.set(0.05, -p.angle + time * 1.66 + i * 0.13, 0.07 * Math.sin(time * 4))
    })
    let n = 0,
      lit = 0
    for (const [i, d] of drivers.entries()) {
      if (!d.drift || d.finishedAt) {
        last[i * 2].set(0, 0, 0)
        last[i * 2 + 1].set(0, 0, 0)
        continue
      }
      const level = driftLevel(d.drift)
      const back = d.travel - 1.08 / length
      for (const side of [-1, 1]) {
        const p = sampleTrack(track, back, d.lane + side * 0.98)
        const prev = last[i * 2 + (side === 1 ? 1 : 0)]
        next.set(p.x, p.y + 0.065, p.z)
        const distance = delta.subVectors(next, prev).length()
        if (!prev.lengthSq() || distance > 3.6) prev.copy(next)
        else if (distance > 0.48) {
          t.position.lerpVectors(prev, next, 0.5)
          t.scale.set(0.265, 0.013, distance + 0.018)
          t.quaternion.setFromUnitVectors(forward, delta.normalize())
          prev.copy(next)
          t.updateMatrix()
          marks.setMatrixAt(nextMark, t.matrix)
          marks.count = Math.min(marks.count + 1, marks.instanceMatrix.count)
          nextMark = (nextMark + 1) % marks.instanceMatrix.count
          marks.instanceMatrix.needsUpdate = true
        }
        if (level) {
          t.position.copy(next)
          t.position.y += 0.21
          t.rotation.set(-0.52, -p.angle, 0, 'YXZ')
          t.scale.setScalar(1.15 + level * 0.22 + Math.sin(time * 34) * 0.16)
          t.updateMatrix()
          glow.setMatrixAt(lit, t.matrix)
          glow.setColorAt(lit++, colors[level])
        }
        for (let j = 0; j < 9; j++) {
          const u = wrap(time * (3 + (j % 3)) + j * 0.39)
          const x = side * u * (0.4 + (j % 4) * 0.24)
          t.position.set(
            p.x + Math.cos(p.angle) * x - Math.sin(p.angle) * u * 2,
            p.y + 0.17 + u * (1 - (j % 3) * 0.18),
            p.z + Math.sin(p.angle) * x + Math.cos(p.angle) * u * 2,
          )
          t.rotation.set(1.25, -p.angle, -side * u, 'YXZ')
          const size = (1 - u) * (level ? 0.155 : 0.094)
          t.scale.set(size * 0.66, size * (level ? 2.8 : 1.97), size * 0.78)
          t.updateMatrix()
          sparks.setMatrixAt(n, t.matrix)
          sparks.setColorAt(n++, colors[j % 4 ? level : 0])
        }
      }
    }
    glow.count = lit
    if (lit) {
      glow.instanceMatrix.needsUpdate = true
      glow.instanceColor!.needsUpdate = true
    }
    sparks.count = n
    if (n) {
      sparks.instanceMatrix.needsUpdate = true
      sparks.instanceColor!.needsUpdate = true
    }
  }
}

import { Group, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, type Scene } from 'three'
import { sampleTrack, tracks, type TrackId } from '../../../shared/games/kart'
import {
  candy,
  canvasMap,
  cream,
  gold,
  half,
  mint,
  pi,
  randomSequence,
  red,
  Shapes,
  sign,
  type Palette,
} from './Shapes'
import { themes } from './theme'
import { clear, sceneryLimit } from './Terrain'

const snow = '#fffafa',
  pine = '#118678',
  bark = '#823839'

function tree(b: Shapes, decorated: boolean, tint: string) {
  b.add('pole', bark, 0, 1, 0, 0.45, 2.5, 0.45, 0, 0, 0, 'matte')
  for (let i = 0; i < 3; i++) {
    const y = 2.45 + i * 1.52,
      w = 2.45 - i * 0.53
    b.add('tier', i === 0 ? '#126057' : tint, 0, y, 0, w, 3.1, w, 0, i, 0, 'matte')
    b.add('cone', snow, 0, y + 0.64, 0, w * 0.96, 2.87, w * 0.96, 0, i, 0, 'matte')
    if (decorated)
      for (let j = 0; j < 6; j++) {
        const a = (j * pi) / 3 + i
        b.glow(
          candy[(i + j) % 6],
          Math.sin(a) * w * 0.89,
          y - 1.05 + Math.sin(a * 2) * 0.22,
          Math.cos(a) * w * 0.89,
          0.18,
        )
      }
  }
  if (decorated) b.add('star', '#ffe55c', 0, 7.9, 0, 0.71, 0.71, 0.71, 0, 0, 0, 'bright')
  b.add('bead', '#baceed', 0, 0, 0, 2.35, 0.18, 2.12)
}
function gift(b: Shapes, tint: string, ribbon = gold) {
  b.box(tint, 0, 1.35, 0, 3, 2.7, 3)
  b.box(tint, 0, 2.58, 0, 3.18, 0.42, 3.18)
  b.box(ribbon, 0, 1.46, 0, 0.46, 2.94, 3.22)
  b.box(ribbon, 0, 1.46, 0, 3.22, 2.94, 0.46)
  for (const s of [-1, 1]) b.add('ring', ribbon, s * 0.44, 3.2, 0, 0.56, 0.35, 1, 0, 0, s * 0.55)
  b.ball(ribbon, 0, 3.07, 0, 0.31)
}
function chimney(b: Shapes) {
  b.box('#853140', 0, 1.57, 0, 1.94, 3.14, 1.64)
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) {
      b.box('#bd5145', s * 0.5, 0.3 + i * 0.53, 0, 0.94, 0.48, 1.69)
      b.box('#b04444', 0, 0.3 + i * 0.53, s * 0.43, 1.99, 0.48, 0.8)
    }
  b.box('#852638', 0, 3.12, 0, 2.36, 0.43, 2.1)
  b.add('soft', snow, 0, 3.47, 0, 2.47, 0.45, 2.22)
  b.box('#ffbb54', 0, 3.71, 0, 1.48, 0.03, 1.27, 0, 'bright')
}
function cottage(b: Shapes, cookie: boolean, color: string) {
  const wood = cookie ? '#be6534' : '#874134'
  b.box(wood, 0, 2.3, 0, 7.5, 4.8, 5.6)
  for (const s of [-1, 1]) {
    b.box(wood, 0, 4.64, 0, 5.18, 5.18, 5.53, (s * pi) / 4)
    b.box(color, s * 2.15, 6.17, 0, 6.64, 0.62, 6.9, -s * 0.67)
    b.box(snow, s * 2.18, 6.55, 0, 6.75, 0.48, 7.1, -s * 0.67)
    for (let i = 0; i < 6; i++) {
      const x = s * (0.23 + 0.83 * i),
        y = 8.22 - 0.67 * i
      b.add('bead', snow, x, y, 3.5, 0.58, 0.62, 0.44)
      b.glow(candy[i], x, y - 0.48, 3.43, 0.17)
    }
    b.box(cookie ? cream : '#593423', s * 3.63, 2.2, 2.76, 0.3, 4.6, 0.32)
    b.box('#562942', s * 2.2, 2.68, 2.83, 1.72, 1.8, 0.14)
    b.box('#ffcf6b', s * 2.2, 2.68, 2.93, 1.42, 1.5, 0.1, 0, 'bright')
    b.box(wood, s * 2.2, 2.69, 3.03, 0.13, 1.52, 0.1)
    b.box(wood, s * 2.2, 2.69, 3.03, 1.42, 0.13, 0.1)
    b.add('soft', snow, s * 2.2, 1.82, 3, 1.9, 0.24, 0.48)
    b.box('#ffde78', s * 3.78, 2.5, 0, 0.08, 1.5, 2.2, 0, 'bright')
    if (cookie) for (let j = 0; j < 4; j++) b.ball(candy[j], s * (1.27 + j * 0.7), 0.41, 3.04, 0.35)
  }
  b.add('soft', cookie ? '#e44e62' : '#1e7364', 0, 1.4, 2.95, 1.95, 2.86, 0.33)
  b.ball(gold, 0.54, 1.34, 3.16, 0.14)
  b.add('ring', cream, 0, 5.13, 3, 0.88, 0.88, 1)
  b.ball('#ffda85', 0, 5.13, 2.98, 0.84, 0.84, 0.11, 'bright')
  b.add('star', red, 0, 5.13, 3.15, 0.57)
  b.at(2.12, 5, 0, 0, 0.82, () => chimney(b))
}

function stripedPost(b: Shapes, x: number, height: number, radius: number) {
  const n = Math.ceil(height / 0.75)
  for (let j = 0; j < n; j++)
    b.add('pole', j % 2 ? snow : red, x, ((j + 0.5) * height) / n, 0, radius, height / n + 0.025, radius)
}
function candyCane(b: Shapes) {
  stripedPost(b, 0, 6, 0.53)
  for (let j = 0; j < 12; j++) {
    const angle = ((j + 0.5) * pi) / 12
    b.add(
      'pole',
      j % 2 ? red : snow,
      1.45 - Math.cos(angle) * 1.45,
      6 + Math.sin(angle) * 1.45,
      0,
      0.54,
      0.45,
      0.54,
      0,
      0,
      -angle,
    )
  }
  b.ball(red, 2.9, 6, 0, 0.53)
  for (const s of [-1, 1]) b.add('ring', mint, s * 0.78, 4.78, 0.53, 0.92, 0.5, 1.9, 0, 0, s * 0.38)
  b.ball(gold, 0, 4.59, 0.69, 0.43)
}
function snowman(b: Shapes, color: string) {
  b.ball('#effaff', 0, 1.05, 0, 1.15, 1.16, 1.05)
  b.ball(snow, 0, 2.47, 0, 0.95)
  b.add('pole', color, 0, 1.87, 0, 0.89, 0.41, 0.9)
  b.box(color, 0.53, 1.43, 0.87, 0.4, 1.05, 0.24, -0.24)
  for (const s of [-1, 1]) {
    b.ball('#141c3a', s * 0.3, 2.59, 0.89, 0.105)
    b.ball('#ff928c', s * 0.54, 2.39, 0.74, 0.14, 0.08, 0.06)
    b.box(bark, s * 1.21, 1.71, 0, 0.13, 1.31, 0.12, -s * 1.05)
    b.ball(color, s * 1.83, 2.01, 0, 0.29, 0.33, 0.27)
  }
  b.add('cone', '#ff7b19', 0, 2.4, 1.09, 0.19, 0.64, 0.18, half)
  b.add('pole', '#382955', 0, 3.23, 0, 1.04, 0.18, 1.04)
  b.add('pole', '#382955', 0, 3.62, 0, 0.71, 0.77, 0.71)
  b.add('pole', color, 0, 3.43, 0, 0.73, 0.24, 0.73)
}
function lantern(b: Shapes) {
  b.add('pole', '#47293b', 0, 2.16, 0, 0.15, 4.32, 0.15)
  b.add('pole', gold, 0, 0.72, 0, 0.29, 0.3, 0.29)
  b.add('pole', '#432340', 0, 4.3, 0, 0.65, 0.32, 0.65)
  b.add('pole', '#ffe083', 0, 4.95, 0, 0.51, 1.19, 0.51, 0, 0, 0, 'bright')
  for (const s of [-1, 1]) b.box('#421c3a', s * 0.41, 4.95, 0.35, 0.11, 1.22, 0.11)
  b.add('cone', red, 0, 6.01, 0, 0.92, 0.98, 0.92)
  b.add('cone', cream, 0, 6.17, 0, 0.78, 0.87, 0.78)
  b.glow('#ffe987', 0, 6.7, 0, 0.18)
  b.ball('#ffcd62', 0, 4.94, 0, 0.84, 0.87, 0.84, 'glass')
}

function gantry(scene: Scene, b: Shapes, track: TrackId) {
  const p = sampleTrack(track, 0),
    width = tracks[track].halfWidth + 0.58
  b.on({ ...p, y: p.y + 2.2 }, () => {
    for (const s of [-1, 1]) {
      stripedPost(b, width * s, 7.5, 0.56)
      b.add('pole', '#ac2544', width * s, -1.05, 0, 0.74, 2.32, 0.74)
      b.add('pole', gold, width * s, 0.6, 0, 0.85, 1.2, 0.85)
      b.ball(gold, width * s, 7.7, 0, 0.88)
      b.add('star', '#ffe961', width * s, 9.04, 0, 0.91, 0.91, 0.9, 0, 0, 0, 'bright')
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 2; j++) {
          b.box((i + j) % 2 ? cream : '#291d3b', s * (5.78 + i * 0.66), 7 + j * 0.72, 0, 0.68, 0.76, 0.9)
        }
    }
    b.box('#48213e', 0, 7.38, 0, 2 * width, 1.66, 0.73)
    for (const y of [6.5, 8.23]) b.box(gold, 0, y, 0, 2 * width, 0.21, 1)
    b.add('soft', '#ad173f', 0, 7.45, 0, 12.11, 2.55, 1.12)
    for (let i = -16; i <= 16; i++)
      b.glow(i % 3 ? '#fff7ae' : candy[Math.abs(i) % 6], (i * width) / 17, 6.36, 0.51, 0.154)
    b.add('star', '#ffe163', 0, 9.13, 0, 1.18)
    for (const s of [-1, 1]) b.add('star', cream, 1.64 * s, 8.91, 0, 0.44)
  })
  const map = canvasMap(1024, 192, (c) => {
    c.fillStyle = '#fff4cd'
    c.textAlign = 'center'
    c.font = '700 128px Fredoka, sans-serif'
    c.fillText('SLEIGH KART', 512, 140, 934)
  })
  const root = new Group()
  root.position.set(p.x, p.y + 2.2, p.z)
  root.rotation.set(p.slope, -p.angle, p.bank, 'YXZ')
  const logo = sign(map, 11.6, 2.18)
  logo.position.set(0, 7.43, 0.581)
  root.add(logo)
  scene.add(root)
}

function starGate(b: Shapes, width: number) {
  b.add('hoop', '#ffb71c', 0, 1.6, 0, width, width, width)
  b.add('hoop', '#fff8ad', 0, 1.6, 0.035, width * 0.963, width * 0.963, width * 0.42, 0, 0, 0, 'bright')
  for (let i = 0; i <= 10; i++) {
    const angle = (i * pi) / 10
    const x = Math.cos(angle) * width,
      y = 1.6 + Math.sin(angle) * width
    b.add(
      'star',
      i % 2 ? '#ffc74a' : '#fff284',
      x,
      y,
      0.56,
      i === 5 ? 1.66 : 0.78,
      0.84,
      1,
      0,
      0,
      angle - half,
      'bright',
    )
  }
}

// Footprints include roof corners, splayed crystal tips, gift stacks and
// the rock ledges beneath the props. Apply the instance scale before placement.
const vergeRadius = {
  evergreen: 2.5,
  candycane: 3.6,
  gingerbread: 3.6,
  frostbite: 2.8,
  workshop: 4,
  reindeer: 7.1,
  chimney: 6.9,
  starlight: 0,
}
export function sceneryLayout(track: TrackId) {
  const random = randomSequence(33)
  const stars = [],
    planets = [],
    verges = [],
    houses = [],
    mounds = []
  if (track === 'starlight') {
    for (let i = 0; i < 360; i++) {
      const p = sampleTrack(
        track,
        random(),
        (random() < 0.5 ? -1 : 1) * (sceneryLimit(track, 0) + random() * 68),
      )
      const y = p.y + random() * 48 - 23
      const size = 0.28 + random() ** 4 * 2.73
      const radius = size * 1.2
      if (clear(track, p.x, p.z, radius)) stars.push({ ...p, i, y, size, radius })
    }
    for (const [x, y, z, scale] of [
      [59, 33, -168, 12],
      [120, 32, 200, 15],
      [-65, -10, 44, 11],
      [289, 34, -5, 15],
    ]) {
      const radius = scale * 1.61 * 1.14
      if (clear(track, x, z, radius)) planets.push({ x, y, z, scale, radius })
    }
  } else {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 58; i++) {
        const scale = 0.78 + random() * 0.37
        const radius = Math.max(vergeRadius[track] * scale, tracks[track].edge === 'snow' ? 4.3 : 0)
        const p = sampleTrack(
          track,
          (i + 0.43) / 58,
          side * (sceneryLimit(track, radius) + random() * 1.6),
        )
        if (clear(track, p.x, p.z, radius)) verges.push({ ...p, side, i, scale, radius })
      }
      for (let i = 0; i < 36; i++) {
        const house =
          track === 'gingerbread' ||
          track === 'chimney' ||
          ((track === 'evergreen' || track === 'candycane' || track === 'workshop') && i % 5 === 1)
        const scale = 1.18 + random() * 0.56
        const radius = house ? Math.max(10.3, 6.4 * scale) : track === 'workshop' ? 8.3 * scale : 5.7
        const p = sampleTrack(
          track,
          (i + 0.43) / 36,
          side * (sceneryLimit(track, radius) + 6 + random() * 3.7),
        )
        if (clear(track, p.x, p.z, radius)) houses.push({ ...p, side, i, scale, radius, house })
      }
    }
    for (let i = 0; i < 280; i++) {
      const x = random() * 435 - 116,
        z = random() * 435 - 219,
        h = random() * 7
      const radius = Math.max(10, 9 + h)
      if (clear(track, x, z, radius)) mounds.push({ x, z, h, radius })
    }
  }
  return { stars, planets, verges, houses, mounds }
}

export function scenery(scene: Scene, b: Shapes, palette: Palette, track: TrackId) {
  const random = randomSequence(43)
  const w = tracks[track].halfWidth,
    theme = themes[track]
  const smoke: { x: number; y: number; z: number }[] = []
  const { stars, planets, verges, houses, mounds } = sceneryLayout(track)
  gantry(scene, b, track)
  const space = track === 'starlight'
  if (space) {
    for (const t of [0.042, 0.155, 0.164, 0.314, 0.479, 0.488, 0.497, 0.675, 0.828, 0.934]) {
      b.on(sampleTrack(track, t), () => starGate(b, w + 0.91))
    }
    for (const p of stars) {
      const { i, size, y } = p
      b.add(
        'star',
        i % 4 ? '#ffe165' : '#84e7ff',
        p.x,
        y,
        p.z,
        size,
        size,
        size,
        0,
        -p.angle,
        random(),
        i % 2 ? 'bright' : 'paint',
      )
    }
    for (const { x, y, z, scale } of planets) {
      b.ball('#ec619a', x, y, z, scale)
      b.add('ring', '#ffdb8c', x, y, z, scale * 1.61, scale * 1.61, scale * 0.4, 1.2, 0, 0.5, 'bright')
    }
    return () => {}
  }
  for (const p of verges) {
    const { i, side, scale } = p
    const facing = -p.angle - side * half + side * 0.41
    if (tracks[track].edge === 'snow') {
      b.on(p, () => b.add('plane', '#aaaaff', 0, -0.045, 0, 6.4, 5.65, 1, -half, 0, 0, 'shadow'))
    }
    b.at(p.x, p.y - 0.32, p.z, facing, scale, () => {
      if (track === 'candycane') {
        if (i % 3 === 0) candyCane(b)
        else if (i % 3 === 1) gift(b, candy[i % 6], cream)
        else tree(b, true, pine)
      } else if (track === 'gingerbread') {
        for (let k = -1; k <= 1; k++)
          b.add('bead', candy[(i + k + 7) % 6], k * 2.1, 0.47, 0, 0.79, 1.44, 0.83)
        if (i % 4 === 1) candyCane(b)
      } else if (track === 'frostbite') {
        if (i % 3 === 0) snowman(b, candy[i % 6])
        else
          for (let k = -1; k <= 1; k++) {
            const h = k ? 2 + random() * 2 : 4 + random() * 4
            b.add(
              'rock',
              k ? '#5cd9f7' : '#928df9',
              k * 0.98,
              h / 2,
              0,
              0.87,
              h * 0.73,
              0.94,
              0,
              0,
              -k * 0.28,
              'matte',
            )
            b.add('rock', '#c5ffff', k * 0.98, h * 0.8, 0, 0.5, h * 0.46, 0.49, 0, 0, -k * 0.28, 'glass')
          }
      } else if (track === 'workshop') {
        b.at(0, -2.4, 0, 0, 1.74, () => gift(b, candy[i % 6], i % 2 ? cream : gold))
        if (i % 3 === 1) b.at(0, 2.69, 0, 0.2, 1.21, () => gift(b, candy[(i + 2) % 6]))
      } else if (track === 'chimney') {
        b.box(theme.shade, 0, -4.2, 0, 12, 8.4, 5.9)
        b.box(snow, 0, 0, 0, 12.2, 0.47, 6.1)
        chimney(b)
        if (i % 2 === 0) smoke.push({ x: p.x, y: p.y + 3.6, z: p.z })
      } else if (track === 'reindeer') {
        b.add('rock', '#626186', 0, -7.6, 0, 7.1, 8.2, 4, 0, 0, 0, 'matte')
        b.add('bead', snow, 0, -0.05, 0, 5.2, 1.2, 2.94)
        if (i % 2 === 0) lantern(b)
        else tree(b, false, pine)
      } else if (i % 8 === 0) snowman(b, red)
      else tree(b, i % 3 === 1, i % 2 ? pine : '#0b9e8a')
    })
  }
  for (const p of houses) {
    const { i, side, scale, house } = p
    if (tracks[track].edge === 'snow') {
      b.on(p, () =>
        b.add('plane', '#ffffff', 0, -0.22, 0, house ? 14 : 8, house ? 15 : 8, 1, -half, 0, 0, 'shadow'),
      )
    }
    b.at(
      p.x,
      p.y - (track === 'chimney' ? 5 : 1.2),
      p.z,
      -p.angle - side * half + side * 0.46,
      scale,
      () => {
        if (house) cottage(b, track === 'gingerbread', i % 2 ? '#cf3a4c' : '#146582')
        else if (track === 'workshop') {
          b.box('#88402b', 0, 5, 0, 15, 14, 4)
          for (const j of [-4, 0, 4]) b.box('#fff499', j, 6, 2.02, 2.41, 6, 0.4, 0, 'bright')
          b.box('#421733', 0, 12, 0, 15.8, 0.93, 4.38)
        } else tree(b, false, i % 2 ? pine : '#126c72')
      },
    )
  }
  if (track === 'candycane')
    for (const t of [0.052, 0.21, 0.355, 0.579, 0.71, 0.896]) {
      b.on(sampleTrack(track, t), () => {
        for (const s of [-1, 1]) stripedPost(b, s * (w + 1.22), 3.7, 0.61)
        for (let i = 0; i < 28; i++) {
          const a = ((i + 0.5) * pi) / 28
          b.add(
            'pole',
            i % 2 ? snow : red,
            Math.cos(a) * (w + 1.22),
            3.7 + Math.sin(a) * (w + 1.22),
            0,
            0.63,
            1.25,
            0.63,
            0,
            0,
            a,
          )
          if (i % 3 === 0)
            b.glow('#ffe47e', Math.cos(a) * (w + 0.55), 3.7 + Math.sin(a) * (w + 0.55), 0, 0.22)
        }
        b.add('star', '#ffc836', 0, w + 3.86, 0.34, 1.85)
        for (const s of [-1, 1])
          b.add('ring', mint, s * 1.6, w + 5.02, 0.61, 1.47, 0.86, 2, 0, 0, s * 0.46)
      })
    }
  for (const { x, z, h } of mounds) {
    b.add('rock', theme.shade, x, -5, z, 8 + h, 10 + h, 9 + h, 0, random() * pi, 0, 'matte')
    b.add('bead', theme.ground, x, h - 0.5, z, 9, 5, 10)
    if (track !== 'workshop' && track !== 'chimney')
      b.at(x, h + 1, z, 0, 1 + random() * 1.78, () => tree(b, false, pine))
  }
  if (!smoke.length) return () => {}
  const puffs = new InstancedMesh(
    palette.geometry.bead,
    new MeshBasicMaterial({ color: '#f5d4ff', opacity: 0.33, transparent: true, depthWrite: false }),
    smoke.length * 3,
  )
  const t = new Object3D(),
    m = new Matrix4()
  puffs.frustumCulled = false
  scene.add(puffs)
  return (time: number) => {
    smoke.forEach((p, i) => {
      for (let j = 0; j < 3; j++) {
        const a = (time * 0.21 + j / 3 + i * 0.17) % 1
        t.position.set(p.x + a * a * 2.1, p.y + 5 * a, p.z + Math.sin(a * 6) * 0.19)
        t.scale.setScalar((0.45 + a * 1.6) * Math.min(1, (1 - a) * 4))
        t.updateMatrix()
        puffs.setMatrixAt(i * 3 + j, m.copy(t.matrix))
      }
    })
    puffs.instanceMatrix.needsUpdate = true
  }
}

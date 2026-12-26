import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  RepeatWrapping,
  type Scene,
} from 'three'
import {
  course,
  padHalfWidth,
  pads,
  sampleTrack,
  snowWidth,
  tracks,
  type TrackId,
} from '../../../shared/games/kart'
import { canvasMap, half, randomSequence, Shapes } from './Shapes'

import { themes } from './theme'
function roadMap(track: TrackId) {
  const random = randomSequence(318)
  const { road } = themes[track]
  const size = 1024
  const map = canvasMap(size, size, (c) => {
    c.fillStyle = road
    c.fillRect(0, 0, size, size)
    if (track === 'starlight') {
      const hues = [
        '#ff458f',
        '#ff8847',
        '#ffd953',
        '#3dddb6',
        '#23c8ff',
        '#5c78ff',
        '#ac65ff',
        '#ff6bcc',
      ]
      const light = c.createLinearGradient(0, 0, size, 0)
      hues.forEach((color, i) => light.addColorStop((i + 0.5) / hues.length, color))
      c.fillStyle = light
      c.fillRect(0, 0, size, size)
      for (let x = 0; x < size; x += 128) {
        c.fillStyle = '#ffffff4a'
        c.fillRect(x, 0, 4, size)
        c.fillStyle = '#36278740'
        c.fillRect(x + 4, 0, 124, size)
      }
      for (let i = 0; i < 85; i++) {
        const x = random() * size,
          y = random() * size,
          r = Math.pow(random(), 4) * 15 + 2
        c.fillStyle = '#fff9eebf'
        c.beginPath()
        for (let j = 0; j < 8; j++) {
          const radius = j % 2 ? r * 0.22 : r
          c.lineTo(x + Math.sin((j * Math.PI) / 4) * radius, y + Math.cos((j * Math.PI) / 4) * radius)
        }
        c.fill()
      }
    } else if (track === 'workshop' || track === 'chimney') {
      const tile = track === 'chimney'
      for (let i = 0; i < 24; i++) {
        for (let j = -1; j < 5; j++) {
          const x = (j + (i % 2) * 0.5) * 256,
            y = (i * size) / 24
          c.fillStyle = '#210c3b62'
          c.fillRect(x, y, 256, 42.7)
          c.fillStyle = road
          c.fillRect(x + 2, y + 2, 253, 39.5)
          c.fillStyle = 'rgba(255,209,123,' + random() * (tile ? 0.12 : 0.38) + ')'
          c.fillRect(x + 2, y + 2, 253, 39)
          c.fillStyle = '#fff2cd47'
          c.fillRect(x + 3, y + 2, 252, 2)
          if (!tile)
            for (let n = 0; n < 5; n++)
              c.fillRect(x + random() * 116, y + 2 + random() * 36, random() * 112, 1)
        }
      }
    } else if (track === 'frostbite') {
      const sheen = c.createLinearGradient(0, 0, 0, size)
      ;['#53bdfb', '#bbf1fc', '#89dcff', '#879fff', '#53bdfb'].forEach((v, i) =>
        sheen.addColorStop(i / 4, v),
      )
      c.fillStyle = sheen
      c.fillRect(0, 0, size, size)
      for (let i = 0; i < 90; i++) {
        const x = random() * size,
          y = random() * size
        c.fillStyle = '#efffff29'
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + random() * 208, y + random() * 90)
        c.lineTo(x + random() * 170, y + random() * 20)
        c.fill()
      }
    } else {
      for (let i = 0; i < 4100; i++) {
        c.fillStyle = i % 2 ? '#fffdeb28' : '#3626600c'
        c.beginPath()
        c.ellipse(random() * size, random() * size, random() * 2.4, random() * 5 + 1, 0, 0, Math.PI * 2)
        c.fill()
      }
    }
    const edge = c.createLinearGradient(0, 0, size, 0)
    edge.addColorStop(0, '#20145455')
    edge.addColorStop(0.14, '#20145400')
    edge.addColorStop(0.5, '#fff9ca17')
    edge.addColorStop(0.86, '#20145400')
    edge.addColorStop(1, '#20145455')
    c.fillStyle = edge
    c.fillRect(0, 0, size, size)
    for (const side of [0, 1]) {
      c.save()
      if (side) {
        c.translate(size, 0)
        c.scale(-1, 1)
      }
      c.fillStyle = '#fffdf2'
      c.fillRect(14, 0, 7, size)
      c.fillStyle = '#fffffb9b'
      c.fillRect(29, 0, 3, size)
      for (let i = 0; i < 8; i++) {
        c.fillStyle = '#fffcdf88'
        c.fillRect(46, i * 128, 6, 68)
      }
      c.restore()
    }
    if (track !== 'starlight') {
      c.fillStyle = '#fffbed99'
      for (let i = 0; i < 4; i++) c.fillRect(size / 2 - 6, i * 256 + 47, 12, 119)
    }
  })
  map.wrapT = RepeatWrapping
  return map
}

export function buildRoad(scene: Scene, b: Shapes, track: TrackId) {
  const { halfWidth: w, edge } = tracks[track],
    { length } = course(track)
  const theme = themes[track],
    space = track === 'starlight'
  const pavement = roadMap(track)
  const repeats = Math.round(length / 23)
  const stripes = canvasMap(64, 256, (c) => {
    c.fillStyle = theme.stripe
    c.fillRect(0, 0, 64, 256)
    c.fillStyle = space ? '#63faff' : '#fff8e7'
    c.fillRect(0, 0, 64, 128)
    c.fillStyle = '#370b4b28'
    c.fillRect(0, 0, 9, 256)
    c.fillRect(55, 0, 9, 256)
    c.fillStyle = '#ffffff66'
    c.fillRect(12, 0, 12, 256)
  })
  stripes.wrapT = RepeatWrapping

  // Each strip follows the same bank, including the bevelled curb and fascia.
  function ribbon(
    left: number,
    right: number,
    h0: number,
    h1: number,
    repeat: number,
    material: MeshBasicMaterial | MeshPhongMaterial,
  ) {
    const xyz: number[] = [],
      uv: number[] = [],
      indices: number[] = []
    for (let i = 0; i <= 640; i++) {
      const u = i / 640,
        base = i * 2
      for (const s of [0, 1]) {
        const p = sampleTrack(track, u, s ? right : left)
        xyz.push(p.x, p.y + (s ? h1 : h0), p.z)
        uv.push(s, u * repeat)
      }
      if (i < 640) indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3)
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    material.side = DoubleSide
    scene.add(new Mesh(geo, material))
  }
  const road = space
    ? new MeshBasicMaterial({ map: pavement })
    : new MeshPhongMaterial({
        map: pavement,
        shininess: track === 'frostbite' ? 20 : 48,
        specular: track === 'frostbite' ? 0xabc7ff : 0x18222b,
        transparent: track === 'frostbite',
        opacity: track === 'frostbite' ? 0.88 : 1,
      })
  ribbon(-w, w, 0, 0, repeats, road)
  const band = new MeshBasicMaterial({ map: stripes })
  const trim = new MeshPhongMaterial({ color: theme.rail })
  const foundation = new MeshPhongMaterial({ color: theme.ground, shininess: 8 })
  const light = new MeshBasicMaterial({ color: space ? '#ffecff' : '#ffe595' })
  for (const s of [-1, 1]) {
    ribbon(w * s, (w + 0.18) * s, 0, 0.13, 1, trim)
    ribbon((w + 0.18) * s, (w + 0.95) * s, 0.13, 0.15, Math.round(length / (space ? 2.5 : 5.8)), band)
    ribbon((w + 0.95) * s, (w + 1.08) * s, 0.15, 0.03, 1, light)
    ribbon((w + 1.08) * s, (w + 1.08) * s, 0.03, -1.2, 1, trim)
    if (edge === 'snow') {
      // Carry the powder all the way out to a visible, rounded snowbank.
      const bank = w + snowWidth
      const height = -snowWidth * 0.029
      ribbon((w + 1.05) * s, bank * s, -0.03, height, 1, foundation)
      ribbon(bank * s, (bank + 1.2) * s, height, 0.45, 1, foundation)
      ribbon((bank + 1.2) * s, (bank + 2.4) * s, 0.45, 0.61, 1, foundation)
      ribbon((bank + 2.4) * s, (bank + 11) * s, 0.61, -0.75, 1, foundation)
    }
    if (edge === 'rail') {
      ribbon((w + 0.75) * s, (w + 0.75) * s, 0.66, 0.98, 1, trim)
      ribbon((w + 0.75) * s, (w + 0.75) * s, 0.98, 1.075, 1, light)
      for (let i = 0; i < 144; i++)
        b.on(sampleTrack(track, i / 144, (w + 0.76) * s), () => {
          b.box(theme.rail, 0, 0.66, 0, 0.25, 1.32, 0.28)
          b.glow('#ffecac', 0, 1.34, 0, 0.13)
        })
    }
  }
  const checker = canvasMap(1024, 128, (c) => {
    for (let x = 0; x < 24; x++)
      for (let y = 0; y < 3; y++) {
        c.fillStyle = (x + y) % 2 ? '#231c37' : '#ffffef'
        c.fillRect((x * 1024) / 24, (y * 128) / 3, 44, 44)
      }
  })
  const start = sampleTrack(track, 0)
  b.on(start, () => {
    for (let i = 0; i < 6; i++) {
      const x = i % 2 ? 2.05 : -2.05,
        z = 3.5 + Math.floor(i / 2) * 4.3
      b.box('#fffdee', x, 0.055, z - 1.2, 2.8, 0.025, 0.135, 0, 'bright')
      for (const s of [-1, 1])
        b.box('#fffdee', x + s * 1.33, 0.055, z - 0.84, 0.13, 0.025, 0.8, 0, 'bright')
    }
  })
  const line = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ map: checker }))
  const finishXYZ: number[] = [],
    finishUV: number[] = [],
    finishIndex: number[] = []
  for (let i = 0; i <= 3; i++) {
    for (const s of [-1, 1]) {
      const p = sampleTrack(track, ((i - 1.5) * w) / 12 / length, s * w)
      finishXYZ.push(p.x, p.y + 0.046, p.z)
      finishUV.push((s + 1) / 2, i / 3)
    }
    const k = i * 2
    if (i < 3) finishIndex.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
  }
  line.geometry.setAttribute('position', new Float32BufferAttribute(finishXYZ, 3))
  line.geometry.setAttribute('uv', new Float32BufferAttribute(finishUV, 2))
  line.geometry.setIndex(finishIndex)
  scene.add(line)
  for (const pad of pads(track)) {
    const p = sampleTrack(track, pad.at, pad.lane * w)
    b.on(p, () => {
      const color = space ? '#532284' : '#1061a6'
      b.box('#faffdc', 0, 0.095, 0, padHalfWidth * 2, 0.04, 6.9, 0, 'bright')
      b.box(color, 0, 0.132, 0, padHalfWidth * 2 - 0.22, 0.04, 6.65, 0, 'bright')
      for (const s of [-1, 1]) {
        b.box('#77fffa', s * 2.16, 0.17, 0, 0.08, 0.02, 6.6, 0, 'bright')
        for (let j = 0; j < 3; j++) {
          b.add(
            'cube',
            j === 0 ? '#fefeb1' : '#42fff1',
            s * 0.91,
            0.166,
            j * 2 - 2,
            2.27,
            0.04,
            0.87,
            0,
            -s * 0.54,
            0,
            'bright',
          )
        }
      }
    })
  }
  // Alternating arrow panels telegraph the sharper bends.
  for (let i = 0; i < 64; i++) {
    const bend = sampleTrack(track, i / 64).bend
    if (Math.abs(bend) < 0.77 || space || i < 3) continue
    const s = Math.sign(bend)
    const p = sampleTrack(track, i / 64, -s * (w + (edge === 'snow' ? snowWidth : 0) + 1.55))
    b.at(p.x, p.y, p.z, -p.angle + s * 0.72, 1, () => {
      b.box('#3d3457', 0, 1.45, 0, 0.18, 2.9, 0.18)
      b.add('soft', '#342550', 0, 2.4, 0, 3.6, 1.65, 0.21)
      for (const x of [-1.04, 0, 1.04])
        for (const v of [-1, 1])
          b.box('#fff5a6', x, 2.4 + v * 0.27, 0.13, 0.85, 0.32, 0.1, (-s * v * half) / 2, 'bright')
    })
  }
}

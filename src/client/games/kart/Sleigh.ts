import { Group, Mesh, MeshBasicMaterial, Object3D, type Scene } from 'three'
import {
  driftLevel,
  rescueTime,
  sampleTrack,
  type Driver,
  type Racer,
  type TrackId,
} from '../../../shared/games/kart'
import { candy, cream, gold, half, mint, Palette, pi, red, Shapes } from './Shapes'

const midnight = '#271d39'
const faces = [
  '#214351',
  '#ffd8ac',
  '#c87534',
  '#ba6034',
  '#ffca93',
  '#fff4db',
  '#f7ac68',
  '#f7feff',
  '#e76533',
  '#935534',
  '#c1845a',
  '#fff5e2',
]

function character(b: Shapes, index: number, color: string) {
  const face = faces[index]
  // Mittens and scarf sit above the seat. The face looks down the course (-Z).
  b.ball(color, 0, 1.06, 0, 0.46, 0.54, 0.4)
  for (const s of [-1, 1]) {
    b.ball(color, s * 0.42, 1.1, -0.22, 0.17, 0.19, 0.32)
    b.ball(cream, s * 0.36, 1.16, -0.47, 0.16, 0.16, 0.16)
  }
  const scarf = index % 2 ? mint : red
  b.add('pole', scarf, 0, 1.36, 0, 0.53, 0.24, 0.47)
  b.add('soft', scarf, -0.39, 1.32, 0.48, 0.29, 0.22, 0.81, -0.12, -0.45)
  b.ball(face, 0, 1.91, 0, 0.687, 0.625, 0.609)
  for (const s of [-1, 1]) {
    if (index === 0 || index === 10) b.ball(cream, s * 0.23, 1.85, -0.48, 0.31, 0.34, 0.133)
    if ([5, 11, 3, 9].includes(index)) {
      const bunny = index === 11
      b.add(
        'ball',
        face,
        s * 0.45,
        bunny ? 2.6 : 2.25,
        0,
        bunny ? 0.18 : 0.24,
        bunny ? 0.54 : 0.221,
        0.16,
        0,
        0,
        -s * 0.36,
      )
      if (bunny) b.add('ball', '#ff8a94', s * 0.46, 2.65, -0.11, 0.08, 0.39, 0.056, 0, 0, -s * 0.36)
    }
    if ([6, 8, 10].includes(index)) {
      b.add('cone', face, s * 0.48, 2.35, 0, 0.24, 0.7, 0.26, 0, 0, -s * 0.32)
      b.add('cone', '#ff9096', s * 0.49, 2.35, -0.16, 0.15, 0.42, 0.11, 0, 0, -s * 0.32)
    }
    if (index === 3 || index === 9) {
      for (const [x, y, sz, r] of [
        [0.43, 2.54, 0.67, -0.27],
        [0.63, 2.7, 0.4, -1.03],
        [0.33, 2.74, 0.31, 0.68],
      ]) {
        b.add('pole', '#f4a55a', s * x, y, 0, 0.069, sz, 0.069, 0, 0, r * s)
        b.ball('#f4a55a', s * (x - (Math.sin(r) * sz) / 2), y + (Math.cos(r) * sz) / 2, 0, 0.07)
      }
    }
    if (index === 4) b.add('cone', face, s * 0.67, 1.95, 0, 0.2, 0.52, 0.185, 0, 0, -s * 1.22)
    b.ball(midnight, s * 0.22, 1.98, -0.597, 0.069, 0.101, 0.053)
    b.ball('#fffdfa', s * 0.22 - 0.02, 2.017, -0.64, 0.025)
    b.ball('#ff8981', s * 0.39, 1.83, -0.495, 0.119, 0.069, 0.045)
  }
  if (index === 0 || index === 7 || index === 10)
    b.add('cone', '#ffa425', 0, 1.809, -0.68, 0.136, 0.35, 0.129, -half)
  else if (index === 1) {
    for (let i = -2; i <= 2; i++) b.ball(cream, i * 0.19, 1.55 + Math.abs(i) * 0.07, -0.446, 0.22)
    b.ball('#ff7b70', 0, 1.82, -0.66, 0.124)
  } else if (index === 2) {
    for (let i = -2; i <= 2; i++) b.ball(cream, i * 0.08, 1.64 + i * i * 0.02, -0.563, 0.041)
  } else {
    b.ball(cream, 0, 1.69, -0.49, 0.338, 0.22, 0.21)
    b.ball(index === 3 ? red : midnight, 0, 1.78, -0.7, index === 3 ? 0.156 : 0.097)
  }
  if ([0, 1, 4, 5, 7].includes(index)) {
    const hat = index === 4 || index === 5 ? mint : red
    b.add('ball', hat, 0, 2.39, 0.03, 0.65, 0.46, 0.62)
    if (index === 0 || index === 1 || index === 4) {
      b.add('cone', hat, 0.295, 2.69, 0.03, 0.368, 1.08, 0.39, 0, 0, -0.98)
      b.ball(cream, 0.7, 2.88, 0, 0.195)
    } else b.ball(cream, 0, 2.92, 0, 0.191)
    b.add('pole', index === 4 ? red : cream, 0, 2.332, 0, 0.698, 0.204, 0.673)
    for (let i = 0; i < 15; i++) {
      const a = (i * 2 * pi) / 15
      b.ball(index === 4 ? red : cream, 0.606 * Math.sin(a), 2.33, 0.6 * Math.cos(a), 0.113, 0.12, 0.112)
    }
  }
  if (index === 2 || index === 11 || index === 6) {
    for (const s of [-1, 1])
      b.add('ball', red, 0.32 + s * 0.16, 2.39, 0.24, 0.209, 0.14, 0.139, 0, 0, s * 0.34)
    b.ball(gold, 0.32, 2.39, 0.33, 0.12)
  }
}

function body(b: Shapes, { color, avatar }: Racer) {
  b.add('soft', midnight, 0, 0.477, 0, 1.84, 0.35, 2.53)
  b.add('soft', color, 0, 0.723, 0, 1.97, 0.64, 2.59)
  b.add('soft', gold, 0, 0.55, 0, 2.02, 0.15, 2.63)
  b.add('soft', '#512437', 0, 1, 0, 1.43, 0.31, 1.49)
  b.add('soft', color, 0, 0.97, -0.965, 1.81, 0.431, 0.89)
  b.add('soft', color, 0, 1.061, 0.82, 1.99, 0.71, 0.51)
  b.add('soft', gold, 0, 1.356, 0.87, 2.038, 0.14, 0.54)
  b.add('soft', midnight, 0, 0.79, 1.31, 1.87, 0.33, 0.14)
  b.add('soft', cream, 0, 0.842, 1.405, 0.77, 0.364, 0.081)
  b.add('star', gold, 0, 0.84, 1.47, 0.187)
  b.add('star', '#fff2a1', 0, 1.219, -1.11, 0.261, 0.261, 0.26, -half)
  b.add('ring', midnight, 0, 1.199, -0.535, 0.381, 0.381, 0.41, -0.46)
  b.ball(gold, 0, 1.196, -0.53, 0.119)
  for (const s of [-1, 1]) {
    b.add('soft', color, s * 0.89, 0.956, 0, 0.272, 0.401, 2.48)
    b.add('soft', gold, s * 0.888, 1.139, 0, 0.295, 0.132, 2.47)
    b.add('soft', gold, s * 0.815, 0.189, 0, 0.147, 0.126, 2.93)
    b.add('ring', gold, s * 0.815, 0.455, -1.4, 0.331, 0.28, 0.34, 0, half)
    b.ball(gold, s * 0.898, 1.251, 1.025, 0.179)
    b.add('pole', gold, s * 0.598, 0.87, -1.349, 0.206, 0.174, 0.206, half)
    b.glow('#ffffa4', s * 0.598, 0.87, -1.445, 0.152)
    b.add('soft', '#fc3258', s * 0.67, 0.852, 1.39, 0.363, 0.186, 0.068, 0, 0, 0, 'bright')
    b.add('soft', '#fff5ba', s * 0.67, 0.894, 1.429, 0.21, 0.045, 0.036, 0, 0, 0, 'bright')
    b.add('pole', midnight, s * 0.589, 0.434, 1.302, 0.187, 0.43, 0.187, half)
    b.add('ring', gold, s * 0.589, 0.434, 1.52, 0.168, 0.168, 0.34)
  }
  character(b, avatar, color)
}

function axle(palette: Palette, color: string) {
  const b = new Shapes(palette)
  for (const s of [-1, 1]) {
    b.add('pole', '#251d37', s * 1.021, 0, 0, 0.437, 0.426, 0.437, 0, 0, half)
    b.add('pole', '#463857', s * 1.24, 0, 0, 0.371, 0.04, 0.371, 0, 0, half)
    b.add('pole', gold, s * 1.268, 0, 0, 0.284, 0.052, 0.284, 0, 0, half)
    b.add('pole', color, s * 1.304, 0, 0, 0.201, 0.041, 0.201, 0, 0, half)
    b.add('star', cream, s * 1.334, 0, 0, 0.152, 0.152, 0.12, 0, half)
    for (let j = 0; j < 10; j++) {
      const a = (j * pi) / 5
      b.add('cube', '#3a3349', s * 1.02, Math.sin(a) * 0.43, Math.cos(a) * 0.43, 0.412, 0.052, 0.043, -a)
    }
  }
  return b.build()
}

export const sparkTints = ['#fffcda', '#53eaff', '#ff962e', '#d770ff']
export class Sleigh {
  root = new Group()
  private shell = new Group()
  private wheels: Object3D[] = []
  private turbo = new Group()
  private halo = new Group()
  private stars = new Group()
  private shadow: Mesh
  private shield: Mesh
  private wheelAngle = 0
  private lastDrift = false
  private hop = 0
  constructor(scene: Scene, palette: Palette, racer: Racer) {
    const b = new Shapes(palette)
    body(b, racer)
    b.build(this.shell)
    this.root.add(this.shell, this.turbo, this.halo, this.stars)
    for (const s of [-1, 1]) {
      const wheel = axle(palette, racer.color)
      wheel.position.set(0, 0.452, s * 0.854)
      this.wheels.push(wheel)
      this.root.add(wheel)
    }
    const flame = new Shapes(palette)
    for (const s of [-1, 1]) {
      flame.add('cone', '#ff471b', s * 0.589, 0.434, 0.84, 0.244, 1.71, 0.244, half, 0, 0, 'bright')
      flame.add('plane', '#ff8b29', s * 0.589, 0.434, 0.6, 0.99, 2.4, 1, -half, 0, 0, 'glow')
      flame.add('plane', '#ffb629', s * 0.589, 0.434, 0.28, 0.83, 0.83, 1, -0.6, 0, 0, 'glow')
      flame.add('cone', '#fff578', s * 0.589, 0.5, 0.55, 0.202, 1.05, 0.211, half - 0.09, 0, 0, 'bright')
      flame.glow('#ffb932', s * 0.589, 0.434, 0.16, 0.22)
    }
    flame.build(this.turbo)
    this.turbo.position.z = 1.52
    const stars = new Shapes(palette),
      halo = new Shapes(palette)
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3
      if (i % 2 === 0)
        stars.add(
          'star',
          '#ffe943',
          Math.sin(a) * 0.976,
          3.11,
          Math.cos(a) * 0.976,
          0.35,
          0.35,
          0.33,
          0,
          a,
          0,
          'bright',
        )
      halo.add(
        'star',
        candy[i],
        Math.sin(a) * 1.64,
        1,
        Math.cos(a) * 1.64,
        0.262,
        0.262,
        0.26,
        0,
        a,
        0,
        'bright',
      )
    }
    halo.add('hoop', '#ffdf65', 0, 1, 0, 1.831, 1.831, 0.84, half, 0, 0, 'bright')
    this.shield = new Mesh(
      palette.geometry.ball,
      new MeshBasicMaterial({ color: '#ffe878', opacity: 0.19, transparent: true, depthWrite: false }),
    )
    this.shield.scale.set(1.65, 1.8, 1.84)
    this.shield.position.y = 1.43
    this.halo.add(this.shield)
    stars.build(this.stars)
    halo.build(this.halo)
    this.shadow = new Mesh(palette.geometry.plane, palette.finish.shadow)
    this.shadow.rotation.x = -half
    this.shadow.scale.set(4.55, 5.25, 1)
    this.shadow.position.y = 0.056
    this.root.add(this.shadow)
    scene.add(this.root)
  }
  update(track: TrackId, d: Driver, now: number, dt: number) {
    const p = sampleTrack(track, d.travel, d.lane)
    const spin = Math.max(0, d.spinUntil - now) / 1080
    const rescue = Math.max(0, d.rescueUntil - now) / rescueTime
    const drift = !!d.drift || Math.abs(d.slip) > 0.095
    if (!this.lastDrift && drift) this.hop = 1
    this.hop = Math.max(0, this.hop - dt * 3.8)
    this.lastDrift = drift
    const hop = Math.sin(pi * this.hop) * 0.31
    const impact = Math.max(0, d.wallUntil - now) / 260
    this.root.position.set(d.x, d.y + hop + Math.sin(pi * spin) * 0.6, d.z)
    const yaw = d.yaw + spin * pi * 4
    const c = Math.cos(yaw - p.angle),
      s = Math.sin(yaw - p.angle)
    const pitch = p.slope * c + p.bank * s
    const roll = p.bank * c - p.slope * s
    this.root.rotation.set(pitch - Math.sin(pi * rescue) * 0.45, -yaw, roll, 'YXZ')
    this.shell.rotation.z =
      -d.steer * 0.098 - d.slip * 0.36 + spin * 0.27 + Math.sign(d.lane) * impact * 0.16
    this.shell.position.y =
      d.stallUntil > now ? 0.046 * Math.sin(now * 0.08) : 0.018 * Math.sin(now * 0.024)
    this.wheelAngle -= (d.speed * dt) / 0.453
    for (const wheel of this.wheels) wheel.rotation.x = this.wheelAngle
    this.shadow.position.y = 0.061 - hop
    this.shadow.visible = !rescue && !spin
    this.turbo.visible = d.boostUntil > now && !rescue && !spin
    this.turbo.scale.z = 0.89 + Math.sin(now * 0.064) * 0.22
    this.halo.visible = d.shieldUntil > now || !!rescue
    this.halo.rotation.y = now * 0.006
    this.halo.position.y = 0.125 * Math.sin(now * 0.014)
    this.stars.visible = spin > 0
    this.stars.rotation.y = now * 0.011
    return driftLevel(d.drift)
  }
}

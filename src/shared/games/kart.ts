import { clamp } from '../catalog'

export const trackIds = [
  'evergreen',
  'candycane',
  'gingerbread',
  'frostbite',
  'workshop',
  'reindeer',
  'chimney',
  'starlight',
] as const
export type TrackId = (typeof trackIds)[number]
export const cups = ['Candy Cane Cup', 'North Star Cup'] as const
export type Cup = 0 | 1
export function cupTracks(cup: Cup) {
  return trackIds.slice(cup * 4, cup * 4 + 4)
}
export type Settings = {
  mode: 'cup' | 'single'
  cup: Cup
  track: TrackId
  laps: 2 | 3
  bots: boolean
}

type Knot = readonly [x: number, z: number, height: number]
type Course = {
  name: string
  hint: string
  halfWidth: number
  edge: 'snow' | 'rail' | 'void'
  knots: Knot[]
}

// Control points are in metres. Every circuit starts on a straight facing north.
export const tracks: Record<TrackId, Course> = {
  evergreen: {
    name: 'Evergreen Meadow',
    hint: 'Wide turns through the pines',
    halfWidth: 10,
    edge: 'snow',
    knots: [
      [0, 0, 0],
      [0, -78, 2],
      [47, -134, 6],
      [134, -144, 8],
      [224, -105, 4],
      [253, -34, 1],
      [211, 24, 3],
      [180, 103, 7],
      [107, 139, 6],
      [32, 112, 2],
      [0, 65, 0],
    ],
  },
  candycane: {
    name: 'Candy Cane Circuit',
    hint: 'Drift the peppermint bends',
    halfWidth: 9,
    edge: 'snow',
    knots: [
      [0, 0, 0],
      [0, -74, 1],
      [35, -126, 4],
      [103, -123, 7],
      [122, -80, 8],
      [92, -25, 5],
      [124, 6, 2],
      [188, -33, 4],
      [231, -27, 6],
      [248, 30, 4],
      [200, 101, 1],
      [124, 125, 3],
      [45, 117, 2],
      [0, 66, 0],
    ],
  },
  gingerbread: {
    name: 'Gingerbread Village',
    hint: 'Weave through cookie cottages',
    halfWidth: 8.7,
    edge: 'snow',
    knots: [
      [0, 0, 0],
      [0, -65, 1],
      [52, -101, 3],
      [74, -159, 4],
      [141, -168, 6],
      [180, -120, 5],
      [148, -65, 2],
      [166, -23, 2],
      [220, 12, 5],
      [213, 77, 7],
      [146, 109, 6],
      [88, 81, 4],
      [34, 95, 2],
      [0, 57, 0],
    ],
  },
  frostbite: {
    name: 'Frostbite Ice Lake',
    hint: 'Extra slide on glittering ice',
    halfWidth: 10.4,
    edge: 'snow',
    knots: [
      [0, 0, 0],
      [0, -70, 0],
      [45, -130, 0],
      [115, -113, 0],
      [190, -145, 0],
      [247, -96, 0],
      [207, -31, 0],
      [234, 39, 0],
      [194, 104, 0],
      [130, 88, 0],
      [74, 124, 0],
      [8, 106, 0],
      [0, 56, 0],
    ],
  },
  workshop: {
    name: 'Toy Workshop Express',
    hint: 'Catch the conveyor boosts',
    halfWidth: 8.2,
    edge: 'rail',
    knots: [
      [0, 0, 0],
      [0, -72, 0],
      [40, -109, 1],
      [100, -110, 5],
      [132, -63, 7],
      [206, -55, 7],
      [223, 18, 4],
      [170, 46, 1],
      [120, 26, 0],
      [87, 61, 2],
      [132, 112, 4],
      [95, 154, 4],
      [17, 135, 1],
      [0, 64, 0],
    ],
  },
  reindeer: {
    name: 'Reindeer Ridge',
    hint: 'Climb the lantern switchbacks',
    halfWidth: 8.4,
    edge: 'rail',
    knots: [
      [0, 0, 2],
      [0, -65, 6],
      [44, -123, 14],
      [127, -123, 24],
      [183, -163, 29],
      [241, -134, 31],
      [220, -72, 27],
      [106, -55, 19],
      [79, -17, 16],
      [112, 13, 11],
      [198, 7, 8],
      [222, 56, 5],
      [173, 100, 1],
      [52, 97, 0],
      [0, 60, 0],
    ],
  },
  chimney: {
    name: 'Chimney Top Sprint',
    hint: 'Fly over moonlit rooftops',
    halfWidth: 8.3,
    edge: 'rail',
    knots: [
      [0, 0, 5],
      [0, -69, 6],
      [-38, -117, 11],
      [2, -171, 15],
      [71, -150, 11],
      [110, -90, 6],
      [176, -99, 3],
      [200, -44, 8],
      [161, 8, 10],
      [197, 72, 6],
      [148, 117, 4],
      [92, 86, 8],
      [38, 111, 10],
      [0, 68, 6],
    ],
  },
  starlight: {
    name: 'Starlight Sleighway',
    hint: 'Ride the aurora · no rails!',
    halfWidth: 8.6,
    edge: 'void',
    knots: [
      [0, 0, 0],
      [0, -71, 5],
      [51, -122, 16],
      [108, -97, 21],
      [165, -151, 18],
      [228, -132, 11],
      [235, -58, 6],
      [158, -4, 2],
      [181, 50, -4],
      [215, 104, -2],
      [165, 149, 7],
      [102, 116, 13],
      [72, 64, 10],
      [29, 73, 6],
      [0, 48, 2],
    ],
  },
}

export const wrap = (progress: number) => progress - Math.floor(progress)
export const angleDelta = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const mix = (a: Knot, b: Knot, t: number): Knot => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
]

export function catmullRom(points: readonly Knot[], t: number): Knot {
  const u = wrap(t) * points.length,
    i = Math.floor(u),
    v = u - i
  const at = (offset: number) => points[(i + offset + points.length) % points.length]
  const a = at(-1),
    b = at(0),
    c = at(1),
    d = at(2)
  const axis = (k: number) =>
    b[k] +
    0.5 *
      v *
      (c[k] - a[k] + v * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + v * (3 * (b[k] - c[k]) + d[k] - a[k])))
  return [axis(0), axis(1), axis(2)]
}

export type TrackPoint = {
  x: number
  y: number
  z: number
  angle: number
  slope: number
  bank: number
  bend: number
}
const resolution = 1024
function bake(track: TrackId) {
  const knots = tracks[track].knots
  const raw = Array.from({ length: resolution + 1 }, (_, i) => catmullRom(knots, i / resolution))
  const distances = [0]
  for (let i = 1; i <= resolution; i++) {
    const [x, z, y] = raw[i],
      prev = raw[i - 1]
    distances.push(distances[i - 1] + Math.hypot(x - prev[0], z - prev[1], y - prev[2]))
  }
  const length = distances[resolution]
  // Re-sample at equal arc lengths so the same throttle moves the same distance
  // on a tight corner and on a long straight. Both Worker and renderer use this LUT.
  let j = 1
  const path = Array.from({ length: resolution }, (_, i) => {
    const d = (i * length) / resolution
    while (distances[j] < d) j++
    return mix(raw[j - 1], raw[j], (d - distances[j - 1]) / (distances[j] - distances[j - 1]))
  })
  const at = (i: number) => path[(i + resolution) % resolution]
  const heading = (i: number) => Math.atan2(at(i + 2)[0] - at(i - 2)[0], at(i - 2)[1] - at(i + 2)[1])
  const samples = path.map(([x, z, y], i) => {
    const bend = clamp((angleDelta(heading(i + 5) - heading(i - 5)) * resolution * 3.6) / length, -1, 1)
    return {
      x,
      y,
      z,
      angle: heading(i),
      slope: Math.atan(((at(i + 2)[2] - at(i - 2)[2]) * resolution) / (4 * length)),
      bank: -bend * (track === 'frostbite' ? 0.015 : 0.093),
      bend,
    }
  })
  return { length, samples }
}
const cache = new Map<TrackId, ReturnType<typeof bake>>()
export function course(track: TrackId) {
  if (!cache.has(track)) cache.set(track, bake(track))
  return cache.get(track)!
}
export function sampleTrack(track: TrackId, travel: number, lane = 0): TrackPoint {
  const { samples } = course(track)
  const u = wrap(travel) * resolution,
    i = Math.floor(u),
    t = u - i
  const a = samples[i % resolution],
    b = samples[(i + 1) % resolution]
  const angle = a.angle + angleDelta(b.angle - a.angle) * t,
    bank = lerp(a.bank, b.bank, t)
  return {
    x: lerp(a.x, b.x, t) + Math.cos(angle) * lane,
    y: lerp(a.y, b.y, t) + bank * lane,
    z: lerp(a.z, b.z, t) + Math.sin(angle) * lane,
    angle,
    bank,
    slope: lerp(a.slope, b.slope, t),
    bend: lerp(a.bend, b.bend, t),
  }
}

export const colors = ['#ff435e', '#19c9ff', '#ffb426', '#18d795', '#bb7bff', '#ff77bf']
export const cupPoints = [15, 12, 10, 8, 6, 4]
export const items = ['snowball', 'cane', 'cocoa', 'star', 'fruitcake'] as const
export type Item = (typeof items)[number]
export const itemNames: Record<Item, string> = {
  snowball: 'Snowball',
  cane: 'Homing Candy Cane',
  cocoa: 'Hot Cocoa Turbo',
  star: 'North Star Shield',
  fruitcake: '1987 Fruitcake',
}
export type Racer = { id: string; name: string; avatar: number; color: string; bot: boolean }
export type Result = Racer & { points: number; gained: number; place: number; races: number }
export type Driver = {
  travel: number
  lane: number
  speed: number
  drift: number
  steer: number
  boostUntil: number
  spinUntil: number
  shieldUntil: number
  rescueUntil: number
  finishedAt: number
  item: Item | null
  readyAt: number
}
export type Controls = { steer: number; drift: boolean; brake: boolean; assist: boolean }
export type Projectile = {
  kind: 'snowball' | 'cane' | 'fruitcake'
  owner: string
  target?: string
  travel: number
  lane: number
  expires: number
}
export const projectileSpeed = (kind: Projectile['kind'], track: TrackId) =>
  kind === 'fruitcake' ? 0 : cruise(track) * (kind === 'cane' ? 2.24 : 2)
// Each tuple uses the immutable grid order. Reconstruct XYZ on the shared spline.
export type WireDriver = [
  travel: number,
  lane: number,
  speed: number,
  drift: number,
  steer: number,
  boostUntil: number,
  spinUntil: number,
  shieldUntil: number,
  rescueUntil: number,
  finishedAt: number,
  item: Item | null,
  readyAt: number,
]
export type KartFrame = {
  type: 'kartFrame'
  turn: number
  now: number
  endsAt: number | null
  poses: WireDriver[]
  shots: Projectile[]
}
export type KartItem = {
  type: 'kartItem'
  turn: number
  actor: string
  item: Item
  hit?: string
  blocked?: boolean
}
export type KartView = Settings & {
  id: 'kart'
  assists: string[]
  grid: Racer[]
  standings: Result[]
  frame: KartFrame
}
export const roundTo = (n: number, scale = 100) => Math.round(n * scale) / scale

export function packDriver(d: Driver): WireDriver {
  return [
    roundTo(d.travel, 1e7),
    roundTo(d.lane),
    roundTo(d.speed),
    roundTo(d.drift),
    roundTo(d.steer),
    d.boostUntil,
    d.spinUntil,
    d.shieldUntil,
    d.rescueUntil,
    d.finishedAt,
    d.item,
    d.readyAt,
  ]
}
export function unpackDriver(pose: WireDriver): Driver {
  const [
    travel,
    lane,
    speed,
    drift,
    steer,
    boostUntil,
    spinUntil,
    shieldUntil,
    rescueUntil,
    finishedAt,
    item,
    readyAt,
  ] = pose
  return {
    travel,
    lane,
    speed,
    drift,
    steer,
    boostUntil,
    spinUntil,
    shieldUntil,
    rescueUntil,
    finishedAt,
    item,
    readyAt,
  }
}
export function gridDriver(track: TrackId, position: number): Driver {
  return {
    travel: -(3.5 + Math.floor(position / 2) * 4.3) / course(track).length,
    lane: position % 2 ? 2.05 : -2.05,
    speed: 0,
    drift: 0,
    steer: 0,
    boostUntil: 0,
    spinUntil: 0,
    shieldUntil: 0,
    rescueUntil: 0,
    finishedAt: 0,
    item: null,
    readyAt: 0,
  }
}
export const raceOrder = (a: Driver, b: Driver) =>
  (a.finishedAt || Infinity) - (b.finishedAt || Infinity) || b.travel - a.travel
export const lapOf = (travel: number, laps: number) => clamp(Math.floor(travel) + 1, 1, laps)
export const giftRows = [0.055, 0.281, 0.53, 0.79]
export const giftLanes = [-0.6, 0, 0.6]
const commonPads = [
  { at: 0.14, lane: 0.3 },
  { at: 0.37, lane: -0.42 },
  { at: 0.633, lane: 0.4 },
  { at: 0.915, lane: 0 },
]
const expressPads = [
  ...commonPads,
  { at: 0.215, lane: 0 },
  { at: 0.46, lane: 0.32 },
  { at: 0.72, lane: -0.33 },
]
export function pads(track: TrackId) {
  return track === 'workshop' || track === 'candycane' ? expressPads : commonPads
}
export const padHalfWidth = 2.45
export function crossed(before: number, after: number, at: number) {
  return Math.floor(before - at) < Math.floor(after - at)
}
export function gotGift(track: TrackId, before: number, d: Driver) {
  return (
    giftRows.some((at) => crossed(before, d.travel, at)) &&
    giftLanes.some((lane) => Math.abs(d.lane - lane * tracks[track].halfWidth) < 2.35)
  )
}
export function gotPad(track: TrackId, before: number, d: Driver) {
  return pads(track).some(
    (p) =>
      crossed(before, d.travel, p.at) &&
      Math.abs(d.lane - p.lane * tracks[track].halfWidth) < padHalfWidth + 0.55,
  )
}
export const driftRate = (steer: number) => clamp(Math.abs(steer) / 0.35, 0.12, 1)
export const driftLevel = (drift: number) =>
  Math.abs(drift) >= 2.2 ? 3 : Math.abs(drift) >= 1.4 ? 2 : Math.abs(drift) >= 0.7 ? 1 : 0
export const turboTime = (drift: number) => [0, 740, 1260, 1930][driftLevel(drift)]
export const steerCurve = (axis: number) =>
  Math.abs(axis) <= 0.08 ? 0 : Math.sign(axis) * Math.min(1, Math.abs(axis)) ** 1.35
export const cruise = (track: TrackId) => course(track).length / 33.6
export const rescueTime = 1200

// The player steers relative to the road tangent. Momentum carries a slide out
// of a bend, with extra slip on ice. Assist counters it before reaching the edge.
export function drive(
  d: Driver,
  input: Controls,
  settings: Settings,
  now: number,
  dt: number,
  pace = 1,
) {
  if (d.finishedAt) return
  const { track, laps } = settings,
    { halfWidth: w, edge } = tracks[track]
  if (d.rescueUntil > now) {
    d.lane *= Math.exp(-dt * 4)
    d.speed = d.drift = d.steer = 0
    return
  }
  const ice = track === 'frostbite',
    spin = d.spinUntil > now
  const bend = sampleTrack(track, d.travel).bend
  const target = spin ? 0 : clamp(input.steer, -1, 1)
  d.steer = lerp(d.steer, target, 1 - Math.exp(-dt * (ice ? 4.8 : 10)))
  const oldDrift = d.drift
  if (input.drift && !spin && d.speed > 5 && (oldDrift || Math.abs(d.steer) > 0.14))
    d.drift =
      Math.sign(oldDrift || d.steer) *
      Math.min(9, Math.abs(oldDrift) + (d.boostUntil > now ? 0 : dt * driftRate(d.steer)))
  else {
    if (!spin && oldDrift && turboTime(oldDrift))
      d.boostUntil = Math.max(d.boostUntil, now + turboTime(oldDrift))
    d.drift = 0
  }
  const snow = edge === 'snow' && Math.abs(d.lane) > w
  const boosted = d.boostUntil > now || d.shieldUntil > now
  // On the outside of a bend the runners scrub sideways. Steering into
  // the bend preserves momentum. Assist softens the slide at a small speed cost.
  const inside = (d.lane * Math.sign(bend)) / w
  const outside = clamp(0.3 - inside, 0, 1) * Math.abs(bend)
  const scrub = 1 - outside * (input.assist ? 0.12 : 0.67)
  const speed =
    cruise(track) *
    pace *
    (input.assist ? 0.94 : 1) *
    scrub *
    (snow ? 0.51 : 1) *
    (spin
      ? 0.17
      : input.brake
        ? 0.22
        : d.boostUntil > now
          ? 1.48
          : d.shieldUntil > now
            ? 1.21
            : d.drift
              ? 0.95
              : 1)
  d.speed = lerp(d.speed, speed, 1 - Math.exp(-dt * (spin || input.brake || boosted ? 5.4 : 1.62)))
  const ratio = d.speed / cruise(track)
  const push = bend * ratio * (ice ? 6.3 : 4.25)
  const recenter = Math.sign(d.lane) * Math.max(0, Math.abs(d.lane) - 1.76)
  let slide = d.steer * (d.drift ? 8.8 : 10.6) - push - recenter * (ice ? 0.31 : 0.53) - d.lane * 0.06
  if (d.drift) slide += Math.sign(d.drift) * (ice ? 2.5 : 1.45)
  if (input.assist) {
    const edgePull = clamp((Math.abs(d.lane) / w - 0.48) * 2.6, 0, 1)
    slide = lerp(slide, -d.lane * 1.8, edgePull) + push * 0.55 * (1 - edgePull)
  }
  d.lane += slide * Math.min(ratio * 1.6, 1.12) * dt
  if (edge === 'void' && !input.assist && Math.abs(d.lane) > w + 0.4) {
    d.rescueUntil = now + rescueTime
    d.speed = d.drift = d.steer = 0
    return
  }
  const limit = input.assist ? w - 0.85 : edge === 'rail' ? w - 0.9 : w + 3.6
  if (Math.abs(d.lane) > limit) {
    d.lane = clamp(d.lane, -limit, limit)
    if (edge === 'rail' && !input.assist) d.speed *= Math.exp(-dt * 1.4)
  }
  const previous = d.travel
  const corner = clamp((d.lane * bend) / 43, -0.13, 0.13)
  d.travel += (dt * d.speed * (1 + corner - Math.abs(d.steer) * 0.045)) / course(track).length
  if (gotPad(track, previous, d)) d.boostUntil = Math.max(d.boostUntil, now + 1060)
  if (d.travel >= laps) {
    d.travel = laps
    d.finishedAt = now
  }
}

// Soft bumper contact along the road normal. Both human and bot pilots
// resolve their own half of a bump. Never push an assisted kart over the edge.
export function avoidTraffic(d: Driver, index: number, pack: Driver[], track: TrackId, dt: number) {
  const length = course(track).length
  const { halfWidth, edge } = tracks[track]
  const limit = edge === 'snow' ? halfWidth + 3.6 : halfWidth - 0.85
  for (const [i, other] of pack.entries()) {
    if (i === index || other.finishedAt) continue
    const gap = Math.abs(wrap(other.travel - d.travel + 0.5) - 0.5) * length
    if (gap > 4) continue
    const lateral = d.lane - other.lane
    if (Math.abs(lateral) > 3.35) continue
    const direction = Math.sign(lateral) || (i > index ? -1 : 1)
    const push = direction * (3.35 - Math.abs(lateral)) * clamp(4 - gap, 0, 1) * Math.min(0.5, dt * 7)
    d.lane = clamp(d.lane + push, -limit, limit)
  }
}

export function poseFor(track: TrackId, laps: number, d: Driver) {
  const { x, y, z, angle } = sampleTrack(track, d.travel, d.lane)
  const lap = lapOf(d.travel, laps)
  return {
    type: 'kartPose' as const,
    x: roundTo(x),
    y: roundTo(y),
    z: roundTo(z),
    angle: roundTo(angle + d.steer * 0.28, 1000),
    speed: roundTo(d.speed),
    drift: roundTo(d.drift),
    lap,
    progress: roundTo(d.travel - lap + 1, 1e7),
    finishedAt: d.finishedAt || null,
    rescue: d.rescueUntil > 0 && d.speed === 0,
  }
}

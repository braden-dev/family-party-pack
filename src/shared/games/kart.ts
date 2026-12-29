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
  // Equal arc lengths let the Worker, road mesh and checkpoint gates share one LUT.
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
  // Bound short runs of segments for exact nearest-point queries. Include both
  // endpoints, especially the segment that closes the circuit at the start line.
  const blocks = []
  for (let start = 0; start < resolution; start += 32) {
    const end = start + 32
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity
    for (let i = start; i <= end; i++) {
      const p = samples[i % resolution]
      x0 = Math.min(x0, p.x)
      x1 = Math.max(x1, p.x)
      z0 = Math.min(z0, p.z)
      z1 = Math.max(z1, p.z)
    }
    blocks.push({ start, end, x0, x1, z0, z1 })
  }
  return { length, samples, blocks }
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

export type Surface = 'road' | 'offroad' | 'wall' | 'void'
// Metres of usable powder beyond the painted edge, up to the outer snowbank.
export const snowWidth = 14
export function edgeLimit(track: TrackId) {
  const { edge, halfWidth } = tracks[track]
  return halfWidth + (edge === 'snow' ? snowWidth : edge === 'void' ? 0.55 : -0.35)
}
export function isWrongWay(speed: number, yaw: number, tangent: number) {
  return Math.abs(speed) > 0.8 && Math.sign(speed) * Math.cos(yaw - tangent) < -0.35
}
export function projectTrack(track: TrackId, x: number, z: number, near = 0) {
  const { samples, blocks } = course(track)
  const seed = samples[Math.floor(wrap(near) * resolution) % resolution]
  let best = (seed.x - x) ** 2 + (seed.z - z) ** 2
  let u = Math.floor(wrap(near) * resolution)
  for (const block of blocks) {
    const dx = Math.max(block.x0 - x, x - block.x1, 0)
    const dz = Math.max(block.z0 - z, z - block.z1, 0)
    if (dx * dx + dz * dz > best) continue
    for (let i = block.start; i < block.end; i++) {
      const a = samples[i],
        b = samples[(i + 1) % resolution]
      const vx = b.x - a.x,
        vz = b.z - a.z
      const rx = x - a.x,
        rz = z - a.z
      const t = clamp((rx * vx + rz * vz) / (vx * vx + vz * vz), 0, 1)
      const distance = (rx - vx * t) ** 2 + (rz - vz * t) ** 2
      if (distance < best) {
        u = i + t
        best = distance
      }
    }
  }
  const progress = wrap(u / resolution)
  const center = sampleTrack(track, progress)
  const side = (x - center.x) * Math.cos(center.angle) + (z - center.z) * Math.sin(center.angle)
  const lane = Math.sign(side) * Math.sqrt(best)
  const { halfWidth, edge } = tracks[track]
  const outside = Math.abs(lane) - halfWidth
  const surface: Surface =
    edge === 'snow'
      ? outside > 0
        ? 'offroad'
        : 'road'
      : Math.abs(lane) <= edgeLimit(track)
        ? 'road'
        : edge === 'rail'
          ? 'wall'
          : 'void'
  const y = center.y + center.bank * lane - (surface === 'offroad' ? outside * 0.029 : 0)
  return { progress, lane, center, y, surface }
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
  x: number
  y: number
  z: number
  yaw: number
  slip: number
  reboundX: number
  reboundZ: number
  surface: Surface
  wrongWay: boolean
  wallUntil: number
  stallUntil: number
  checkpoint: number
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
export type Controls = {
  steer: number
  gas: boolean
  manualGas?: boolean
  drift: boolean
  brake: boolean
  assist: boolean
}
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
// Each tuple uses the immutable grid order. Keep the original timing and
// standings fields in place, then carry the actual pose for remote cameras.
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
  x: number,
  y: number,
  z: number,
  yaw: number,
  slip: number,
  checkpoint: number,
  surface: Surface,
  wallUntil: number,
  stallUntil: number,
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
    roundTo(d.x, 1000),
    roundTo(d.y, 1000),
    roundTo(d.z, 1000),
    roundTo(d.yaw, 10000),
    roundTo(d.slip, 1000),
    d.checkpoint,
    d.surface,
    d.wallUntil,
    d.stallUntil,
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
    x,
    y,
    z,
    yaw,
    slip,
    checkpoint,
    surface,
    wallUntil,
    stallUntil,
  ] = pose
  return {
    x,
    y,
    z,
    yaw,
    slip,
    checkpoint,
    surface,
    wallUntil,
    stallUntil,
    reboundX: 0,
    reboundZ: 0,
    wrongWay: false,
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
  const travel = -(3.5 + Math.floor(position / 2) * 4.3) / course(track).length
  const lane = position % 2 ? 2.05 : -2.05
  const { x, y, z } = sampleTrack(track, travel, lane)
  return {
    x,
    y,
    z,
    yaw: 0,
    slip: 0,
    reboundX: 0,
    reboundZ: 0,
    surface: 'road',
    wallUntil: 0,
    stallUntil: 0,
    wrongWay: false,
    checkpoint: 0,
    travel,
    lane,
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
export const driftRate = (steer: number) => clamp((Math.abs(steer) - 0.045) / 0.235, 0, 1)
export const driftLevel = (drift: number) =>
  Math.abs(drift) >= 2.2 ? 3 : Math.abs(drift) >= 1.4 ? 2 : Math.abs(drift) >= 0.7 ? 1 : 0
export const turboTime = (drift: number) => [0, 740, 1260, 1930][driftLevel(drift)]
export const steerCurve = (axis: number) =>
  Math.abs(axis) <= 0.08 ? 0 : Math.sign(axis) * Math.min(1, Math.abs(axis)) ** 1.35
export const cruise = (track: TrackId) => course(track).length / 33.6
export const rescueTime = 1200
export const rocketTime = 1450
export const gatesPerLap = 8

// Travel is signed and unwrapped around the previous observation. A backwards
// crossing subtracts distance. Only successive forward gates earn a new lap.
export const unwrapTravel = (before: number, progress: number) =>
  progress + Math.round(before - progress)
export const driverLap = (d: Driver, laps: number) => lapOf(d.checkpoint / gatesPerLap, laps)
export function advance(d: Driver, travel: number, laps: number, now: number) {
  const next = (d.checkpoint + 1) / gatesPerLap
  if (d.travel < next && travel >= next) d.checkpoint++
  d.travel = travel
  if (d.checkpoint === laps * gatesPerLap) {
    d.travel = laps
    d.finishedAt = now
  }
}

export function launch(d: Driver, track: TrackId, now: number, heldMs: number) {
  if (heldMs > 2000) d.stallUntil = now + 720
  else if (heldMs > 0) {
    d.boostUntil = now + rocketTime
    d.speed = cruise(track) * 0.96
  }
}

// Radians per second at full lock. Reverse turns around the rear axle.
export function turnRate(speed: number, drift: boolean) {
  return clamp(speed / (drift ? 10.6 : 15.5), -2.55, 2.55)
}

function smartSteer(d: Driver, track: TrackId, steer: number, speed: number, rate: number) {
  if (!rate) return 0
  const lead = 10 + Math.abs(d.speed) * 0.25
  const aim = sampleTrack(
    track,
    d.travel + lead / course(track).length,
    steer * tracks[track].halfWidth * 0.42,
  )
  const dx = aim.x - d.x,
    dz = aim.z - d.z
  const error = angleDelta(Math.atan2(dx, -dz) - d.yaw + d.slip)
  const curvature =
    (2 * Math.sin(clamp(error, -Math.PI / 2, Math.PI / 2))) / Math.max(3, Math.hypot(dx, dz))
  return clamp((curvature * speed) / rate, -1, 1)
}

// Fall clear of the outer lip, then lift above the deck before crossing it.
function rescue(d: Driver, track: TrackId, now: number) {
  const t = clamp(1 - (d.rescueUntil - now) / rescueTime, 0, 1)
  const fall = Math.min(1, t / 0.42)
  const lift = clamp((t - 0.42) / 0.26, 0, 1)
  const land = clamp((t - 0.68) / 0.32, 0, 1)
  const smooth = land * land * (3 - 2 * land)
  d.lane = Math.sign(d.lane) * (tracks[track].halfWidth + 0.6 + fall * 2.3) * (1 - smooth)
  const p = sampleTrack(track, d.travel, d.lane)
  d.x = p.x
  d.z = p.z
  d.y = p.y - 8 * fall * fall + 10.5 * lift - 2.5 * smooth
  if (lift > 0) d.yaw = angleDelta(d.yaw + angleDelta(p.angle - d.yaw) * lift)
  if (t >= 1) {
    d.rescueUntil = 0
    d.surface = 'road'
  }
}

export function drive(
  d: Driver,
  input: Controls,
  settings: Settings,
  now: number,
  dt: number,
  pace = 1,
) {
  if (d.finishedAt || d.stallUntil > now) return
  const { track, laps } = settings
  if (d.rescueUntil) {
    rescue(d, track, now)
    return
  }
  const { halfWidth: w, edge } = tracks[track]
  const ice = track === 'frostbite'
  const spin = d.spinUntil > now
  const stick = clamp(input.steer, -1, 1)
  const sliding = input.drift && !spin && !input.brake && d.speed > 5
  const assist = input.assist && d.speed >= 0 && !input.brake
  const throttle = !input.brake && (!input.manualGas || input.gas)
  // Keep steering responsive against a snowbank, even at a crawl.
  const pullingOut = d.surface === 'offroad' && throttle
  const turningSpeed = pullingOut ? Math.max(d.speed, 12) : d.speed
  const rate = turnRate(turningSpeed, sliding || assist)
  const target = spin ? 0 : assist ? smartSteer(d, track, stick, turningSpeed, rate) : stick
  d.steer = target ? lerp(d.steer, target, 1 - Math.exp(-dt * (ice ? 10 : 16))) : 0
  const turning = sliding && Math.abs(stick) > 0.045 && Math.abs(d.steer) > 0.045
  if (!sliding) {
    if (!spin && !input.brake && !input.drift && turboTime(d.drift))
      d.boostUntil = Math.max(d.boostUntil, now + turboTime(d.drift))
    d.drift = 0
  } else if (turning && d.boostUntil <= now && d.shieldUntil <= now) {
    d.drift = Math.sign(d.steer) * Math.min(9, Math.abs(d.drift) + dt * driftRate(d.steer))
  }

  const boosted = d.boostUntil > now || d.shieldUntil > now
  const gas = throttle || boosted
  const top = cruise(track) * pace * (input.assist ? 0.92 : 1)
  const snow = d.surface === 'offroad' && !boosted
  const maximum = top * (snow ? 0.45 : d.boostUntil > now ? 1.48 : d.shieldUntil > now ? 1.21 : 1)
  const desired = spin ? 0 : input.brake ? -top * 0.34 : gas ? maximum : 0
  const braking = input.brake && d.speed > 0
  const accel =
    spin || braking || (snow && d.speed > maximum)
      ? 2.25
      : !gas && !input.brake
        ? 0.49
        : boosted
          ? 2.85
          : d.speed < 0 && gas
            ? 1.65
            : 0.96
  const change = top * accel * dt
  d.speed += clamp(desired - d.speed, -change, change)

  // The chassis rotates from the wheel input alone. During a slide the tyres
  // keep travelling at a slip angle to that heading, even as the driver unwinds.
  if (d.steer && rate) d.yaw = angleDelta(d.yaw + d.steer * rate * dt)
  const slip = turning
    ? Math.sign(d.steer) * (0.125 + Math.abs(d.steer) * 0.235)
    : ice
      ? d.steer * 0.075
      : 0
  d.slip = lerp(d.slip, slip, 1 - Math.exp(-dt * (ice ? 5.2 : 9)))
  const direction = d.yaw - d.slip
  const vx = Math.sin(direction) * d.speed + d.reboundX
  const vz = -Math.cos(direction) * d.speed + d.reboundZ
  if (!d.speed && Math.abs(vx) + Math.abs(vz) < 0.001) {
    d.wrongWay = false
    d.reboundX = d.reboundZ = 0
    return
  }
  d.x += vx * dt
  d.z += vz * dt
  d.reboundX *= Math.exp(-dt * 7)
  d.reboundZ *= Math.exp(-dt * 7)
  const p = projectTrack(track, d.x, d.z, d.travel)
  const before = d.travel
  const travel = unwrapTravel(before, p.progress)
  const side = Math.sign(p.lane)
  const limit = input.assist && edge !== 'snow' ? w - 0.85 : edgeLimit(track)
  d.lane = p.lane
  d.y = p.y
  d.surface = p.surface
  if (input.assist && edge !== 'snow' && Math.abs(p.lane) > limit) {
    // Last-resort guard for a child who toggles Assist at the edge mid-turn.
    d.lane = side * limit
    d.yaw = p.center.angle - side * 0.24
    d.slip = 0
    d.surface = 'road'
  } else if (p.surface === 'void') {
    d.rescueUntil = now + rescueTime
    d.speed = d.drift = d.steer = d.slip = d.reboundX = d.reboundZ = 0
    d.boostUntil = 0
    d.wrongWay = false
    rescue(d, track, now)
    return
  } else if (Math.abs(p.lane) > limit) {
    // Reflect the outward velocity, never rotate the nose to follow a barrier.
    const nx = Math.cos(p.center.angle) * side,
      nz = Math.sin(p.center.angle) * side
    const impact = Math.max(0, vx * nx + vz * nz)
    const wall = edge === 'rail'
    d.lane = side * (limit - 0.025)
    if (impact > 0) {
      if (wall && impact > 1.5) d.wallUntil = now + 260
      d.speed *= wall ? 0.43 : 0.25
      d.reboundX = -nx * impact * (wall ? 1.08 : 0.64)
      d.reboundZ = -nz * impact * (wall ? 1.08 : 0.64)
      d.drift = 0
    }
  }
  if (d.lane !== p.lane) {
    const corrected = sampleTrack(track, travel, d.lane)
    d.x = corrected.x
    d.z = corrected.z
    d.y = corrected.y - Math.max(0, Math.abs(d.lane) - w) * 0.029
  }
  d.wrongWay = !input.brake && isWrongWay(d.speed, d.yaw, p.center.angle)
  advance(d, travel, laps, now)
  if (gotPad(track, before, d)) d.boostUntil = Math.max(d.boostUntil, now + 1060)
}

// Soft contact in world space. The idle grid stays put even when a rival passes.
export function avoidTraffic(d: Driver, index: number, pack: Driver[], track: TrackId, dt: number) {
  if (Math.abs(d.speed) < 0.5 || d.finishedAt || d.rescueUntil) return
  const { halfWidth, edge } = tracks[track]
  for (const [i, other] of pack.entries()) {
    if (i === index || other.finishedAt || other.rescueUntil) continue
    const dx = d.x - other.x,
      dz = d.z - other.z
    if (dx * dx + dz * dz > 28) continue
    const { angle, bank } = sampleTrack(track, d.travel)
    const nx = Math.cos(angle),
      nz = Math.sin(angle)
    const gap = Math.abs(dx * nz - dz * nx)
    const lateral = dx * nx + dz * nz
    if (gap > 4 || Math.abs(lateral) > 3.35) continue
    const direction = Math.sign(lateral) || (i > index ? -1 : 1)
    let push = direction * (3.35 - Math.abs(lateral)) * clamp(4 - gap, 0, 1) * Math.min(0.5, dt * 7)
    const limit = edge === 'snow' ? halfWidth + snowWidth : halfWidth - 0.85
    if (Math.abs(d.lane) > limit) continue
    push = clamp(d.lane + push, -limit, limit) - d.lane
    d.lane += push
    d.x += nx * push
    d.z += nz * push
    d.y += bank * push
  }
}

export function poseFor(_track: TrackId, laps: number, d: Driver) {
  const lap = driverLap(d, laps)
  return {
    type: 'kartPose' as const,
    x: roundTo(d.x, 1000),
    y: roundTo(d.y, 1000),
    z: roundTo(d.z, 1000),
    angle: roundTo(angleDelta(d.yaw), 10000),
    // The established command carries magnitude. The Worker recovers direction
    // from displacement along the chassis, including when reversing on the grid.
    speed: roundTo(Math.abs(d.speed)),
    drift: roundTo(d.drift),
    lap,
    progress: roundTo(clamp(d.travel - lap + 1, -0.03, 1), 1e7),
    finishedAt: d.finishedAt || null,
    rescue: d.surface === 'void',
  }
}

import { avatars, clamp } from '../../shared/catalog'
import {
  angleDelta,
  avoidTraffic,
  colors,
  course,
  cruise,
  cupPoints,
  cupTracks,
  drive,
  driftRate,
  gotGift,
  gotPad,
  gridDriver,
  packDriver,
  projectileSpeed,
  raceOrder,
  rescueTime,
  sampleTrack,
  trackIds,
  tracks,
  turboTime,
  wrap,
  type Driver,
  type Item,
  type KartFrame,
  type KartItem,
  type KartView,
  type Projectile,
  type Racer,
  type Result,
  type Settings,
} from '../../shared/games/kart'
import type { Command, Player } from '../../shared/protocol'
import { present, best, fail, finish, phase, player, points, type Change, type Room } from '../state'

type Stats = { drift: number; shots: number; boosts: number; hits: number; distance: number }
type Entry = {
  driver: Driver
  lastPose: number
  credit: number
  driftCharge: number
}
export type KartState = Settings & {
  id: 'kart'
  assists: string[]
  grid: Racer[]
  standings: Result[]
  stats: Record<string, Stats>
  entries: Record<string, Entry>
  shots: Projectile[]
  simulatedAt: number
}

export function begin(r: Room, now: number) {
  r.game = {
    id: 'kart',
    mode: 'cup',
    cup: 0,
    track: 'evergreen',
    bots: true,
    laps: 2,
    assists: [],
    grid: [],
    standings: [],
    entries: {},
    stats: {},
    shots: [],
    simulatedAt: now,
  }
  phase(r, 'setup', now)
}
export function configure(r: Room, g: KartState, c: Extract<Command, { type: 'kartSetup' }>) {
  g.mode = c.mode ?? g.mode
  g.bots = c.bots ?? g.bots
  g.laps = c.laps ?? g.laps
  if (c.cup !== undefined) g.cup = c.cup
  if (c.track && g.mode === 'single') {
    g.track = c.track
    g.cup = trackIds.indexOf(c.track) < 4 ? 0 : 1
  }
  if (g.mode === 'cup' || !cupTracks(g.cup).includes(g.track)) g.track = cupTracks(g.cup)[0]
  r.rounds = g.mode === 'cup' ? 4 : 1
}
// All absolute effect times must move with the race clock on a TV reconnect.
export function resume(g: KartState, delay: number) {
  g.simulatedAt += delay
  for (const shot of g.shots) shot.expires += delay
  for (const entry of Object.values(g.entries)) {
    entry.lastPose += delay
    const d = entry.driver
    if (d.finishedAt) d.finishedAt += delay
    for (const key of ['readyAt', 'boostUntil', 'spinUntil', 'rescueUntil', 'shieldUntil'] as const)
      if (d[key]) d[key] += delay
  }
}
export function frame(r: Room, g: KartState): KartFrame {
  return {
    type: 'kartFrame',
    turn: r.turn,
    now: g.simulatedAt,
    endsAt: r.phaseEndsAt,
    poses: g.grid.map(({ id }) => packDriver(g.entries[id].driver)),
    shots: g.shots,
  }
}
export function view(r: Room, g: KartState): KartView {
  const { id, mode, cup, track, bots, laps, grid, standings } = g
  return { id, mode, cup, track, bots, laps, assists: g.assists, grid, standings, frame: frame(r, g) }
}

// Same order as the portrait catalog, independent of the free grid slots.
const botNames = [
  'Waddles',
  'Mall Santa',
  'Crumbs',
  'Blitzen',
  'Jingle Bot',
  'Brrrnard',
  'Catrick',
  'Frosty',
  'Foxtrot',
  'Moosletoe',
  'Owl Capone',
  'Hopalong',
]
function lineUp(r: Room, g: KartState, now: number) {
  if (g.mode === 'cup') g.track = cupTracks(g.cup)[r.round - 1]
  // With a full couch the guests who sat out have first pick at the next grid.
  const races = (id: string) => g.standings.find((row) => row.id === id)?.races ?? 0
  g.grid = present(r)
    .sort((a, b) => races(a) - races(b))
    .slice(0, 6)
    .map((id, i) => {
      const { name, avatar } = player(r, id)!
      return { id, name, avatar, color: colors[i], bot: false }
    })
  const unused = [4, 3, 7, 2, 5, 11, 8, 1, 10, 6, 0, 9].filter(
    (a) => !g.grid.some((p) => p.avatar === a),
  )
  for (let i = 0; g.bots && g.grid.length < 6; i++) {
    const id = 'bot' + i
    const previous = g.standings.find((p) => p.id === id)
    const preferred = previous?.avatar ?? unused[0]
    const avatar = unused.splice(Math.max(0, unused.indexOf(preferred)), 1)[0] % avatars.length
    const nickname = botNames[avatar]
    const name = r.players.some((p) => p.name.toLowerCase() === nickname.toLowerCase())
      ? nickname + ' Jr.'
      : nickname
    g.grid.push({ id, name, avatar, color: colors[g.grid.length], bot: true })
  }
  g.shots = []
  g.entries = {}
  g.simulatedAt = now
  for (const [i, racer] of g.grid.entries()) {
    const { id } = racer
    g.entries[id] = { driver: gridDriver(g.track, i), lastPose: now, credit: 0.006, driftCharge: 0 }
    g.stats[id] ??= { drift: 0, shots: 0, boosts: 0, hits: 0, distance: 0 }
    const previous = g.standings.find((row) => row.id === id)
    if (previous) Object.assign(previous, racer)
    else g.standings.push({ ...racer, points: 0, gained: 0, place: 0, races: 0 })
  }
  phase(r, 'countdown', now, 3.5)
}

function online(r: Room, p: Racer) {
  return p.bot || player(r, p.id)?.connected || !!r.grace[p.id]
}
function score(r: Room, g: KartState, now: number) {
  const driver = (p: Racer) => g.entries[p.id].driver
  const disqualified = (p: Racer) => !driver(p).finishedAt && !online(r, p)
  const order = [...g.grid].sort(
    (a, b) => Number(disqualified(a)) - Number(disqualified(b)) || raceOrder(driver(a), driver(b)),
  )
  for (const row of g.standings) {
    const rank = order.findIndex((p) => p.id === row.id)
    row.place = rank + 1
    row.gained = rank >= 0 && !disqualified(row) ? cupPoints[rank] : 0
    if (rank < 0) continue
    row.races++
    row.points += row.gained
    const stats = g.stats[row.id]
    stats.distance += Math.max(0, driver(row).travel)
    points(r, row.id, row.gained)
  }
  g.standings.sort((a, b) => b.points - a.points || b.gained - a.gained)
  if (r.round < r.rounds) phase(r, 'standings', now, 10)
  else {
    const botIds = new Set(g.standings.filter((p) => p.bot).map((p) => p.id))
    const humanEntries = Object.entries(g.stats).filter(([id]) => !botIds.has(id))
    const awardStats = humanEntries.length ? Object.fromEntries(humanEntries) : g.stats
    const cleanest = Math.min(
      ...Object.values(awardStats)
        .filter((s) => s.distance > 0)
        .map((s) => s.hits),
    )
    const clean = Object.keys(awardStats).filter(
      (id) => awardStats[id].hits === cleanest && awardStats[id].distance > 0,
    )
    finish(r, now, [
      best(awardStats, 'Drift Wizard', (s) => Math.round(s.drift), 'seconds'),
      best(awardStats, 'Snowball Sniper', (s) => s.shots, 'direct hits'),
      best(awardStats, 'Boost Junkie', (s) => s.boosts, 'boosts'),
      best(awardStats, 'Fruitcake Magnet', (s) => s.hits, 'spinouts'),
      clean.length
        ? {
            title: 'Clean Driver',
            tied: clean,
            value: cleanest + ' spinout' + (cleanest === 1 ? '' : 's'),
          }
        : undefined,
    ])
  }
}

export function next(r: Room, g: KartState, now: number) {
  switch (r.phase) {
    case 'standings':
      r.round++
      lineUp(r, g, now)
      break
    case 'setup':
      lineUp(r, g, now)
      break
    case 'countdown':
      phase(r, 'racing', now, 120)
      g.simulatedAt = now
      for (const entry of Object.values(g.entries)) entry.lastPose = now
      break
    case 'racing':
      score(r, g, now)
      break
  }
}

// A single finish shortens the existing deadline. The final connected driver
// can end the race sooner, even when a missing phone is still on lap one.
export function checkFinish(r: Room, g: KartState, now: number) {
  if (r.phase !== 'racing') return
  const finished = (p: Racer) => g.entries[p.id].driver.finishedAt
  const humans = g.grid.filter((p) => !p.bot)
  if ((humans.length ? humans : g.grid).some(finished))
    r.phaseEndsAt = Math.min(r.phaseEndsAt!, now + 15000)
  if (g.grid.every((p) => finished(p) || !online(r, p))) score(r, g, now)
}

function pickup(g: KartState, id: string, before: number, now: number) {
  const d = g.entries[id].driver
  if (gotPad(g.track, before, d)) {
    d.boostUntil = Math.max(d.boostUntil, now + 1060)
    g.stats[id].boosts++
  }
  if (!d.item && gotGift(g.track, before, d)) {
    const rank = g.grid.filter((p) => g.entries[p.id].driver.travel > d.travel).length
    const choice: Item[] =
      rank === 0 && g.grid.length > 1
        ? ['snowball', 'fruitcake', 'fruitcake', 'cocoa']
        : rank >= 3
          ? ['cane', 'cocoa', 'star', 'cane', 'star', 'snowball']
          : ['snowball', 'cane', 'cocoa', 'star', 'fruitcake']
    d.item = choice[Math.floor(Math.random() * choice.length)]
    d.readyAt = now + 840
  }
}

function fire(r: Room, g: KartState, id: string, now: number): KartItem | undefined {
  const d = g.entries[id].driver,
    item = d.item
  if (!item || now < d.readyAt || d.finishedAt || d.spinUntil > now || d.rescueUntil > now) return
  d.item = null
  d.readyAt = 0
  if (item === 'cocoa') {
    d.boostUntil = now + 2360
    g.stats[id].boosts++
  } else if (item === 'star') {
    d.shieldUntil = now + 5000
    g.stats[id].boosts++
  } else {
    const ahead = g.grid
      .filter((p) => {
        const other = g.entries[p.id].driver
        return p.id !== id && online(r, p) && !other.finishedAt && other.travel >= d.travel
      })
      .sort((a, b) => g.entries[a.id].driver.travel - g.entries[b.id].driver.travel)[0]
    g.shots.push({
      kind: item,
      owner: id,
      target: item === 'cane' ? ahead?.id : undefined,
      travel: d.travel + (item === 'fruitcake' ? -2.5 : 1.5) / course(g.track).length,
      lane: d.lane,
      expires: now + (item === 'fruitcake' ? 20000 : 6500),
    })
  }
  return { type: 'kartItem', turn: r.turn, actor: id, item }
}

function moveShots(r: Room, g: KartState, now: number, dt: number, events: KartItem[]) {
  const length = course(g.track).length
  g.shots = g.shots.filter((shot) => {
    if (now >= shot.expires) return false
    if (shot.target) {
      const target = g.entries[shot.target].driver
      shot.lane += (target.lane - shot.lane) * (1 - Math.exp(-dt * 6))
    }
    shot.travel += (projectileSpeed(shot.kind, g.track) * dt) / length
    for (const p of g.grid) {
      if (p.id === shot.owner || !online(r, p)) continue
      const d = g.entries[p.id].driver
      if (d.finishedAt || d.rescueUntil > now || d.spinUntil > now) continue
      const gap = Math.abs(wrap(d.travel - shot.travel + 0.5) - 0.5) * length
      if (gap > 2.25 || Math.abs(d.lane - shot.lane) > 1.75) continue
      const blocked = d.shieldUntil > now
      if (!blocked) {
        d.spinUntil = now + 1080
        d.speed *= 0.32
        d.boostUntil = d.drift = 0
        g.entries[p.id].driftCharge = 0
        g.stats[p.id].hits++
        g.stats[shot.owner].shots++
      }
      events.push({
        type: 'kartItem',
        turn: r.turn,
        actor: shot.owner,
        item: shot.kind,
        hit: p.id,
        blocked,
      })
      return false
    }
    return true
  })
}

// Authoritative bot simulation, pickups and projectile collisions run once
// per room. Subdivide busy frames so small traps cannot be stepped over.
export function simulate(r: Room, g: KartState, now: number) {
  const events: KartItem[] = []
  if (r.phase !== 'racing' || r.pausedAt !== undefined) return events
  const humans = g.grid.filter((p) => !p.bot && online(r, p))
  const distances = humans.map((p) => g.entries[p.id].driver.travel)
  const leader = Math.max(...distances),
    trailer = Math.min(...distances)
  const bots = g.grid.filter((p) => p.bot)
  const pack = g.grid.map((racer) => g.entries[racer.id].driver)
  let clock = Math.max(g.simulatedAt, now - 500)
  while (clock < now) {
    const ms = Math.min(1000 / 60, now - clock),
      dt = ms / 1000
    clock += ms
    for (const [i, p] of g.grid.entries()) {
      if (!p.bot) continue
      const d = g.entries[p.id].driver
      if (d.finishedAt) continue
      const before = d.travel,
        drift = d.drift
      const bend = sampleTrack(g.track, before + 0.009).bend
      const lane = Math.sin(before * 32 + i * 4.2) * 3.6 + Math.cos(before * 12 + i) * 1.4
      // Give the kids at the back a rival, even when one grown-up is miles ahead.
      const slot = bots.length > 1 ? bots.indexOf(p) / (bots.length - 1) : 0.5
      const target = leader + (trailer - leader) * slot
      const pace = 1 - 0.08 * slot + (humans.length ? clamp((target - before) * 1.4, -0.2, 0.2) : 0)
      drive(
        d,
        {
          steer: clamp((lane - d.lane) * 0.25 + bend * 0.5, -1, 1),
          brake: false,
          assist: true,
          drift: Math.abs(bend) > 0.38 && i % 3 !== 0,
        },
        g,
        clock,
        dt,
        pace,
      )
      avoidTraffic(d, i, pack, g.track, dt)
      if (d.drift) g.stats[p.id].drift += dt
      if (turboTime(drift) && !d.drift && d.spinUntil <= clock) g.stats[p.id].boosts++
      pickup(g, p.id, before, clock)
      if (d.item && clock > d.readyAt + 810 + i * 232) {
        const event = fire(r, g, p.id, clock)
        if (event) events.push(event)
      }
    }
    moveShots(r, g, clock, dt, events)
  }
  g.simulatedAt = now
  checkFinish(r, g, now)
  return events
}

function acceptPose(
  r: Room,
  g: KartState,
  id: string,
  c: Extract<Command, { type: 'kartPose' }>,
  now: number,
) {
  const entry = g.entries[id],
    d = entry.driver
  const travel = c.lap - 1 + c.progress
  const elapsed = Math.max(0, now - entry.lastPose)
  const credit = Math.min(0.13, entry.credit + elapsed * 0.000056)
  // Trust local steering, never client timestamps, lap jumps or remote identities.
  // The distance budget absorbs network jitter without accumulating per-packet slack.
  if (
    d.finishedAt ||
    c.lap > g.laps ||
    travel < d.travel - 1e-6 ||
    travel - d.travel > credit ||
    c.speed > cruise(g.track) * 1.56
  )
    return
  const center = sampleTrack(g.track, travel),
    dx = c.x - center.x,
    dz = c.z - center.z
  const lane = dx * Math.cos(center.angle) + dz * Math.sin(center.angle)
  if (
    Math.abs(lane) > tracks[g.track].halfWidth + 4 ||
    Math.abs(c.y - center.y - center.bank * lane) > 0.4 ||
    Math.abs(dx * Math.sin(center.angle) - dz * Math.cos(center.angle)) > 0.35
  )
    return
  const before = d.travel
  entry.credit = Math.max(0, credit - (travel - before))
  entry.lastPose = now
  d.travel = travel
  d.lane = lane
  d.steer = clamp(angleDelta(c.angle - center.angle) / 0.28, -1, 1)
  d.speed = c.speed
  if (d.spinUntil <= now && c.drift) {
    // Cap the reported local charge as well. The 90 ms allowance applies
    // once per slide, never per packet, and a turbo cannot charge another.
    const available = Math.max(0, Math.min(elapsed, now - d.boostUntil))
    if (available > 0) entry.driftCharge += (Math.min(available, 250) / 1000) * driftRate(d.steer)
    const limit = entry.driftCharge ? entry.driftCharge + 0.09 : 0
    d.drift = Math.sign(c.drift) * Math.min(Math.abs(c.drift), limit)
    if (d.drift) g.stats[id].drift += Math.min(elapsed, 150) / 1000
  } else {
    if (d.spinUntil <= now && turboTime(d.drift)) {
      d.boostUntil = Math.max(d.boostUntil, now + turboTime(d.drift))
      g.stats[id].boosts++
    }
    d.drift = entry.driftCharge = 0
  }
  if (
    c.rescue &&
    g.track === 'starlight' &&
    Math.abs(lane) > tracks[g.track].halfWidth * 0.55 &&
    now >= d.rescueUntil
  )
    d.rescueUntil = now + rescueTime
  pickup(g, id, before, now)
  if (travel >= g.laps) {
    d.finishedAt = now
    checkFinish(r, g, now)
  }
}

export function play(r: Room, g: KartState, p: Player, c: Command, now: number): Change {
  if (
    c.type === 'kartAssist' &&
    (r.phase === 'setup' || (['countdown', 'racing'].includes(r.phase) && g.entries[p.id]))
  ) {
    g.assists = g.assists.filter((id) => id !== p.id)
    if (c.on) g.assists.push(p.id)
    return {}
  }
  if (r.phase !== 'racing' || !g.entries[p.id]) return { ignore: true }
  if (c.type === 'kartPose') {
    const end = r.phaseEndsAt
    acceptPose(r, g, p.id, c, now)
    // Only a finish or a phase transition needs an immediate durable write.
    return end === r.phaseEndsAt && r.phase === 'racing' ? { ignore: true } : {}
  }
  if (c.type === 'kartFire') {
    const burst = fire(r, g, p.id, now)
    return burst ? { burst } : { ignore: true }
  }
  return fail('Use the racing controls.')
}

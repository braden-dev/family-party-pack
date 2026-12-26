import { describe, expect, it } from 'vitest'
import {
  angleDelta,
  avoidTraffic,
  catmullRom,
  course,
  crossed,
  cruise,
  cupPoints,
  cupTracks,
  drive,
  driftLevel,
  gridDriver,
  packDriver,
  pads,
  poseFor,
  projectileSpeed,
  sampleTrack,
  steerCurve,
  trackIds,
  tracks,
  unpackDriver,
  type Settings,
} from '../src/shared/games/kart'
import { Session } from '../src/client/games/kart/Session'
import type { Command } from '../src/shared/protocol'
import { soundtrack } from '../src/client/audio/bgm'
import { parseMessage } from '../src/worker/commands'
import { deadline, expire, validTurn } from '../src/worker/engine'
import { simulate } from '../src/worker/games/kart'
import { allowPacket } from '../src/worker/rate'
import { party } from './party'

const controls = { steer: 0, drift: false, assist: false, brake: false }
const settings: Settings = { track: 'evergreen', bots: false, cup: 0, mode: 'single', laps: 2 }
function startRace(count = 2, options: Partial<Settings> = {}) {
  const p = party(count)
  p.start('kart')
  p.ok({ type: 'kartSetup', ...settings, ...options })
  p.next()
  p.tick()
  return { ...p, g: p.state('kart'), now: p.r.phaseStartedAt }
}

describe('Sleigh Kart course geometry and local driving', () => {
  it('splits the eight original routes into two complete, disjoint cups', () => {
    expect([...cupTracks(0), ...cupTracks(1)]).toEqual(trackIds)
    expect(new Set(trackIds.map((id) => tracks[id].name)).size).toBe(8)
  })
  it.each(trackIds)(
    'closes and banks %s without tangent jumps, shortcuts or inverted inside curbs',
    (track) => {
      const { knots, halfWidth } = tracks[track]
      knots.forEach((k, i) =>
        catmullRom(knots, i / knots.length).forEach((value, j) => expect(value).toBeCloseTo(k[j], 7)),
      )
      const { length, samples } = course(track)
      expect(length).toBeGreaterThan(800)
      expect(length).toBeLessThan(1200)
      expect(sampleTrack(track, 1)).toEqual(sampleTrack(track, 0))
      expect(sampleTrack(track, -0.125)).toEqual(sampleTrack(track, 0.875))
      let min = Infinity,
        max = 0,
        biggest = 0
      for (let i = 0; i < samples.length; i++) {
        const a = samples[i],
          b = samples[(i + 1) % samples.length]
        const segment = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
        min = Math.min(min, segment)
        max = Math.max(max, segment)
        biggest = Math.max(biggest, Math.abs(angleDelta(b.angle - a.angle)) / segment)
      }
      expect(min / max).toBeGreaterThan(0.995)
      expect(1 / biggest).toBeGreaterThan(halfWidth + 1)
      const at = 0.31,
        p = sampleTrack(track, at),
        q = sampleTrack(track, at, halfWidth)
      expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeCloseTo(halfWidth)
      expect(q.y - p.y).toBeCloseTo(halfWidth * p.bank)
      expect(pads(track).every((p) => p.at > 0 && p.at < 1 && Math.abs(p.lane) < 1)).toBe(true)
    },
  )
  it.each(trackIds)(
    'can complete a two-lap assisted run at 60 Hz on %s within the family race window',
    (track) => {
      const d = gridDriver(track, 0)
      for (let i = 1; i <= 60 * 80 && !d.finishedAt; i++)
        drive(d, { ...controls, assist: true }, { ...settings, track }, (i * 1000) / 60, 1 / 60)
      expect(d.travel).toBe(2)
      expect(d.finishedAt).toBeGreaterThan(60000)
      expect(d.finishedAt).toBeLessThan(75000)
      expect(d.rescueUntil).toBe(0)
      expect(unpackDriver(packDriver(d)).travel).toBe(2)
      expect(poseFor(track, 2, d)).toMatchObject({ lap: 2, progress: 1, finishedAt: d.finishedAt })
    },
  )
  it('uses a soft dead zone, progressive steering, three charge tiers and a release burst', () => {
    expect(steerCurve(0.08)).toBe(0)
    expect(steerCurve(-0.5)).toBeCloseTo(-(0.5 ** 1.35))
    expect(steerCurve(1.4)).toBe(1)
    expect([0.69, 0.7, -1.4, 2.2].map(driftLevel)).toEqual([0, 1, 2, 3])
    const d = gridDriver('evergreen', 0)
    d.speed = 22
    for (let i = 1; i <= 150; i++)
      drive(d, { ...controls, steer: 0.4, drift: true }, settings, (i * 1000) / 60, 1 / 60)
    expect(driftLevel(d.drift)).toBe(3)
    drive(d, controls, settings, 2517, 1 / 60)
    expect(d.drift).toBe(0)
    expect(d.boostUntil).toBeGreaterThan(4350)
    expect(crossed(0.93, 1.01, 0)).toBe(true)
    expect(crossed(0.99, 1.01, 0.1)).toBe(false)
  })
  it('stops straight-line drift farming and never charges during a boost', () => {
    const d = gridDriver(settings.track, 0)
    Object.assign(d, { speed: 22, drift: 0.1, steer: 0 })
    for (let i = 1; i <= 120; i++)
      drive(d, { ...controls, drift: true }, settings, (i * 1000) / 60, 1 / 60)
    expect(d.drift).toBeCloseTo(0.34)
    expect(driftLevel(d.drift)).toBe(0)
    d.boostUntil = 3200
    for (let i = 121; i < 192; i++)
      drive(d, { ...controls, steer: 0.55, drift: true }, settings, (i * 1000) / 60, 1 / 60)
    expect(d.drift).toBeCloseTo(0.34)
  })
  it.each(trackIds)('on %s steering beats hands-off driving and projectiles keep up', (track) => {
    const finishTime = (steering: boolean, assist: boolean) => {
      const d = gridDriver(track, 0)
      for (let i = 1; i <= 60 * 120 && !d.finishedAt; i++) {
        const steer = steering ? sampleTrack(track, d.travel + 0.006).bend * 1.2 - d.lane * 0.065 : 0
        drive(d, { ...controls, steer, assist }, { ...settings, track }, (i * 1000) / 60, 1 / 60)
      }
      return d.finishedAt
    }
    const manual = finishTime(true, false)
    expect(manual).toBeGreaterThan(0)
    expect(finishTime(false, false) - manual).toBeGreaterThan(10000)
    expect(finishTime(false, true)).toBeGreaterThan(manual)
    expect(projectileSpeed('snowball', track)).toBeCloseTo(cruise(track) * 2)
    expect(projectileSpeed('cane', track)).toBeGreaterThan(cruise(track) * 2)
    expect(projectileSpeed('fruitcake', track)).toBe(0)
  })
  it('caps the assisted top speed at 94 percent on a clean inside line', () => {
    const d = gridDriver(settings.track, 0)
    d.lane = Math.sign(sampleTrack(settings.track, d.travel).bend) * 4
    d.speed = 0
    const assisted = structuredClone(d)
    drive(d, controls, settings, 100, 1 / 60)
    drive(assisted, { ...controls, assist: true }, settings, 100, 1 / 60)
    expect(assisted.speed / d.speed).toBeCloseTo(0.94, 6)
  })
  it('slows in deep snow, charges on a pad, and separates nearby sleighs', () => {
    const d = gridDriver('evergreen', 1),
      other = gridDriver('evergreen', 0)
    Object.assign(d, { lane: 11, speed: 25 })
    drive(d, { ...controls, steer: 1 }, settings, 100, 1 / 60)
    expect(d.speed).toBeLessThan(25)
    Object.assign(d, { lane: 3, travel: 0.13992, speed: 25 })
    drive(d, controls, settings, 120, 1 / 60)
    expect(d.boostUntil).toBe(1180)
    Object.assign(other, d)
    avoidTraffic(d, 1, [other, d], 'evergreen', 1 / 60)
    expect(d.lane).toBeGreaterThan(other.lane)
  })
  it('offers a 1.2 second rescue on Starlight and never drops an assisted driver', () => {
    const d = gridDriver('starlight', 1),
      a = structuredClone(d)
    const game = { ...settings, track: 'starlight' as const }
    for (let i = 1; i < 600; i++) {
      drive(a, { ...controls, steer: 1, assist: true }, game, (i * 1000) / 60, 1 / 60)
      if (!d.rescueUntil) {
        drive(d, { ...controls, steer: 1 }, game, (i * 1000) / 60, 1 / 60)
        if (d.rescueUntil) expect(d.rescueUntil - (i * 1000) / 60).toBeCloseTo(1200)
      }
    }
    expect(d.rescueUntil).toBeGreaterThan(0)
    expect(a.rescueUntil).toBe(0)
    expect(Math.abs(a.lane)).toBeLessThan(tracks.starlight.halfWidth)
    for (let i = 0; i < 72; i++) drive(d, controls, game, d.rescueUntil - 1200 + (i * 1000) / 60, 1 / 60)
    expect(Math.abs(d.lane)).toBeLessThan(0.15)
  })
})

describe('local controllers and network reconciliation', () => {
  it('steers before an echo, sends only throttled poses and ignores stale frames', () => {
    const p = startRace()
    const game = p.get('kart', 'p1')
    const session = new Session(game, 'p1')
    const sent: Command[] = []
    const send = (c: Command) => sent.push(c)
    session.controls.steer = 1
    session.ready(false, true)
    session.step(p.now - 500, send)
    expect(sent).toHaveLength(0)
    const initial = session.me.lane
    session.ready(true, true)
    session.step(p.now - 10, send)
    session.step(p.now + 11, send)
    expect(session.me.lane).toBeGreaterThan(initial)
    expect(sent).toHaveLength(1)
    for (let i = 1; i <= 60; i++) session.step(p.now + 11 + (i * 1000) / 60, send)
    expect(sent.length).toBeGreaterThanOrEqual(14)
    expect(sent.length).toBeLessThanOrEqual(16)
    expect(sent.every((c) => c.type === 'kartPose')).toBe(true)
    const lane = session.me.lane
    const frame = structuredClone(game.frame)
    frame.now += 1000
    frame.poses[0][10] = 'cocoa'
    session.update(frame)
    session.update(game.frame)
    expect(session.me.lane).toBe(lane)
    expect(session.me.item).toBe('cocoa')
    session.fire(send, p.now + 1200)
    session.fire(send, p.now + 1250)
    expect(sent.filter((c) => c.type === 'kartFire')).toHaveLength(1)
    session.ready(true, false)
    const count = sent.length
    session.step(p.now + 1500, send)
    expect(sent).toHaveLength(count)
    session.ready(true, true)
    expect(session.me.lane).toBe(initial)
  })
  it('interpolates broadcast projectiles while keeping the authoritative frame untouched', () => {
    const p = startRace()
    const game = p.get('kart')
    game.frame.shots.push({ kind: 'snowball', travel: 0.1, lane: 0, owner: 'p1', expires: p.now + 5000 })
    const broadcast = new Session(game)
    const sent: Command[] = []
    broadcast.ready(true, true)
    broadcast.step(p.now + 50, (c) => sent.push(c))
    expect(broadcast.shots[0].travel).toBeGreaterThan(0.1)
    expect(game.frame.shots[0].travel).toBe(0.1)
    expect(sent).toHaveLength(0)
  })
  it.each(trackIds)('relays a complete %s drive at 15 Hz and accepts a legitimate finish', (track) => {
    const p = startRace(1, { track })
    const session = new Session(p.get('kart', 'p1'), 'p1')
    session.ready(true, true)
    session.controls.assist = true
    let accepted = 0
    for (let i = 0; i < 4800 && p.r.phase === 'racing'; i++) {
      const now = p.now + (i * 1000) / 60
      session.step(now, (c) => {
        if (c.type !== 'kartPose') throw Error('Unexpected automatic action')
        p.send(c, 'p1', now)
        if (Math.abs(p.g.entries.p1.driver.travel - (c.lap - 1 + c.progress)) < 0.000001) accepted++
      })
    }
    expect(accepted).toBeGreaterThan(870)
    expect(p.r.phase).toBe('awards')
    expect(p.score('p1')).toBe(15)
    expect(p.g.entries.p1.driver.finishedAt - p.now).toBeLessThan(75000)
  })
})

describe('the authoritative grid, relay and finish', () => {
  it('applies setup only from the host, respects the defaults, and fills distinct spare avatars', () => {
    const { r, start, get, ok, send, tick } = party(2)
    start('kart')
    expect(r.phaseEndsAt).toBeNull()
    expect(get('kart')).toMatchObject({ mode: 'cup', bots: true, cup: 0, laps: 2 })
    expect(send({ type: 'kartSetup', mode: 'single' }, 'p2').error).toBeTruthy()
    ok({ type: 'kartSetup', mode: 'single', track: 'starlight', laps: 3 }, 'p1')
    expect(get('kart')).toMatchObject({ cup: 1, laps: 3 })
    expect(deadline(r)).toBe(Infinity)
    ok({ type: 'next' })
    expect(r.phase).toBe('countdown')
    expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(3500)
    const { grid } = get('kart')
    expect(grid.length).toBe(6)
    expect(new Set(grid.map((p) => p.color)).size).toBe(6)
    expect(new Set(grid.filter((p) => p.bot).map((p) => p.avatar)).size).toBe(4)
    expect(grid.filter((p) => p.bot).every((p) => p.avatar !== 0)).toBe(true)
    const names = [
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
    for (const bot of grid.filter((p) => p.bot)) expect(bot.name).toBe(names[bot.avatar])
    expect(send({ type: 'kartSetup', laps: 2 }).error).toBeTruthy()
    tick()
    expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(120000)
    tick()
    expect(r.phase).toBe('awards')
  })
  it('allows personal assist in setup and rehydrates the same choice on the grid', () => {
    const p = party(2)
    const spectator = p.join(true)
    p.start('kart')
    p.ok({ type: 'kartAssist', on: true }, 'p2')
    p.ok({ type: 'kartAssist', on: true }, 'p2')
    p.send({ type: 'kartAssist', on: true }, spectator)
    expect(p.get('kart').assists).toEqual(['p2'])
    p.next()
    expect(new Session(p.get('kart'), 'p1').controls.assist).toBe(false)
    expect(new Session(p.get('kart'), 'p2').controls.assist).toBe(true)
    p.tick()
    p.ok({ type: 'kartAssist', on: false }, 'p2')
    expect(p.get('kart').assists).toEqual([])
  })
  it('follows and awards the first human even when a bot finishes first', () => {
    const p = startRace(2, { bots: true })
    const { entries } = p.g
    entries.bot0.driver.travel = 1.7
    entries.p2.driver.travel = 1.5
    entries.p1.driver.travel = 0.9
    const tv = new Session(p.get('kart'))
    expect(tv.order[0]).toBe(2)
    expect(tv.humanLeader).toBe(1)
    p.next()
    expect(p.g.standings[0].bot).toBe(true)
    expect(p.r.podium).toEqual(['p2', 'p1'])
    expect(p.r.players[1].stars).toBe(3 + p.r.awards.filter((a) => a.id === 'p2').length)
  })
  it('sets bot pace from both ends of the human pack', () => {
    const speeds = (leader: number, trailer: number) => {
      const { r, g, now } = startRace(2, { bots: true })
      g.entries.p1.driver.travel = leader
      g.entries.p2.driver.travel = trailer
      // Identical starting positions across the three trials isolate catch-up from road geometry.
      const bots = g.grid.filter((p) => p.bot).map(({ id }) => g.entries[id].driver)
      bots.forEach((d, i) => Object.assign(d, { travel: 0.5, speed: 20, lane: i * 4 - 6 }))
      simulate(r, g, now + 350)
      return bots.map((d) => d.speed)
    }
    const front = speeds(1.1, 0.95)
    const spread = speeds(1.1, 0.1)
    const back = speeds(0.25, 0.1)
    expect(spread[0]).toBeCloseTo(front[0])
    expect(spread[0]).toBeGreaterThan(back[0])
    expect(spread.at(-1)).toBeCloseTo(back.at(-1)!)
    expect(spread.at(-1)).toBeLessThan(front.at(-1)!)
  })
  it('bounds reported charge across packets, neutral steering and boosts', () => {
    const p = startRace()
    const d = p.g.entries.p1.driver
    const pose = (time: number, steer: number, drift: number) =>
      p.ok(poseFor(p.g.track, 2, { ...d, steer, drift, speed: 21 }), 'p1', p.now + time)
    for (let i = 1; i <= 20; i++) pose(i * 100, 0, 4)
    expect(d.drift).toBeLessThan(0.35)
    pose(2100, 0, 0)
    expect(d.boostUntil).toBe(0)
    for (let i = 22; i <= 31; i++) pose(i * 100, 1, 4)
    pose(3200, 1, 0)
    const until = d.boostUntil
    expect(until).toBeGreaterThan(p.now + 3900)
    const credited = p.g.stats.p1.drift
    for (let i = 33; i <= 39; i++) pose(i * 100, 1, 4)
    expect(d.drift).toBe(0)
    expect(p.g.stats.p1.drift).toBe(credited)
    pose(3910, 0, 0)
    expect(d.boostUntil).toBe(until)
  })
  it.each([0, 1] as const)('awards 15/12/10/8/6/4 points and progresses cup %i exactly once', (cup) => {
    const { r, start, ok, tick, get, state, score } = party(6)
    start('kart')
    ok({ type: 'kartSetup', cup })
    ok({ type: 'next' })
    for (const [i, track] of cupTracks(cup).entries()) {
      expect(r.round).toBe(i + 1)
      expect(get('kart').track).toBe(track)
      tick()
      const g = state('kart')
      for (const [j, p] of g.grid.entries()) g.entries[p.id].driver.travel = 1.4 - j * 0.1
      tick()
      for (const [j, value] of cupPoints.entries()) expect(score('p' + (j + 1))).toBe(value * (i + 1))
      if (i < 3) {
        expect(r.phase).toBe('standings')
        expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(10000)
        tick()
      }
    }
    expect(r.phase).toBe('awards')
    expect(get('kart').standings[0]).toMatchObject({ id: 'p1', points: 60, races: 4 })
  })
  it('checks arc distance and finish on the server, opens a 15s grace finish, and ignores replays', () => {
    const { r, g, ok, now } = startRace()
    const d = g.entries.p1.driver
    const finish = poseFor(g.track, 2, { ...d, travel: 2, finishedAt: 1 })
    ok(finish, 'p1', now + 80)
    expect(d.finishedAt).toBe(0)
    d.travel = 1.999
    ok({ ...finish, x: finish.x + 100 }, 'p1', now + 70000)
    expect(d.finishedAt).toBe(0)
    ok(finish, 'p1', now + 70000)
    expect(d.finishedAt).toBe(now + 70000)
    expect(deadline(r)).toBe(now + 85000)
    ok(finish, 'p1', now + 80000)
    expect(deadline(r)).toBe(now + 85000)
    expect(expire(r, now + 85000)).toBe(true)
    expect(r.phase).toBe('awards')
  })
  it('holds the grid across Wi-Fi drops, admits a late guest next race and excludes expired dropouts', () => {
    const p = party(2)
    p.start('kart')
    p.ok({ type: 'kartSetup', bots: false })
    p.connect('p2', false)
    p.next()
    const g = p.state('kart')
    expect(g.grid.map((p) => p.id)).toEqual(p.ids)
    p.connect('p2', true)
    p.tick()
    const guest = p.join()
    expect(g.entries[guest]).toBeUndefined()
    expect(p.send({ type: 'kartFire' }, guest).ignore).toBe(true)
    const d = g.entries.p1.driver
    d.travel = 1.999
    p.ok(poseFor(g.track, 2, { ...d, travel: 2 }), 'p1')
    p.connect('p2', false)
    expect(p.r.phase).toBe('racing')
    p.grace()
    expect(p.r.phase).toBe('standings')
    expect(p.score('p2')).toBe(0)
    p.next()
    expect(g.grid.map((p) => p.id)).toContain(guest)
    expect(g.entries.p2).toBeUndefined()
  })
  it('keeps earlier points for a substituted bot without awarding another place', () => {
    const p = startRace(2, { bots: true, mode: 'cup' })
    const guest = p.join()
    p.next()
    const prior = p.g.standings.find((row) => row.id === 'bot3')!.points
    expect(prior).toBeGreaterThan(0)
    p.next()
    expect(p.g.grid.map((row) => row.id)).toContain(guest)
    p.tick()
    p.next()
    const standings = p.get('kart').standings
    expect(standings.find((row) => row.id === 'bot3')).toMatchObject({
      races: 1,
      gained: 0,
      points: prior,
      place: 0,
    })
    expect(standings.filter((row) => row.place)).toHaveLength(6)
  })
  it('rotates extra players into a six-place grid and never assigns a spectator', () => {
    const p = party(7)
    p.join(true)
    p.start('kart')
    p.next()
    const g = p.state('kart')
    expect(g.grid.map((p) => p.id)).toEqual(p.ids.slice(0, 6))
    p.next()
    p.next()
    p.next()
    expect(g.grid).toHaveLength(6)
    expect(g.entries.p7).toBeDefined()
    expect(g.entries.p8).toBeUndefined()
  })
  it('simulates all bots and their item collisions without cutting off slower humans', () => {
    const { r, g, now } = startRace(1, { bots: true })
    let events = 0
    for (let i = 1; i <= 950 && r.phase === 'racing'; i++) events += simulate(r, g, now + i * 100).length
    expect(events).toBeGreaterThan(4)
    expect(g.grid.some((p) => p.bot && g.entries[p.id].driver.finishedAt > 0)).toBe(true)
    expect(r.phaseEndsAt! - now).toBe(120000)
  })
})

describe('gifts and attacks', () => {
  it('assigns one item on crossing a gift and will only fire it after the roulette', () => {
    const { g, ok, now } = startRace()
    const d = g.entries.p1.driver
    ok(poseFor(g.track, 2, { ...d, travel: 0.056, lane: 0 }), 'p1', now + 2400)
    expect(d.item).toBeTruthy()
    const item = d.item
    expect(ok({ type: 'kartFire' }, 'p1', now + 2450).burst).toBeUndefined()
    expect(ok({ type: 'kartFire' }, 'p1', now + 3250).burst).toMatchObject({
      type: 'kartItem',
      actor: 'p1',
      item,
    })
    expect(d.item).toBeNull()
    expect(ok({ type: 'kartFire' }, 'p1', now + 3300).burst).toBeUndefined()
  })
  it.each(['cocoa', 'star'] as const)('grants timed %s speed from server time', (item) => {
    const { g, ok, now } = startRace()
    const d = g.entries.p1.driver
    d.item = item
    ok({ type: 'kartFire' }, 'p1')
    expect(item === 'star' ? d.shieldUntil : d.boostUntil).toBe(now + (item === 'star' ? 5000 : 2360))
  })
  it.each(['cane', 'snowball', 'fruitcake'] as const)(
    'models a %s hit, consumes the object and spins one rival',
    (item) => {
      const { g, r, ok, now } = startRace(3)
      const [a, b, c] = Object.values(g.entries).map((e) => e.driver)
      Object.assign(a, { item, travel: 0.25, lane: item === 'cane' ? 4 : 0 })
      Object.assign(b, { travel: item === 'fruitcake' ? 0.247 : 0.271, lane: 0 })
      Object.assign(c, { travel: 0.32, lane: 0 })
      ok({ type: 'kartFire' }, 'p1')
      if (item === 'cane') expect(g.shots[0].target).toBe('p2')
      const events = simulate(r, g, now + 480)
      expect(events[0]).toMatchObject({ type: 'kartItem', item, hit: 'p2', blocked: false })
      expect(g.shots).toHaveLength(0)
      expect(b.spinUntil).toBeGreaterThan(now + 950)
      expect(c.spinUntil).toBe(0)
      expect(g.stats.p1.shots).toBe(1)
    },
  )
  it('blocks an attack for the full five-second shield', () => {
    const { g, r, ok, now } = startRace()
    Object.assign(g.entries.p1.driver, { item: 'star', lane: 0, travel: 0.25 })
    Object.assign(g.entries.p2.driver, { item: 'snowball', lane: 0, travel: 0.244 })
    ok({ type: 'kartFire' }, 'p1')
    ok({ type: 'kartFire' }, 'p2', now + 4600)
    g.simulatedAt = now + 4600
    expect(simulate(r, g, now + 4900)[0].blocked).toBe(true)
    expect(g.entries.p1.driver.spinUntil).toBe(0)
    expect(g.stats.p2.shots).toBe(0)
  })
})

describe('wire and audio contracts', () => {
  it('validates pose arguments, turn and setup options', () => {
    const { g, r } = startRace()
    const pose = { ...poseFor(g.track, 2, g.entries.p1.driver), turn: r.turn }
    const parse = (input: unknown) => parseMessage(JSON.stringify(input))
    expect(parse(pose)).toMatchObject({ turn: r.turn, command: { type: 'kartPose' } })
    expect(validTurn(r, pose, r.turn - 1)).toBe(false)
    for (const invalid of [
      { turn: undefined },
      { x: null },
      { angle: 11 },
      { lap: 9 },
      { progress: 2 },
      { speed: 999 },
      { drift: -15 },
    ])
      expect(parse({ ...pose, ...invalid })).toBeNull()
    expect(parse({ type: 'kartAssist', turn: 2, on: true })).toMatchObject({
      command: { type: 'kartAssist', on: true },
    })
    expect(parse({ type: 'kartAssist', turn: 2, on: 'yes' })).toBeNull()
    expect(parse({ type: 'kartSetup', turn: 2, laps: 4 })).toBeNull()
    expect(parse({ type: 'kartSetup', turn: 2, track: 'unknown' })).toBeNull()
  })
  it('grants 20 Hz driving and a full jitter burst without eating the protected command budget', () => {
    const b = { since: 0, poses: 0, commands: 0 }
    for (let i = 0; i < 20; i++) expect(allowPacket(b, true, i * 50)).toBe(true)
    for (let i = 0; i < 20; i++) expect(allowPacket(b, true, 950)).toBe(true)
    expect(allowPacket(b, true, 999)).toBe(false)
    for (let i = 0; i < 32; i++) expect(allowPacket(b, false, 999)).toBe(true)
    expect(allowPacket(b, false, 999)).toBe(false)
    expect(allowPacket(b, false, 1000)).toBe(true)
    expect(allowPacket(b, true, 1000)).toBe(true)
  })
  it('matches all 11 recordings and silences the choir performance', () => {
    const p = party(2)
    expect(soundtrack(p.snapshot())).toBe('/audio/lobby.mp3')
    for (const selected of ['stocking', 'sketch', 'grinch', 'sleigh', 'choir'] as const) {
      p.start(selected)
      expect(soundtrack(p.snapshot())).toBe(
        '/audio/' +
          (selected === 'choir'
            ? 'lobby'
            : selected === 'stocking' || selected === 'sketch'
              ? 'action'
              : 'sneaky') +
          '.mp3',
      )
      if (selected === 'choir') {
        p.next()
        expect(soundtrack(p.snapshot())).toBeNull()
      }
      p.ok({ type: 'lobby' })
    }
    for (const track of trackIds) {
      const { snapshot } = startRace(2, { track })
      expect(soundtrack(snapshot())).toBe('/audio/kart/' + track + '.mp3')
    }
  })
})

import { describe, expect, it, vi } from 'vitest'
import { Fog, Mesh, Points, Raycaster, Scene, ShaderMaterial, Vector3 } from 'three'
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
  driverLap,
  driftLevel,
  edgeLimit,
  gatesPerLap,
  gridDriver,
  packDriver,
  pads,
  poseFor,
  projectTrack,
  projectileSpeed,
  rescueTime,
  rocketTime,
  sampleTrack,
  snowWidth,
  steerCurve,
  trackIds,
  tracks,
  unpackDriver,
  type Driver,
  type Settings,
  type TrackId,
} from '../src/shared/games/kart'
import { sceneryLayout } from '../src/client/games/kart/Scenery'
import { buildSky, mountains } from '../src/client/games/kart/Sky'
import { roomAtmosphere } from '../src/client/games/kart/Scene3D'
import { Palette, Shapes } from '../src/client/games/kart/Shapes'
import { themes as trackThemes } from '../src/client/games/kart/theme'
import { themeIds } from '../src/shared/themes'
import { lakeSnow, snowGeometry, roadSteps } from '../src/client/games/kart/Terrain'
import { Session } from '../src/client/games/kart/Session'
import type { Command } from '../src/shared/protocol'
import { soundtrack } from '../src/client/audio/bgm'
import { parseMessage } from '../src/worker/commands'
import { deadline, expire, validTurn } from '../src/worker/engine'
import { frame, simulate } from '../src/worker/games/kart'
import { allowPacket } from '../src/worker/rate'
import { party } from './party'

const controls = { steer: 0, gas: false, drift: false, assist: false, brake: false }
const manual = { ...controls, manualGas: true }
const throttle = { ...manual, gas: true }
const settings: Settings = { track: 'evergreen', bots: false, cup: 0, mode: 'single', laps: 2 }
function placeDriver(d: Driver, track: TrackId, travel: number, lane = 0) {
  const { x, y, z, angle } = sampleTrack(track, travel, lane)
  return Object.assign(d, {
    x,
    y,
    z,
    yaw: angle,
    travel,
    lane,
    checkpoint: Math.max(0, Math.floor(travel * gatesPerLap)),
    surface: projectTrack(track, x, z).surface,
  })
}

// A test driver uses only gas, the wheel and the drift button. Aim a short
// distance into the bend and let the actual tyres carry the kart through it.
function pilot(d: Driver, track: TrackId) {
  const ahead = sampleTrack(track, d.travel + (9 + Math.abs(d.speed) * 0.21) / course(track).length)
  const dx = ahead.x - d.x,
    dz = ahead.z - d.z
  const error = Math.atan2(dx, -dz) - d.yaw + d.slip
  const curvature = (2 * Math.sin(error)) / Math.hypot(dx, dz)
  const drift = Math.abs(curvature) > 0.013
  const steer = Math.max(-1, Math.min(1, curvature * (drift ? 10.6 : 15.5)))
  return { ...throttle, steer, drift }
}
function startRace(count = 2, options: Partial<Settings> = {}) {
  const p = party(count)
  p.start('kart')
  p.ok({ type: 'kartSetup', ...settings, ...options })
  p.next()
  p.tick()
  return { ...p, g: p.state('kart'), now: p.r.phaseStartedAt }
}

describe('Kart room themes', () => {
  it.each(trackIds)(
    'switches the %s sky in place and restores the original Christmas scene',
    (track) => {
      // Only the glow and snow sprites need a canvas. Build the real sky and
      // scene graph without a browser or GPU.
      vi.stubGlobal('document', {
        createElement: () => ({
          getContext: () => ({
            createRadialGradient: () => ({ addColorStop() {} }),
            fillRect() {},
            beginPath() {},
            arc() {},
            fill() {},
          }),
        }),
      })
      const scene = new Scene()
      try {
        buildSky(scene, new Shapes(new Palette()), track)
      } finally {
        vi.unstubAllGlobals()
      }
      const snow = scene.children.find((o) => o instanceof Points)!
      const dome = scene.children.find(
        (o) => o instanceof Mesh && o.material instanceof ShaderMaterial,
      ) as Mesh
      const sky = (dome.material as ShaderMaterial).uniforms
      const original = trackThemes[track]
      const fog = scene.fog as Fog
      const distances = [fog.near, fog.far]
      const update = roomAtmosphere(scene, track)
      const layers = scene.children.filter((o) => o instanceof Points)
      expect(layers).toHaveLength(2)
      expect(layers[1].geometry).toBe(snow.geometry)
      const colors = new Set<string>()
      for (const id of [...themeIds, 'christmas'] as const) {
        update(id, 1 / 60, 720)
        expect(snow.visible).toBe(id === 'christmas')
        expect(layers.filter((o) => o.visible)).toHaveLength(1)
        expect([fog.near, fog.far]).toEqual(distances)
        colors.add(sky.zenith.value.getHexString())
        if (id === 'newyears')
          expect(dome.children.some((o) => o instanceof Points && o.visible)).toBe(true)
      }
      expect(colors.size).toBe(themeIds.length)
      expect('#' + sky.zenith.value.getHexString()).toBe(original.zenith)
      expect('#' + sky.horizon.value.getHexString()).toBe(original.horizon)
      expect('#' + scene.fog?.color.getHexString()).toBe(original.mist)
      expect(scene.children.filter((o) => o instanceof Points)).toHaveLength(2)
    },
  )
})

describe('Sleigh Kart course geometry and local driving', () => {
  it('splits the eight original routes into two complete, disjoint cups', () => {
    expect([...cupTracks(0), ...cupTracks(1)]).toEqual(trackIds)
    expect(new Set(trackIds.map((id) => tracks[id].name)).size).toBe(8)
  })
  it('cuts the complete ice road out of the Frostbite snow floor', () => {
    const floor = new Mesh(lakeSnow())
    const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
    const w = tracks.frostbite.halfWidth
    for (let i = 0; i < roadSteps; i++) {
      for (const lane of [-w - 2, -w - 1.5, 0, w + 1.5, w + 2]) {
        const p = sampleTrack('frostbite', (i + 0.5) / roadSteps, lane)
        // ShapeGeometry is in XY before Sky rotates the mesh into XZ.
        ray.ray.origin.set(p.x, -p.z, 1)
        expect(ray.intersectObject(floor).length > 0).toBe(Math.abs(lane) > w + 1.5)
      }
    }
    floor.geometry.dispose()
    if (!Array.isArray(floor.material)) floor.material.dispose()
  })
  it.each(trackIds)('keeps snow and scenery clear of the entire %s road', (track) => {
    const { halfWidth, edge } = tracks[track]
    const { samples, length } = course(track)
    const verge = edge === 'snow' ? snowWidth : 0
    const layout = sceneryLayout(track)
    const peaks = mountains(track)
    expect(peaks).toHaveLength(track === 'starlight' ? 0 : 41)
    expect(layout.stars.length || layout.verges.length).toBeGreaterThan(0)
    if (track !== 'starlight') {
      expect(layout.houses.length).toBeGreaterThan(0)
      expect(layout.mounds.length).toBeGreaterThan(0)
    }
    // Check the whole horizontal footprint regardless of elevation. A tall
    // mountain's centre may be well clear while its base covers a hairpin.
    const props = [...peaks, ...Object.values(layout).flat()]
    const intrusions = props.filter(({ x, z, radius }) => {
      const distance = Math.abs(projectTrack(track, x, z).lane)
      return distance < halfWidth + verge + radius + 5 - 1e-6
    })
    expect(intrusions).toEqual([])
    for (const side of [-1, 1]) {
      const mesh = snowGeometry(track, side)
      if (!mesh) {
        expect(edge).not.toBe('snow')
        continue
      }
      const pos = mesh.getAttribute('position')
      const stride = pos.count / (roadSteps + 1)
      expect(stride).toBeGreaterThan(1)
      let minClearance = Infinity,
        minRemote = Infinity,
        maxExcess = -Infinity
      for (let i = 0; i < pos.count; i++) {
        const u = Math.floor(i / stride) / roadSteps
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i)
        const nearest = projectTrack(track, x, z, u)
        if (y > nearest.y - 0.5)
          minClearance = Math.min(minClearance, Math.abs(nearest.lane) - halfWidth)
        const p = sampleTrack(track, u)
        const curvature =
          (side *
            angleDelta(
              sampleTrack(track, u + 0.5 / roadSteps).angle -
                sampleTrack(track, u - 0.5 / roadSteps).angle,
            ) *
            roadSteps) /
          length
        maxExcess = Math.max(maxExcess, Math.hypot(p.x - x, p.z - z) - 0.72 / Math.max(0.001, curvature))
        if (y <= -2.5) continue
        for (const [j, q] of samples.entries()) {
          const delta = Math.abs(j / samples.length - u)
          if (Math.min(delta, 1 - delta) >= 0.04)
            minRemote = Math.min(minRemote, (x - q.x) ** 2 + (z - q.z) ** 2)
        }
      }
      expect(maxExcess).toBeLessThan(0.0001)
      expect(Math.sqrt(minRemote)).toBeGreaterThanOrEqual(halfWidth + snowWidth + 2)
      expect(minClearance).toBeGreaterThanOrEqual(1.5)
      expect(minClearance).toBeLessThan(2)
      mesh.dispose()
    }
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
      drive(d, { ...controls, steer: 0.29, drift: true }, settings, (i * 1000) / 60, 1 / 60)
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
    expect(d.drift).toBeCloseTo(0.1)
    expect(driftLevel(d.drift)).toBe(0)
    d.boostUntil = 3200
    for (let i = 121; i < 192; i++)
      drive(d, { ...controls, steer: 0.55, drift: true }, settings, (i * 1000) / 60, 1 / 60)
    expect(d.drift).toBeCloseTo(0.1)
  })
  it.each(trackIds)('Manual Gas waits for the gas pedal on %s', (track) => {
    const d = gridDriver(track, 0)
    const initial = { ...d }
    for (let i = 1; i <= 600; i++) drive(d, manual, { ...settings, track }, (i * 1000) / 60, 1 / 60)
    expect(d).toEqual(initial)
    drive(d, { ...manual, drift: true, assist: true }, { ...settings, track }, 10017, 1 / 60)
    expect(d.speed).toBe(0)
    drive(d, throttle, { ...settings, track }, 10034, 1 / 60)
    expect(d.speed).toBeGreaterThan(0)
  })
  it.each(trackIds)('auto-accelerates straight off the first bend without steering on %s', (track) => {
    const d = gridDriver(track, 0)
    const { x, z, yaw } = d
    for (let i = 1; i < 600 && d.surface === 'road'; i++)
      drive(d, controls, { ...settings, track }, (i * 1000) / 60, 1 / 60)
    expect(d.yaw).toBe(yaw)
    expect(d.z).toBeLessThan(z - 45)
    const edge = tracks[track].edge
    expect(d.surface).toBe(edge === 'rail' ? 'wall' : edge === 'snow' ? 'offroad' : 'void')
    if (edge === 'snow') expect(d.x).toBeCloseTo(x, 10)
    if (edge === 'rail') {
      expect(d.wallUntil).toBeGreaterThan(0)
      expect(d.speed).toBeLessThan(cruise(track) * 0.5)
      const lane = Math.abs(d.lane)
      drive(d, controls, { ...settings, track }, d.wallUntil - 243, 1 / 60)
      expect(Math.abs(d.lane)).toBeLessThan(lane)
      expect(d.yaw).toBe(yaw)
    }
  })
  it.each(trackIds)(
    'manual gas, steering and drift finish two clean laps ahead of Kid Assist on %s',
    (track) => {
      const manual = gridDriver(track, 0)
      const assisted = gridDriver(track, 0)
      let charged = false,
        clean = true
      for (let i = 1; i <= 60 * 80 && !assisted.finishedAt; i++) {
        const now = (i * 1000) / 60
        drive(manual, pilot(manual, track), { ...settings, track }, now, 1 / 60)
        drive(assisted, { ...controls, assist: true }, { ...settings, track }, now, 1 / 60)
        clean &&= manual.surface === 'road'
        charged ||= driftLevel(manual.drift) > 0
      }
      expect(clean).toBe(true)
      expect(charged).toBe(true)
      expect(manual.travel).toBe(2)
      expect(manual.checkpoint).toBe(2 * gatesPerLap)
      expect(manual.finishedAt).toBeGreaterThan(0)
      expect(manual.finishedAt).toBeLessThan(assisted.finishedAt)
      expect(projectileSpeed('snowball', track)).toBeCloseTo(cruise(track) * 2)
      expect(projectileSpeed('cane', track)).toBeGreaterThan(cruise(track) * 2)
      expect(projectileSpeed('fruitcake', track)).toBe(0)
    },
  )
  it('caps Kid Assist at 92 percent cruise and coasts to a stop when gas is released', () => {
    const d = gridDriver(settings.track, 0)
    const assisted = structuredClone(d)
    for (let i = 1; i <= 90; i++) {
      drive(d, throttle, settings, (i * 1000) / 60, 1 / 60)
      drive(assisted, { ...controls, assist: true }, settings, (i * 1000) / 60, 1 / 60)
    }
    expect(d.speed).toBeCloseTo(cruise(settings.track))
    expect(assisted.speed / d.speed).toBeCloseTo(0.92, 6)
    drive(d, manual, settings, 1517, 1 / 60)
    expect(d.speed).toBeGreaterThan(0)
    expect(d.speed).toBeLessThan(cruise(settings.track))
    for (let i = 92; i <= 250; i++) drive(d, manual, settings, (i * 1000) / 60, 1 / 60)
    expect(d.speed).toBe(0)
  })
  it('lets a child toggle Kid Assist to drive out of a deep snowbank', () => {
    const d = gridDriver(settings.track, 0)
    for (let i = 1; i <= 420; i++) drive(d, throttle, settings, (i * 1000) / 60, 1 / 60)
    expect(d.surface).toBe('offroad')
    expect(Math.abs(d.lane)).toBeGreaterThan(20)
    for (let i = 421; i <= 720; i++)
      drive(d, { ...controls, assist: true }, settings, (i * 1000) / 60, 1 / 60)
    expect(d.surface).toBe('road')
    expect(d.speed).toBeGreaterThan(20)
  })
  it('drifts with automatic throttle, a tighter arc and a real slip angle', () => {
    const d = gridDriver(settings.track, 0)
    const normal = structuredClone(d)
    for (let i = 1; i <= 60; i++) {
      drive(d, { ...controls, drift: true, steer: 0.6 }, settings, (i * 1000) / 60, 1 / 60)
      drive(normal, { ...throttle, steer: 0.6 }, settings, (i * 1000) / 60, 1 / 60)
    }
    expect(d.speed).toBeCloseTo(normal.speed)
    expect(d.yaw).toBeGreaterThan(normal.yaw)
    expect(d.slip).toBeGreaterThan(0.1)
    const { x, z } = d
    drive(d, { ...controls, drift: true, steer: 0.6 }, settings, 1017, 1 / 60)
    expect(Math.atan2(d.x - x, z - d.z)).toBeCloseTo(d.yaw - d.slip, 6)
  })
  it('slows in deep snow unless using Cocoa or Star, charges on a pad, and separates nearby sleighs', () => {
    const track = settings.track
    const d = placeDriver(gridDriver(track, 1), track, 0.01, 17)
    d.speed = cruise(track)
    const cocoa = { ...d, boostUntil: 2000 },
      star = { ...d, shieldUntil: 2000 }
    for (let i = 1; i <= 20; i++)
      for (const driver of [d, cocoa, star]) drive(driver, throttle, settings, (i * 1000) / 60, 1 / 60)
    expect(d.surface).toBe('offroad')
    expect(d.speed).toBeCloseTo(cruise(track) * 0.45)
    expect(cocoa.speed).toBeGreaterThan(cruise(track))
    expect(star.speed).toBeGreaterThan(cruise(track))
    placeDriver(d, track, 0.13992, 3)
    d.speed = 25
    drive(d, throttle, settings, 400, 1 / 60)
    expect(d.boostUntil).toBe(1460)
    const other = { ...d }
    avoidTraffic(d, 1, [other, d], track, 1 / 60)
    expect(d.lane).toBeGreaterThan(other.lane)
    expect(Math.hypot(d.x - other.x, d.z - other.z)).toBeGreaterThan(0.1)
  })
  it('drops below Starlight for a 1.2 second rescue and never drops an assisted driver', () => {
    const d = gridDriver('starlight', 1),
      a = structuredClone(d)
    const game = { ...settings, track: 'starlight' as const }
    let at = 0
    for (let i = 1; i < 600; i++) {
      drive(a, { ...controls, steer: 1, assist: true }, game, (i * 1000) / 60, 1 / 60)
      if (!d.rescueUntil) {
        at = (i * 1000) / 60
        drive(d, throttle, game, at, 1 / 60)
      }
    }
    expect(d.rescueUntil - at).toBeCloseTo(1200)
    expect(a.rescueUntil).toBe(0)
    expect(Math.abs(a.lane)).toBeLessThan(tracks.starlight.halfWidth)
    const height = d.y,
      travel = d.travel
    drive(d, controls, game, at + 500, 1 / 60)
    expect(d.y).toBeLessThan(height - 6)
    expect(poseFor(game.track, 2, d).rescue).toBe(true)
    drive(d, controls, game, at + rescueTime, 1 / 60)
    expect(d.lane).toBeCloseTo(0)
    expect(d.travel).toBe(travel)
    expect(d.surface).toBe('road')
    expect(poseFor(game.track, 2, d).rescue).toBe(false)
  })
  it.each(['gas', 'drift'] as const)(
    'steers out of an outer snowbank with %s in under 4.5s',
    (pedal) => {
      const { track } = settings
      const d = gridDriver(track, 0)
      let frame = 0
      const step = (input: typeof controls) => drive(d, input, settings, (++frame * 1000) / 60, 1 / 60)
      while (frame < 900 && Math.abs(d.lane) < edgeLimit(track) - 0.1) step(throttle)
      for (let i = 0; i < 240; i++) step(throttle)
      expect(d.surface).toBe('offroad')
      expect(Math.abs(d.speed)).toBeLessThan(3)
      const start = frame
      while (frame - start < 270 && (d.surface !== 'road' || d.speed < 15)) {
        const ahead = sampleTrack(track, d.travel + 12 / course(track).length)
        const error = angleDelta(Math.atan2(ahead.x - d.x, d.z - ahead.z) - d.yaw)
        step({ ...controls, [pedal]: true, steer: error * 3 })
      }
      expect(frame - start).toBeLessThan(270)
    },
  )
  it('suppresses the reverse warning while braking and never awards a lap for recrossing the grid', () => {
    const d = gridDriver(settings.track, 0)
    let tick = 0
    const run = (n: number, input: typeof controls) => {
      for (let i = 0; i < n; i++) drive(d, input, settings, (++tick * 1000) / 60, 1 / 60)
    }
    run(60, throttle)
    expect(d.travel).toBeGreaterThan(0)
    run(210, { ...controls, brake: true })
    expect(d.speed).toBeLessThan(0)
    expect(d.travel).toBeLessThan(0)
    expect(d.wrongWay).toBe(false)
    run(1, controls)
    expect(d.wrongWay).toBe(true)
    run(110, throttle)
    expect(d.travel).toBeGreaterThan(0)
    expect(driverLap(d, 2)).toBe(1)
    expect(d.checkpoint).toBe(0)
    expect(d.finishedAt).toBe(0)
    expect(d.wrongWay).toBe(false)
    d.yaw = Math.PI
    run(1, throttle)
    expect(d.wrongWay).toBe(true)
  })
})

describe('local controllers and network reconciliation', () => {
  it('restores the world pose and earned lap of a saved lane-only race on reconnect', () => {
    const p = startRace(1)
    const d = p.g.entries.p1.driver
    Object.assign(d, { travel: 1.37, lane: 3, item: 'star', speed: 24, boostUntil: p.now + 700 })
    for (const field of ['x', 'y', 'z', 'yaw', 'checkpoint', 'surface', 'slip'])
      Reflect.deleteProperty(d, field)
    const session = new Session(p.get('kart', 'p1'), 'p1')
    const point = sampleTrack(p.g.track, 1.37, 3)
    expect(session.me.x).toBeCloseTo(point.x, 2)
    expect(session.me.z).toBeCloseTo(point.z, 2)
    expect(session.me.yaw).toBeCloseTo(point.angle, 3)
    expect(driverLap(session.me, 2)).toBe(2)
    expect(session.me).toMatchObject({
      item: 'star',
      speed: 24,
      boostUntil: p.now + 700,
      surface: 'road',
    })
  })
  it.each([0.86728515625, -0.13271484375])(
    'pins every rescue frame to its takeoff point on a tight inside corner at %s',
    (travel) => {
      const track = 'starlight'
      const p = startRace(1, { track })
      const entry = p.g.entries.p1
      placeDriver(entry.driver, track, travel, -8)
      const start = p.now + 100
      const local = { ...entry.driver, surface: 'void' as const, rescueUntil: start + rescueTime }
      for (let ms = 0; ms <= rescueTime; ms += 60) {
        drive(local, controls, p.g, start + ms, 1 / 60)
        p.send(poseFor(track, 2, local), 'p1', start + ms)
        expect(entry.lastPose).toBe(start + ms)
        expect(entry.driver.y).toBeCloseTo(local.y, 2)
      }
      expect(entry.driver.travel).toBeCloseTo(travel, 5)
      expect(entry.driver.rescueUntil).toBe(0)
      expect(entry.driver.surface).toBe('road')
    },
  )
  it('keeps the earned lap through a long reverse and cannot count it twice', () => {
    const p = startRace(1)
    const entry = p.g.entries.p1
    const local = { ...placeDriver(entry.driver, p.g.track, 1.002) }
    let low = 1
    for (let i = 1; i <= 420; i++) {
      const now = p.now + (i * 1000) / 60
      drive(local, { ...controls, brake: i <= 240, gas: i > 240 }, p.g, now, 1 / 60)
      if (i % 4 !== 0) continue
      const c = poseFor(p.g.track, 2, local)
      expect(c.lap).toBe(2)
      p.send(c, 'p1', now)
      expect(entry.lastPose).toBe(now)
      low = Math.min(low, entry.driver.travel)
    }
    expect(low).toBeLessThan(0.97)
    expect(entry.driver.travel).toBeGreaterThan(1)
    expect(entry.driver.checkpoint).toBe(gatesPerLap)
    expect(entry.driver.finishedAt).toBe(0)
    expect(p.r.phase).toBe('racing')
  })
  it.each(trackIds)('waits for GO then accelerates without a launch or steering on %s', (track) => {
    const p = party(1)
    p.start('kart')
    p.ok({ type: 'kartSetup', ...settings, track })
    p.next()
    const session = new Session(p.get('kart', 'p1'), 'p1')
    const { x, z, yaw } = session.me
    const end = p.r.phaseEndsAt!
    const send = vi.fn()
    session.ready(false, true)
    session.step(end - 3000, send)
    session.step(end - 500, send)
    expect(session.me).toMatchObject({ speed: 0, x, z, yaw })
    expect(send).not.toHaveBeenCalled()
    p.tick()
    session.update(p.get('kart').frame)
    session.ready(true, true)
    session.step(end + 100, send)
    expect(session.me).toMatchObject({ x, yaw, steer: 0, boostUntil: 0, stallUntil: 0 })
    expect(session.me.speed).toBeGreaterThan(0)
    expect(session.me.z).toBeLessThan(z)
  })
  it.each([false, true])(
    'requires the correct Rocket Start hold through GO (manualGas=%s)',
    (manualGas) => {
      function start(held: number, action: 'hold' | 'release' | 'wrong' | 'brake' = 'hold') {
        const p = party(1)
        p.start('kart')
        p.ok({ type: 'kartSetup', ...settings })
        p.next()
        const end = p.r.phaseEndsAt!
        const session = new Session(p.get('kart', 'p1'), 'p1')
        session.ready(false, true)
        const send = (c: Command) => p.send(c, 'p1', end)
        session.controls.manualGas = manualGas
        const key = manualGas !== (action === 'wrong') ? 'gas' : 'drift'
        session.controls[key] = true
        session.step(end - held, send)
        expect(session.me.speed).toBe(0)
        if (action === 'release') session.controls[key] = false
        if (action === 'brake') session.controls.brake = true
        p.tick()
        session.update(p.get('kart').frame)
        session.ready(true, true)
        session.step(end, send)
        const d = session.me
        return { d, server: p.state('kart').entries.p1.driver, end }
      }
      for (const held of [2000, 1350, 500]) {
        const { d, server, end } = start(held)
        expect(d.boostUntil).toBe(end + rocketTime)
        expect(server.boostUntil).toBe(d.boostUntil)
        expect(d.speed).toBeGreaterThan(cruise(settings.track) * 0.9)
      }
      const early = start(3200)
      expect(early.d.stallUntil).toBeGreaterThan(early.end)
      expect(early.d.speed).toBe(0)
      expect(early.d.boostUntil).toBe(0)
      expect(start(1200, 'release').d.boostUntil).toBe(0)
      expect(start(1200, 'wrong').d.boostUntil).toBe(0)
      expect(start(1200, 'brake').d.boostUntil).toBe(0)
    },
  )
  it('combines touch and keyboard gas, steering, drift and reverse and clears them on blur', () => {
    const session = new Session(startRace().get('kart'), 'p1')
    for (const key of ['Space', 'ShiftLeft', 'ShiftRight']) {
      session.keys.add(key)
      expect(session.input).toMatchObject({ drift: true, gas: false })
      session.clearInput()
    }
    for (const key of ['KeyW', 'ArrowUp']) {
      session.keys.add(key)
      expect(session.input.gas).toBe(true)
      session.clearInput()
    }
    session.keys.add('KeyS')
    session.keys.add('ArrowLeft')
    expect(session.input).toMatchObject({ brake: true, steer: -1 })
    session.clearInput()
    session.controls.drift = true
    session.keys.add('KeyD')
    expect(session.input).toMatchObject({ gas: false, drift: true, steer: 1 })
    session.clearInput()
    expect(session.input).toEqual({ ...controls, manualGas: false })
  })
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
    session.controls.gas = true
    session.ready(true, true)
    session.step(p.now - 10, send)
    session.step(p.now + 11, send)
    session.step(p.now + 40, send)
    expect(session.me.yaw).toBeGreaterThan(0)
    expect(sent).toHaveLength(1)
    for (let i = 1; i <= 60; i++) session.step(p.now + 40 + (i * 1000) / 60, send)
    expect(session.me.lane).toBeGreaterThan(initial)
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
  it.each(trackIds)(
    'accepts every manual %s pose through two laps with live frame feedback',
    (track) => {
      const p = startRace(1, { track })
      const session = new Session(p.get('kart', 'p1'), 'p1')
      const entry = p.g.entries.p1
      session.ready(true, true)
      let sent = 0,
        rejected = 0,
        offTrack = 0
      for (let i = 1; i <= 60 * 75 && p.r.phase === 'racing'; i++) {
        const now = p.now + (i * 1000) / 60
        session.controls = pilot(session.me, track)
        session.step(now, (c) => {
          if (c.type !== 'kartPose') throw Error('Unexpected command')
          sent++
          p.send(c, 'p1', now)
          if (entry.lastPose !== now) rejected++
          if (entry.driver.surface !== 'road') offTrack++
        })
        if (i % 4 === 0) {
          p.g.simulatedAt = now
          session.update(frame(p.r, p.g))
        }
      }
      expect(sent).toBeGreaterThan(750)
      expect(rejected).toBe(0)
      expect(offTrack).toBe(0)
      expect(entry.driver.checkpoint).toBe(2 * gatesPerLap)
      expect(entry.driver.finishedAt).toBeGreaterThan(p.now)
      expect(p.g.stats.p1.drift).toBeGreaterThan(1)
      expect(p.r.phase).toBe('awards')
    },
  )
  it.each(['evergreen', 'workshop', 'starlight'] as const)(
    'accepts world poses on %s through a missed turn, impact or fall, and reverse',
    (track) => {
      const p = startRace(1, { track })
      const session = new Session(p.get('kart', 'p1'), 'p1')
      session.ready(true, true)
      const entry = p.g.entries.p1
      let rejected = 0,
        backedUp = false,
        hitEdge = false
      for (let i = 1; i <= 60 * 10; i++) {
        const now = p.now + (i * 1000) / 60
        session.controls.brake = i > 360
        session.step(now, (c) => {
          if (c.type !== 'kartPose') throw Error('Expected kart pose')
          p.send(c, 'p1', now)
          if (entry.lastPose !== now) rejected++
          const d = entry.driver
          hitEdge ||= Math.abs(d.lane) > tracks[track].halfWidth + 5 || !!d.wallUntil || !!d.rescueUntil
          backedUp ||= d.speed < -2
        })
        p.g.simulatedAt = now
        if (i % 4 === 0) session.update(frame(p.r, p.g))
      }
      expect(hitEdge).toBe(true)
      expect(backedUp).toBe(true)
      expect(rejected).toBe(0)
      expect(entry.driver.finishedAt).toBe(0)
    },
  )
  it.each([250, 400, 800])(
    'accepts every queued pose after a %i ms Wi-Fi stall without snapping back',
    (stall) => {
      for (const track of ['evergreen', 'starlight'] as const) {
        for (const boost of [false, true]) {
          const p = startRace(1, { track })
          const session = new Session(p.get('kart', 'p1'), 'p1')
          session.ready(true, true)
          const server = p.g.entries.p1.driver
          const poses: { at: number; pose: Extract<Command, { type: 'kartPose' }> }[] = []
          const frames: { at: number; data: ReturnType<typeof frame> }[] = []
          const start = p.now + 6000
          const arrival = (now: number) => Math.max(now + 30, now >= start ? start + stall : 0)
          for (let i = 1; i <= 480; i++) {
            const now = p.now + (i * 1000) / 60
            if (boost && i === 359) session.me.boostUntil = server.boostUntil = now + 2360
            Object.assign(session.controls, pilot(session.me, track))
            session.step(now, (c) => {
              if (c.type === 'kartPose') poses.push({ at: arrival(now), pose: c })
            })
            while (poses.length && poses[0].at <= now) {
              const { pose } = poses.shift()!
              p.send(pose, 'p1', now)
              expect([server.x, server.z]).toEqual([pose.x, pose.z])
            }
            if (i % 4 === 0) {
              simulate(p.r, p.g, now)
              frames.push({ at: arrival(now), data: frame(p.r, p.g) })
            }
            while (frames.length && frames[0].at <= now) {
              const { x, z } = session.me
              session.update(frames.shift()!.data)
              expect([session.me.x, session.me.z]).toEqual([x, z])
            }
          }
        }
      }
    },
  )
  it('does not let reversals, repeated start crossings, forged checkpoints or lateral teleports win', () => {
    const p = startRace(1)
    const d = p.g.entries.p1.driver
    const local = { ...d }
    let deepReverse = false
    for (let i = 1; i <= 600; i++) {
      const now = p.now + (i * 1000) / 60
      const braking = i > 60 && i < 380
      drive(local, { ...controls, gas: !braking, brake: braking }, p.g, now, 1 / 60)
      if (i % 4) continue
      const pose = poseFor(p.g.track, 2, local)
      if (!parseMessage(JSON.stringify({ ...pose, turn: p.r.turn }))) throw Error('Invalid pose')
      p.send(pose, 'p1', now)
      deepReverse ||= d.travel < -0.03
    }
    expect(deepReverse).toBe(true)
    expect(d.travel).toBeGreaterThan(0)
    expect(d.checkpoint).toBe(0)
    expect(driverLap(d, 2)).toBe(1)
    const actual = { ...d }
    const now = p.now + 10005
    p.send({ ...poseFor(p.g.track, 2, d), lap: 2, progress: 1 }, 'p1', now)
    p.send(poseFor(p.g.track, 2, placeDriver({ ...d }, p.g.track, d.travel, 18)), 'p1', now)
    expect(d).toEqual(actual)
    placeDriver(d, p.g.track, 1.999)
    d.checkpoint = 1
    p.send(poseFor(p.g.track, 2, placeDriver({ ...d }, p.g.track, 2)), 'p1', now + 1000)
    expect(d.finishedAt).toBe(0)
    expect(p.r.phase).toBe('racing')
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
  it('keeps both bronze drivers when the last race breaks the display order of a cup tie', () => {
    const p = startRace(4, { mode: 'cup' })
    for (let race = 0; race < 4; race++) {
      if (race) {
        p.next()
        p.tick()
      }
      const order = race < 2 ? p.ids : ['p1', 'p2', 'p4', 'p3']
      order.forEach((id, i) => (p.g.entries[id].driver.travel = 1.5 - i * 0.1))
      p.tick()
    }
    expect(p.r.phase).toBe('awards')
    expect(p.r.podium).toEqual(['p1', 'p2', 'p4', 'p3'])
    expect(
      p.r.players.map((player) => player.stars - p.r.awards.filter((a) => a.id === player.id).length),
    ).toEqual([3, 2, 1, 1])
  })
  it('sets bot pace from both ends of the human pack', () => {
    const speeds = (leader: number, trailer: number) => {
      const { r, g, now } = startRace(2, { bots: true })
      g.entries.p1.driver.travel = leader
      g.entries.p2.driver.travel = trailer
      // Identical starting positions across the three trials isolate catch-up from road geometry.
      const bots = g.grid.filter((p) => p.bot).map(({ id }) => g.entries[id].driver)
      bots.forEach((d, i) => {
        placeDriver(d, g.track, 0.5, i * 4 - 6).speed = 20
      })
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
    const local = { ...d }
    const pose = (time: number, steer: number, drift: number) => {
      for (let tick = 0; tick < 6; tick++)
        drive(
          local,
          { ...throttle, steer, drift: !!drift },
          p.g,
          p.now + time - ((5 - tick) * 1000) / 60,
          1 / 60,
        )
      p.ok({ ...poseFor(p.g.track, 2, local), drift }, 'p1', p.now + time)
    }
    for (let i = 1; i <= 20; i++) pose(i * 100, 0, 4)
    expect(d.drift).toBeLessThan(0.35)
    pose(2100, 0, 0)
    expect(d.boostUntil).toBe(0)
    for (let i = 22; i <= 31; i++) pose(i * 100, 0.4, 4)
    pose(3200, 0.4, 0)
    const until = d.boostUntil
    expect(until).toBeGreaterThan(p.now + 3900)
    const credited = p.g.stats.p1.drift
    for (let i = 33; i <= 39; i++) pose(i * 100, -0.4, 4)
    expect(d.drift).toBe(0)
    expect(p.g.stats.p1.drift).toBe(credited)
    pose(3910, 0, 0)
    expect(d.boostUntil).toBe(until)
  })
  it.each([0, 1] as const)('awards 15/12/10/8/6/4 points and progresses cup %i exactly once', (cup) => {
    const { r, start, ok, send, tick, get, state, score } = party(6)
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
        expect(r.phaseEndsAt).toBeNull()
        expect(deadline(r)).toBe(Infinity)
        expect(expire(r, r.phaseStartedAt + 60000)).toBe(false)
        expect(send({ type: 'next' }, 'p2').error).toBeTruthy()
        expect(r.phase).toBe('standings')
        ok({ type: 'next' }, i % 2 ? undefined : 'p1')
      }
    }
    expect(r.phase).toBe('awards')
    expect(get('kart').standings[0]).toMatchObject({ id: 'p1', points: 60, races: 4 })
  })
  it('checks arc distance and finish on the server, opens a 15s grace finish, and ignores replays', () => {
    const { r, g, ok, now } = startRace()
    const d = g.entries.p1.driver
    const finish = poseFor(g.track, 2, placeDriver({ ...d, finishedAt: 1 }, g.track, 2))
    ok(finish, 'p1', now + 80)
    expect(d.finishedAt).toBe(0)
    placeDriver(d, g.track, 1.999)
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
    placeDriver(d, g.track, 1.999)
    p.ok(poseFor(g.track, 2, placeDriver({ ...d }, g.track, 2)), 'p1')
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
    ok(poseFor(g.track, 2, placeDriver({ ...d }, g.track, 0.056)), 'p1', now + 2400)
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

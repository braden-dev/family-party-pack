import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { runnerImport } from 'vite'
import { WebSocket } from 'ws'

// Use the same track and fixed-step driving code as the handhelds. Send one
// pose for every three physics ticks, plus a ping to stress both budgets.
const {
  module: { drive, poseFor, unpackDriver },
} = await runnerImport('./src/shared/games/kart.ts', { configFile: false })
const origin = process.env.PARTY_ORIGIN ?? 'http://127.0.0.1:8787'
const result = await fetch(origin + '/api/rooms', { method: 'POST', headers: { Origin: origin } })
assert.equal(result.status, 200)
const cookie = result.headers.get('set-cookie').split(';')[0]
const { code } = await result.json()
const endpoint = origin.replace(/^http/, 'ws') + '/api/rooms/' + code + '/ws?role='
const clients = []
const errors = []
async function until(predicate) {
  const deadline = Date.now() + 8000
  while (!predicate()) {
    assert.deepEqual(errors, [])
    assert(Date.now() < deadline, 'Timed out waiting for ' + predicate)
    await delay(15)
  }
}
async function connect(index, phase = 'lobby') {
  const tv = index === undefined
  const socket = new WebSocket(endpoint + (tv ? 'tv' : 'player&playerId=' + randomUUID()), {
    headers: { Origin: origin, ...(tv ? { Cookie: cookie } : {}) },
    handshakeTimeout: 5000,
  })
  const client = {
    socket,
    sizes: [],
    snapshots: 0,
    pings: 0,
    send(command) {
      socket.send(JSON.stringify({ ...command, turn: client.state?.turn }))
    },
  }
  clients.push(client)
  socket.on('message', (raw) => {
    const data = JSON.parse(raw)
    if (data.type === 'state') {
      client.state = data.state
      if (data.state.phase === 'racing') client.snapshots++
    }
    if (data.type === 'kartFrame') {
      client.latest = data
      client.sizes.push(raw.byteLength)
    }
    if (data.type === 'pong') client.pings++
    if (data.type === 'error') errors.push(data.message)
  })
  await once(socket, 'open')
  if (!tv) client.send({ type: 'join', name: 'Pilot ' + index, avatar: index, isSpectator: index === 6 })
  await until(() => client.state?.phase === phase)
  return client
}

try {
  const tv = await connect()
  const phones = []
  for (let i = 0; i < 6; i++) phones.push(await connect(i))
  await connect(6) // also verify relaying to spectators
  tv.send({ type: 'select', game: 'kart' })
  await until(() => tv.state.selected === 'kart')
  for (const phase of ['intro', 'setup', 'countdown', 'racing']) {
    tv.send({ type: phase === 'intro' ? 'start' : 'next' })
    await until(() => clients.every((c) => c.state.phase === phase))
  }
  const game = tv.state.game
  assert.equal(game.grid.length, 6)
  assert(game.grid.every((row) => !row.bot))
  const drivers = game.frame.poses.map(unpackDriver)
  const start = Date.now()
  for (let tick = 1; tick <= 100; tick++) {
    await delay(Math.max(0, start + tick * 50 - Date.now()))
    for (const [i, phone] of phones.entries()) {
      const controls = {
        steer: Math.sin(tick * 0.14 + i) * 0.24,
        drift: tick > 20 && tick < 46,
        brake: false,
        assist: true,
      }
      for (let step = 0; step < 3; step++)
        drive(drivers[i], controls, game, start + tick * 50 - ((2 - step) * 1000) / 60, 1 / 60)
      phone.send(poseFor(game.track, game.laps, drivers[i]))
      phone.send({ type: 'ping', sent: Date.now() })
    }
  }
  await until(() =>
    clients.every((c) => drivers.every((d, i) => Math.abs(c.latest?.poses[i][0] - d.travel) < 0.000001)),
  )
  await until(() => phones.every((phone) => phone.pings === 100))
  assert.deepEqual(errors, [])
  for (const client of clients) {
    assert.equal(client.snapshots, 1, 'A normal pose should never trigger a room snapshot')
    assert(client.sizes.length >= 60, 'Expected at least 12 frames per second')
    assert(Math.max(...client.sizes) < 1024, 'Expected a compact six-driver frame')
  }
  console.log(
    'PASS six racers, one TV and one spectator. 600 poses sent at 20 Hz per driver and 600 pings acknowledged.',
    {
      frames: tv.sizes.length,
      roomSnapshots: tv.snapshots,
      peakBytes: Math.max(...tv.sizes),
      averageBytes: Math.round(tv.sizes.reduce((sum, n) => sum + n, 0) / tv.sizes.length),
    },
  )
  const devices = clients.slice(1)
  const race = tv.state
  tv.socket.close()
  await until(() => devices.every((c) => c.state.pausedAt !== undefined))
  const frozen = devices.map((c) => c.sizes.length)
  // Even the Host Remote cannot skip the race while the TV is gone.
  phones[0].send({ type: 'next' })
  await delay(1250)
  assert.deepEqual(
    devices.map((c) => c.sizes.length),
    frozen,
    'The relay must freeze with the TV',
  )
  const restored = await connect(undefined, 'racing')
  await until(() =>
    devices.every((c, i) => c.state.pausedAt === undefined && c.sizes.length > frozen[i]),
  )
  const shift = restored.state.phaseStartedAt - race.phaseStartedAt
  assert(shift >= 1200, 'The TV outage must be excluded from elapsed time')
  assert.equal(restored.state.turn, race.turn)
  assert.equal(restored.state.phaseEndsAt - race.phaseEndsAt, shift)
  for (const device of devices) {
    assert.equal(device.latest.turn, race.turn)
    assert.equal(device.latest.endsAt, restored.state.phaseEndsAt)
    assert.deepEqual(
      device.latest.poses.map((p) => p[0]),
      tv.latest.poses.map((p) => p[0]),
    )
  }
  assert.deepEqual(errors, [])
  console.log('PASS relay froze for the TV and resumed all seven devices on the same lap and turn')
} finally {
  for (const client of clients) client.socket.close()
}

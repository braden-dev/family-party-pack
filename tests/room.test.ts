import { describe, expect, it } from 'vitest'
import { games, keys, validCode } from '../src/shared/catalog'
import { parseMessage } from '../src/worker/commands'
import { buildSnapshotFor, connection, deadline, expire, restoreRoom } from '../src/worker/engine'
import { finish } from '../src/worker/state'
import { party, phone, tv } from './party'

describe('one persistent room', () => {
  it('keeps tv and seat credentials out of every view and restores the same host on reconnect', () => {
    const { r, ids, ok, send, connect, snapshot } = party(3)
    expect(r.host).toBe('p1')
    expect(r.players.map((p) => p.name)).toEqual(['Cozy Penguin', 'Cozy Penguin 2', 'Cozy Penguin 3'])
    for (const id of [...ids, undefined]) expect(JSON.stringify(snapshot(id))).not.toContain('private-')
    expect(send({ type: 'select', game: 'sleigh' }, 'p2').error).toBeTruthy()
    expect(send({ type: 'promote', id: 'p3' }, 'p1').error).toBeTruthy()
    ok({ type: 'promote', id: 'p3' })
    r.players[2].score = 150
    connect('p3', false)
    expect(send({ type: 'start' }, 'p3').error).toBeTruthy()
    expect(connect('p3', true)).toBe(true)
    ok({ type: 'join', avatar: 5, name: 'Imposter', isSpectator: true }, 'p3')
    expect(snapshot('p3')).toMatchObject({ host: 'p3', me: 'p3' })
    expect(r.players).toHaveLength(3)
    expect(r.players[2]).toMatchObject({
      score: 150,
      avatar: 0,
      name: 'Cozy Penguin 3',
      connected: true,
      isSpectator: false,
    })
    ok({ type: 'select', game: 'stocking' }, 'p3')
    ok({ type: 'start' }, 'p3')
    ok({ type: 'lobby' }, 'p3')
    expect(r.phase).toBe('lobby')
    expect(r.players).toHaveLength(3)
    expect(r.players[2].score).toBe(0)
  })
  it('gives spectators cheers but no votes and requires actual players', () => {
    const { r, join, ok, send } = party(0)
    const watcher = join(true)
    expect(send({ type: 'start' }).error).toBeTruthy()
    expect(ok({ type: 'cheer', emoji: '👏' }, watcher).burst).toEqual({
      type: 'cheer',
      id: watcher,
      emoji: '👏',
    })
    expect(ok({ type: 'cheer', emoji: '👏' }, watcher).burst).toBeUndefined()
    ok({ type: 'spectate', watch: false }, watcher)
    const other = join(true)
    join()
    ok({ type: 'start' })
    ok({ type: 'next' })
    expect(send({ type: 'drawing', png: 'art' }, other).error).toBeTruthy()
    expect(send({ type: 'spectate', watch: false }, other).error).toBeTruthy()
    ok({ type: 'drawing', png: 'art' }, watcher)
    expect(r.phase).toBe('draw')
  })
  it('rejects actions from an unseated phone, including game controls', () => {
    const { send } = party(1)
    for (const verb of ['start', 'lobby', 'next'] as const)
      expect(send({ type: verb }, 'p8').error).toBeTruthy()
  })
  it.each(keys)('keeps %s in intro indefinitely, even if everyone is ready', (game) => {
    const p = party(3)
    p.ok({ type: 'select', game })
    p.ok({ type: 'start' })
    expect(p.r.phaseEndsAt).toBeNull()
    expect(deadline(p.r)).toBe(Infinity)
    for (const id of p.ids) p.ok({ type: 'ready', on: true }, id)
    expect(p.snapshot().ready).toEqual(p.ids)
    p.ok({ type: 'ready', on: false }, 'p3')
    expect(p.snapshot().ready).toEqual(['p1', 'p2'])
    expect(p.send({ type: 'next' }, 'p2').error).toBeTruthy()
    expect(expire(p.r, 1_000_000)).toBe(false)
    expect(p.r.phase).toBe('intro')
    p.ok({ type: 'next' }, 'p1', 1_001_000)
    expect(p.r.game?.id).toBe(game)
    expect(p.snapshot().ready).toEqual([])
    expect(p.send({ type: 'ready', on: true }, 'p2').error).toBeTruthy()
    p.ok({ type: 'lobby' })
    expect(p.snapshot().ready).toEqual([])
  })
  it('can expire a Wi-Fi lease while the guide stays open and recover from legacy room data', () => {
    const p = party(3)
    p.ok({ type: 'start' })
    p.connect('p3', false)
    p.grace()
    expect(p.r.phase).toBe('intro')
    expect(deadline(p.r)).toBe(Infinity)
    p.r.phaseEndsAt = 5000
    restoreRoom(p.r, 8000)
    expect(p.r.phaseEndsAt).toBeNull()
    Object.assign(p.r, { selected: 'retired' })
    restoreRoom(p.r, 9000)
    expect(p.r.selected).toBe('sketch')
    expect(p.r.phase).toBe('lobby')
    expect(p.r.players.length).toBe(3)
  })
  it.each(keys)(
    'finishes %s after host setup, survives storage cloning and replays without rejoining',
    (game) => {
      const { r, start, step, ok, snapshot } = party(Math.max(games[game].min, 3))
      start(game)
      if (game === 'kart') ok({ type: 'next' })
      for (let i = 0; i < 150 && r.phase !== 'awards'; i++) {
        expect(buildSnapshotFor(structuredClone(r), phone('p2'))).toEqual(snapshot('p2'))
        step()
      }
      expect(r.phase).toBe('awards')
      expect(r.phaseEndsAt).toBeNull()
      expect(r.round).toBe(r.rounds)
      ok({ type: 'start' }, 'p1')
      expect(r.phase).toBe('intro')
      ok({ type: 'lobby' })
      expect(r.game).toBeUndefined()
      expect(r.players.every((p) => p.connected)).toBe(true)
    },
  )
})

describe('wire validation', () => {
  it('accepts the printed alphabet and rejects ambiguous codes', () => {
    expect(validCode('A7HZ')).toBe(true)
    for (const code of ['O0IL', '1234', 'abcd', 'A78', 'ABCDE']) expect(validCode(code)).toBe(false)
  })
  it('accepts only supported square SketchPad dimensions within the image budget', () => {
    const drawing = (width: number, height = width, size = 0) => {
      const header = new DataView(new ArrayBuffer(8))
      header.setUint32(0, width)
      header.setUint32(4, height)
      // Only the signature, bounds and trailer are read by the room.
      const body =
        '\x89PNG\r\n\x1a\n\0\0\0\rIHDR' +
        String.fromCharCode(...new Uint8Array(header.buffer)) +
        'x'.repeat(size) +
        'IEND\xaeB\x60\x82'
      return parseMessage(
        JSON.stringify({ type: 'drawing', turn: 5, png: 'data:image/png;base64,' + btoa(body) }),
      )
    }
    for (const width of [48, 64, 128, 256, 384]) expect(drawing(width)).not.toBeNull()
    expect(drawing(65536)).toBeNull()
    expect(drawing(128, 384)).toBeNull()
    expect(drawing(384, 384, 15360)).toBeNull()
  })
  it('bounds names, artwork, input values, stale frames and unsupported actions', () => {
    for (const input of [
      'bad',
      'null',
      '[]',
      ' '.repeat(22100),
      ...[
        { type: 'start' },
        { type: 'claim', turn: 1 },
        { type: 'decision', turn: 1, choice: 'both' },
        { type: 'bluff', turn: 1, text: 'a'.repeat(43) },
        { type: 'ring', turn: 1, at: 123 },
        { type: 'ring', turn: 1, at: 123, bell: 3 },
        { type: 'sketchVote', turn: 1, index: -1 },
        { type: 'drawing', png: 'data:image/svg+xml;base64,abc', turn: 2 },
        { type: 'drawing', png: 'data:image/png;base64,aaa', turn: 2 },
        { type: 'join', name: 'x'.repeat(121), avatar: 1, isSpectator: false },
        { type: 'cheer', emoji: '👎' },
        { type: 'steal', index: 16, turn: 10 },
      ].map((v) => JSON.stringify(v)),
    ])
      expect(parseMessage(input)).toBeNull()
    expect(
      parseMessage(
        JSON.stringify({ type: 'join', avatar: 1, isSpectator: false, name: '…'.repeat(18) }),
      ),
    ).toMatchObject({
      command: { name: '.'.repeat(18) },
    })
    expect(
      parseMessage(
        JSON.stringify({ type: 'join', avatar: 1, isSpectator: false, name: '  Mom  ', score: 100 }),
      ),
    ).toEqual({
      command: { type: 'join', name: 'Mom', avatar: 1, isSpectator: false },
    })
  })
})

it('updates a name and portrait on the same seat, leaving hosts and other names intact', () => {
  const { r, ok, send, start, connect } = party(2)
  const edit = { type: 'profile', name: 'Cozy Penguin 2', avatar: 5 } as const
  ok(edit, 'p1')
  connect('p1', false)
  connect('p1', true)
  expect(r.players[0]).toMatchObject({ id: 'p1', name: 'Cozy Penguin 2 2', avatar: 5 })
  expect(r.host).toBe('p1')
  expect(r.players[1].name).toBe('Cozy Penguin 2')
  start('grinch')
  expect(send(edit, 'p2').error).toBeTruthy()
})
it.each([
  ['sleigh', 26],
  ['grinch', 4],
  ['choir', 4],
] as const)('rotates %s across replays and keeps its deck private', (game, size) => {
  const { r, start, next, ok, snapshot } = party(4)
  const seen = new Set<number>()
  const key = game === 'choir' ? game : game + ':general'
  start(game)
  for (let i = 0; i < size; i++) {
    const index = r.drawn![key]!.at(-1)!
    expect(index).toBeGreaterThanOrEqual(0)
    expect(index).toBeLessThan(size)
    seen.add(index)
    expect(snapshot()).not.toHaveProperty('drawn')
    const round = r.round
    while (r.round === round && r.phase !== 'awards') next()
    if (r.phase === 'awards') {
      ok({ type: 'start' })
      next()
    }
  }
  expect(seen.size).toBe(size)
})

describe('A full night at the lodge', () => {
  it('awards podium and ribbon stars once and carries them through replays and storage', () => {
    const p = party(4)
    p.join(true)
    p.start('sketch')
    p.r.players.forEach((q, i) => (q.score = i * 100))
    finish(p.r, 2000, [
      { title: 'First', value: 'a', tied: ['p3'] },
      { title: 'Second', value: 'b', tied: ['p3'] },
    ])
    expect(p.snapshot().podium).toEqual(['p4', 'p3', 'p2'])
    const stars = () => p.snapshot().players.map((q) => q.stars)
    expect(stars()).toEqual([0, 1, 4, 3, 0])
    p.next()
    p.ok({ type: 'start' })
    expect(stars()).toEqual([0, 1, 4, 3, 0])
    expect(p.r.players.every((q) => q.score === 0)).toBe(true)
    p.ok({ type: 'lobby' })
    p.start('sleigh')
    p.r.players[0].score = 150
    finish(p.r, 3000, [])
    const restored = structuredClone(p.r)
    restoreRoom(restored, 5000)
    expect(restored.players.map((q) => q.stars)).toEqual([3, 1, 4, 3, 0])
  })
  it.each([
    { scores: [400, 400, 400, 400, 400, 400], stars: [3, 3, 3, 3, 3, 3] },
    { scores: [400, 400, 300, 300, 200], stars: [3, 3, 1, 1, 0] },
    { scores: [400, 300, 300, 300, 200], stars: [3, 2, 2, 2, 0] },
  ])('shares podium places and stars across ties for $scores', ({ scores, stars }) => {
    const p = party(scores.length)
    p.start('sleigh')
    p.r.players.forEach((player, i) => (player.score = scores[i]))
    finish(p.r, 2000, [])
    expect(p.snapshot().podium).toEqual(p.ids.filter((_, i) => stars[i]))
    expect(p.snapshot('p2').podium).toEqual(p.snapshot().podium)
    expect(p.snapshot().players.map((player) => player.stars)).toEqual(stars)
  })
  it('hands the remote to the longest connected guest and restores only the original host', () => {
    const p = party(3)
    connection(p.r, phone('p2'), false, 2000)
    connection(p.r, phone('p2'), true, 2500)
    connection(p.r, phone('p1'), false, 3000)
    expect(expire(p.r, 9000)).toBe(true)
    expect(expire(p.r, 32999)).toBe(false)
    expect(p.r.host).toBe('p1')
    expect(expire(p.r, 33000)).toBe(true)
    expect(p.r.host).toBe('p3')
    connection(p.r, phone('p3'), false, 34000)
    expire(p.r, 64000)
    expect(p.r.host).toBe('p2')
    connection(p.r, phone('p3'), true, 65000)
    expect(p.r.host).toBe('p2')
    connection(p.r, phone('p1'), true, 66000)
    expect(p.r.host).toBe('p1')
    connection(p.r, phone('p1'), false, 67000)
    expire(p.r, 98000)
    p.ok({ type: 'promote', id: 'p3' })
    connection(p.r, phone('p1'), true, 99000)
    expect(p.r.host).toBe('p3')
  })
  it('allows only the TV at the shelf to remove seats, without recycling IDs or leaking credentials', () => {
    const p = party(3)
    const remove = { type: 'remove', id: 'p1' } as const
    expect(p.send(remove, 'p2').error).toBeTruthy()
    p.start('sleigh')
    expect(p.send(remove).error).toBeTruthy()
    p.ok({ type: 'lobby' })
    p.connect('p1', false)
    p.ok(remove)
    expect(p.r.host).toBe('p2')
    expect(p.r.grace).toEqual({})
    expect(p.snapshot('p1').me).toBeUndefined()
    expect(p.join()).toBe('p4')
    p.ok({ type: 'remove', id: 'p3' })
    expect(p.r.players.map((q) => q.id)).toEqual(['p2', 'p4'])
    expect(p.send({ type: 'start' }, 'p3').error).toBeTruthy()
  })
  it('freezes phase timers and inputs, even when player leases expire, until TV return', () => {
    const p = party(4)
    p.start('sleigh')
    p.next()
    const end = p.r.phaseEndsAt!
    const turn = p.r.turn
    expect(connection(p.r, tv, false, 3000)).toBe(true)
    expect(connection(p.r, tv, false, 4000)).toBe(false)
    expect(p.snapshot('p1').pausedAt).toBe(3000)
    expect(deadline(p.r)).toBe(Infinity)
    connection(p.r, phone('p1'), false, 5000)
    expire(p.r, 65000)
    expect(p.r.host).toBe('p2')
    expect(p.ok({ type: 'next' }, 'p2', 65000).ignore).toBe(true)
    expect(p.r.turn).toBe(turn)
    expect(p.r.phaseEndsAt).toBe(end)
    connection(p.r, tv, true, 103000)
    expect(p.snapshot('p2').pausedAt).toBeUndefined()
    expect(p.r.phaseEndsAt).toBe(end + 100000)
    expect(expire(p.r, end + 99999)).toBe(false)
    expect(expire(p.r, end + 100000)).toBe(true)
    expect(p.r.phase).toBe('truth')
  })
  it('preserves the debate last call and running race effects across a TV outage', () => {
    const p = party(3)
    p.start('grinch')
    p.next()
    p.next()
    for (const id of p.ids) p.ok({ type: 'accuse', id: id === 'p1' ? 'p2' : 'p1' }, id)
    const lock = deadline(p.r)
    connection(p.r, tv, false, 4000)
    connection(p.r, tv, true, 84000)
    expect(deadline(p.r)).toBe(lock + 80000)
    p.ok({ type: 'lobby' })
    p.start('kart')
    p.next()
    p.next()
    const g = p.state('kart')
    const d = g.entries.p1.driver
    d.boostUntil = 5000
    g.shots.push({ kind: 'cane', owner: 'p1', travel: 0, lane: 0, expires: 7500 })
    connection(p.r, tv, false, 4000)
    connection(p.r, tv, true, 34000)
    expect(d.boostUntil).toBe(35000)
    expect(g.shots[0].expires).toBe(37500)
    expect(g.simulatedAt).toBe(31000)
    expect(g.entries.p1.lastPose).toBe(31000)
  })
})

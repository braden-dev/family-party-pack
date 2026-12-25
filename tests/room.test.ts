import { describe, expect, it } from 'vitest'
import { games, keys, validCode } from '../src/shared/catalog'
import { parseMessage } from '../src/worker/commands'
import { buildSnapshotFor } from '../src/worker/engine'
import { party, phone } from './party'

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
    ok({ type: 'select', game: 'snow' }, 'p3')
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
    ok({ type: 'start' })
    ok({ type: 'next' })
    expect(send({ type: 'drawing', png: 'art' }, other).error).toBeTruthy()
    expect(send({ type: 'spectate', watch: false }, other).error).toBeTruthy()
    ok({ type: 'drawing', png: 'art' }, watcher)
    expect(r.phase).toBe('wave')
  })
  it('rejects actions from an unseated phone, including game controls', () => {
    const { send } = party(1)
    for (const verb of ['start', 'lobby', 'next'] as const)
      expect(send({ type: verb }, 'p8').error).toBeTruthy()
  })
  it('retains a player whose connection drops during the five second intro', () => {
    const { r, ok, tick, connect } = party(1)
    ok({ type: 'start' })
    connect('p1', false)
    tick()
    expect(r.phase).toBe('sketch')
    expect(r.grace.p1 - r.phaseStartedAt).toBe(1000)
    connect('p1', true)
    expect(r.grace).toEqual({})
  })
  it.each(keys)(
    'finishes %s on timers alone, survives storage cloning and replays without rejoining',
    (game) => {
      const { r, start, tick, ok, snapshot } = party(Math.max(games[game].min, 3))
      start(game)
      for (let i = 0; i < 50 && r.phase !== 'awards'; i++) {
        expect(buildSnapshotFor(structuredClone(r), phone('p2'))).toEqual(snapshot('p2'))
        tick()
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
  it('bounds names, artwork, input values, stale frames and unsupported actions', () => {
    for (const input of [
      'bad',
      'null',
      '[]',
      ' '.repeat(22100),
      ...[
        { type: 'start' },
        { type: 'claim', turn: 1 },
        { type: 'throw', turn: 1, tap: false, aim: 5, power: 0 },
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
  ['snow', 6],
  ['sleigh', 32],
  ['grinch', 6],
  ['choir', 4],
] as const)('rotates %s across replays and keeps its deck private', (game, size) => {
  const { r, start, next, ok, snapshot } = party(4)
  const seen = new Set<number>()
  start(game)
  for (let i = 0; i < size; i++) {
    const index = r.drawn![game]!.at(-1)!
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

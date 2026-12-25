import { describe, expect, it } from 'vitest'
import { assignLanes, chart, highway, noteName, songs, needsElf } from '../src/shared/games/choir'
import { party } from './party'

describe('The Terrible Bell Choir', () => {
  it('has four playable song charts and splits lanes by pitch', () => {
    expect(songs).toHaveLength(4)
    for (const song of songs.keys()) {
      const { notes, duration } = chart(song, 'bells')
      expect(notes.length).toBeGreaterThan(60)
      expect(duration).toBeGreaterThan(50000)
      expect(
        notes.every((n, i) => n.at < duration && (!i || n.at > notes[i - 1].at) && !!noteName(n.pitch)),
      ).toBe(true)
      for (const count of [0, 1, 2, 4, 8, 12]) {
        const ids = Array.from({ length: count }, (_, i) => 'p' + i)
        const lanes = assignLanes(song, ids)
        expect(lanes).toHaveLength(count)
        expect(lanes.every((l) => [1, 2].includes(l.pitches.length))).toBe(true)
        const events = highway({ song, lanes, instrument: 'bells' })
        expect(
          events.every(
            (n) => !n.owner || lanes.find((l) => l.id === n.owner)!.pitches.includes(n.pitch),
          ),
        ).toBe(true)
        expect(new Set(events.map((n) => n.owner).filter(Boolean)).size).toBe(count)
      }
    }
  })
  it('protects encore votes, tracks exact and late notes, rejects duplicate scoring and retains absent lanes', () => {
    const { r, ids, start, ok, get, connect, join, tick, score } = party(4)
    start('choir')
    ok({ type: 'song', index: 0 })
    ok({ type: 'shaker', on: true }, 'p4')
    tick()
    const song = get('choir')
    const notes = highway(song)
    const now = r.phaseStartedAt
    const first = notes.find((n) => !!n.owner)!
    const ring = ok({ type: 'ring', at: now + first.at }, first.owner, now + first.at + 80)
    expect(ring.burst).toMatchObject({
      type: 'ring',
      ring: { pitch: first.pitch, grade: 'Perfect!', points: 25 },
    })
    ok({ type: 'ring', at: now + first.at }, first.owner, now + first.at + 85)
    expect(score(first.owner!)).toBe(25)
    const second = notes.find((n) => n.owner && n.at > first.at + 4000)!
    const good = ok({ type: 'ring', at: now + second.at + 160 }, second.owner, now + second.at + 165)
    expect(good.burst).toMatchObject({ ring: { grade: 'Good!' } })
    expect(get('choir').hits).toEqual([first.index, second.index])
    const guest = join()
    expect(get('choir').shakers).toContain(guest)
    expect(ok({ type: 'ring', at: now + 200 }, guest, now + 200).burst).toMatchObject({
      ring: { grade: 'Jingle!' },
    })
    connect('p1', false)
    expect(get('choir').lanes).toEqual(song.lanes)
    connect('p1', true)
    expect(get('choir').lanes).toEqual(song.lanes)
    tick()
    tick()
    expect(r.round).toBe(2)
    expect(get('choir').song).not.toBe(0)
    ok({ type: 'instrument', vote: 'cats' }, ids[1])
    expect(get('choir').myVote).toBeUndefined()
    expect(get('choir', ids[0]).myVote).toBeUndefined()
    expect(get('choir', ids[1]).myVote).toBe('cats')
    tick()
    expect(get('choir').instrument).toBe('cats')
    tick()
    tick()
    expect(r.phase).toBe('awards')
  })
  it('fills unowned or absent notes immediately and idle lanes after two misses', () => {
    const notes = highway({ song: 0, instrument: 'bells', lanes: assignLanes(0, ['p1']) })
    const mine = notes.filter((n) => n.owner)
    const online = new Set(['p1'])
    expect(
      needsElf(
        notes,
        notes.find((n) => !n.owner)!,
        online,
        new Set(),
      ),
    ).toBe(true)
    expect(needsElf(notes, mine[0], new Set(), new Set())).toBe(true)
    expect(needsElf(notes, mine[0], online, new Set())).toBe(false)
    expect(needsElf(notes, mine[1], online, new Set())).toBe(false)
    expect(needsElf(notes, mine[2], online, new Set())).toBe(true)
    expect(needsElf(notes, mine[3], online, new Set([mine[2].index]))).toBe(false)
  })
  it('allows a room full of shakers with a full elf accompaniment', () => {
    const { ids, start, ok, tick, get } = party(2)
    start('choir')
    for (const id of ids) ok({ type: 'shaker', on: true }, id)
    tick()
    expect(highway(get('choir')).every((n) => !n.owner)).toBe(true)
  })
})

it('balances pitch demand, credits only playable notes and keeps a streak across clanging and dropouts', () => {
  const { r, start, state, ok, tick, connect, get } = party(8)
  start('choir')
  ok({ type: 'song', index: 0 })
  tick()
  const notes = highway(get('choir'))
  const assigned = get('choir').lanes.map((l) => notes.filter((n) => n.owner === l.id).length)
  expect(Math.max(...assigned) - Math.min(...assigned)).toBeLessThanOrEqual(3)
  const first = notes.find((n) => n.owner)!
  const who = first.owner!
  for (const p of r.players) if (p.id !== who) connect(p.id, false)
  const t = r.phaseStartedAt
  ok({ type: 'ring', at: t + first.at }, who, t + first.at)
  ok({ type: 'ring', at: t + first.at + 290 }, who, t + first.at + 290)
  expect(get('choir').streak).toBeGreaterThanOrEqual(1)
  for (const n of notes.filter((n) => n.owner === who && n.index !== first.index))
    ok({ type: 'ring', at: t + n.at }, who, t + n.at)
  tick()
  expect(state('choir').possible).toBe(notes.filter((n) => n.owner === who).length)
  expect(state('choir').performed).toBe(state('choir').possible)
})

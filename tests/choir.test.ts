import { describe, expect, it } from 'vitest'
import {
  assignLanes,
  chart,
  encore,
  harmony,
  highway,
  missAfter,
  noteName,
  performanceAt,
  rating,
  songs,
} from '../src/shared/games/choir'
import { party } from './party'

describe('The Terrible Bell Choir', () => {
  it('deals every pitch and all three active bells fairly to 1–10 players on every chart', () => {
    for (const song of songs.keys()) {
      for (let count = 1; count <= 10; count++) {
        const ids = Array.from({ length: count }, (_, i) => 'p' + (i + 1))
        const lanes = assignLanes(song, ids)
        expect(lanes.map((l) => l.id)).toEqual(ids)
        const notes = highway({ song, instrument: 'bells', lanes })
        expect(notes.map((n) => n.pitch)).toEqual(chart(song, 'bells', count).notes.map((n) => n.pitch))
        expect(notes.every((n) => ids.includes(n.owner) && !!noteName(n.pitch))).toBe(true)
        const loads = lanes.map((lane) => {
          const mine = notes.filter((n) => n.owner === lane.id)
          expect(new Set(lane.pitches).size).toBe(3)
          expect(new Set(mine.map((n) => n.bell))).toEqual(new Set([0, 1, 2]))
          expect(
            mine.every(
              (n, i) => lane.mapping[n.pitch] === n.bell && (!i || n.at - mine[i - 1].at <= 6400),
            ),
          ).toBe(true)
          return mine.length
        })
        expect(Math.max(...loads) - Math.min(...loads)).toBeLessThanOrEqual(1)
        for (const instrument of ['bells', ...encore] as const) {
          const duration = chart(song, instrument, count).duration
          expect(duration).toBeGreaterThanOrEqual(instrument === 'bells' ? 40000 : 45000)
          expect(duration).toBeLessThanOrEqual(instrument === 'bells' ? 50000 : 55000)
          expect(
            highway({ song, instrument, lanes }).every(
              (n, i) => n.at < duration && n.bell === notes[i].bell,
            ),
          ).toBe(true)
        }
      }
    }
  })
  it.each([1, 2, 10])(
    'leaves every missed note silent and counts it against Harmony for %i idle musicians',
    (count) => {
      const p = party(count)
      p.start('choir')
      expect(p.get('choir').shakers).toEqual([])
      p.tick()
      const g = p.get('choir')
      const notes = highway(g)
      expect(performanceAt(g, notes, 0).percent).toBe(100)
      expect(performanceAt(g, notes, notes[0].at + missAfter + 1)).toMatchObject({
        possible: 1,
        performed: 0,
        streak: 0,
        percent: 0,
      })
      p.connect('p1', false)
      expect(p.get('choir').lanes).toEqual(g.lanes)
      p.tick()
      const result = p.get('choir')
      expect(result.hits).toEqual([])
      expect(result.performed).toBe(0)
      expect(result.possible).toBe(notes.length)
      expect(p.r.players.every((x) => x.score === 0)).toBe(true)
      expect(rating(harmony(result.performed, result.possible))).toBe('BANNED FROM THE NORTH POLE!')
    },
  )
  it('only accepts the correct bell in its window, resets streaks and punishes wrong or wildly off-beat taps', () => {
    const p = party(1)
    p.start('choir')
    p.ok({ type: 'song', index: 0 })
    p.next()
    const start = p.r.phaseStartedAt
    const notes = highway(p.get('choir'))
    const ring = (i: number, shift = 0, wrong = false, delay = 0) => {
      const n = notes[i]
      const at = start + n.at + shift
      return p.ok({ type: 'ring', at, bell: wrong ? (n.bell + 1) % 3 : n.bell }, n.owner, at + delay)
    }
    expect(ring(0, 0, false, 70).burst).toMatchObject({
      ring: { grade: 'PERFECT!', pitch: notes[0].pitch, points: 25 },
    })
    expect(ring(0, 0, false, 75).ignore).toBe(true)
    expect(ring(1, 133).burst).toMatchObject({ ring: { grade: 'GOOD!', points: 15 } })
    expect(p.score('p1')).toBe(40)
    const progress = (time: number) => performanceAt(p.get('choir'), notes, time)
    expect(progress(notes[1].at + 150)).toMatchObject({ percent: 100, streak: 2 })
    expect(ring(2, 0, true).burst).toMatchObject({ ring: { grade: 'CLANK!', points: 0, pitch: 0 } })
    expect(progress(notes[2].at)).toMatchObject({ percent: 67, streak: 0 })
    expect(progress(notes[2].at + missAfter + 1)).toMatchObject({ percent: 50, streak: 0 })
    ring(3)
    expect(progress(notes[3].at + 1).streak).toBe(1)
    expect(progress(notes[4].at + missAfter + 1).streak).toBe(0)
    expect(ring(4, 600).burst).toMatchObject({ ring: { grade: 'CLANK!', points: 0 } })
    expect(p.get('choir').clanks.p1.count).toBe(2)
    expect(p.score('p1')).toBe(65)
    expect(p.get('choir').hits).toEqual([0, 1, 3])
    p.tick()
    expect(p.get('choir').possible).toBe(notes.length + 2)
    expect(p.get('choir').performed).toBe(3)
    expect(p.get('choir').best).toBe(2)
  })
  it('does not bridge a missed note when two hit windows overlap', () => {
    const p = party(1)
    p.start('choir')
    p.ok({ type: 'song', index: 0 })
    p.next()
    const notes = highway(p.get('choir'))
    for (const i of [0, 2]) {
      const n = notes[i]
      const at = p.r.phaseStartedAt + n.at - 70
      expect(p.ok({ type: 'ring', bell: n.bell, at }, 'p1', at).burst).toMatchObject({
        ring: { grade: 'PERFECT!', index: i },
      })
    }
    expect(p.get('choir').best).toBe(1)
    expect(performanceAt(p.get('choir'), notes, notes[2].at + 5).streak).toBe(1)
  })
  it('bounds clock correction, isolates lanes and refuses new players outside setup', () => {
    const p = party(4)
    p.start('choir')
    p.next()
    const g = p.get('choir')
    const first = highway(g)[0]
    const at = p.r.phaseStartedAt + first.at
    expect(p.ok({ type: 'ring', at, bell: first.bell }, 'p2', at).burst).toMatchObject({
      ring: { grade: 'CLANK!' },
    })
    expect(
      p.ok({ type: 'ring', at, bell: first.bell }, first.owner, at + missAfter + 1).burst,
    ).toMatchObject({ ring: { grade: 'CLANK!' } })
    const guest = p.join()
    expect(p.send({ type: 'ring', at, bell: 0 }, guest, at).error).toBeTruthy()
    expect(p.get('choir').shakers).not.toContain(guest)
    expect(p.get('choir').lanes).toEqual(g.lanes)
    p.tick()
    p.tick()
    expect(p.get('choir').lanes.some((l) => l.id === guest)).toBe(true)
  })
  it('keeps easy shaker opt-in, encore votes private and full human play capable of a perfect score', () => {
    const p = party(4)
    p.start('choir')
    p.ok({ type: 'shaker', on: true }, 'p4')
    expect(p.get('choir').lanes).toHaveLength(3)
    const firstSong = p.get('choir').song
    for (let round = 1; round <= 2; round++) {
      if (round === 2) {
        expect(p.get('choir').song).not.toBe(firstSong)
        p.ok({ type: 'instrument', vote: 'cats' }, 'p3')
        expect(p.get('choir', 'p3').myVote).toBe('cats')
        expect(p.get('choir', 'p2').myVote).toBeUndefined()
        expect(p.get('choir').myVote).toBeUndefined()
      }
      p.tick()
      const g = p.get('choir')
      expect(g.instrument).toBe(round === 2 ? 'cats' : 'bells')
      const t = p.r.phaseStartedAt
      expect(p.ok({ type: 'ring', at: t, bell: 0 }, 'p4', t).burst).toMatchObject({
        ring: { grade: 'JINGLE!' },
      })
      for (const n of highway(g)) {
        const at = t + n.at
        const hit = p.ok({ type: 'ring', at, bell: n.bell }, n.owner, at)
        expect(hit.burst).toMatchObject({ ring: { pitch: n.pitch, grade: 'PERFECT!', index: n.index } })
      }
      p.tick()
      expect(p.get('choir').performed).toBe(p.get('choir').possible)
      p.tick()
    }
    expect(p.r.phase).toBe('awards')
    expect(p.r.awards.some((a) => a.title === 'Golden Timing')).toBe(true)
  })
  it('still requires a human strike in an all-shaker room', () => {
    const p = party(1)
    p.start('choir')
    p.ok({ type: 'shaker', on: true }, 'p1')
    p.tick()
    const note = highway(p.get('choir'))[0]
    const at = p.r.phaseStartedAt + note.at
    expect(p.ok({ type: 'ring', bell: 0, at }, 'p1', at).burst).toMatchObject({
      ring: { pitch: note.pitch },
    })
    p.tick()
    expect(p.get('choir').performed).toBe(1)
    expect(p.get('choir').possible).toBeGreaterThan(50)
  })
  it('never awards a perfect rating for skipping both songs before the first note', () => {
    const p = party(1)
    p.start('choir')
    for (let i = 0; i < 2; i++) {
      p.next()
      p.next()
      const g = p.get('choir')
      expect(harmony(g.performed, g.possible)).toBe(0)
      p.next()
    }
    expect(p.r.phase).toBe('awards')
    expect(p.r.awards).toEqual([])
  })
  it('uses all five rating boundaries', () => {
    expect([100, 90, 89, 75, 74, 55, 54, 35, 34, 0].map(rating)).toEqual([
      'Carnegie Hall',
      'Carnegie Hall',
      'Holiday Magic',
      'Holiday Magic',
      'Charming Trainwreck',
      'Charming Trainwreck',
      'Neighbors Called Ho-Ho-911',
      'Neighbors Called Ho-Ho-911',
      'BANNED FROM THE NORTH POLE!',
      'BANNED FROM THE NORTH POLE!',
    ])
  })
})

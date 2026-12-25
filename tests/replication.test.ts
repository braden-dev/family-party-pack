import { expect, it } from 'vitest'
import { applyBurst } from '../src/client/room'
import { highway } from '../src/shared/games/choir'
import { best, finish } from '../src/worker/state'
import { party } from './party'

it('matches snapshots to high-frequency Doodle deltas on the TV and both phones', () => {
  const { start, r, ok, snapshot } = party(2)
  start('doodle')
  for (const id of ['p1', 'p2']) ok({ type: 'drawing', png: 'doodle' }, id)
  const viewers = [undefined, 'p1', 'p2']
  let views = viewers.map((id) => structuredClone(snapshot(id)))
  for (let i = 0; i < 72; i++) {
    const id = i % 2 ? 'p1' : 'p2'
    const delta = ok(
      { type: 'throw', tap: false, aim: ((i % 8) - 4) / 10, power: 0.6 },
      id,
      r.phaseStartedAt + 300 * i,
    )
    views = views.map((view) => applyBurst(view, delta.burst!))
    for (const [index, viewer] of viewers.entries()) expect(views[index]).toEqual(snapshot(viewer))
  }
})
it('replicates melody and shaker deltas without disclosing encore votes', () => {
  const { r, start, ok, next, get, snapshot } = party(4)
  start('choir')
  next()
  next()
  next()
  ok({ type: 'instrument', vote: 'retro' }, 'p1')
  ok({ type: 'shaker', on: true }, 'p4')
  next()
  const ids = [undefined, 'p1', 'p2', 'p4']
  let views = ids.map((id) => structuredClone(snapshot(id)))
  for (const note of highway(get('choir')).slice(0, 45)) {
    const at = r.phaseStartedAt + note.at
    const event = ok({ type: 'ring', at }, note.owner ?? 'p4', at)
    if (!event.burst) continue
    views = views.map((s) => applyBurst(s, event.burst!))
    ids.forEach((id, index) => expect(views[index]).toEqual(snapshot(id)))
  }
  expect(get('choir', 'p2').myVote).toBeUndefined()
})
it('shares tied ribbons and uses the singular forms for one bonk, toss and guess', () => {
  const { r } = party(3)
  const stats = { p1: 1, p2: 1, p3: 1 }
  finish(
    r,
    100,
    ['bonks', 'tosses', 'good guesses'].map((unit) => best(stats, unit, (s) => s, unit)),
  )
  expect(new Set(r.awards.map((a) => a.id)).size).toBe(3)
  expect(r.awards.map((a) => a.value)).toEqual(['1 bonk', '1 toss', '1 good guess'])
})

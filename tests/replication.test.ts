import { expect, it } from 'vitest'
import { applyBurst } from '../src/client/room'
import { highway } from '../src/shared/games/choir'
import { best, finish } from '../src/worker/state'
import { party } from './party'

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
    const event = ok(
      { type: 'ring', at, bell: note.index % 3 ? note.bell : (note.bell + 1) % 3 },
      note.index % 8 === 0 ? 'p4' : note.owner,
      at,
    )
    if (!event.burst) continue
    views = views.map((s) => applyBurst(s, event.burst!))
    ids.forEach((id, index) => expect(views[index]).toEqual(snapshot(id)))
  }
  expect(get('choir', 'p2').myVote).toBeUndefined()
})
it('shares tied ribbons and uses the singular forms for one heart, pass and guess', () => {
  const { r } = party(3)
  const stats = { p1: 1, p2: 1, p3: 1 }
  finish(
    r,
    100,
    ['hearts', 'passes', 'good guesses'].map((unit) => best(stats, unit, (s) => s, unit)),
  )
  expect(new Set(r.awards.map((a) => a.id)).size).toBe(3)
  expect(r.awards.map((a) => a.value)).toEqual(['1 heart', '1 pass', '1 good guess'])
})

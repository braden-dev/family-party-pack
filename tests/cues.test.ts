import { expect, it } from 'vitest'
import { phaseCue, revealCue } from '../src/client/audio/cues'
import { party } from './party'

it('lets the trap land before a bust and saves the sad trombone for the ban', () => {
  const p = party(1)
  p.start('stocking')
  p.state('stocking').bust = 'fruitcake'
  expect(phaseCue(p.snapshot())).toBeUndefined()
  expect(revealCue(p.snapshot())).toBe('bust')
  p.next()
  expect(revealCue(p.snapshot())).toBeUndefined()
  p.ok({ type: 'lobby' })
  p.start('choir')
  p.next()
  p.next()
  expect(phaseCue(p.snapshot())).toBe('sad')
  for (const [percent, effect] of [
    [34, 'sad'],
    [35, 'bonk'],
    [74, 'bonk'],
    [75, 'winner'],
  ] as const) {
    p.state('choir').roundPercent = percent
    expect(phaseCue(p.snapshot())).toBe(effect)
  }
  while (p.r.phase !== 'awards') p.next()
  expect(phaseCue(p.snapshot())).toBe('sad')
})

it('reserves the happy chime for catching a suspect or stealing successfully', () => {
  const p = party(3)
  p.start('grinch')
  const g = p.state('grinch')
  p.next()
  p.next()
  p.next()
  g.accused = p.ids.find((id) => !g.culprits.includes(id))
  expect(revealCue(p.snapshot())).toBe('groan')
  g.accused = g.culprits[0]
  expect(revealCue(p.snapshot())).toBe('reveal')
  p.next()
  p.ok({ type: 'steal', index: (g.secret + 1) % 16 }, g.accused)
  expect(phaseCue(p.snapshot())).toBeUndefined()
  expect(revealCue(p.snapshot())).toBe('fail')
  g.result = 'stolen'
  expect(revealCue(p.snapshot())).toBe('reveal')
})

it('groans only when nobody predicted the real answer', () => {
  const p = party(3)
  p.start('sleigh')
  const g = p.state('sleigh')
  const guest = p.ids.find((id) => id !== g.hotSeat)!
  p.ok({ type: 'choose', index: 0 }, g.hotSeat)
  p.ok({ type: 'choose', index: 1 }, guest)
  p.next()
  p.next()
  expect(phaseCue(p.snapshot())).toBe('groan')
  g.choices[guest] = 0
  expect(phaseCue(p.snapshot())).toBe('reveal')
})

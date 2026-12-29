import { describe, expect, it } from 'vitest'
import { keys } from '../src/shared/catalog'
import { deadline, expire } from '../src/worker/engine'
import { party } from './party'

describe('six-second connection grace', () => {
  it.each(keys)('retains a player through the intro and initial %s roster', (game) => {
    const p = party(4)
    const spectator = p.join(true)
    p.ok({ type: 'select', game })
    p.ok({ type: 'start' })
    p.connect('p4', false)
    p.connect(spectator, false)
    expect(p.r.grace).toEqual({ p4: p.r.phaseStartedAt + 6000 })
    p.next()
    const wake = game === 'wheel' ? p.r.phaseStartedAt + 1100 : (p.r.phaseEndsAt ?? Infinity)
    expect(deadline(p.r)).toBe(Math.min(wake, p.r.phaseStartedAt + 6000))
    if (game === 'wheel') expect(p.get(game).seats.flatMap((s) => s.members)).toContain('p4')
    if (game === 'taboo' || game === 'feud') expect(p.get(game).teams?.p4).toBeTruthy()
    if (game === 'trivia') expect(p.get(game).needed).toBe(4)
    if (game === 'sketch' || game === 'stocking') expect(p.get(game).needed).toBe(4)
    if (game === 'sketch') expect(p.get('sketch', 'p4').prompt).toBeDefined()
    if (game === 'stocking') expect(p.get('stocking').runners.p4).toBeDefined()
    if (game === 'grinch' || game === 'sleigh') expect(p.get(game).roster).toEqual(p.ids)
    if (game === 'choir') expect(p.get('choir').lanes.map((l) => l.id)).toContain('p4')
    if (game === 'kart') {
      p.next()
      expect(
        p
          .get('kart')
          .grid.filter((row) => !row.bot)
          .map((row) => row.id),
      ).toEqual(p.ids)
    }
    p.connect('p4', true)
    expect(p.r.grace).toEqual({})
    expect(deadline(p.r)).toBe(game === 'wheel' ? wake : (p.r.phaseEndsAt ?? Infinity))
  })

  it('does not erase a queued hot seat on either a brief or long absence', () => {
    const p = party(4)
    p.start('sleigh')
    const [next, absent] = p.state('sleigh').queue
    const seats = [p.get('sleigh').hotSeat]
    p.next()
    p.next()
    p.connect(next, false)
    p.next()
    expect(p.get('sleigh').hotSeat).toBe(next)
    expect(p.get('sleigh').needed).toBe(4)
    p.connect(next, true)
    seats.push(p.get('sleigh').hotSeat)
    p.connect(absent, false)
    p.grace()
    p.next()
    p.next()
    p.next()
    seats.push(p.get('sleigh').hotSeat)
    expect(p.state('sleigh').queue).toContain(absent)
    p.connect(absent, true)
    p.next()
    p.next()
    p.next()
    seats.push(p.get('sleigh').hotSeat)
    expect(new Set(seats)).toEqual(new Set(p.ids))
  })

  it('restores a Grinch role and accepts a steal after a brief drop during the steal', () => {
    const p = party(4)
    p.start('grinch')
    const {
      culprits: [thief],
      secret,
    } = p.state('grinch')
    p.next()
    p.next()
    for (const id of p.ids) if (id !== thief) p.ok({ type: 'accuse', id: thief }, id)
    p.next()
    p.next()
    expect(p.r.phase).toBe('steal')
    p.connect(thief, false)
    expect(expire(p.r, p.r.phaseStartedAt + 5999)).toBe(false)
    expect(p.r.phase).toBe('steal')
    p.connect(thief, true)
    expect(p.get('grinch', thief).card?.role).toBe('grinch')
    expect(p.get('grinch').guess).toBeUndefined()
    p.ok({ type: 'steal', index: secret }, thief)
    expect(p.get('grinch').result).toBe('stolen')
    expect(p.get('grinch').guess).toBe(p.get('grinch').secret)
    p.connect(thief, false)
    p.next()
    expect(p.r.phase).toBe('deal')
    expect(p.get('grinch').roster).toEqual(p.ids)
    expect(p.get('grinch', thief).card).toBeDefined()
  })

  it('restores discussion for a missing vote and restarts the lock after a revised vote', () => {
    const p = party(3)
    p.start('grinch')
    p.next()
    p.next()
    const start = p.r.phaseStartedAt
    p.ok({ type: 'accuse', id: 'p2' }, 'p1')
    p.ok({ type: 'accuse', id: 'p1' }, 'p2')
    p.connect('p3', false)
    expect(p.get('grinch').needed).toBe(3)
    p.grace()
    expect(deadline(p.r)).toBe(start + 9000)
    p.connect('p3', true)
    expect(deadline(p.r)).toBe(Infinity)
    p.ok({ type: 'accuse', id: 'p1' }, 'p3')
    p.ok({ type: 'accuse', id: 'p2' }, 'p3', start + 8000)
    expect(deadline(p.r)).toBe(start + 11000)
    expect(p.r.phaseEndsAt).toBeNull()
    expect(expire(p.r, start + 11000)).toBe(true)
    expect(p.r.phase).toBe('unmask')
  })
})

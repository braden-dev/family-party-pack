import { describe, expect, it } from 'vitest'
import { dilemmas } from '../src/shared/games/sleigh'
import { party } from './party'

describe('Sleigh Dilemmas', () => {
  it('has 32 unique illustrated questions, each with four different answers', () => {
    expect(new Set(dilemmas.map((d) => d.question)).size).toBe(32)
    for (const d of dilemmas) {
      expect(new Set(d.choices.map((c) => c.label)).size).toBe(4)
      expect(d.choices.every((c) => c.icon && c.label)).toBe(true)
    }
  })
  it('hides guesses, flips truth after four seconds and caps hot seat points', () => {
    const { r, ids, start, ok, send, get, step, score } = party(7)
    start('sleigh')
    const hosts = new Set<string>()
    for (let i = 1; i <= 7; i++) {
      const { hotSeat } = get('sleigh')
      hosts.add(hotSeat)
      ok({ type: 'choose', index: 3 }, hotSeat)
      ok({ type: 'choose', index: 2 }, hotSeat)
      expect(get('sleigh', hotSeat).mine).toBe(2)
      ok({ type: 'choose', index: 3 }, hotSeat)
      expect(get('sleigh').answer).toBeUndefined()
      expect(get('sleigh', hotSeat).mine).toBe(3)
      for (const id of ids.filter((id) => id !== hotSeat)) {
        expect(get('sleigh', id).mine).toBeUndefined()
        expect(get('sleigh').guesses).toBeUndefined()
        ok({ type: 'choose', index: i === 1 ? 3 : 1 }, id)
      }
      expect(r.phase).toBe('guesses')
      expect(send({ type: 'choose', index: 2 }, hotSeat).error).toBeTruthy()
      expect(get('sleigh').guesses![hotSeat]).toBeUndefined()
      expect(get('sleigh').answer).toBeUndefined()
      expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(4000)
      const prev = score(hotSeat)
      step()
      expect(r.phase).toBe('truth')
      expect(get('sleigh').answer).toBe(3)
      expect(score(hotSeat) - prev).toBe(i === 1 ? 200 : 50)
      if (i === 1) for (const id of ids.filter((id) => id !== hotSeat)) expect(score(id)).toBe(100)
      step()
    }
    expect(hosts.size).toBe(7)
    expect(r.phase).toBe('awards')
  })
  it('uses Santa’s guess for an absent hot seat and admits a new guest next round', () => {
    const { ids, r, start, get, connect, ok, step, join, send, grace } = party(3)
    start('sleigh')
    const { hotSeat } = get('sleigh')
    const guest = join()
    expect(send({ type: 'choose', index: 1 }, guest).error).toBeTruthy()
    for (const id of ids.filter((id) => id !== hotSeat)) ok({ type: 'choose', index: 2 }, id)
    connect(hotSeat, false)
    grace()
    expect(r.phase).toBe('guesses')
    step()
    expect(get('sleigh').santa).toBe(true)
    step()
    ok({ type: 'choose', index: 0 }, guest)
  })
})

it.each([2, 3, 4, 5, 8, 10])('balances matches and misses at %i seats', (count) => {
  const p = party(count)
  p.start('sleigh')
  expect(p.r.rounds).toBe(Math.max(4, Math.min(8, count)))
  for (const match of [true, false]) {
    const { hotSeat } = p.get('sleigh')
    const before = p.score(hotSeat)
    const guest = p.ids.find((id) => id !== hotSeat)!
    const start = p.score(guest)
    for (const id of p.ids)
      p.ok({ type: 'choose', index: id === hotSeat || (match && id === guest) ? 1 : 0 }, id)
    p.step()
    expect(p.score(guest) - start).toBe(match ? 100 : 0)
    expect(p.score(hotSeat) - before).toBe(match ? (count === 2 ? 100 : 50) : count >= 4 ? 50 : 0)
    p.step()
  }
})
it('requires three actual guesses for a Plot Twist', () => {
  const p = party(5)
  p.start('sleigh')
  const { hotSeat } = p.get('sleigh')
  p.ok({ type: 'choose', index: 1 }, hotSeat)
  for (const id of p.ids.filter((id) => id !== hotSeat).slice(0, 2))
    p.ok({ type: 'choose', index: 0 }, id)
  p.next()
  p.next()
  expect(p.get('sleigh').bonus).toBe(0)
  expect(p.state('sleigh').stats[hotSeat].surprises).toBe(0)
})

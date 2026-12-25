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
    const { r, ids, start, ok, send, get, tick, score } = party(7)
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
      tick()
      expect(r.phase).toBe('truth')
      expect(get('sleigh').answer).toBe(3)
      expect(score(hotSeat) - prev).toBe(i === 1 ? 200 : 100)
      if (i === 1) for (const id of ids.filter((id) => id !== hotSeat)) expect(score(id)).toBe(100)
      tick()
    }
    expect(hosts.size).toBe(7)
    expect(r.phase).toBe('awards')
  })
  it('uses Santa’s guess for an absent hot seat and admits a new guest next round', () => {
    const { ids, r, start, get, connect, ok, tick, join, send, grace } = party(3)
    start('sleigh')
    const { hotSeat } = get('sleigh')
    const guest = join()
    expect(send({ type: 'choose', index: 1 }, guest).error).toBeTruthy()
    for (const id of ids.filter((id) => id !== hotSeat)) ok({ type: 'choose', index: 2 }, id)
    connect(hotSeat, false)
    grace()
    expect(r.phase).toBe('guesses')
    tick()
    expect(get('sleigh').santa).toBe(true)
    tick()
    ok({ type: 'choose', index: 0 }, guest)
  })
})

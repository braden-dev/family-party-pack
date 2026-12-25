import { describe, expect, it } from 'vitest'
import { boards } from '../src/shared/games/grinch'
import { deadline, expire } from '../src/worker/engine'
import { party } from './party'

describe('Grinch Undercover', () => {
  it('has six full 16-card boards', () => {
    expect(new Set(boards.map((b) => b.theme)).size).toBe(6)
    for (const b of boards) expect(new Set(b.cards).size).toBe(16)
  })
  it.each([2, 3, 6, 7, 12])(
    'filters the role deal for TV, spectators, late arrivals, host and %i players',
    (count) => {
      const { r, ids, start, join, get, connect, state, snapshot, tick, ok, send } = party(count)
      const watcher = join(true)
      start('grinch')
      const guest = join()
      const g = state('grinch')
      const word = boards[g.board].cards[g.secret]
      expect(g.culprits.length).toBe(count >= 7 ? 2 : 1)
      expect(get('grinch', watcher).card).toBeUndefined()
      expect(get('grinch', guest).card).toBeUndefined()
      for (const id of ids) {
        const card = get('grinch', id).card
        expect(card).toEqual(g.culprits.includes(id) ? { role: 'grinch' } : { role: 'nice', word })
        connect(id, false)
        connect(id, true)
        expect(get('grinch', id).card).toEqual(card)
      }
      const privateCheck = () => {
        for (const viewer of [undefined, watcher, guest, ...g.culprits]) {
          const wire = JSON.stringify(snapshot(viewer))
          expect(wire).not.toContain('"word":')
          expect(wire).not.toContain('"secret":')
          expect(wire).not.toContain('private-token-')
          expect(wire).not.toContain(word)
          expect(get('grinch', viewer).culprits).toBeUndefined()
        }
      }
      privateCheck()
      tick()
      expect(send({ type: 'clue', text: 'I really like stockings' }, ids[0]).error).toBeTruthy()
      expect(send({ type: 'clue', text: word.toUpperCase() }, g.culprits[0]).error).toBeTruthy()
      for (const entry of boards[g.board].cards) {
        expect(send({ type: 'clue', text: entry.replaceAll(' ', '') }, g.culprits[0]).error).toBeTruthy()
      }
      expect(send({ type: 'clue', text: 'minty' }, guest).error).toBeTruthy()
      for (const id of ids) {
        expect(get('grinch').clues).toBeUndefined()
        expect(get('grinch').myClue).toBeUndefined()
        ok({ type: 'clue', text: 'a moving thing' }, id)
      }
      expect(r.phase).toBe('debate')
      expect(Object.keys(get('grinch').clues!)).toHaveLength(count)
      privateCheck()
      for (const id of ids) {
        expect(get('grinch').votes).toBeUndefined()
        expect(get('grinch').myVote).toBeUndefined()
        expect(send({ type: 'accuse', id }, id).error).toBeTruthy()
        ok({ type: 'accuse', id: ids.find((v) => v !== id)! }, id)
      }
      expect(r.phase).toBe('debate')
      expect(get('grinch').locking).toBeFalsy()
      if (count >= 3) ok({ type: 'accuse', id: ids[2] }, ids[0])
      expect(deadline(r) - r.phaseStartedAt).toBe(30000)
      expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(33000)
      expect(expire(r, r.phaseStartedAt + 29999)).toBe(false)
      expect(expire(r, r.phaseStartedAt + 30000)).toBe(true)
      expect(get('grinch').locking).toBe(true)
      expect(send({ type: 'extend' }).error).toBeTruthy()
      privateCheck()
      tick()
      expect(r.phase).toBe('unmask')
      expect(get('grinch').votes).toEqual(g.votes)
      privateCheck()
    },
  )
  it.each(['stolen', 'caught', 'timeout', 'escaped'])(
    'scores a %s round once and never exposes the word to the culprit',
    (outcome) => {
      const { r, start, ids, state, tick, ok, send, score, get, join } = party(4)
      start('grinch')
      const guest = join()
      const g = state('grinch')
      const culprit = g.culprits[0],
        nice = ids.filter((id) => id !== culprit)
      const target = outcome === 'escaped' ? nice[0] : culprit
      tick()
      tick()
      for (const id of ids)
        ok({ type: 'accuse', id: id === target ? ids.find((s) => s !== id)! : target }, id)
      tick()
      expect(get('grinch').accused).toBe(target)
      expect(get('grinch').secret).toBeUndefined()
      tick()
      if (outcome !== 'escaped') {
        expect(r.phase).toBe('steal')
        expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(15000)
        expect(get('grinch').secret).toBeUndefined()
        expect(get('grinch', culprit).secret).toBeUndefined()
        expect(get('grinch', culprit).card).toEqual({ role: 'grinch' })
        expect(send({ type: 'steal', index: g.secret }, nice[0]).error).toBeTruthy()
        if (outcome === 'timeout') tick()
        else ok({ type: 'steal', index: outcome === 'stolen' ? g.secret : (g.secret + 1) % 16 }, culprit)
      }
      expect(send({ type: 'steal', index: g.secret }, culprit).error).toBeTruthy()
      expect(r.phase).toBe('verdict')
      expect(get('grinch').result).toBe(outcome === 'timeout' ? 'caught' : outcome)
      expect(get('grinch').guess).toBe(
        outcome === 'stolen'
          ? boards[g.board].cards[g.secret]
          : outcome === 'caught'
            ? boards[g.board].cards[(g.secret + 1) % 16]
            : undefined,
      )
      expect(get('grinch').card).toBeUndefined()
      for (const id of [...ids, guest, undefined])
        expect(get('grinch', id).secret).toBe(boards[g.board].cards[g.secret])
      expect(score(culprit)).toBe(outcome === 'stolen' ? 150 : outcome === 'escaped' ? 200 : 0)
      expect(score(guest)).toBe(0)
      for (const id of nice)
        expect(score(id)).toBe(outcome === 'timeout' || outcome === 'caught' ? 100 : 0)
      tick()
      expect(get('grinch').board).not.toBe(g.board)
      expect(get('grinch', guest).card).toBeDefined()
      for (let i = 0; i < 6 && r.phase !== 'awards'; i++) tick()
      expect(r.phase).toBe('awards')
      expect(get('grinch').secret).toBe(boards[state('grinch').board].cards[state('grinch').secret])
    },
  )
  it('moves on when the current speaker leaves and honors host pacing', () => {
    const { r, ok, start, tick, get, connect, send, grace } = party(3)
    ok({ type: 'spoken', on: true })
    start('grinch')
    tick()
    expect(r.phaseEndsAt).toBeNull()
    expect(get('grinch').speaker).toBe('p1')
    expect(send({ type: 'clue', text: 'Merry' }, 'p2').error).toBeTruthy()
    connect('p1', false)
    grace()
    expect(get('grinch').speaker).toBe('p2')
    expect(send({ type: 'said' }, 'p3').error).toBeTruthy()
    ok({ type: 'said' }, 'p2')
    expect(get('grinch').speaker).toBe('p3')
    ok({ type: 'next' })
    expect(r.phase).toBe('debate')
    expect(get('grinch').clues).toBeUndefined()
    ok({ type: 'accuse', id: 'p1' }, 'p2')
    connect('p3', false)
    grace()
    expect(get('grinch').locking).toBeFalsy()
    expect(deadline(r) - r.phaseStartedAt).toBe(30000)
    tick()
    expect(r.phase).toBe('unmask')
  })
})

it('honors extra debate time and gives the caught culprit six seconds to reconnect across unmask', () => {
  const { r, ids, start, state, get, ok, tick, connect, grace } = party(4)
  start('grinch')
  const culprit = state('grinch').culprits[0]
  tick()
  tick()
  expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(75000)
  ok({ type: 'extend' })
  expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(105000)
  for (const id of ids)
    ok({ type: 'accuse', id: id === culprit ? ids.find((v) => v !== id)! : culprit }, id)
  expect(deadline(r) - r.phaseStartedAt).toBe(60000)
  tick()
  connect(culprit, false)
  expect(get('grinch').secret).toBeUndefined()
  tick()
  expect(r.phase).toBe('steal')
  expect(deadline(r) - r.phaseStartedAt).toBe(2000)
  grace()
  expect(r.phase).toBe('verdict')
  expect(get('grinch').result).toBe('caught')
})

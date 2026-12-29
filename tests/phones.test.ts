import { describe, expect, it } from 'vitest'
import { keys } from '../src/shared/catalog'
import { connection, deadline, expire, restoreRoom } from '../src/worker/engine'
import { feudBoards } from '../src/worker/decks/feud.deck'
import { parseMessage } from '../src/worker/commands'
import { party, tv } from './party'

describe('phone-only game nights', () => {
  it.each(keys)('hosts and plays through %s from a phone without a TV', (game) => {
    const p = party(4, false)
    const host = p.ids[0]
    expect(p.snapshot(host)).toMatchObject({ me: host, host, tvConnected: false, hadTv: false })
    expect(connection(p.r, tv, false, 1000)).toBe(false)
    p.ok({ type: 'select', game }, host)
    p.ok({ type: 'start' }, host)
    p.ok({ type: 'next' }, host)
    expect(p.r.game?.id).toBe(game)
    if (game !== 'stocking') expect(p.r.phaseEndsAt).toBeNull()
    for (let i = 0; i < 170 && p.r.phase !== 'awards'; i++) {
      const at = p.r.phaseStartedAt + 1000
      restoreRoom(p.r, at)
      expect(connection(p.r, tv, false, at)).toBe(false)
      expect(p.snapshot(host).pausedAt).toBeUndefined()
      if (game === 'sleigh' && p.r.phase === 'pick') p.ok({ type: 'choose', index: 1 }, host, at)
      if (game === 'trivia' && p.r.phase === 'question')
        p.ok({ type: 'triviaAnswer', index: 1 }, host, at)
      if (game === 'sketch' && p.r.phase === 'draw')
        p.ok({ type: 'drawing', png: 'ink', draft: true }, host, at)
      p.ok({ type: 'next' }, host, at)
    }
    expect(p.r.phase).toBe('awards')
    p.ok({ type: 'lobby' }, host)
    expect(p.r.phase).toBe('lobby')
  })
  it('lets a TV display the board mid-turn and only the host resume after a drop', () => {
    const p = party(3, false)
    p.ok({ type: 'select', game: 'sleigh' }, 'p1')
    p.ok({ type: 'start' }, 'p1')
    p.ok({ type: 'next' }, 'p1')
    expect(connection(p.r, tv, true, 4000)).toBe(true)
    expect(p.snapshot()).toMatchObject({ displayOnly: true, tvConnected: true, hadTv: true })
    expect(p.send({ type: 'next' }).error).toBeTruthy()
    expect(p.send({ type: 'phoneOnly' }, 'p1').error).toBeTruthy()
    p.ok({ type: 'next' }, 'p1', 5000)
    connection(p.r, tv, false, 6000)
    expect(p.snapshot('p1')).toMatchObject({ pausedAt: 6000, tvConnected: false, hadTv: true })
    expect(p.send({ type: 'phoneOnly' }, 'p2', 6200).error).toBeTruthy()
    expect(p.r.pausedAt).toBe(6000)
    expect(parseMessage(JSON.stringify({ type: 'phoneOnly', turn: p.r.turn }))).toBeTruthy()
    p.ok({ type: 'phoneOnly' }, 'p1', 7000)
    expect(p.snapshot('p1')).toMatchObject({ hadTv: false, tvConnected: false, phaseEndsAt: 10000 })
    expect(connection(p.r, tv, false, 8500)).toBe(false)
    expect(expire(p.r, 10000)).toBe(true)
    expect(p.r.phase).toBe('truth')
    connection(p.r, tv, true, 10500)
    expect(p.snapshot('p1')).toMatchObject({ hadTv: true, tvConnected: true })
  })
  it('leaves every Feud decision untimed until the five-second board reveal', () => {
    const p = party(4)
    p.start('feud')
    const g = p.state('feud')
    const wait = () => {
      expect(p.r.phaseEndsAt).toBeNull()
      expect(deadline(p.r)).toBe(Infinity)
      return p.r.phaseStartedAt + 60000
    }
    p.ok({ type: 'buzz' }, g.duel[0], wait())
    expect(g.active).toBe(g.duel[0])
    p.ok({ type: 'feudGuess', text: feudBoards[g.board].answers[0].label }, g.active, wait())
    expect(p.r.phase).toBe('control')
    p.ok({ type: 'feudControl', play: true }, g.active, wait())
    for (let i = 0; i < 3; i++) {
      expect(p.r.phase).toBe('survey')
      p.ok({ type: 'feudGuess', text: 'zzzzzz' }, g.active, wait())
    }
    expect(p.r.phase).toBe('feudSteal')
    p.ok({ type: 'feudGuess', text: 'zzzzzz' }, g.active, wait())
    expect(p.r.phase).toBe('feudBoard')
    expect(p.r.phaseEndsAt! - p.r.phaseStartedAt).toBe(5000)
  })
})

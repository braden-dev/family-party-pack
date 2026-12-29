import { describe, expect, it } from 'vitest'
import { tabooCards } from '../src/worker/decks/taboo.deck'
import { tabooTurns } from '../src/worker/decks/taboo.logic'
import { connection } from '../src/worker/engine'
import { party, tv } from './party'

function start(count = 6, content: 'match' | 'mix' = 'match') {
  const p = party(count)
  if (content === 'mix') p.ok({ type: 'settings', content })
  const spectator = p.join(true)
  p.start('taboo')
  const g = p.state('taboo')
  const role = (id: string) => p.get('taboo', id).role
  const judge = (id: string, result: 'got' | 'skip' | 'buzz', seq = g.seq, time = g.shownAt + 710) =>
    p.ok({ type: 'tabooJudge', result, seq }, id, time)
  const go = () => p.ok({ type: 'tabooGo' }, g.giver)
  return { ...p, g, role, judge, go, spectator }
}
describe('Festive Taboo', () => {
  it('uses 118 distinct cards, with five unique off-limits words each', () => {
    expect(new Set(tabooCards.map((c) => c.word)).size).toBe(118)
    for (const { word, forbidden } of tabooCards)
      expect(new Set([word, ...forbidden].map((w) => w.toLowerCase())).size).toBe(6)
  })
  it('sends the current word only to the giver and opponents, including on reconnect', () => {
    const p = start(),
      { g } = p
    const late = p.join()
    for (const id of [...p.ids, p.spectator, undefined]) expect(p.get('taboo', id).card).toBeUndefined()
    p.go()
    expect(p.r.phaseEndsAt! - p.r.phaseStartedAt).toBe(60000)
    for (let i = 0; i < 10; i++) {
      const card = tabooCards[g.cards.at(-1)!]
      for (const id of [...p.ids, late, p.spectator, undefined]) {
        const game = p.get('taboo', id)
        if (game.role === 'giver' || game.role === 'buzzer') expect(game.card).toEqual(card)
        else {
          expect(JSON.stringify(game)).not.toContain('"word":"' + card.word + '"')
          expect(JSON.stringify(game)).not.toContain('forbidden')
        }
      }
      p.judge(g.giver, i % 2 ? 'got' : 'skip')
    }
    const guesser = p.ids.find((id) => p.role(id) === 'guesser')!
    p.connect(guesser, false)
    p.connect(guesser, true)
    expect(p.get('taboo', guesser).card).toBeUndefined()
    expect(p.get('taboo').history).toHaveLength(6)
    p.step()
    expect(p.get('taboo').recap).toHaveLength(10)
    expect(p.get('taboo', g.giver).card).toBeUndefined()
  })
  it('serializes three simultaneous buzzes once and stops stale, early, late and unauthorized taps', () => {
    const p = start(),
      { g } = p
    p.go()
    const seq = g.seq,
      turn = p.r.turn
    const rivals = p.ids.filter((id) => p.role(id) === 'buzzer')
    const teammate = p.ids.find((id) => p.role(id) === 'guesser')!
    expect(p.judge(g.giver, 'buzz').ignore).toBe(true)
    expect(p.judge(teammate, 'got').ignore).toBe(true)
    expect(p.judge(rivals[0], 'skip').ignore).toBe(true)
    expect(p.judge(rivals[0], 'buzz', seq, g.shownAt + 699).ignore).toBe(true)
    for (const rival of rivals) p.judge(rival, 'buzz', seq)
    expect(g.seq).toBe(seq + 1)
    expect(g.history).toHaveLength(1)
    expect(p.r.turn).toBe(turn)
    expect(p.get('taboo').scores.red).toBe(-1)
    expect(p.score(teammate)).toBe(-1)
    expect(p.judge(g.giver, 'got', seq).ignore).toBe(true)
    expect(p.judge(g.giver, 'got', g.seq, p.r.phaseEndsAt!).ignore).toBe(true)
    p.judge(g.giver, 'got')
    p.judge(g.giver, 'skip')
    expect(g.scores.red).toBe(0)
    expect(g.history).toHaveLength(3)
    expect(p.get('taboo').last?.result).toBe('skip')
  })
  it('advances across a full deck, protecting against premature repeats', () => {
    const p = start(6, 'mix')
    p.go()
    const seen = new Set<string>()
    for (let i = 0; i < tabooCards.length; i++) {
      seen.add(p.get('taboo', p.g.giver).card!.word)
      if (i === Math.floor(tabooCards.length / 2) - 1) {
        p.step()
        p.step()
        p.go()
      } else p.judge(p.g.giver, 'skip')
    }
    expect(seen.size).toBe(tabooCards.length)
  })
  it('keeps even turns and rotates roles in trios and pairs', () => {
    expect([2, 3, 4, 5, 6, 7, 8, 9].map(tabooTurns)).toEqual([4, 6, 4, 6, 6, 8, 8, 8])
    for (const n of [2, 3]) {
      const p = start(n)
      for (let j = 0; j < 2 * n; j++) {
        p.go()
        expect(p.get('taboo').cooperative).toBe(n === 2)
        expect(p.ids.filter((id) => p.role(id) === 'buzzer')).toHaveLength(n - 2)
        const score = p.score(p.g.guesser!)
        p.judge(p.g.giver, 'got')
        expect(p.score(p.g.guesser!)).toBe(score + 1)
        p.step()
        p.step()
      }
      for (const id of p.ids) {
        expect(p.g.stats[id].turns).toBe(2)
        expect(p.score(id)).toBe(4)
      }
      expect(p.r.phase).toBe('awards')
    }
  })
  it('shifts the buzz guard with a TV outage, and preserves a giver until grace expires', () => {
    const p = start()
    p.go()
    const clock = p.g.shownAt
    connection(p.r, tv, false, clock + 10)
    connection(p.r, tv, true, clock + 5010)
    expect(p.g.shownAt).toBe(clock + 5000)
    p.connect(p.g.giver, false)
    expect(p.r.phase).toBe('tabooTurn')
    p.grace()
    expect(p.r.phase).toBe('tabooRecap')
  })
  it('gives two stars to every winner, one to every runner-up, plus ribbons', () => {
    const p = start(9)
    for (let i = 0; i < 8; i++) {
      p.go()
      if (i % 2 === 0) p.judge(p.g.giver, 'got')
      p.step()
      p.step()
    }
    expect(p.r.podium.length).toBe(5)
    for (const id of p.ids) {
      const won = p.g.teams![id] === 'red'
      const ribbons = p.r.awards.filter((a) => a.id === id).length
      expect(p.r.podium.includes(id)).toBe(won)
      expect(p.r.players.find((q) => q.id === id)!.stars).toBe((won ? 2 : 1) + ribbons)
    }
  })

  it('gives all tied teammates identical podium and participation credit', () => {
    for (const count of [4, 9, 12]) {
      const p = start(count)
      while (p.r.phase !== 'awards') p.step()
      expect(new Set(p.r.podium)).toEqual(new Set(p.ids))
      for (const player of p.r.players) expect(player.stars).toBe(player.isSpectator ? 0 : 2)
    }
  })
  it('scores a cooperative pair together whether they reach 15 or fall short', () => {
    for (const got of [14, 15]) {
      const p = start(2)
      p.go()
      for (let i = 0; i < got; i++) p.judge(p.g.giver, 'got')
      while (p.r.phase !== 'awards') p.step()
      expect(new Set(p.r.podium)).toEqual(new Set(p.ids))
      for (const player of p.r.players.filter((v) => !v.isSpectator)) {
        expect(player.score).toBe(got)
        expect(player.stars).toBe(
          (got >= 15 ? 2 : 1) + p.r.awards.filter((a) => a.id === player.id).length,
        )
      }
    }
  })
  it('never displays the live card in the recent history, even when the deck cycles', () => {
    const p = start()
    for (let round = 0; round < 4; round++) {
      p.go()
      expect(p.judge(p.g.giver, 'got', p.g.seq, p.g.shownAt + 1).ignore).toBe(true)
      for (let i = 0; i < 60; i++) {
        const word = p.get('taboo', p.g.giver).card!.word
        expect(p.get('taboo').history.some((h) => h.word === word)).toBe(false)
        p.judge(p.g.giver, 'skip')
      }
      p.step()
      p.step()
    }
  })
  it('admits late arrivals on the next turn, never retroactively as guessers or judges', () => {
    const p = start(5)
    p.go()
    const late = p.join()
    expect(p.get('taboo', late).role).toBeUndefined()
    expect(p.get('taboo', late).card).toBeUndefined()
    expect(p.judge(late, 'buzz').ignore).toBe(true)
    p.step()
    p.step()
    expect(p.g.teams![late]).toBe('green')
    expect(p.get('taboo', late).role).toBeDefined()
  })
})

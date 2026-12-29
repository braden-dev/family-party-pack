import { describe, expect, it } from 'vitest'
import { otherTeam } from '../src/shared/teams'
import { feudBoards } from '../src/worker/decks/feud.deck'
import { matchFeud } from '../src/worker/decks/feud.match'
import { party } from './party'

function match(count = 6, content: 'match' | 'mix' = 'match') {
  const p = party(count)
  if (content === 'mix') p.ok({ type: 'settings', content })
  const spectator = p.join(true)
  p.start('feud')
  const g = p.state('feud')
  const guess = (index: number | string, id = g.active!) =>
    p.ok(
      {
        type: 'feudGuess',
        text: typeof index === 'string' ? index : feudBoards[g.board].answers[index].label,
      },
      id,
      p.r.phaseStartedAt + 1000,
    )
  const buzz = (i = 0) => p.ok({ type: 'buzz' }, g.duel[i], p.r.phaseStartedAt + 2500)
  return { ...p, g, guess, buzz, spectator }
}
describe('Holiday Feud', () => {
  it('keeps 50 ordered boards and every alias reliably resolves to its own slot', () => {
    expect(feudBoards).toHaveLength(50)
    for (const board of feudBoards) {
      expect(board.answers).toHaveLength(6)
      const total = board.answers.reduce((n, a) => n + a.points, 0)
      expect(total).toBeGreaterThanOrEqual(92)
      expect(total).toBeLessThanOrEqual(100)
      for (const [i, a] of board.answers.entries()) {
        if (i) expect(a.points).toBeLessThan(board.answers[i - 1].points)
        for (const answer of [a.label, ...a.aliases])
          expect(matchFeud(board, answer)).toEqual({ kind: 'hit', index: i })
      }
    }
    expect(matchFeud(feudBoards[0], 'sweaetr')).toEqual({ kind: 'hit', index: 1 })
    expect(matchFeud(feudBoards[0], 'some socks and a sweater')).toEqual({ kind: 'unclear' })
    expect(matchFeud(feudBoards[0], 'the socks', [0])).toEqual({ kind: 'duplicate', index: 0 })
  })
  it.each([
    ['nap', 'napped'],
    ['quit job', 'quitting my job'],
    ['donate', 'donating'],
    ['donated', 'donating'],
    ['diet', 'dieting'],
    ['sleep', 'sleeping'],
    ['give away', 'giving it away'],
    ['sell', 'selling'],
    ['return', 'returned'],
  ])('matches %s and %s in either direction without aliases', (a, b) => {
    for (const [label, guess] of [
      [a, b],
      [b, a],
    ]) {
      const board = { ...feudBoards[0], answers: [{ label, points: 1, aliases: [] }] }
      expect(matchFeud(board, guess)).toEqual({ kind: 'hit', index: 0 })
      expect(matchFeud(board, guess, [0])).toEqual({ kind: 'duplicate', index: 0 })
    }
  })
  it('deals every board once across Mix games before repeating a board', () => {
    const p = match(6, 'mix')
    const boards = new Set<number>()
    for (let i = 0; i < Math.ceil(feudBoards.length / 4); i++) {
      const gameBoards = new Set<number>()
      for (let j = 0; j < 4; j++) {
        const g = p.state('feud')
        gameBoards.add(g.board)
        if (i * 4 + j < feudBoards.length) boards.add(g.board)
        for (const id of [...p.ids, p.spectator, undefined]) {
          const game = p.get('feud', id)
          expect(game.slots).toEqual(Array(6).fill(null))
          expect(JSON.stringify(game)).not.toContain('aliases')
        }
        while (p.r.phase !== 'feudBoard') p.step()
        expect(p.get('feud').slots.every(Boolean)).toBe(true)
        p.step()
      }
      expect(gameBoards.size).toBe(4)
      expect(p.r.phase).toBe('awards')
      p.ok({ type: 'start' })
      p.next()
    }
    expect(boards.size).toBe(feudBoards.length)
  })
  it('opens buzzers on time for exactly the duelists, ranks two hits and protects steal suggestions', () => {
    const p = match(),
      { g, r } = p
    const [a, b] = g.duel
    expect(p.ok({ type: 'buzz' }, a, r.phaseStartedAt + 2499).ignore).toBe(true)
    expect(
      p.ok(
        { type: 'buzz' },
        p.ids.find((id) => !g.duel.includes(id)),
        r.phaseStartedAt + 2600,
      ).ignore,
    ).toBe(true)
    p.buzz()
    expect(g.active).toBe(a)
    expect(r.phaseEndsAt).toBeNull()
    expect(p.guess(0, b).ignore).toBe(true)
    p.guess(4)
    expect(g.active).toBe(b)
    expect(r.phaseEndsAt).toBeNull()
    p.guess(1)
    expect(r.phase).toBe('control')
    expect(g.active).toBe(b)
    const winner = g.teams![b]
    p.ok({ type: 'feudControl', play: false }, b)
    expect(g.control).toBe(otherTeam(winner))
    const end = r.phaseEndsAt
    p.guess(1)
    expect(g.last?.result).toBe('duplicate')
    p.guess('!')
    expect(g.strikes).toBe(0)
    expect(r.phaseEndsAt).toBe(end)
    for (let i = 1; i <= 3; i++) {
      p.guess('zzzx')
      expect(g.strikes).toBe(i)
    }
    expect(r.phase).toBe('feudSteal')
    expect(g.active).toBe(b)
    const helper = p.ids.find((id) => g.teams![id] === winner && id !== b)!
    p.ok({ type: 'feudHuddle', text: 'My idea' }, helper)
    expect(p.get('feud', b).huddle).toEqual([{ by: helper, text: 'My idea' }])
    for (const id of [undefined, a, p.spectator])
      expect(JSON.stringify(p.get('feud', id))).not.toContain('My idea')
    const original = g.bank
    p.guess(0)
    expect(g.winner).toBe(winner)
    expect(g.scores[winner]).toBe(original + feudBoards[g.board].answers[0].points)
    expect(p.score(helper)).toBe(g.bank)
    expect(p.get('feud').flips).toEqual([5, 3, 2])
  })
  it('pays double for a clean sweep and puts every winner on the podium once', () => {
    const p = match(9)
    for (let round = 1; round <= 4; round++) {
      const { g } = p
      const who = g.duel.find((id) => g.teams![id] === 'red')!
      p.buzz(g.duel.indexOf(who))
      p.guess(0)
      expect(p.r.phase).toBe('control')
      p.step()
      for (let i = 1; i < 6; i++) p.guess(i)
      expect(p.r.phase).toBe('feudBoard')
      expect(g.bank).toBe(
        feudBoards[g.board].answers.reduce((n, a) => n + a.points, 0) * (round === 4 ? 2 : 1),
      )
      p.step()
    }
    expect(p.r.podium).toHaveLength(5)
    for (const id of p.ids) {
      const base = p.g.teams![id] === 'red' ? 2 : 1
      expect(p.r.players.find((q) => q.id === id)!.stars).toBe(
        base + p.r.awards.filter((a) => a.id === id).length,
      )
    }
    expect(p.r.players.at(-1)!.stars).toBe(0)
    const stars = p.snapshot().players.map((q) => q.stars)
    p.next()
    expect(p.snapshot().players.map((q) => q.stars)).toEqual(stars)
  })
  it('lets two or three play alone, rotating and eliminating after two misses', () => {
    for (const n of [2, 3]) {
      const p = match(n)
      expect(p.g.teams).toBeUndefined()
      p.buzz()
      const who = p.g.active!
      p.guess(0)
      expect(p.r.phase).toBe('survey')
      expect(p.score(who)).toBe(p.g.bank)
      for (let i = 0; i < 2 * n; i++) p.guess('zzzx')
      expect(p.r.phase).toBe('feudBoard')
      expect(p.get('feud').out).toHaveLength(n)
    }
  })
  it('lets a rival time out during a steal and skips an expired turn without burning a strike', () => {
    const p = match()
    p.buzz()
    p.guess(0)
    p.step()
    const by = p.g.active!
    p.connect(by, false)
    expect(p.g.active).toBe(by)
    p.grace()
    expect(p.g.active).not.toBe(by)
    expect(p.g.strikes).toBe(0)
    for (let i = 0; i < 3; i++) p.step()
    expect(p.r.phase).toBe('feudSteal')
    p.step()
    expect(p.g.winner).toBe(p.g.control)
  })

  it('keeps rank comparisons after a JSON round trip and gives a miss to nobody', () => {
    const p = match(4)
    p.buzz()
    p.guess('zzzx')
    p.g.first = JSON.parse(JSON.stringify(p.g.first))
    const second = p.g.active!
    p.guess(5)
    expect(p.r.phase).toBe('control')
    expect(p.g.active).toBe(second)
    expect(p.g.control).toBe(p.g.teams![second])
    expect(p.g.strikes).toBe(0)
  })
  it('refills an empty team without moving the answering player or losing their bank', () => {
    const p = match(4)
    const active = p.ids.at(-1)!
    const side = p.g.teams![active]
    const duelist = p.g.duel.findIndex((id) => p.g.teams![id] === side)
    p.buzz(duelist)
    p.guess(0)
    p.step()
    expect(p.r.phase).toBe('survey')
    expect(p.g.active).toBe(active)
    const bank = p.g.bank
    for (const id of p.ids) if (p.g.teams![id] !== side) p.connect(id, false)
    p.grace()
    expect(p.g.active).toBe(active)
    expect(p.g.teams![active]).toBe(side)
    expect(
      new Set(p.r.players.filter((q) => q.connected && !q.isSpectator).map((q) => p.g.teams![q.id]))
        .size,
    ).toBe(2)
    expect(p.g.bank).toBe(bank)
    p.guess(1)
    expect(p.g.bank).toBeGreaterThan(bank)
  })
  it('breaks two failed face-offs in favor of the trailing team', () => {
    const p = match(4)
    p.g.scores.red = 60
    const first = p.g.duel
    for (let i = 0; i < 2; i++) {
      p.buzz()
      p.guess('zzzx')
      p.guess('zzzx')
      if (i === 0) expect(p.g.duel.some((id) => first.includes(id))).toBe(false)
    }
    expect(p.r.phase).toBe('control')
    expect(p.g.control).toBe('green')
  })
})

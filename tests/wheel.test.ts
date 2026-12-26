import { describe, expect, it, vi } from 'vitest'
import { boardRows, isVowel, restAngle, wedges } from '../src/shared/games/wheel'
import { puzzles, tossUps } from '../src/worker/decks/wheel.deck'
import { countLetter, layoutPuzzle, maskPuzzle, solved } from '../src/worker/decks/wheel.logic'
import { connection, deadline, expire } from '../src/worker/engine'
import { party, tv } from './party'

function game(count = 3) {
  const p = party(count)
  p.start('wheel')
  const g = p.state('wheel')
  const seat = () => g.seats[g.turn]
  const answer = () => (g.toss ? tossUps : puzzles)[g.puzzle].text
  const spin = (index: number) => {
    p.ok({ type: 'spin' }, g.active)
    expect(p.r.phase).toBe('spinning')
    expect(g.spin!.wedge).toBeLessThan(16)
    g.spin!.wedge = index
    p.tick()
  }
  const call = (letter: string) => p.ok({ type: 'letter', letter }, g.active)
  const solve = (text = answer()) => p.ok({ type: 'solve', text }, g.active)
  const first = () => {
    p.ok({ type: 'buzz' }, 'p1')
    solve()
    p.tick()
  }
  return { ...p, g, seat, answer, spin, call, solve, first }
}
describe('Wheel of Noel', () => {
  it('lays out every puzzle, preserving punctuation and keeping all words intact', () => {
    expect(puzzles).toHaveLength(50)
    expect(tossUps).toHaveLength(12)
    expect(new Set([...puzzles, ...tossUps].map((p) => p.text)).size).toBe(62)
    for (const { text } of [...puzzles, ...tossUps]) {
      const layout = layoutPuzzle(text)
      expect(layout.map((row) => row.text).join(' ')).toBe(text)
      for (const { row, col, text } of layout)
        expect(col + text.length).toBeLessThanOrEqual(boardRows[row])
      expect(maskPuzzle(text, [])).not.toMatch(/[A-Z]/)
      expect(solved(text, text.toLowerCase().replaceAll(' ', ''))).toBe(true)
    }
    expect(wedges).toHaveLength(16)
    for (let i = 0; i < 16; i++) expect(restAngle(i, 5, 0)).toBe(1800 - i * 22.5)
  })
  it('reveals one letter at a time, freezes on the first buzz, and locks out a whole team for a miss', () => {
    const p = game(7),
      { r, g } = p
    expect(g.seats.map((s) => s.members.length)).toEqual([3, 2, 2])
    const display = () =>
      p
        .get('wheel')
        .rows.map((row) => row.text)
        .join(' ')
    expect(display()).not.toMatch(/[A-Z]/)
    const first = deadline(r)
    expect(first).toBe(1900)
    expire(r, first)
    expect(display().match(/[A-Z]/g)).toHaveLength(1)
    const [a, b] = p.seat().members
    p.ok({ type: 'buzz' }, a, first)
    expect(g.active).toBe(a)
    expect(deadline(r)).toBe(first + 20000)
    expect(p.ok({ type: 'buzz' }, b, first + 1).ignore).toBe(true)
    p.solve('no')
    expect(g.lockedOut).toEqual([p.seat().id])
    expect(p.ok({ type: 'buzz' }, b).ignore).toBe(true)
    const winner = g.seats[1].members[1]
    p.ok({ type: 'buzz' }, winner)
    p.solve()
    expect(p.r.phase).toBe('solved')
    for (const id of p.seat().members) expect(p.score(id)).toBe(1000)
    p.tick()
    expect(g.toss).toBe(false)
    expect(g.active).toBe(winner)
    for (const id of [undefined, ...p.ids]) {
      const v = p.get('wheel', id)
      expect(v.rows.every((row) => !/[A-Z]/.test(row.text))).toBe(true)
      expect(v.options?.spin).toBe(id === winner ? true : undefined)
      expect(JSON.stringify(v)).not.toContain(p.answer())
    }
  })
  it.each([5, 10])('rewards the full winning seat in a %i-player game', (count) => {
    const p = game(count)
    const team = p.g.seats[count === 5 ? 2 : 0]
    for (let round = 0; round < 3; round++) {
      p.ok({ type: 'buzz' }, team.members[0])
      p.solve()
      p.tick()
      p.ok({ type: 'solving' }, p.g.active)
      p.solve()
      p.tick()
    }
    expect(p.r.phase).toBe('awards')
    expect(p.r.podium).toEqual(team.members)
    for (const player of p.r.players) {
      const ribbons = p.r.awards.filter((a) => a.id === player.id).length
      expect(player.stars - ribbons).toBe(team.members.includes(player.id) ? 2 : 1)
    }
  })
  it('gives every tied team gold without awarding players who joined after seating', () => {
    const p = game(10)
    const late = p.join(true)
    while (p.r.phase !== 'awards') p.tick()
    expect(new Set(p.r.podium)).toEqual(new Set(p.ids))
    for (const player of p.r.players) expect(player.stars).toBe(player.id === late ? 0 : 2)
  })
  it('freezes pending letters and the four-minute speed-up across a TV pause', () => {
    const p = game()
    const end = deadline(p.r)
    connection(p.r, tv, false, end - 100)
    expect(deadline(p.r)).toBe(Infinity)
    connection(p.r, tv, true, end + 900)
    expect(deadline(p.r)).toBe(end + 1000)
    p.first()
    const speed = p.g.speedAt
    connection(p.r, tv, false, 20000)
    connection(p.r, tv, true, 80000)
    expect(p.g.speedAt).toBe(speed + 60000)
  })
  it('requires a legal active call, pays per consonant, charges once per vowel and banks only the solver', () => {
    const p = game(),
      { g } = p
    p.first()
    g.puzzle = 0
    const initial = p.seat()
    expect(p.ok({ type: 'spin' }, 'p2').ignore).toBe(true)
    expect(p.call('E').ignore).toBe(true)
    p.spin(0)
    expect(p.call('E').ignore).toBe(true)
    p.call('T')
    expect(initial.cash).toBe(countLetter(p.answer(), 'T') * 500)
    expect(p.get('wheel', 'p1').options?.vowel).toBe(true)
    const cash = initial.cash
    p.call('E')
    expect(initial.cash).toBe(cash - 250)
    expect(p.call('E').ignore).toBe(true)
    expect(g.called).toEqual(['T', 'E'])
    expect(p.solve().ignore).toBe(true)
    p.ok({ type: 'solving' }, g.active)
    p.solve('a different puzzle')
    expect(g.active).not.toBe('p1')
    const other = p.seat()
    p.ok({ type: 'solving' }, g.active)
    p.solve()
    expect(initial.total).toBe(1000)
    expect(other.total).toBe(1000)
    p.tick()
    expect(p.r.round).toBe(2)
    expect(g.seats.every((s) => s.cash === 0)).toBe(true)
  })
  it('handles the free miss, frozen turn, bankrupt, mystery bonus and coin-flip loss', () => {
    const p = game(2),
      { g } = p
    p.first()
    g.puzzle = 0
    const owner = p.seat()
    p.spin(3)
    p.call('Z')
    expect(p.seat()).toBe(owner)
    expect(g.last?.result).toBe('free')
    p.spin(10)
    p.call('T')
    expect(p.r.phase).toBe('mystery')
    const cash = owner.cash
    const open = (random: number) => {
      const mock = vi.spyOn(Math, 'random').mockReturnValue(random)
      try {
        p.ok({ type: 'mystery', open: true }, g.active)
      } finally {
        mock.mockRestore()
      }
    }
    open(0.8)
    expect(owner.cash).toBe(cash + 2000)
    p.spin(7)
    expect(p.seat()).not.toBe(owner)
    expect(owner.cash).toBe(cash + 2000)
    p.spin(7)
    expect(p.seat()).toBe(owner)
    p.spin(14)
    expect(owner.cash).toBe(0)
    expect(owner.total).toBe(1000)
    const loser = p.seat()
    p.spin(10)
    p.call('M')
    open(0.2)
    expect(loser.cash).toBe(0)
    expect(g.last?.result).toBe('bankrupt')
    expect(p.seat()).not.toBe(loser)
  })
  it('uses free vowels and an eight-second solve clock during speed-up', () => {
    const p = game(),
      { g } = p
    p.first()
    while (!g.speedUp) p.tick()
    expect(p.r.phase).toBe('letter')
    const vowel = [...p.answer()].find(isVowel)!
    p.call(vowel)
    expect(p.seat().cash).toBe(0)
    expect(p.r.phase).toBe('solve')
    expect(p.r.phaseEndsAt! - p.r.phaseStartedAt).toBe(8000)
    p.solve()
    expect(p.r.phase).toBe('solved')
  })
  it('keeps separate replay decks, and doubles only the third main puzzle', () => {
    const p = game(),
      seen = new Set<string>()
    for (let i = 0; i < 3; i++) {
      expect(p.r.phase).toBe('tossup')
      seen.add(p.answer())
      p.first()
      seen.add(p.answer())
      const letter = [...p.answer()].find((c) => /[A-Z]/.test(c) && !isVowel(c))!
      p.spin(0)
      p.call(letter)
      expect(p.seat().cash).toBe(countLetter(p.answer(), letter) * (i % 3 === 2 ? 1000 : 500))
      p.ok({ type: 'solving' }, p.state('wheel').active)
      p.solve()
      p.tick()
    }
    expect(seen.size).toBe(6)
    expect(p.r.phase).toBe('awards')
    for (let i = 0; i < 3; i++) {
      p.ok({ type: 'start' })
      p.next()
      while (p.r.phase !== 'awards') {
        const g = p.state('wheel')
        if (p.r.phase === 'tossup') seen.add(tossUps[g.puzzle].text)
        if (p.r.phase === 'spin') seen.add(puzzles[g.puzzle].text)
        p.tick()
      }
    }
    expect(seen.size).toBe(24)
  })

  it('rings the four-minute bell on time even during a pending solve or a spin', () => {
    for (const type of ['solving', 'spin'] as const) {
      const p = game()
      p.first()
      const bell = p.g.speedAt
      while (p.r.phaseEndsAt! < bell) p.tick()
      const id = p.g.active
      p.ok({ type }, id, bell - 800)
      expect(p.r.phase).toBe(type === 'spin' ? 'spinning' : 'solve')
      expect(deadline(p.r)).toBe(bell)
      expect(expire(p.r, bell)).toBe(true)
      expect(p.r.phase).toBe('letter')
      expect(p.g.speedUp).toBe(true)
      expect(p.g.active).toBe(id)
      expect(p.r.phaseEndsAt).toBe(bell + 10000)
    }
  })
  it('hands a dropped spinner to their team only after the full Wi-Fi grace period', () => {
    const p = game(6)
    p.first()
    const [partner] = p.seat().members.filter((id) => id !== 'p1')
    const end = p.r.phaseEndsAt
    p.connect('p1', false)
    expect(p.g.active).toBe('p1')
    p.grace()
    expect(p.g.active).toBe(partner)
    expect(p.r.phaseEndsAt).toBe(end)
    expect(p.get('wheel', 'p1').options).toBeUndefined()
    expect(p.get('wheel', partner).options?.spin).toBe(true)
    p.connect('p1', true)
    expect(p.ok({ type: 'spin' }, 'p1').ignore).toBe(true)
  })
  it('hides impossible choices and automatically resolves a completely filled puzzle', () => {
    const p = game(),
      { g } = p
    p.first()
    expect(p.get('wheel', g.active).options?.vowel).toBe(false)
    g.puzzle = 0
    g.called = [...new Set(p.answer().match(/[A-Z]/g))].filter((c) => c !== 'E')
    p.seat().cash = 250
    expect(p.get('wheel', g.active).options).toEqual({ spin: false, vowel: true, solve: true })
    expect(p.ok({ type: 'spin' }, g.active).ignore).toBe(true)
    p.call('E')
    expect(p.r.phase).toBe('solved')
    expect(p.seat().total).toBe(2000)
  })
})

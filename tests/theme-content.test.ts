import { afterEach, describe, expect, it, vi } from 'vitest'
import { boards } from '../src/shared/games/grinch'
import { prompts } from '../src/shared/games/sketch'
import { dilemmas } from '../src/shared/games/sleigh'
import { themeIds, type ThemeId } from '../src/shared/themes'
import { feudBoards } from '../src/worker/decks/feud.deck'
import { tabooCards } from '../src/worker/decks/taboo.deck'
import { baseTriviaCategories, triviaByTheme, triviaQuestions } from '../src/worker/decks/trivia.deck'
import { puzzles, tossUps } from '../src/worker/decks/wheel.deck'
import { party } from './party'

type Party = ReturnType<typeof party>
afterEach(() => vi.restoreAllMocks())

// Observe the original deck indices actually dealt by each game, including the
// two separate Wheel decks and the computer-generated Sketch alternatives.
function deal(p: Party, allowed: ThemeId[]) {
  p.start('sketch')
  const sketch = p.state('sketch')
  const assigned = Object.values(sketch.prompts)
  p.ok({ type: 'drawing', png: 'ink' }, 'p1')
  p.next()
  p.next()
  expect(sketch.options).toHaveLength(4)
  for (const { picture } of sketch.options) expect(allowed).toContain(picture.theme)
  p.ok({ type: 'lobby' })

  p.start('sleigh')
  const dilemma = p.state('sleigh').question
  p.ok({ type: 'lobby' })
  p.start('grinch')
  const undercover = p.state('grinch').board
  p.ok({ type: 'lobby' })
  p.start('wheel')
  const toss = p.state('wheel').puzzle
  p.next()
  p.next()
  expect(p.state('wheel').toss).toBe(false)
  const wheel = p.state('wheel').puzzle
  p.ok({ type: 'lobby' })
  p.start('taboo')
  const taboo = p.state('taboo')
  p.ok({ type: 'tabooGo' }, taboo.giver)
  const card = taboo.cards[0]
  p.ok({ type: 'lobby' })

  return { assigned, dilemma, undercover, toss, wheel, card }
}

function feud(p: Party) {
  p.start('feud')
  const indices = []
  for (let round = 0; round < 4; round++) {
    indices.push(p.state('feud').board)
    while (p.r.phase !== 'feudBoard') p.step()
    p.step()
  }
  expect(new Set(indices).size).toBe(4)
  p.ok({ type: 'lobby' })
  return indices
}

function trivia(p: Party, theme: ThemeId) {
  const special = triviaByTheme[theme]
  const allowed = [...baseTriviaCategories, special]
  p.start('trivia')
  const game = p.state('trivia')
  const categories = []
  while (p.r.phase !== 'awards') {
    if (p.r.phase === 'category') {
      expect(new Set(game.options).size).toBe(3)
      for (const option of game.options) expect(allowed).toContain(option)
      if (theme !== 'general') {
        // Pass over the holiday once, then vote it in for the second pair.
        expect(game.options.includes(special)).toBe(p.r.round <= 3)
        const index =
          p.r.round === 3
            ? game.options.indexOf(special)
            : game.options.findIndex((option) => option !== special)
        for (const id of p.ids) p.ok({ type: 'triviaVote', index }, id)
        expect(p.r.phase).toBe('question')
        continue
      }
    }
    if (p.r.phase === 'question') {
      const category = triviaQuestions[game.question].category
      expect(allowed).toContain(category)
      categories.push(category)
    }
    p.step()
  }
  expect(categories).toHaveLength(8)
  if (theme !== 'general') expect(categories.slice(2, 4)).toEqual([special, special])
  p.ok({ type: 'lobby' })
}

describe('seasonal content', () => {
  it.each(['match', 'general'] as const)(
    'exhausts only year-round decks in General with %s content',
    (content) => {
      const p = party(4)
      p.ok({ type: 'settings', theme: 'general', content })
      const general = (deck: { theme: ThemeId }[]) =>
        deck.flatMap(({ theme }, i) => (theme === 'general' ? [i] : []))
      const expected = {
        assigned: general(prompts),
        dilemma: general(dilemmas),
        undercover: general(boards.map((b) => ({ theme: b.pack }))),
        toss: general(tossUps),
        wheel: general(puzzles),
        card: general(tabooCards),
      }
      const deals = Array.from(
        { length: Math.max(...Object.values(expected).map((a) => a.length)) },
        () => deal(p, ['general']),
      )
      for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
        expect(new Set(deals.flatMap((d) => d[key])), key).toEqual(new Set(expected[key]))
      }
      const surveys = general(feudBoards)
      const dealt = Array.from({ length: Math.ceil(surveys.length / 4) }, () => feud(p)).flat()
      expect(new Set(dealt)).toEqual(new Set(surveys))
      trivia(p, 'general')
    },
  )

  it.each(themeIds.filter((t) => t !== 'general'))(
    'switches to %s and back to year-round content in the same room',
    (theme) => {
      const p = party(4)
      p.ok({ type: 'settings', theme, content: 'match' })
      // Exercise both sides of the random draw, then replay the smallest seasonal
      // decks and finally force general-only content under the same visual theme.
      for (const [content, roll, expected] of [
        ['match', 0.01, theme],
        ['match', 0.99, 'general'],
        ['match', 0.01, theme],
        ['general', 0.01, 'general'],
      ] as const) {
        const generalOnly = content === 'general'
        p.ok({ type: 'settings', content })
        const random = vi.spyOn(Math, 'random').mockReturnValue(roll)
        const d = deal(p, generalOnly ? ['general'] : ['general', theme])
        expect(d.assigned.map((i) => prompts[i].theme)).toEqual(Array(4).fill(expected))
        expect(dilemmas[d.dilemma].theme).toBe(expected)
        expect(boards[d.undercover].pack).toBe(expected)
        expect(puzzles[d.wheel].theme).toBe(expected)
        expect(tossUps[d.toss].theme).toBe(expected === 'christmas' ? 'christmas' : 'general')
        expect(tabooCards[d.card].theme).toBe(expected)
        const surveys = feud(p).map((i) => feudBoards[i].theme)
        expect(surveys.sort()).toEqual(
          ['general', 'general', ...Array(2).fill(generalOnly ? 'general' : theme)].sort(),
        )
        random.mockRestore()
        trivia(p, generalOnly ? 'general' : theme)
      }
    },
  )

  it('falls back to general once the single Halloween board is used and restores it on replay', () => {
    const p = party(4)
    p.ok({ type: 'settings', theme: 'halloween' })
    vi.spyOn(Math, 'random').mockReturnValue(0.01)
    for (let game = 0; game < 2; game++) {
      p.start('grinch')
      expect(boards[p.state('grinch').board].pack).toBe('halloween')
      while (p.r.round === 1 && p.r.phase !== 'awards') p.next()
      expect(boards[p.state('grinch').board].pack).toBe('general')
      p.ok({ type: 'lobby' })
    }
  })

  it('keeps holiday names out of year-round text, including hints and answer reveals', () => {
    const yearRound = new Set<string>([...baseTriviaCategories, triviaByTheme.general])
    const cards = [
      ...[...prompts, ...dilemmas, ...puzzles, ...tossUps, ...feudBoards, ...tabooCards].filter(
        (c) => c.theme === 'general',
      ),
      ...boards.filter((b) => b.pack === 'general'),
      ...triviaQuestions.filter((q) => yearRound.has(q.category)),
    ]
    for (const card of cards)
      expect(JSON.stringify(card)).not.toMatch(
        /\b(christmas|santa|halloween|thanksgiving|spring(time)?|easter|summer|fourth of july|new year)\b/i,
      )
  })
})

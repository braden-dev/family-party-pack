import { describe, expect, it } from 'vitest'
import { defaultSettings, themeIds } from '../src/shared/themes'
import {
  baseTriviaCategories,
  triviaByTheme,
  triviaCategories,
  triviaQuestions,
} from '../src/worker/decks/trivia.deck'
import { triviaPool } from '../src/worker/games/trivia'
import { difficultyRamp, maxWager, settleWager, triviaPoints } from '../src/worker/decks/trivia.logic'
import { parseMessage } from '../src/worker/commands'
import { party } from './party'

function quiz(count = 3) {
  const p = party(count)
  const spec = p.join(true)
  p.start('trivia')
  const g = p.state('trivia')
  const vote = (id: string, index = 0) =>
    p.ok({ type: 'triviaVote', index }, id, p.r.phaseStartedAt + 2000)
  const answer = (id: string, right = true, elapsed = 1000) =>
    p.ok(
      { type: 'triviaAnswer', index: (triviaQuestions[g.question].answer + (right ? 0 : 1)) % 4 },
      id,
      p.r.phaseStartedAt + elapsed,
    )
  const wager = (id: string, percent: number) =>
    p.ok({ type: 'triviaWager', percent }, id, p.r.phaseStartedAt + 3000)
  return { ...p, spec, g, vote, answer, wager }
}
describe('Grand Trivia Night', () => {
  it('has 154 distinct four-choice questions, complete buckets and balanced letters', () => {
    expect(new Set(triviaCategories).size).toBe(14)
    expect(triviaQuestions).toHaveLength(154)
    expect(new Set(triviaQuestions.map((q) => q.prompt)).size).toBe(154)
    expect([0, 1, 2, 3].map((i) => triviaQuestions.filter((q) => q.answer === i).length)).toEqual([
      38, 39, 39, 38,
    ])
    for (const category of triviaCategories)
      for (const diff of ['easy', 'medium', 'spicy'])
        expect(triviaQuestions.some((q) => q.category === category && q.difficulty === diff)).toBe(true)
    for (const q of triviaQuestions) {
      expect(new Set(q.choices).size).toBe(4)
      expect(q.choices[q.answer]).toBeTruthy()
      expect(q.funFact).toBeTruthy()
    }
  })
  it.each(themeIds)('offers the right categories in every content mode for %s', (theme) => {
    const settings = { ...defaultSettings, theme }
    expect(baseTriviaCategories).toHaveLength(7)
    expect(triviaPool(settings).categories).toEqual([...baseTriviaCategories, triviaByTheme[theme]])
    expect(triviaPool({ ...settings, content: 'general' }).categories).toEqual([
      ...baseTriviaCategories,
      'Pop Culture & Wild Card',
    ])
    expect(triviaPool({ ...settings, content: 'mix' }).categories).toEqual(triviaCategories)
  })
  it.each([
    ['newyears', "New Year's & Midnight"],
    ['halloween', 'Spooky Movies & Lore'],
    ['thanksgiving', 'Thanksgiving & Harvest'],
    ['spring', 'Spring & Easter Lore'],
    ['summer', 'Summer & 4th of July'],
  ] as const)('gives %s eight questions with two answers per letter', (theme, category) => {
    expect(triviaByTheme[theme]).toBe(category)
    const questions = triviaQuestions.filter((q) => q.category === category)
    expect(questions.map((q) => q.answer).sort()).toEqual([0, 0, 1, 1, 2, 2, 3, 3])
  })
  it('clamps timed points and settles the wager without debt', () => {
    expect(triviaPoints(true, 0)).toBe(1000)
    expect(triviaPoints(true, 10000)).toBe(750)
    expect(triviaPoints(true, 20000)).toBe(500)
    expect(triviaPoints(true, 30000)).toBe(500)
    expect(triviaPoints(false, 0)).toBe(0)
    expect(maxWager(200)).toBe(500)
    expect(settleWager(10, 500, false)).toBe(0)
    expect(settleWager(0, 500, true)).toBe(500)
    expect(settleWager(1800, 99999, true)).toBe(3600)
  })
  it('tallies votes without names and hides answers, facts and other phones’ choices until reveal', () => {
    const p = quiz()
    p.vote('p1', 1)
    expect(p.vote('p1', 2).ignore).toBe(true)
    expect(p.get('trivia').counts).toEqual([0, 1, 0])
    expect(p.get('trivia').votes).toBeUndefined()
    expect(p.get('trivia', 'p1').mine).toBe(1)
    p.vote('p2', 1)
    p.vote('p3', 2)
    const q = triviaQuestions[p.g.question]
    expect(q.category).toBe(p.g.options[1])
    p.answer('p1')
    expect(p.answer('p1', false).ignore).toBe(true)
    const late = p.join()
    expect(p.answer(late).ignore).toBe(true)
    for (const id of [undefined, ...p.ids, p.spec, late]) {
      const v = p.get('trivia', id)
      expect(v).toMatchObject({ prompt: q.prompt, choices: q.choices, ready: 1, needed: 3 })
      expect(v.answer).toBeUndefined()
      expect(v.mine).toBe(id === 'p1' ? q.answer : undefined)
      expect(v.picks).toBeUndefined()
      expect(v.funFact).toBeUndefined()
      expect(p.score('p1')).toBe(0)
    }
    p.answer('p2', false)
    p.answer('p3', true, 19000)
    expect(p.r.phase).toBe('answer')
    expect(p.get('trivia')).toMatchObject({
      answer: q.answer,
      funFact: q.funFact,
      gained: { p1: 975, p2: 0, p3: 525 },
    })
    p.step()
    expect(p.get('trivia', late).eligible).toBe(true)
    p.answer('p1')
    p.answer('p2')
    p.answer('p3', false)
    p.step()
    expect(p.get('trivia').gained).toMatchObject({ p1: 975, p2: 975, p3: 0 })
    expect(p.get('trivia').streaks).toMatchObject({ p1: 2, p2: 1, p3: 0 })
  })
  it('votes for four pairs with fresh categories and keeps final wagers private until the result', () => {
    const p = quiz(),
      { g } = p
    const seen = new Set<string>()
    for (let round = 1; round <= 7; round++) {
      if (round % 2) {
        expect(p.r.phase).toBe('category')
        expect(g.options).toHaveLength(3)
        for (const option of g.options) expect(seen.has(option)).toBe(false)
        p.ids.forEach((id) => p.vote(id))
        seen.add(g.options[0])
      }
      expect(p.r.phase).toBe('question')
      const q = triviaQuestions[g.question]
      expect(q.category).toBe(g.options[0])
      expect(q.difficulty).toBe(difficultyRamp[round - 1])
      p.answer('p1')
      p.answer('p2', false)
      p.answer('p3')
      p.step()
    }
    expect(p.r.phase).toBe('wager')
    expect(p.r.phaseEndsAt).toBeNull()
    const before = p.score('p1')
    expect(seen.size).toBe(4)
    expect(seen.has(p.get('trivia').category!)).toBe(false)
    expect(p.get('trivia', 'p2').maxWager).toBe(500)
    expect(p.get('trivia', 'p1').maxWager).toBe(before)
    p.wager('p1', 100)
    p.wager('p2', 100)
    expect(p.wager('p1', 0).ignore).toBe(true)
    for (const id of [undefined, ...p.ids, p.spec]) {
      const view = p.get('trivia', id)
      expect(view.prompt).toBeUndefined()
      expect(view.choices).toBeUndefined()
      expect(view.wagers).toBeUndefined()
      expect(view.myWager).toBe(id === 'p1' ? before : id === 'p2' ? 500 : undefined)
    }
    p.wager('p3', 25)
    expect(triviaQuestions[g.question].difficulty).toBe('medium')
    p.answer('p1')
    p.answer('p2')
    p.answer('p3', false)
    expect(p.score('p1')).toBe(2 * before)
    expect(p.score('p2')).toBe(500)
    expect(p.score('p3')).toBe(before - Math.round(before * 0.25))
    expect(p.get('trivia').wagers).toMatchObject({ p1: before, p2: 500 })
    p.step()
    expect(p.r.phase).toBe('awards')
    expect(p.r.podium[0]).toBe('p1')
  })
  it('waits for missing players through six seconds of grace and ends on the last response', () => {
    const p = quiz(2)
    p.connect('p2', false)
    p.vote('p1')
    expect(p.r.phase).toBe('category')
    p.grace()
    expect(p.r.phase).toBe('question')
    p.answer('p1')
    expect(p.r.phase).toBe('answer')
  })
  it('validates all new action ranges on the wire', () => {
    for (const command of [
      { type: 'triviaVote', index: 3 },
      { type: 'triviaAnswer', index: 4 },
      { type: 'triviaWager', percent: 101 },
      { type: 'triviaWager', percent: -1 },
      { type: 'tabooJudge', seq: 0.2, result: 'got' },
      { type: 'feudGuess', text: 'a'.repeat(43) },
      { type: 'letter', letter: 'HE' },
      { type: 'solve', text: 'a'.repeat(61) },
    ])
      expect(parseMessage(JSON.stringify({ ...command, turn: 1 }))).toBeNull()
  })

  it('accepts a late slider lock once and preserves an explicit zero', () => {
    const p = quiz(3)
    while (p.r.phase !== 'wager') p.step()
    p.wager('p1', 0)
    const lock = { type: 'triviaWager', percent: 50 } as const
    expect(p.r.phaseEndsAt).toBeNull()
    const at = p.r.phaseStartedAt + 60000
    expect(p.ok(lock, 'p1', at).ignore).toBe(true)
    p.ok(lock, 'p2', at)
    expect(p.ok(lock, 'p2', at + 1).ignore).toBe(true)
    p.ok({ type: 'next' }, 'p1', at + 2000)
    expect(p.g.wagers).toEqual({ p1: 0, p2: 250, p3: 0 })
    expect(p.get('trivia').wagers).toBeUndefined()
  })
  it('uses a zero bet when the player is absent and grants no speed or streak points on the final', () => {
    const p = quiz(2)
    while (p.r.phase !== 'wager') {
      if (p.r.phase === 'question') {
        p.answer('p1')
        p.answer('p2')
      } else p.step()
    }
    const before = p.score('p1')
    expect(before).toBeGreaterThan(6000)
    p.wager('p2', 100)
    p.step()
    p.answer('p1', true, 0)
    p.answer('p2', false)
    expect(p.get('trivia').gained).toEqual({ p1: 0, p2: -before })
    expect(p.score('p1')).toBe(before)
    expect(p.score('p2')).toBe(0)
  })
  it('accepts answers indefinitely at the 500 point floor', () => {
    const p = quiz(2)
    p.step()
    p.answer('p1', true, 19999)
    expect(p.r.phaseEndsAt).toBeNull()
    p.answer('p2', true, 300000)
    expect(p.r.phase).toBe('answer')
    expect(p.score('p1')).toBe(500)
    expect(p.score('p2')).toBe(500)
    expect(p.get('trivia').picks).toHaveProperty('p1')
    expect(p.get('trivia').picks).toHaveProperty('p2')
    p.tick()
    p.answer('p1', true, 20000)
    p.answer('p2', true, 600000)
    expect(p.get('trivia').gained).toEqual({ p1: 500, p2: 500 })
    expect(p.get('trivia').streaks).toEqual({ p1: 2, p2: 2 })
  })
})

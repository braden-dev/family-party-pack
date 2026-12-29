import type { TriviaView } from '../../shared/games/classics'
import type { Command, Player } from '../../shared/protocol'
import { contentThemes, type RoomSettings } from '../../shared/themes'
import {
  baseTriviaCategories,
  triviaByTheme,
  triviaCategories,
  triviaQuestions,
  type TriviaCategory,
} from '../decks/trivia.deck'
import { difficultyRamp, maxWager, settleWager, triviaPoints } from '../decks/trivia.logic'
import {
  best,
  drawIndex,
  finish,
  online,
  phase,
  player,
  plurality,
  points,
  present,
  progress,
  shuffle,
  type Change,
  type Room,
} from '../state'

type Stats = { correct: number; best: number; elapsed: number; bet: number }
export type TriviaState = {
  id: 'trivia'
  stats: Record<string, Stats>
  streaks: Record<string, number>
  roster: string[]
  options: TriviaCategory[]
  played: TriviaCategory[]
  votes: Record<string, number>
  picks: Record<string, number>
  elapsed: Record<string, number>
  wagers: Record<string, number>
  gained: Record<string, number>
  question: number
}

const stats = (g: TriviaState, id: string) =>
  (g.stats[id] ??= { correct: 0, best: 0, elapsed: 0, bet: 0 })
export function triviaPool(settings: RoomSettings) {
  if (settings.content === 'mix') return { categories: triviaCategories }
  const holiday = contentThemes(settings).find((theme) => theme !== 'general')
  const special = triviaByTheme[holiday ?? 'general']
  return { categories: [...baseTriviaCategories, special], featured: holiday ? special : undefined }
}
function unplayed(r: Room, g: TriviaState) {
  const { categories, featured } = triviaPool(r.settings)
  const remaining = shuffle(categories.filter((c) => !g.played.includes(c)))
  return { remaining, featured }
}
const final = (r: Room) => r.round === r.rounds

export function begin(r: Room, now: number) {
  const g: TriviaState = {
    id: 'trivia',
    stats: {},
    streaks: {},
    roster: [],
    options: [],
    played: [],
    votes: {},
    picks: {},
    elapsed: {},
    wagers: {},
    gained: {},
    question: 0,
  }
  r.game = g
  vote(r, g, now)
}
function vote(r: Room, g: TriviaState, now: number) {
  const { remaining, featured } = unplayed(r, g)
  // Keep the holiday on the ballot until it wins, without favoring the no-vote fallback.
  if (featured && remaining.includes(featured)) {
    const others = remaining.filter((c) => c !== featured)
    g.options = shuffle([featured, ...others.slice(0, 2)])
  } else g.options = remaining.slice(0, 3)
  g.votes = {}
  g.roster = present(r)
  phase(r, 'category', now)
}
function ask(r: Room, g: TriviaState, now: number) {
  const category = g.played.at(-1)!
  const difficulty = difficultyRamp[r.round - 1]
  const pool = triviaQuestions
    .map((_, i) => i)
    .filter((i) => {
      const q = triviaQuestions[i]
      return q.category === category && q.difficulty === difficulty
    })
  // Each category has all three levels. A category never repeats a level
  // within a match, so only the room-wide history matters for this draw.
  g.question = pool[drawIndex(r, 'trivia:' + category + ':' + difficulty, pool.length, 0)]
  g.picks = {}
  g.elapsed = {}
  g.gained = {}
  if (!final(r)) g.roster = present(r)
  for (const id of g.roster) stats(g, id)
  phase(r, 'question', now)
}
function reveal(r: Room, g: TriviaState, now: number) {
  const q = triviaQuestions[g.question]
  for (const id of Object.keys(g.streaks)) if (!g.roster.includes(id)) g.streaks[id] = 0
  for (const id of g.roster) {
    const correct = g.picks[id] === q.answer
    const s = stats(g, id)
    const streak = correct ? (g.streaks[id] ?? 0) + 1 : 0
    g.streaks[id] = streak
    if (correct) {
      s.correct++
      s.best = Math.max(s.best, streak)
      s.elapsed += g.elapsed[id]
      if (final(r)) s.bet = g.wagers[id] ?? 0
    }
    const score = player(r, id)!.score
    const change = final(r)
      ? settleWager(score, g.wagers[id] ?? 0, correct) - score
      : triviaPoints(correct, g.elapsed[id])
    g.gained[id] = change
    points(r, id, change)
  }
  phase(r, 'answer', now, final(r) ? 12 : 8)
}
function awards(r: Room, g: TriviaState, now: number) {
  const avg = (s: Stats) => (s.correct ? Math.round(s.elapsed / s.correct) : Infinity)
  const fastest = Math.min(...Object.values(g.stats).map(avg))
  finish(r, now, [
    best(g.stats, 'Know-It-All', (s) => s.correct, 'correct', 'correct'),
    best(g.stats, 'On Fire', (s) => s.best, 'in a row', 'in a row'),
    Number.isFinite(fastest)
      ? {
          title: 'Fastest Thumb',
          value: (fastest / 1000).toFixed(2) + 's average',
          tied: Object.keys(g.stats).filter((id) => avg(g.stats[id]) === fastest),
        }
      : undefined,
    best(g.stats, 'High Roller', (s) => s.bet, 'points'),
  ])
}
export function next(r: Room, g: TriviaState, now: number) {
  switch (r.phase) {
    case 'category':
      g.played.push(g.options[plurality(Object.values(g.votes)) ?? 0])
      return ask(r, g, now)
    case 'wager':
      // Skipping leaves unconfirmed wagers at zero.
      for (const id of g.roster) g.wagers[id] ??= 0
      return ask(r, g, now)
    case 'question':
      return reveal(r, g, now)
    case 'answer':
      if (final(r)) return awards(r, g, now)
      r.round++
      if (final(r)) {
        g.played.push(unplayed(r, g).remaining[0])
        g.roster = present(r)
        return phase(r, 'wager', now)
      }
      if (r.round % 2) return vote(r, g, now)
      ask(r, g, now)
  }
}
function responses(r: Room, g: TriviaState) {
  if (r.phase === 'category') return g.votes
  if (r.phase === 'question') return g.picks
  if (r.phase === 'wager') return g.wagers
}
export function readiness(r: Room, g: TriviaState) {
  const replies = responses(r, g)
  return progress(replies ? online(r, g.roster) : [], (id) => id in replies!)
}
export function play(r: Room, g: TriviaState, p: Player, c: Command, now: number): Change {
  const id = p.id
  const replies = responses(r, g)
  if (
    !replies ||
    !g.roster.includes(id) ||
    id in replies ||
    (r.phaseEndsAt !== null && now >= r.phaseEndsAt)
  )
    return { ignore: true }
  if (c.type === 'triviaVote' && r.phase === 'category') g.votes[id] = c.index
  else if (c.type === 'triviaWager' && r.phase === 'wager')
    g.wagers[id] = Math.round((maxWager(p.score) * c.percent) / 100)
  else if (c.type === 'triviaAnswer' && r.phase === 'question') {
    g.picks[id] = c.index
    g.elapsed[id] = Math.max(0, now - r.phaseStartedAt)
  } else return { ignore: true }
  return {}
}
export function view(r: Room, g: TriviaState, id?: string): TriviaView {
  const eligible = !!id && g.roster.includes(id)
  const mine = eligible ? responses(r, g)?.[id] : undefined
  const common: TriviaView = { id: 'trivia', eligible, streaks: g.streaks, ...readiness(r, g) }
  if (r.phase === 'category')
    return {
      ...common,
      options: g.options,
      mine,
      counts: g.options.map((_, i) => Object.values(g.votes).filter((v) => v === i).length),
    }
  const category = g.played.at(-1)
  const bet = eligible && final(r) ? { myWager: g.wagers[id] } : {}
  if (r.phase === 'wager')
    return {
      ...common,
      category,
      ...bet,
      maxWager: eligible ? maxWager(player(r, id)!.score) : undefined,
    }
  const { prompt, choices, answer, funFact } = triviaQuestions[g.question]
  return {
    ...common,
    ...bet,
    category,
    prompt,
    choices,
    mine: eligible ? g.picks[id] : undefined,
    ...(r.phase === 'answer' || r.phase === 'awards'
      ? {
          answer,
          funFact,
          picks: g.picks,
          gained: g.gained,
          wagers: final(r) ? g.wagers : undefined,
        }
      : {}),
  }
}

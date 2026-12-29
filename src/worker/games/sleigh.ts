import { dilemmas, type SleighView } from '../../shared/games/sleigh'
import type { Command } from '../commands'
import type { Player } from '../../shared/protocol'
import {
  present,
  best,
  drawThemed,
  fail,
  finish,
  online,
  phase,
  points,
  progress,
  shuffle,
  type Change,
  type Room,
} from '../state'

export type SleighState = {
  id: 'sleigh'
  question: number
  roster: string[]
  hotSeat: string
  queue: string[]
  choices: Record<string, number>
  santa: boolean
  bonus: number
  stats: Record<string, { guesses: number; hits: number; surprises: number; followers: number }>
}
export function begin(r: Room, now: number, previous?: SleighState) {
  const roster = present(r)
  const queue = previous?.queue ?? shuffle(roster)
  // A long absence can defer a turn. It must never remove the queued guest.
  const eligible = queue.findIndex((id) => roster.includes(id))
  const hotSeat =
    eligible >= 0
      ? queue.splice(eligible, 1)[0]
      : (shuffle(roster).find((id) => id !== previous?.hotSeat) ?? roster[0] ?? queue[0] ?? '')
  r.game = {
    id: 'sleigh',
    question: drawThemed(
      r,
      'sleigh',
      dilemmas.map((d) => d.theme),
    ),
    roster,
    queue,
    hotSeat,
    choices: {},
    santa: false,
    bonus: 0,
    stats: previous?.stats ?? {},
  }
  phase(r, 'pick', now)
}
export const readiness = (r: Room, g: SleighState) =>
  progress(online(r, g.roster), (id) => g.choices[id] !== undefined)
export function view(r: Room, g: SleighState, id?: string): SleighView {
  const truth = r.phase === 'truth' || r.phase === 'awards'
  const guesses = Object.fromEntries(Object.entries(g.choices).filter(([voter]) => voter !== g.hotSeat))
  return {
    id: g.id,
    question: g.question,
    hotSeat: g.hotSeat,
    roster: g.roster,
    ...readiness(r, g),
    mine: id ? g.choices[id] : undefined,
    guesses: r.phase === 'pick' ? undefined : guesses,
    answer: truth ? g.choices[g.hotSeat] : undefined,
    santa: truth ? g.santa : undefined,
    bonus: truth ? g.bonus : undefined,
  }
}
function stats(g: SleighState, id: string) {
  return (g.stats[id] ??= { guesses: 0, hits: 0, surprises: 0, followers: 0 })
}
export function next(r: Room, g: SleighState, now: number) {
  if (r.phase === 'pick') {
    phase(r, 'guesses', now, 4)
  } else if (r.phase === 'guesses') {
    if (g.choices[g.hotSeat] === undefined) {
      g.santa = true
      g.choices[g.hotSeat] = Math.floor(Math.random() * 4)
    }
    let hits = 0,
      guessers = 0
    for (const [id, guess] of Object.entries(g.choices)) {
      if (id === g.hotSeat) continue
      stats(g, id).guesses++
      guessers++
      if (guess !== g.choices[g.hotSeat]) continue
      points(r, id, 100)
      stats(g, id).hits++
      hits++
    }
    if (!g.santa) {
      const twist = !hits && guessers >= 3
      g.bonus = hits ? (g.roster.length === 2 ? 100 : Math.min(200, hits * 50)) : twist ? 50 : 0
      points(r, g.hotSeat, g.bonus)
      if (twist) stats(g, g.hotSeat).surprises++
      stats(g, g.hotSeat).followers += hits
    }
    phase(r, 'truth', now, 8)
  } else if (r.round < r.rounds) {
    r.round++
    begin(r, now, g)
  } else {
    const strangers = Object.keys(g.stats).filter((id) => g.stats[id].guesses && !g.stats[id].hits)
    finish(r, now, [
      best(g.stats, 'Mind Reader', (s) => s.hits, 'correct'),
      best(g.stats, 'Plot Twist!', (s) => s.surprises, 'surprises'),
      best(g.stats, 'Open Book', (s) => s.followers, 'good guesses'),
      strangers.length ? { title: 'New Here?', value: '0 matches', tied: strangers } : undefined,
    ])
  }
}
export function play(r: Room, g: SleighState, { id }: Player, c: Command): Change {
  if (r.phase === 'pick' && c.type === 'choose' && g.roster.includes(id)) {
    g.choices[id] = c.index
    return {}
  }
  return fail('Your next choice is coming up!')
}

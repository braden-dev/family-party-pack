import { boards, type GrinchView, type Outcome } from '../../shared/games/grinch'
import type { Command } from '../commands'
import type { Player } from '../../shared/protocol'
import {
  present,
  best,
  complete,
  drawIndex,
  fail,
  finish,
  online,
  phase,
  pluralityResult,
  points,
  progress,
  shuffle,
  type Change,
  type Room,
} from '../state'

export type GrinchState = {
  id: 'grinch'
  board: number
  secret: number
  culprits: string[]
  roster: string[]
  clues: Record<string, string>
  votes: Record<string, string>
  speaker?: string
  accused?: string
  tied?: boolean
  result?: Outcome
  locking?: boolean
  debate?: { earliest: number; deadline: number; lockAt?: number }
  guess?: number
  stats: Record<string, { wins: number; detective: number; steals: number }>
}
export function begin(r: Room, now: number, previous?: GrinchState) {
  const roster = r.spoken ? shuffle(present(r)) : present(r)
  if (r.spoken && roster.length > 1 && previous?.roster[0] === roster[0]) roster.push(roster.shift()!)
  const board = drawIndex(r, 'grinch', boards.length)
  const culprits = shuffle(roster)
    .sort(
      (a, b) =>
        Number(previous?.culprits.includes(a) ?? false) -
        Number(previous?.culprits.includes(b) ?? false),
    )
    .slice(0, roster.length >= 7 ? 2 : 1)
  r.game = {
    id: 'grinch',
    board,
    secret: Math.floor(Math.random() * 16),
    culprits,
    roster,
    clues: {},
    votes: {},
    stats: previous?.stats ?? {},
  }
  phase(r, 'deal', now, 12)
}
export function readiness(r: Room, g: GrinchState) {
  return progress(online(r, g.roster), (id) => (r.phase === 'clue' ? !!g.clues[id] : !!g.votes[id]))
}
export function view(r: Room, g: GrinchState, id?: string): GrinchView {
  const revealed = ['unmask', 'steal', 'verdict', 'awards'].includes(r.phase)
  const end = r.phase === 'verdict' || r.phase === 'awards'
  const isPlayer = id && g.roster.includes(id)
  const info: GrinchView = {
    id: g.id,
    board: g.board,
    roster: g.roster,
    spoken: r.spoken,
    speaker: g.speaker,
    locking: g.locking,
    ...readiness(r, g),
  }
  // TV and bluffers receive the word only once scoring is irreversible.
  if (isPlayer) {
    info.card = g.culprits.includes(id)
      ? { role: 'grinch', partner: g.culprits.find((other) => other !== id) }
      : { role: 'nice', word: boards[g.board].cards[g.secret] }
    info.myClue = g.clues[id]
    info.myVote = g.votes[id]
  }
  if (!r.spoken && (r.phase === 'debate' || revealed)) info.clues = g.clues
  if (revealed) {
    info.votes = g.votes
    info.accused = g.accused
    info.tied = g.tied
    info.caught = !!g.accused && g.culprits.includes(g.accused)
  }
  if (end) {
    info.secret = boards[g.board].cards[g.secret]
    info.result = g.result
    if (g.guess !== undefined) info.guess = boards[g.board].cards[g.guess]
    info.culprits = g.culprits
  }
  return info
}
function stats(g: GrinchState, id: string) {
  return (g.stats[id] ??= { wins: 0, detective: 0, steals: 0 })
}
function verdict(r: Room, g: GrinchState, now: number, result: Outcome) {
  g.result = result
  for (const id of g.roster) {
    const bad = g.culprits.includes(id)
    if (!bad && g.culprits.includes(g.votes[id])) stats(g, id).detective++
    if (!bad && result === 'caught' && g.votes[id] === g.accused) points(r, id, 50)
    if (bad === (result !== 'caught')) {
      points(r, id, result === 'escaped' ? 200 : result === 'stolen' ? 150 : 100)
      stats(g, id).wins++
    }
  }
  if (result === 'stolen' && g.accused) stats(g, g.accused).steals++
  phase(r, 'verdict', now, 8)
}
// Fast votes leave room for at least 30 seconds of discussion, followed by
// a visible three-second last call. Remember the full deadline in case a
// temporarily absent voter returns before the lock.
export function scheduleDebate(r: Room, g: GrinchState, now: number, extend = false) {
  if (g.locking || !r.phaseEndsAt) return
  const debate = (g.debate ??= { earliest: r.phaseStartedAt + 30000, deadline: r.phaseEndsAt })
  if (extend) {
    debate.earliest = Math.max(now, debate.earliest) + 30000
    debate.deadline += 30000
  }
  debate.lockAt = undefined
  r.phaseEndsAt = debate.deadline
  if (!complete(readiness(r, g))) return
  if (now < debate.earliest) debate.lockAt = debate.earliest
  else g.locking = true
  r.phaseEndsAt = Math.min(debate.deadline, Math.max(now, debate.earliest) + 3000)
}
function speak(r: Room, g: GrinchState, now: number) {
  if (g.speaker) g.clues[g.speaker] = 'spoken'
  g.speaker = online(r, g.roster).find((id) => !g.clues[id])
  if (g.speaker) phase(r, 'clue', now)
  else phase(r, 'debate', now, 75)
}
export function next(r: Room, g: GrinchState, now: number) {
  switch (r.phase) {
    case 'deal':
      if (r.spoken) speak(r, g, now)
      else phase(r, 'clue', now, 45)
      break
    case 'clue':
      if (r.spoken) speak(r, g, now)
      else phase(r, 'debate', now, 75)
      break
    case 'debate': {
      const result = pluralityResult(Object.values(g.votes))
      g.accused = result.winner
      g.tied = result.tied
      phase(r, 'unmask', now, 4)
      break
    }
    case 'unmask':
      if (g.accused && g.culprits.includes(g.accused)) {
        if (present(r).includes(g.accused)) phase(r, 'steal', now, 15)
        else verdict(r, g, now, 'caught')
      } else verdict(r, g, now, 'escaped')
      break
    case 'steal':
      verdict(r, g, now, 'caught')
      break
    case 'verdict':
      if (r.round < r.rounds && present(r).length >= 2) {
        r.round++
        begin(r, now, g)
      } else
        finish(r, now, [
          best(g.stats, 'Sleigh Detective', (s) => s.detective, 'correct accusations'),
          best(g.stats, 'Great Escape', (s) => s.steals, 'steals'),
          best(g.stats, 'Holiday Hero', (s) => s.wins, 'wins'),
        ])
  }
}
// Build the same banned vocabulary for every role and secret on a board.
// Ignore grammar words, but retain short clues like ice, gym, yo and 34th.
const grammar = new Set(
  ('a an and the of on to by in for it its is are you we i im ' + 'who wheres there that so dont').split(
    ' ',
  ),
)
const words = (text: string) =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}|['’]/gu, '')
    .match(/[\p{L}\p{N}]+/gu) ?? []
// The board has a few irregular plurals that a trailing-s rule misses.
function stem(word: string) {
  if (word === 'elves') return 'elf'
  if (word === 'geese') return 'goose'
  if (word === 'snowmen') return 'snowman'
  if (word === 'christmas') return word
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y'
  if (/(ches|shes|xes|zes|sses|oes)$/.test(word)) return word.slice(0, -2)
  return word.length > 3 && !/(ss|us|is)$/.test(word) ? word.replace(/s$/, '') : word
}
const blocked = boards.map(({ cards }) => {
  const terms = new Set<string>()
  for (const card of cards) {
    const tokens = words(card)
    terms.add(tokens.join(''))
    for (const token of tokens) if (!grammar.has(token)) terms.add(stem(token))
  }
  return [...terms]
})
export function boardClue(board: number, text: string) {
  const tokens = words(text)
  const compact = tokens.join('')
  const stems = new Set(tokens.map(stem))
  return blocked[board].some(
    (term) => stems.has(term) || compact === term || (term.length >= 5 && compact.includes(term)),
  )
}

export function play(r: Room, g: GrinchState, { id }: Player, c: Command, now: number): Change {
  if (!g.roster.includes(id)) return fail('You’ll get a role next round.')
  if (c.type === 'said' && r.phase === 'clue' && r.spoken && g.speaker === id) {
    speak(r, g, now)
    return {}
  }
  if (c.type === 'clue' && r.phase === 'clue' && !r.spoken && !g.clues[id]) {
    if (!words(c.text).length || c.text.split(/\s+/).length > 3)
      return fail('Try a clue with 1–3 words.')
    if (boardClue(g.board, c.text)) return fail('Keep words from all 16 cards out of your clue!')
    g.clues[id] = c.text
    return {}
  }
  if (c.type === 'accuse' && r.phase === 'debate' && c.id !== id && g.roster.includes(c.id)) {
    g.votes[id] = c.id
    return {}
  }
  if (c.type === 'steal' && r.phase === 'steal' && id === g.accused && g.culprits.includes(id)) {
    g.guess = c.index
    verdict(r, g, now, c.index === g.secret ? 'stolen' : 'caught')
    return {}
  }
  return fail('That move is under wraps!')
}

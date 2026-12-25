import { boards, type GrinchView, type Outcome } from '../../shared/games/grinch'
import type { Command } from '../commands'
import type { Player } from '../../shared/protocol'
import {
  active,
  best,
  drawIndex,
  fail,
  finish,
  online,
  phase,
  plurality,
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
  result?: Outcome
  locking?: boolean
  stats: Record<string, { wins: number; detective: number; steals: number }>
}
export function begin(r: Room, now: number, previous?: GrinchState) {
  const roster = active(r)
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
      ? { role: 'grinch' }
      : { role: 'nice', word: boards[g.board].cards[g.secret] }
    info.myClue = g.clues[id]
    info.myVote = g.votes[id]
  }
  if (!r.spoken && (r.phase === 'debate' || revealed)) info.clues = g.clues
  if (revealed) {
    info.votes = g.votes
    info.accused = g.accused
    info.caught = !!g.accused && g.culprits.includes(g.accused)
  }
  if (end) {
    info.secret = boards[g.board].cards[g.secret]
    info.result = g.result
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
    if (bad === (result !== 'caught')) {
      points(r, id, result === 'escaped' ? 200 : result === 'stolen' ? 150 : 100)
      stats(g, id).wins++
    }
  }
  if (result === 'stolen' && g.accused) stats(g, g.accused).steals++
  phase(r, 'verdict', now, 8)
}
export function lock(r: Room, g: GrinchState, now: number) {
  if (g.locking) return
  g.locking = true
  r.phaseEndsAt = Math.min(r.phaseEndsAt ?? Infinity, now + 3000)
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
    case 'debate':
      g.accused = plurality(Object.values(g.votes))
      phase(r, 'unmask', now, 4)
      break
    case 'unmask':
      if (g.accused && g.culprits.includes(g.accused)) {
        if (active(r).includes(g.accused)) phase(r, 'steal', now, 15)
        else verdict(r, g, now, 'caught')
      } else verdict(r, g, now, 'escaped')
      break
    case 'steal':
      verdict(r, g, now, 'caught')
      break
    case 'verdict':
      if (r.round < r.rounds && active(r).length >= 2) {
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
const compact = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase()
export function play(r: Room, g: GrinchState, { id }: Player, c: Command, now: number): Change {
  if (!g.roster.includes(id)) return fail('You’ll get a role next round.')
  if (c.type === 'said' && r.phase === 'clue' && r.spoken && g.speaker === id) {
    speak(r, g, now)
    return {}
  }
  if (c.type === 'clue' && r.phase === 'clue' && !r.spoken && !g.clues[id]) {
    const clue = compact(c.text)
    // Apply the same check to every board entry. Testing only the secret
    // would let a bluffer identify it by trying clues until one failed.
    if (!clue || c.text.split(/\s+/).length > 3) return fail('Try a clue with 1–3 words.')
    if (
      boards[g.board].cards.some((word) => {
        const title = compact(word)
        if (title.length > 4) return clue.includes(title)
        return (
          title === clue ||
          c.text
            .toLowerCase()
            .split(/[^\p{N}\p{L}]+/u)
            .includes(title)
        )
      })
    )
      return fail('Keep every board title out of your clue!')
    g.clues[id] = c.text
    return {}
  }
  if (c.type === 'accuse' && r.phase === 'debate' && c.id !== id && g.roster.includes(c.id)) {
    g.votes[id] = c.id
    return {}
  }
  if (c.type === 'steal' && r.phase === 'steal' && id === g.accused && g.culprits.includes(id)) {
    verdict(r, g, now, c.index === g.secret ? 'stolen' : 'caught')
    return {}
  }
  return fail('That move is under wraps!')
}

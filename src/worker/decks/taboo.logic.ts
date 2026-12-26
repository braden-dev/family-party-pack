import type { Team } from '../../shared/teams'

export type TabooTurn = {
  seq: number // goes up by one with every new card, and is never reused within a game
  shownAt: number
  team: Team
  scores: Record<Team, number>
  history: { seq: number; result: 'got' | 'skip' | 'buzz'; by: string }[]
}
export const buzzGuard = 700 // Ignore repeated taps for the first 700 ms of a new card.

// Every tap carries the seq of the card it was looking at. The Durable Object handles one
// message at a time, so the first tap for a seq wins and the rest are stale: three opponents
// mashing BUZZ cost one point, sound one horn and burn one card. Returns true when it counted.
// Check first that `by` may do this: only the clue-giver sends got/skip, only opponents buzz.
export function judgeCard(
  t: TabooTurn,
  tap: { seq: number; result: 'got' | 'skip' | 'buzz'; by: string },
  now: number,
) {
  if (tap.seq !== t.seq) return false
  if (now - t.shownAt < buzzGuard) return false
  t.history.push({ ...tap })
  t.scores[t.team] += { got: 1, skip: 0, buzz: -1 }[tap.result]
  t.seq++
  t.shownAt = now
  return true
}
// Four or more players: 4–8 turns, always the same number for each team. Three players take
// two turns each as giver, and a pair takes two each.
export const tabooTurns = (players: number) =>
  players === 3 ? 6 : Math.min(8, Math.max(4, players + (players % 2)))

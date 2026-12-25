import type { GameId } from '../shared/catalog'
import type { Award, Burst, Phase, Player } from '../shared/protocol'
import type { ChoirState } from './games/choir'
import type { SketchMode } from '../shared/games/sketch'
import type { SketchState } from './games/sketch'
import type { StockingState } from './games/stocking'
import type { SleighState } from './games/sleigh'
import type { GrinchState } from './games/grinch'
import type { KartState } from './games/kart'

export type Viewer = { role: 'player'; playerId: string } | { role: 'tv' }
export type Game = ChoirState | SketchState | StockingState | SleighState | GrinchState | KartState
export type Room = {
  code: string
  tvKey: string
  credentials: Record<string, string>
  players: Player[]
  host?: string
  selected: GameId
  spoken: boolean
  ready: string[]
  sketchMode: SketchMode
  phase: Phase
  turn: number
  phaseStartedAt: number
  phaseEndsAt: number | null
  game?: Game
  round: number
  rounds: number
  awards: Award[]
  drawn?: Partial<Record<GameId, number[]>>
  grace: Record<string, number>
  artNext: number
  lastCheer: Record<string, number>
}
export type Change = {
  error?: string
  burst?: Burst
  art?: { id: string; png: string }
  privateOnly?: boolean
  ignore?: boolean
}
export const fail = (error: string): Change => ({ error })
export const player = (r: Room, id?: string) => r.players.find((p) => p.id === id)
export const seat = (r: Room, v: Viewer) =>
  v.role === 'player' ? player(r, r.credentials[v.playerId]) : undefined
export const active = (r: Room) =>
  r.players.filter((p) => p.connected && !p.isSpectator).map((p) => p.id)
// The room alarm prunes these leases even across phase boundaries. Keep
// connection badges truthful while reserving a seat through a brief Wi-Fi drop.
export const present = (r: Room) =>
  r.players.filter((p) => !p.isSpectator && (p.connected || !!r.grace[p.id])).map((p) => p.id)
export const online = (r: Room, roster: string[]) => {
  const ids = new Set(present(r))
  return roster.filter((id) => ids.has(id))
}
export const points = (r: Room, id: string, n: number) => {
  const p = player(r, id)
  if (p) p.score += n
}
export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
export function phase(r: Room, name: Phase, now: number, seconds?: number) {
  r.turn++
  r.phase = name
  r.phaseStartedAt = now
  r.phaseEndsAt = seconds == null ? null : now + Math.round(seconds * 1000)
}
type Nomination = Omit<Award, 'id'> & { tied: string[] }
export function finish(r: Room, now: number, awards: (Nomination | undefined)[]) {
  const nominations = awards.filter((a): a is Nomination => !!a)
  // Seat outright winners first. Share tied awards with the other players
  // who achieved that score before handing anyone a second ribbon.
  const given = new Set<string>()
  const winners = new Map<string, string>()
  for (const { title, tied } of [...nominations].sort((a, b) => a.tied.length - b.tied.length)) {
    const id = shuffle(tied).find((id) => !given.has(id)) ?? tied[0]
    winners.set(title, id)
    given.add(id)
  }
  r.awards = nominations.map(({ title, value }) => ({ title, value, id: winners.get(title)! }))
  phase(r, 'awards', now)
}
export function best<T>(
  stats: Record<string, T>,
  title: string,
  measure: (s: T) => number,
  unit: string,
  singular = unit.replace(/(ss|ch)es$|s$/, '$1'),
): Nomination | undefined {
  const amount = Math.max(...Object.values(stats).map(measure))
  if (!(amount > 0)) return
  const tied = Object.keys(stats).filter((id) => measure(stats[id]) === amount)
  return { tied, title, value: `${amount} ${amount === 1 ? singular : unit}` }
}
export function progress(ids: string[], done: (id: string) => boolean) {
  return { ready: ids.filter(done).length, needed: ids.length }
}
export const complete = (p: { ready: number; needed: number }) => p.needed > 0 && p.ready === p.needed
export function artEntry(r: Room, png: string) {
  return { id: `art${++r.artNext}`, png }
}
export function plurality<T extends string | number>(votes: T[]): T | undefined {
  const scores = new Map<T, number>()
  for (const id of votes) scores.set(id, (scores.get(id) ?? 0) + 1)
  return shuffle([...scores.keys()]).sort((a, b) => scores.get(b)! - scores.get(a)!)[0]
}

// Keep a deck per room, including between games. At the end of the deck,
// carry over just this game's earlier draws so it can't repeat a prompt.
export function drawIndex(r: Room, game: GameId, size: number, keep = r.round - 1) {
  const drawn = ((r.drawn ??= {})[game] ??= [])
  const previous = drawn.at(-1)
  if (drawn.length >= size) drawn.splice(0, size - Math.min(keep, size - 1))
  const pool = Array.from({ length: size }, (_, i) => i).filter(
    (i) => !drawn.includes(i) && i !== previous,
  )
  const index = pool[Math.floor(Math.random() * pool.length)] ?? 0
  drawn.push(index)
  return index
}

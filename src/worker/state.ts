import { contentThemes, type RoomSettings, type ThemeId } from '../shared/themes'
import { answerSeconds } from './decks/trivia.logic'
import { hasWheelTeams } from '../shared/games/wheel'
import type { FeudState } from './games/feud'
import type { WheelState } from './games/wheel'
import type { TabooState } from './games/taboo'
import type { TriviaState } from './games/trivia'
import type { GameId } from '../shared/catalog'
import type { Award, Burst, Phase, Player } from '../shared/protocol'
import type { ChoirState } from './games/choir'
import type { SketchMode } from '../shared/games/sketch'
import type { SketchState } from './games/sketch'
import type { StockingState } from './games/stocking'
import type { SleighState } from './games/sleigh'
import type { GrinchState } from './games/grinch'
import type { KartState } from './games/kart'
import type { PioneersState } from './games/pioneers'

export type Viewer = { role: 'player'; playerId: string } | { role: 'tv' }
export type Game =
  | ChoirState
  | SketchState
  | StockingState
  | SleighState
  | GrinchState
  | KartState
  | FeudState
  | WheelState
  | TabooState
  | TriviaState
  | PioneersState
export type Room = {
  settings: RoomSettings
  code: string
  tvConnected: boolean
  hadTv: boolean
  tvKey: string
  credentials: Record<string, string>
  players: Player[]
  host?: string
  originalHost?: string
  handoffAt?: number
  connectedAt: Record<string, number>
  nextSeat: number
  pausedAt?: number
  podium: string[]
  selected: GameId
  spoken: boolean
  ready: string[]
  sketchMode: SketchMode
  preferredSketchMode?: SketchMode
  phase: Phase
  turn: number
  phaseStartedAt: number
  phaseEndsAt: number | null
  game?: Game
  round: number
  rounds: number
  awards: Award[]
  drawn?: Partial<Record<string, number[]>>
  dealt?: Record<string, number>
  grace: Record<string, number>
  artNext: number
  lastCheer: Record<string, number>
}
export type Change = {
  error?: string
  watchOnly?: boolean
  burst?: Burst
  art?: { id: string; png: string }
  privateOnly?: boolean
  ignore?: boolean
  removed?: string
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
// Explicit durations (music, race, Taboo play and reveals) always run.
// Only the input and setup screens below follow the room's pacing.
export const turnSeconds: Partial<Record<Phase, number>> = {
  intro: 20,
  setup: 15,
  standings: 10,
  draw: 45,
  bluff: 35,
  vote: 25,
  decision: 9,
  pick: 30,
  deal: 12,
  clue: 45,
  debate: 75,
  steal: 15,
  faceoff: 15,
  control: 8,
  survey: 20,
  feudSteal: 25,
  tossup: 20,
  spin: 20,
  letter: 12,
  mystery: 8,
  solve: 30,
  tabooReady: 20,
  category: 10,
  question: answerSeconds,
  wager: 20,
  settle: 60,
  roll: 20,
  discard: 30,
  robber: 30,
  build: 120,
  trade: 30,
}
export const chillTime = (r: Room, seconds: number | undefined) =>
  r.settings.pace === 'timed' ? seconds : undefined

export function phase(r: Room, name: Phase, now: number, seconds = chillTime(r, turnSeconds[name])) {
  r.turn++
  r.phase = name
  r.phaseStartedAt = now
  r.phaseEndsAt = seconds == null ? null : now + Math.round(seconds * 1000)
}
type Nomination = Omit<Award, 'id'> & { tied: string[] }
export function finish(r: Room, now: number, awards: (Nomination | undefined)[]) {
  // Score once, at the transition. Reconnected TVs merely read the result.
  if (r.phase === 'awards') return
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
  // Use the same human podium on the TV, on phones and for party stars.
  // A late arrival without a turn (or a bot) cannot pick up a free place.
  const game = r.game
  if (game?.id === 'wheel' && hasWheelTeams(game.seats)) {
    const high = Math.max(...game.seats.map((s) => s.total))
    r.podium = game.seats.filter((s) => s.total === high).flatMap((s) => s.members)
    for (const s of game.seats)
      for (const id of s.members) {
        const member = player(r, id)
        if (member) member.stars += s.total === high ? 2 : 1
      }
  } else if ((game?.id === 'feud' || game?.id === 'taboo') && game.teams) {
    const { teams, scores } = game
    const high = Math.max(scores.red, scores.green)
    r.podium = r.players.filter((p) => teams[p.id] && scores[teams[p.id]] === high).map((p) => p.id)
    for (const p of r.players) {
      if (teams[p.id]) p.stars += r.podium.includes(p.id) ? 2 : 1
    }
  } else if (game?.id === 'taboo' && game.roster.length === 2) {
    // In cooperative mode the pair shares a target, a podium and a reward.
    r.podium = game.roster.slice()
    for (const p of r.players) if (r.podium.includes(p.id)) p.stars += p.score >= 15 ? 2 : 1
  } else {
    const ranked =
      game?.id === 'kart'
        ? game.standings.filter((p) => !p.bot).map((p) => ({ id: p.id, score: p.points }))
        : game?.id === 'pioneers'
          ? game.ranking
          : r.players
              .filter((p) => !p.isSpectator && (!game || p.score > 0 || p.id in game.stats))
              .sort((a, b) => b.score - a.score)
    // Competition ranks: 1, 1, 3, 3 share gold and bronze, including the fourth player.
    r.podium = []
    for (const { id, score } of ranked) {
      const rank = ranked.findIndex((p) => p.score === score)
      if (rank >= 3) break
      r.podium.push(id)
      const winner = player(r, id)
      if (winner) winner.stars += 3 - rank
    }
  }
  for (const p of r.players) p.stars += r.awards.filter((a) => a.id === p.id).length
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
export function pluralityResult<T extends string | number>(votes: T[]) {
  const scores = new Map<T, number>()
  for (const id of votes) scores.set(id, (scores.get(id) ?? 0) + 1)
  const top = Math.max(...scores.values())
  const tied = [...scores.keys()].filter((id) => scores.get(id) === top)
  return { winner: shuffle(tied)[0] as T | undefined, tied: tied.length > 1 }
}
export function plurality<T extends string | number>(votes: T[]) {
  return pluralityResult(votes).winner
}

export const includeHoliday = (r: Room) => contentThemes(r.settings).includes('christmas')

// Keep a deck per room, including between games. At the end of the deck,
// carry over just this game's earlier draws so it can't repeat a prompt.
export function drawIndex(r: Room, game: string, size: number, keep = r.round - 1) {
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

// Draw histories persist across games. Count each pool separately within this game
// so even a one-board pack can play again next game without repeating this game.
export function drawThemed(r: Room, game: string, tags: readonly ThemeId[], only?: 'general' | 'theme') {
  const { theme, content } = r.settings
  const dealt = (r.dealt ??= {})
  let pool: ThemeId | 'mix' = 'general'
  if (content === 'mix') pool = 'mix'
  else if (
    content === 'match' &&
    theme !== 'general' &&
    (only ? only === 'theme' : Math.random() < 0.5)
  ) {
    const size = tags.filter((tag) => tag === theme).length
    if ((dealt[game + ':' + theme] ?? 0) < size) pool = theme
  }
  const key = game + ':' + pool
  const indices = tags.flatMap((tag, i) => (pool === 'mix' || tag === pool ? [i] : []))
  const count = dealt[key] ?? 0
  dealt[key] = count + 1
  // Taboo can outlast its deck. Guard the latest few cards when starting a new cycle.
  const keep = Math.max(count % indices.length, Math.min(count, 6))
  // Clients use the original deck indices, not positions in the filtered pool.
  return indices[drawIndex(r, key, indices.length, keep)]
}

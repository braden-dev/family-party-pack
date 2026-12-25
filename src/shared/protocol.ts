import type { GameId, cheers } from './catalog'
import type { ChoirView, Ring } from './games/choir'
import type { DoodleView, Throw } from './games/doodle'
import type { GrinchView } from './games/grinch'
import type { KartFrame, KartItem, KartView } from './games/kart'
import type { SleighView } from './games/sleigh'
import type { SnowView } from './games/snow'
import type { Command } from '../worker/commands'
export type { Command }
export type Player = {
  id: string
  name: string
  avatar: number
  isSpectator: boolean
  connected: boolean
  score: number
}
export type Phase =
  | 'lobby'
  | 'intro'
  | 'awards'
  | 'sketch'
  | 'wave'
  | 'interlude'
  | 'build'
  | 'parade'
  | 'voting'
  | 'crown'
  | 'setup'
  | 'countdown'
  | 'racing'
  | 'standings'
  | 'song'
  | 'rating'
  | 'pick'
  | 'guesses'
  | 'truth'
  | 'deal'
  | 'clue'
  | 'debate'
  | 'unmask'
  | 'steal'
  | 'verdict'
export type Award = { id: string; title: string; value: string }
export type GameView = DoodleView | SnowView | ChoirView | SleighView | GrinchView | KartView
export type Snapshot = {
  code: string
  players: Player[]
  me?: string
  host?: string
  selected: GameId
  spoken: boolean
  turn: number
  phase: Phase
  phaseStartedAt: number
  phaseEndsAt: number | null
  round: number
  rounds: number
  game?: GameView
  awards: Award[]
}
export type Burst =
  | KartFrame
  | KartItem
  | { type: 'cheer'; id: string; emoji: (typeof cheers)[number] }
  | { type: 'toss'; path: Throw; score: number; hits: number }
  | { type: 'ring'; ring: Ring; score: number }
export type ServerMessage =
  | { type: 'state'; state: Snapshot; now: number }
  | { type: 'error'; message: string }
  | { type: 'pong'; sent: number; now: number }
  | { type: 'art'; id: string; png: string }
  | Burst
export type Send = (command: Command) => void

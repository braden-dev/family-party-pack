import type { RoomSettings } from './themes'
import type { FeudView, WheelView, TabooView, TriviaView } from './games/classics'
import type { GameId, cheers } from './catalog'
import type { ChoirView, Ring } from './games/choir'
import type { SketchView, SketchMode } from './games/sketch'
import type { GrinchView } from './games/grinch'
import type { KartFrame, KartItem, KartView } from './games/kart'
import type { SleighView } from './games/sleigh'
import type { StockingView } from './games/stocking'
import type { PioneersView } from './games/pioneers'
import type { Command } from '../worker/commands'
export type { Command }
export type Player = {
  id: string
  name: string
  avatar: number
  isSpectator: boolean
  connected: boolean
  score: number
  stars: number
}
export type Phase =
  | 'lobby'
  | 'intro'
  | 'awards'
  | 'draw'
  | 'bluff'
  | 'vote'
  | 'reveal'
  | 'pull'
  | 'decision'
  | 'wrap'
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
  | 'faceoff'
  | 'control'
  | 'survey'
  | 'feudSteal'
  | 'feudBoard'
  | 'tossup'
  | 'spin'
  | 'spinning'
  | 'letter'
  | 'mystery'
  | 'solve'
  | 'solved'
  | 'tabooReady'
  | 'tabooTurn'
  | 'tabooRecap'
  | 'category'
  | 'question'
  | 'answer'
  | 'wager'
  | 'settle'
  | 'roll'
  | 'discard'
  | 'robber'
  | 'build'
  | 'trade'
export type Award = { id: string; title: string; value: string }
export type GameView =
  | SketchView
  | StockingView
  | ChoirView
  | SleighView
  | GrinchView
  | KartView
  | FeudView
  | WheelView
  | TabooView
  | TriviaView
  | PioneersView
export type Snapshot = {
  settings: RoomSettings
  code: string
  tvConnected: boolean
  hadTv: boolean
  displayOnly?: boolean
  players: Player[]
  me?: string
  host?: string
  selected: GameId
  spoken: boolean
  ready: string[]
  sketchMode: SketchMode
  turn: number
  phase: Phase
  pausedAt?: number
  phaseStartedAt: number
  phaseEndsAt: number | null
  round: number
  rounds: number
  game?: GameView
  awards: Award[]
  podium: string[]
}
export type Burst =
  | KartFrame
  | KartItem
  | { type: 'cheer'; id: string; emoji: (typeof cheers)[number] }
  | { type: 'ring'; ring: Ring; score: number }
export type ServerMessage =
  | { type: 'state'; state: Snapshot; now: number }
  | { type: 'error'; message: string; watchOnly?: boolean }
  | { type: 'pong'; sent: number; now: number }
  | { type: 'art'; id: string; png: string }
  | Burst
export type Send = (command: Command) => void

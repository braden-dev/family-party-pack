import type { Team } from '../teams'
import type { WheelCategory } from '../../worker/decks/wheel.deck'
import type { TabooCard } from '../../worker/decks/taboo.deck'
import type { TriviaCategory } from '../../worker/decks/trivia.deck'

export type FeudView = {
  id: 'feud'
  teams?: Record<string, Team> // absent in Free-for-All
  prompt: string
  double: boolean
  slots: ({ label: string; points: number } | null)[] // null = still hidden
  bank: number
  firstStrike?: boolean
  strikes: number // 0–3 for the team in control
  winner?: Team
  misses?: Record<string, number>
  flips?: number[]
  out?: string[] // Free-for-All: players with two misses
  control?: Team
  duel?: string[] // the two players at the Face-Off podium
  active?: string // whose phone has the text box
  buzzOpensAt?: number
  last?: { seq: number; by: string; text: string; result: 'hit' | 'miss' | 'duplicate' | 'unclear' }
  huddle?: { by: string; text: string }[] // stealing team's phones only
  scores: Record<Team, number>
}
export type WheelView = {
  id: 'wheel'
  category: WheelCategory
  rows: { row: number; col: number; text: string }[] // masked with "_" until solved
  called: string[]
  seats: { id: string; name: string; members: string[]; cash: number; total: number }[]
  turn: number // index into seats
  active?: string
  spin?: { at: number; from: number; wedge: number; spins: number; drift: number }
  options?: { spin: boolean; vowel: boolean; solve: boolean } // active phone only
  toss: boolean
  winner?: string
  payout?: number
  last?: {
    letter?: string
    hits?: number
    result: 'hit' | 'miss' | 'bankrupt' | 'lose' | 'gift' | 'wrong' | 'free'
  }
  lockedOut?: string[] // wrong Toss-Up buzzes
  double: boolean
}
export type TabooView = {
  id: 'taboo'
  teams?: Record<string, Team> // absent below four players
  team?: Team // whose turn it is
  giver: string
  seq: number
  card?: TabooCard // ONLY the giver and buzzers. Never the TV, guessers or spectators.
  guesser?: string
  buzzer?: string
  cooperative?: boolean
  shownAt?: number
  tally: Record<'got' | 'skip' | 'buzz', number>
  history: { word: string; result: 'got' | 'skip' | 'buzz'; by: string; seq: number }[]
  role?: 'giver' | 'guesser' | 'buzzer'
  last?: { word: string; result: 'got' | 'skip' | 'buzz'; by: string }
  recap?: { word: string; result: 'got' | 'skip' | 'buzz' }[] // after the turn
  scores: Record<string, number>
}
export type TriviaView = {
  id: 'trivia'
  options?: TriviaCategory[] // category vote
  counts?: number[]
  eligible: boolean
  wagers?: Record<string, number>
  votes?: Record<string, number> // after the vote closes
  category?: TriviaCategory
  prompt?: string
  choices?: string[]
  mine?: number
  myWager?: number
  maxWager?: number
  answer?: number // reveal only
  funFact?: string // reveal only
  picks?: Record<string, number> // reveal only
  gained?: Record<string, number> // reveal only; negative on a lost wager
  streaks: Record<string, number>
  ready: number
  needed: number
}

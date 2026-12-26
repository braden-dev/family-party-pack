import type { WheelView } from '../../shared/games/classics'
import { isVowel, letters, vowelCost, wedges } from '../../shared/games/wheel'
import type { Command, Phase, Player } from '../../shared/protocol'
import { puzzles, tossUps } from '../decks/wheel.deck'
import { countLetter, layoutPuzzle, lettersLeft, maskPuzzle, solved } from '../decks/wheel.logic'
import {
  best,
  drawIndex,
  finish,
  online,
  phase,
  player,
  present,
  shuffle,
  type Change,
  type Room,
} from '../state'

type Stats = { vowels: number; solves: number; bankrupts: number; tosses: number }
export type WheelState = {
  id: 'wheel'
  stats: Record<string, Stats>
  seats: WheelView['seats']
  spinners: number[]
  turn: number
  active?: string
  toss: boolean
  puzzle: number
  order: number[]
  exposed: number
  revealAt?: number
  lockedOut: string[]
  called: string[]
  spin?: WheelView['spin']
  speedAt: number
  speedUp: boolean
  idle: number
  winner?: string
  payout?: number
  last?: WheelView['last']
}

const stats = (g: WheelState, id: string) =>
  (g.stats[id] ??= { vowels: 0, solves: 0, bankrupts: 0, tosses: 0 })
const puzzle = (g: WheelState) => (g.toss ? tossUps : puzzles)[g.puzzle]
const seatFor = (g: WheelState, id: string) => g.seats.findIndex((s) => s.members.includes(id))
const current = (g: WheelState) => g.seats[g.turn]
const value = (r: Room) => (r.round === r.rounds ? 2 : 1)
const possible = (g: WheelState) => lettersLeft(puzzle(g).text, g.called)
const available = (r: Room, g: WheelState) =>
  g.seats
    .map((s, i) => (online(r, s.members).length && !g.lockedOut.includes(s.id) ? i : -1))
    .filter((i) => i >= 0)

export function begin(r: Room, now: number) {
  const ids = shuffle(present(r))
  const teams = ids.length >= 5
  const seats = ids.slice(0, teams ? 3 : ids.length).map((id, i) => ({
    id: teams ? 'team' + i : id,
    name: teams ? ['Sleigh Bells', 'Snow Angels', 'Gumdrops'][i] : player(r, id)!.name,
    members: teams ? ids.filter((_, j) => j % 3 === i) : [id],
    cash: 0,
    total: 0,
  }))
  const g: WheelState = {
    id: 'wheel',
    seats,
    stats: {},
    turn: 0,
    spinners: seats.map(() => 0),
    toss: true,
    puzzle: 0,
    order: [],
    exposed: 0,
    lockedOut: [],
    called: [],
    speedAt: 0,
    speedUp: false,
    idle: 0,
  }
  r.game = g
  for (const id of ids) stats(g, id)
  tossup(r, g, now)
}
function tossup(r: Room, g: WheelState, now: number) {
  g.toss = true
  g.puzzle = drawIndex(r, 'wheel:toss', tossUps.length)
  g.order = shuffle([...puzzle(g).text].map((l, i) => (letters(l) ? i : -1)).filter((i) => i >= 0))
  g.lockedOut = []
  g.called = []
  g.exposed = 0
  g.last = g.winner = g.payout = g.spin = undefined
  g.speedUp = false
  for (const seat of g.seats) seat.cash = 0
  resumeToss(r, g, now)
}
function resumeToss(r: Room, g: WheelState, now: number) {
  g.active = undefined
  if (!available(r, g).length) return resolved(r, g, now)
  g.revealAt = now + 900
  phase(r, 'tossup', now, (g.order.length - g.exposed) * 0.9)
}
// Ticking the mask never changes the input turn. A buzz in flight is still valid
// when the next letter arrives. Pausing freezes the reveal schedule.
export function reveal(r: Room, g: WheelState, now: number) {
  if (r.phase !== 'tossup' || !g.revealAt || now < g.revealAt) return
  const count = 1 + Math.floor((now - g.revealAt) / 900)
  g.exposed += count
  g.revealAt += count * 900
  if (g.exposed >= g.order.length) resolved(r, g, now)
}
export function resume(g: WheelState, delay: number) {
  if (g.revealAt) g.revealAt += delay
  if (g.speedAt) g.speedAt += delay
}
function resolved(r: Room, g: WheelState, now: number, by?: string) {
  g.active = undefined
  g.revealAt = undefined
  g.winner = by
  if (by) {
    g.turn = seatFor(g, by)
    const seat = current(g)
    g.payout = g.toss ? 1000 : Math.max(1000, seat.cash)
    seat.total += g.payout
    for (const id of seat.members) player(r, id)!.score = seat.total
    stats(g, by)[g.toss ? 'tosses' : 'solves']++
  } else if (g.toss) {
    g.lockedOut = []
    g.turn = shuffle(available(r, g))[0] ?? 0
  }
  phase(r, 'solved', now, g.toss ? 4 : 7)
}
function startPuzzle(r: Room, g: WheelState, now: number) {
  g.toss = false
  g.active = g.last = g.payout = undefined
  // The Toss-Up solver takes the first spin even on a shared seat.
  const starter = g.winner
  g.winner = undefined
  g.lockedOut = []
  g.puzzle = drawIndex(r, 'wheel', puzzles.length)
  g.speedAt = now + 240000
  g.idle = 0
  choose(r, g, now, starter)
}
function choose(r: Room, g: WheelState, now: number, starter?: string) {
  const candidates = available(r, g)
  if (!candidates.length) return resolved(r, g, now)
  if (!candidates.includes(g.turn)) g.turn = candidates.find((i) => i > g.turn) ?? candidates[0]
  const ids = online(r, current(g).members)
  const index = starter && ids.includes(starter) ? ids.indexOf(starter) : g.spinners[g.turn] % ids.length
  g.active = ids[index]
  g.spinners[g.turn] = index + 1
  options(r, g, now)
}
// A long solve or a late spin must not push the four-minute bell back.
function timed(r: Room, g: WheelState, name: Phase, now: number, seconds: number) {
  phase(r, name, now, g.speedUp ? seconds : Math.min(seconds, (g.speedAt - now) / 1000))
}
function options(r: Room, g: WheelState, now: number) {
  const left = possible(g)
  if (!left.consonants && !left.vowels) return resolved(r, g, now, g.active)
  if (now >= g.speedAt) g.speedUp = true
  if (g.speedUp) phase(r, 'letter', now, 10)
  else timed(r, g, 'spin', now, 20)
}
function pass(r: Room, g: WheelState, now: number, timeout = false) {
  // End an abandoned speed round after each seat has had a last chance.
  if (timeout && g.speedUp && ++g.idle >= g.seats.length) return resolved(r, g, now)
  g.turn = (g.turn + 1) % g.seats.length
  choose(r, g, now)
}
function bankrupt(r: Room, g: WheelState, now: number) {
  current(g).cash = 0
  g.last = { result: 'bankrupt' }
  stats(g, g.active!).bankrupts++
  pass(r, g, now)
}
function wheelStops(r: Room, g: WheelState, now: number) {
  const wedge = wedges[g.spin!.wedge]
  if (wedge.kind === 'bankrupt') return bankrupt(r, g, now)
  if (wedge.kind === 'lose') {
    g.last = { result: 'lose' }
    return pass(r, g, now)
  }
  timed(r, g, 'letter', now, 12)
}
function letter(r: Room, g: WheelState, now: number, l: string) {
  const vowel = isVowel(l)
  const seat = current(g)
  const wedge = g.spin && wedges[g.spin.wedge]
  if (!g.speedUp && vowel) {
    seat.cash -= vowelCost
    stats(g, g.active!).vowels++
  }
  g.called.push(l)
  const hits = countLetter(puzzle(g).text, l)
  if (!hits) {
    const free = !vowel && !g.speedUp && wedge?.kind === 'free'
    g.last = { letter: l, hits, result: free ? 'free' : 'miss' }
    if (free) return options(r, g, now)
    return pass(r, g, now)
  }
  g.last = { letter: l, hits, result: 'hit' }
  if (!vowel) seat.cash += hits * (g.speedUp ? 500 : wedge!.value) * value(r)
  if (!g.speedUp && !vowel && wedge?.kind === 'mystery') {
    const left = possible(g)
    if (left.consonants || left.vowels) return timed(r, g, 'mystery', now, 8)
  }
  if (g.speedUp) {
    const left = possible(g)
    if (!left.consonants && !left.vowels) return resolved(r, g, now, g.active)
    return phase(r, 'solve', now, 8)
  }
  options(r, g, now)
}
function miss(r: Room, g: WheelState, now: number, timeout = false) {
  g.last = { result: 'wrong' }
  if (g.toss) {
    g.lockedOut.push(current(g).id)
    return resumeToss(r, g, now)
  }
  pass(r, g, now, timeout)
}

export function next(r: Room, g: WheelState, now: number) {
  if (!g.toss && !g.speedUp && r.phase !== 'solved' && now >= g.speedAt) {
    g.last = undefined
    return options(r, g, now)
  }
  switch (r.phase) {
    case 'tossup':
      return g.active ? miss(r, g, now) : resolved(r, g, now)
    case 'spinning':
      return wheelStops(r, g, now)
    case 'mystery':
      return options(r, g, now)
    case 'spin':
    case 'letter':
    case 'solve':
      return pass(r, g, now, true)
    case 'solved':
      if (g.toss) return startPuzzle(r, g, now)
      if (r.round < r.rounds) {
        r.round++
        return tossup(r, g, now)
      }
      finish(r, now, [
        best(g.stats, 'Big Spender', (s) => s.vowels, 'vowels'),
        best(g.stats, 'Puzzle Whiz', (s) => s.solves, 'solves'),
        best(g.stats, 'Friend of the Skull', (s) => s.bankrupts, 'bankruptcies', 'bankruptcy'),
        best(g.stats, 'Quick Draw', (s) => s.tosses, 'toss-ups'),
      ])
  }
}
export function rosterChanged(r: Room, g: WheelState, now: number) {
  if (!g.active || present(r).includes(g.active)) return
  const partner = online(r, current(g).members)[0]
  if (partner) {
    g.active = partner
    return
  }
  if (g.toss) miss(r, g, now)
  else pass(r, g, now)
}
function choices(g: WheelState) {
  const left = possible(g)
  return {
    spin: left.consonants > 0,
    vowel: left.vowels > 0 && current(g).cash >= vowelCost,
    solve: true,
  }
}

export function play(r: Room, g: WheelState, p: Player, c: Command, now: number): Change {
  if (now >= r.phaseEndsAt!) return { ignore: true }
  if (
    r.phase === 'tossup' &&
    c.type === 'buzz' &&
    !g.active &&
    available(r, g).includes(seatFor(g, p.id))
  ) {
    reveal(r, g, now)
    if (r.phase !== 'tossup') return {}
    g.active = p.id
    g.turn = seatFor(g, p.id)
    g.revealAt = undefined
    phase(r, 'tossup', now, 20)
    return {}
  }
  if (g.active !== p.id) return { ignore: true }
  if (r.phase === 'spin' && c.type === 'spin' && choices(g).spin) {
    g.spin = {
      wedge: Math.floor(Math.random() * wedges.length),
      spins: 4 + Math.floor(Math.random() * 3),
      drift: 0.8 * Math.random() - 0.4,
    }
    g.last = undefined
    timed(r, g, 'spinning', now, 4)
  } else if (
    c.type === 'letter' &&
    !g.called.includes(c.letter) &&
    ((r.phase === 'spin' && choices(g).vowel && isVowel(c.letter)) ||
      (r.phase === 'letter' && (g.speedUp || !isVowel(c.letter))))
  ) {
    g.idle = 0
    letter(r, g, now, c.letter)
  } else if (c.type === 'mystery' && r.phase === 'mystery') {
    if (c.open && Math.random() < 0.5) bankrupt(r, g, now)
    else {
      if (c.open) {
        current(g).cash += 2000
        g.last = { result: 'gift' }
      }
      options(r, g, now)
    }
  } else if (c.type === 'solving' && r.phase === 'spin') timed(r, g, 'solve', now, 30)
  else if (c.type === 'solve' && (r.phase === 'solve' || r.phase === 'tossup')) {
    if (solved(puzzle(g).text, c.text)) resolved(r, g, now, p.id)
    else miss(r, g, now)
  } else return { ignore: true }
  return {}
}
export function view(r: Room, g: WheelState, id?: string): WheelView {
  const { category, text } = puzzle(g)
  const { called, seats, turn, active, spin, lockedOut, toss, speedUp, winner, payout, last } = g
  const exposed = new Set(g.order.slice(0, g.exposed))
  const masked =
    r.phase === 'solved' || r.phase === 'awards'
      ? text
      : toss
        ? text.replace(/[A-Z]/g, (l, i) => (exposed.has(i) ? l : '_'))
        : maskPuzzle(text, called)
  return {
    id: 'wheel',
    category,
    rows: layoutPuzzle(masked),
    called,
    seats,
    turn,
    active,
    spin,
    lockedOut,
    toss,
    speedUp,
    winner,
    payout,
    last,
    options: id && id === active && r.phase === 'spin' ? choices(g) : undefined,
    double: !toss && value(r) === 2,
  }
}

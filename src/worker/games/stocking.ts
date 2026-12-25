import {
  gifts,
  isTrap,
  stillIn,
  traps,
  type Decision,
  type StockingCard,
  type StockingView,
} from '../../shared/games/stocking'
import type { Command, Player } from '../../shared/protocol'
import {
  best,
  fail,
  finish,
  online,
  phase,
  points,
  present,
  progress,
  shuffle,
  type Change,
  type Room,
} from '../state'

export type StockingState = Omit<StockingView, 'mine' | 'ready' | 'needed'> & {
  deck: StockingCard[]
  choices: Record<string, Decision>
  stats: Record<string, { survived: number; busts: number; loss: number; loot: number; runs: number }>
}

export function deal(round: number): StockingCard[] {
  // Always start with something worth risking. In later rounds the three
  // extra gift slots become richer without changing the odds of a trap.
  const extras: (keyof typeof gifts)[][] = [
    ['candy', 'candy', 'train'],
    ['candy', 'train', 'cocoa'],
    ['train', 'cocoa', 'bell'],
    ['cocoa', 'bell', 'star'],
    ['bell', 'star', 'star'],
  ]
  const loot = shuffle<keyof typeof gifts>([
    'candy',
    'train',
    'cocoa',
    'bell',
    'star',
    ...extras[round - 1],
  ])
  return [loot.pop()!, ...shuffle<StockingCard>([...loot, 'ribbon', ...traps, ...traps, ...traps])]
}

export function begin(r: Room, now: number, prev?: StockingState) {
  const ids = present(r)
  const stats = prev?.stats ?? {}
  for (const id of ids) stats[id] ??= { survived: 0, busts: 0, loss: 0, loot: 0, runs: 0 }
  const deck = deal(r.round)
  const g: StockingState = {
    id: 'stocking',
    runners: Object.fromEntries(ids.map((id) => [id, { roundStash: 0 }])),
    deck,
    card: deck[0],
    pull: 0,
    warnings: [],
    choices: {},
    floor: 0,
    exits: [],
    loot: 0,
    share: 0,
    stats,
  }
  r.game = g
  pull(r, g, now)
}
const inside = (g: StockingState) => Object.keys(g.runners).filter((id) => stillIn(g.runners[id]))
export const readiness = (r: Room, g: StockingState) =>
  progress(online(r, inside(g)), (id) => !!g.choices[id])
export function view(r: Room, g: StockingState, id?: string): StockingView {
  return {
    id: g.id,
    runners: g.runners,
    pull: g.pull,
    card: g.card,
    warnings: g.warnings,
    bust: g.bust,
    share: g.share,
    floor: g.floor,
    exits: g.exits,
    loot: g.loot,
    ...readiness(r, g),
    mine: id ? g.choices[id] : undefined,
  }
}
function pull(r: Room, g: StockingState, now: number) {
  const ids = inside(g)
  if (!ids.length) return phase(r, 'wrap', now, 4)
  const card = g.deck[g.pull++]
  g.card = card
  g.share = 0
  if (isTrap(card)) {
    if (g.warnings.includes(card)) {
      g.bust = card
      for (const id of ids) {
        const runner = g.runners[id]
        runner.lost = runner.roundStash
        runner.roundStash = 0
        g.stats[id].busts++
        g.stats[id].loss = Math.max(g.stats[id].loss, runner.lost)
      }
    } else g.warnings.push(card)
  } else if (card === 'ribbon') {
    for (const id of ids) g.runners[id].roundStash *= 2
  } else {
    const total = gifts[card].value
    g.share = Math.floor(total / ids.length)
    for (const id of ids) g.runners[id].roundStash += g.share
    g.floor += total % ids.length
  }
  if (!g.bust) for (const id of ids) g.stats[id].survived++
  phase(r, 'pull', now, 2.5)
}
function bank(r: Room, g: StockingState, now: number) {
  // Silence means stay greedy. A disconnected phone keeps its stash at risk.
  const exits = inside(g).filter((id) => g.choices[id] === 'bank')
  const loot = exits.length ? Math.floor(g.floor / exits.length) : 0
  g.exits = exits
  g.loot = loot
  g.floor -= exits.length * loot
  for (const id of exits) {
    const runner = g.runners[id]
    runner.banked = runner.roundStash + loot + (exits.length === 1 ? 40 : 0)
    runner.roundStash = 0
    g.stats[id].loot += loot
    g.stats[id].runs++
    points(r, id, runner.banked)
  }
  g.choices = {}
  pull(r, g, now)
}
export function next(r: Room, g: StockingState, now: number) {
  switch (r.phase) {
    case 'pull':
      // Nine traps in eighteen cards guarantee a repeat before the deck runs out.
      if (g.bust) phase(r, 'wrap', now, 4)
      else phase(r, 'decision', now, 9)
      return
    case 'decision':
      return bank(r, g, now)
    case 'wrap': {
      if (r.round < r.rounds) {
        r.round++
        return begin(r, now, g)
      }
      const safe = Object.keys(g.stats).filter((id) => g.stats[id].runs && !g.stats[id].busts)
      finish(r, now, [
        best(g.stats, 'Biggest Gambler', (s) => s.survived, 'pulls'),
        safe.length ? { title: 'Captain Safe', tied: safe, value: '0 busts' } : undefined,
        best(g.stats, 'Greediest Bust', (s) => s.loss, 'pts lost', 'pt lost'),
        best(g.stats, 'Floor Sweeper', (s) => s.loot, 'bonus pts'),
      ])
    }
  }
}
export function play(r: Room, g: StockingState, { id }: Player, c: Command, now: number): Change {
  if (r.phase !== 'decision' || c.type !== 'decision' || !g.runners[id] || !stillIn(g.runners[id]))
    return fail('Wait for the next pull!')
  if (now < r.phaseStartedAt + 700 || g.choices[id]) return { ignore: true }
  g.choices[id] = c.choice
  return {}
}

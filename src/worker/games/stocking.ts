import {
  gifts,
  giftPot,
  loneBonus,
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
  misses: Record<string, number>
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
  const misses = prev?.misses ?? {}
  const ids = present(r).filter((id) => !(misses[id] >= 2))
  const stats = prev?.stats ?? {}
  for (const id of ids) stats[id] ??= { survived: 0, busts: 0, loss: 0, loot: 0, runs: 0 }
  const deck = deal(r.round)
  const g: StockingState = {
    id: 'stocking',
    runners: Object.fromEntries(ids.map((id) => [id, { roundStash: 0 }])),
    deck,
    misses,
    activeCount: ids.length,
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
    activeCount: g.activeCount,
    idle: !!id && g.misses[id] >= 2,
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
    const total = giftPot(gifts[card].value, g.activeCount)
    g.share = Math.floor(total / ids.length)
    for (const id of ids) g.runners[id].roundStash += g.share
    g.floor += total % ids.length
  }
  if (!g.bust) for (const id of ids) g.stats[id].survived++
  phase(r, 'pull', now, 2.5)
}
// Save an absent guest's stash, but reserve floor loot and bonuses for actual decisions.
function autoBank(r: Room, g: StockingState, id: string) {
  const runner = g.runners[id]
  runner.automatic = true
  runner.banked = runner.roundStash
  runner.roundStash = 0
  points(r, id, runner.banked)
}
function bankAbsent(r: Room, g: StockingState) {
  const here = new Set(present(r))
  for (const id of inside(g)) if (!here.has(id) && g.choices[id] !== 'bank') autoBank(r, g, id)
}
export function rosterChanged(r: Room, g: StockingState, now: number) {
  if (g.bust || (r.phase !== 'decision' && r.phase !== 'pull')) return
  bankAbsent(r, g)
  if (!inside(g).length) phase(r, 'wrap', now, 4)
  else if (r.phase === 'decision' && !readiness(r, g).needed) bank(r, g, now)
}
function bank(r: Room, g: StockingState, now: number) {
  // A six-second phone lease can expire on the very same alarm as the decision.
  bankAbsent(r, g)
  const ids = inside(g)
  const someoneStays = ids.some((id) => g.choices[id] === 'stay')
  for (const id of ids) {
    if (g.choices[id]) g.misses[id] = 0
    else {
      g.misses[id] = (g.misses[id] ?? 0) + 1
      // Never run a new pull for a silent table. One miss is forgiven
      // while someone else is playing, the second sits this seat out.
      if (g.misses[id] >= 2 || !someoneStays) autoBank(r, g, id)
    }
  }
  const exits = inside(g).filter((id) => g.choices[id] === 'bank')
  const loot = exits.length ? Math.floor(g.floor / exits.length) : 0
  g.exits = exits
  g.loot = loot
  g.floor -= exits.length * loot
  for (const id of exits) {
    const runner = g.runners[id]
    const bonus = exits.length === 1 ? loneBonus(runner.roundStash, g.activeCount) : 0
    if (bonus) runner.bonus = bonus
    runner.banked = runner.roundStash + loot + bonus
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
      if (!g.bust) bankAbsent(r, g)
      if (g.bust || !inside(g).length) phase(r, 'wrap', now, 4)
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
        best(g.stats, 'Learned Nothing', (s) => s.busts, 'busts'),
      ])
    }
  }
}
export function play(r: Room, g: StockingState, { id }: Player, c: Command, now: number): Change {
  if (c.type === 'stockingReady' && g.misses[id] >= 2) {
    g.misses[id] = 0
    return {}
  }
  if (r.phase !== 'decision' || c.type !== 'decision' || !g.runners[id] || !stillIn(g.runners[id]))
    return fail('Wait for the next pull!')
  if (now < r.phaseStartedAt + 700 || g.choices[id]) return { ignore: true }
  g.misses[id] = 0
  g.choices[id] = c.choice
  return {}
}

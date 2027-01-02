import {
  citySpots,
  costs,
  covers,
  edges,
  foundingRoads,
  foundingSpots,
  freeRoads,
  hexes,
  left,
  noCards,
  pips,
  ports,
  rates,
  resources,
  roadSpots,
  roadLength,
  townSpots,
  total,
  vertices,
  victims,
  withRoad,
  type Board,
  type Cards,
  type DevCard,
  type Offer,
  type Resource,
} from '../../shared/games/pioneers'
import type { Command } from '../../shared/protocol'

// A bot sees exactly what its seat would see: the public table and its own
// cards. It never reads a rival's hand, the deck order or the next roll.
export type BotSight = {
  board: Board
  seat: number
  cards: Cards
  dev: Record<DevCard, number>
  fresh: Record<DevCard, number>
  played: boolean
  hands: number[]
  points: number[] // public points by seat
  knights: number[]
  army: number | null
  longest: number | null
  bank: Cards
  deck: number
  target: number
}
// The commands a bot can send. Every one goes through the same checks as a phone.
export type BotMove = Extract<Command, { type: `pioneers${string}` }>

const worth: Record<Resource, number> = { wood: 1, brick: 1.05, wool: 0.85, grain: 1.1, ore: 1.05 }
const highest = <T>(items: readonly T[], score: (item: T) => number): T | undefined => {
  let best: T | undefined,
    high = -Infinity
  for (const item of items) {
    const s = score(item)
    if (s > high) {
      high = s
      best = item
    }
  }
  return best
}
// Pips per resource for everything this seat has built.
function income(b: Board, seat: number) {
  const sum = noCards()
  for (const h of hexes) {
    const kind = b.terrain[h.id]
    if (kind === 'desert') continue
    for (const v of h.vertices) {
      const town = b.towns[v]
      if (town?.seat === seat) sum[kind] += pips(b.tokens[h.id]) * (town.city ? 2 : 1)
    }
  }
  return sum
}
function spotValue(b: Board, seat: number, v: number) {
  const have = income(b, seat)
  const gain = noCards()
  for (const h of vertices[v].hexes) {
    const kind = b.terrain[h]
    if (kind !== 'desert') gain[kind] += pips(b.tokens[h])
  }
  let value = 0
  for (const k of resources) {
    value += gain[k] * worth[k]
    if (gain[k] && !have[k]) value += 1.6 // A new resource beats more of the same.
  }
  const port = ports.find((p) => p.a === v || p.b === v)
  if (port) {
    const kind = b.ports[port.id]
    value += kind === 'any' ? 1 : (have[kind] + gain[kind]) / 4
  }
  return value
}
// The best settlement spot still open to a road from this vertex, discounted by distance.
function reach(b: Board, seat: number, from: number, steps = 2): number {
  const blocked = b.towns[from] && b.towns[from]!.seat !== seat
  const open = !b.towns[from] && vertices[from].near.every((n) => !b.towns[n])
  let best = open ? spotValue(b, seat, from) : 0
  if (steps && !blocked)
    for (const e of vertices[from].edges) {
      if (b.roads[e] !== null) continue
      const to = edges[e].a === from ? edges[e].b : edges[e].a
      best = Math.max(best, 0.72 * reach(b, seat, to, steps - 1))
    }
  return best
}
function bestRoad(s: BotSight, b = s.board) {
  const before = roadLength(b, s.seat)
  const score = (e: number) => {
    const next = withRoad(b, s.seat, e)
    const own = (v: number) => b.roads.some((o, i) => o === s.seat && vertices[v].edges.includes(i))
    const ends = [edges[e].a, edges[e].b]
    const tip = ends.filter((v) => !own(v) && b.towns[v]?.seat !== s.seat)
    const land = Math.max(0, ...(tip.length ? tip : ends).map((v) => reach(next, s.seat, v)))
    return land + (roadLength(next, s.seat) > before ? 1.5 : 0)
  }
  const edge = highest(roadSpots(b, s.seat), score)
  return edge === undefined ? undefined : { edge, value: score(edge) }
}
const missing = (hand: Cards, price: Partial<Cards>) =>
  Object.fromEntries(resources.map((k) => [k, Math.max(0, (price[k] ?? 0) - hand[k])])) as Cards
type Goal = { price: Partial<Cards>; move?: BotMove; road?: boolean }
// What the seat is saving for, most wanted first.
function goals(s: BotSight): Goal[] {
  const { board: b, seat } = s
  const list: Goal[] = []
  const city = highest(citySpots(b, seat), (v) =>
    vertices[v].hexes.reduce((n, h) => n + pips(b.tokens[h]), 0),
  )
  const town = highest(townSpots(b, seat), (v) => spotValue(b, seat, v))
  if (town !== undefined)
    list.push({ price: costs.town, move: { type: 'pioneersBuild', piece: 'town', at: town } })
  if (city !== undefined)
    list.push({ price: costs.city, move: { type: 'pioneersBuild', piece: 'city', at: city } })
  const road = bestRoad(s)
  const expand = town === undefined && left(b, seat, 'town') > 0 && !!road && road.value > 2
  const race = !!road && s.longest !== seat && roadLength(b, seat) >= 4 && left(b, seat, 'road') > 1
  if (road && (expand || race)) {
    const goal: Goal = {
      price: costs.road,
      move: { type: 'pioneersBuild', piece: 'road', at: road.edge },
      road: true,
    }
    if (expand) list.unshift(goal)
    else list.push(goal)
  }
  // Closest plan first: a wanted piece loses ground for every card it still needs.
  const pull = (g: Goal) => (g.price === costs.town ? 10 : g.price === costs.city ? 9.5 : 8)
  list.sort(
    (x, y) =>
      pull(y) -
      1.4 * total(missing(s.cards, y.price)) -
      (pull(x) - 1.4 * total(missing(s.cards, x.price))),
  )
  // Development cards burn the same ore and grain as a city. Buy one only when
  // no city is in reach, or when a fat hand is asking for a seven.
  const soon = city !== undefined && total(missing(s.cards, costs.city)) <= 2
  if (s.deck && (!soon || total(s.cards) > 7))
    list.push({ price: costs.dev, move: { type: 'pioneersDev' } })
  return list
}
// How much a hand is worth for the plans at the top of the list.
function handValue(s: BotSight, hand: Cards) {
  let value = 0
  goals(s)
    .slice(0, 2)
    .forEach((g, i) => {
      const need = total(missing(hand, g.price))
      value += (i ? 1 : 2) * (need ? -need : 1.5)
    })
  return value + 0.12 * total(hand)
}
function swap(s: BotSight, price: Partial<Cards>): BotMove | undefined {
  const need = missing(s.cards, price)
  const rate = rates(s.board, s.seat)
  const spare = (k: Resource) => Math.floor(Math.max(0, s.cards[k] - (price[k] ?? 0)) / rate[k])
  if (resources.reduce((n, k) => n + spare(k), 0) < total(need)) return
  const want = resources.find((k) => need[k] && s.bank[k])
  const give = highest(
    resources.filter((k) => spare(k) && k !== want),
    (k) => s.cards[k] - (price[k] ?? 0) - rate[k],
  )
  if (want && give) return { type: 'pioneersBank', give, want }
}

export function found(b: Board, seat: number): BotMove {
  const vertex = highest(foundingSpots(b), (v) => spotValue(b, seat, v))!
  const board = { ...b, towns: b.towns.map((t, v) => (v === vertex ? { seat, city: false } : t)) }
  const edge = highest(foundingRoads(b, vertex), (e) => {
    const to = edges[e].a === vertex ? edges[e].b : edges[e].a
    return reach(board, seat, to, 1)
  })!
  return { type: 'pioneersFound', vertex, edge }
}
export function robber(s: BotSight): { hex: number; from?: number } {
  const { board: b, seat } = s
  const hex = highest(
    hexes.map((h) => h.id).filter((h) => h !== b.robber),
    (h) => {
      let score = 0
      for (const v of hexes[h].vertices) {
        const town = b.towns[v]
        if (!town) continue
        const weight = pips(b.tokens[h]) * (town.city ? 2 : 1)
        score += town.seat === seat ? -3 * weight : weight * (1 + s.points[town.seat] / 4)
      }
      return score + (victims(b, h, seat, s.hands).length ? 1 : 0)
    },
  )!
  const from = highest(victims(b, hex, seat, s.hands), (v) => s.points[v] * 3 + s.hands[v])
  return from === undefined ? { hex } : { hex, from }
}
export function discard(s: BotSight, count: number): Cards {
  const hand = { ...s.cards }
  const away = noCards()
  const plan = goals(s)[0]?.price ?? costs.town
  for (let i = 0; i < count; i++) {
    const k = highest(
      resources.filter((k) => hand[k]),
      (k) => hand[k] - 2 * (plan[k] ?? 0) - worth[k],
    )!
    hand[k]--
    away[k]++
  }
  return away
}
const playable = (s: BotSight, card: DevCard) => !s.played && s.dev[card] > s.fresh[card]
function knight(s: BotSight): BotMove | undefined {
  if (!playable(s, 'knight')) return
  const pinned = hexes[s.board.robber].vertices.some((v) => s.board.towns[v]?.seat === s.seat)
  const mine = s.knights[s.seat] + 1
  const army = s.army !== s.seat && mine >= 3 && s.knights.every((n, i) => i === s.seat || n < mine)
  if (pinned || army || s.dev.knight > 1) return { type: 'pioneersKnight', ...robber(s) }
}
export const roll = (s: BotSight): BotMove => knight(s) ?? { type: 'pioneersRoll' }

// One move per beat, so the table can follow along.
export function build(s: BotSight): BotMove {
  const plans = goals(s)
  for (const g of plans) if (g.move && covers(s.cards, g.price)) return g.move
  const play = knight(s)
  if (play) return play
  if (playable(s, 'roads')) {
    const first = bestRoad(s)
    if (first) {
      const chosen = [first.edge]
      const { more } = freeRoads(s.board, s.seat, chosen)
      if (more.length) chosen.push(bestRoad(s, withRoad(s.board, s.seat, first.edge))!.edge)
      return { type: 'pioneersRoads', edges: chosen }
    }
  }
  if (playable(s, 'plenty') && total(s.bank)) {
    for (const g of plans) {
      const need = missing(s.cards, g.price)
      const short = total(need)
      if (!short || short > 2 || g.road) continue
      const take = resources.flatMap((k) => Array<Resource>(need[k]).fill(k))
      if (resources.some((k) => need[k] > s.bank[k])) continue
      const spare = resources.find((k) => s.bank[k] > need[k])
      if (take.length === 1 && spare) take.push(spare)
      return { type: 'pioneersPlenty', take }
    }
  }
  if (playable(s, 'monopoly') && plans[0]) {
    const rivals = s.hands.reduce((n, h, i) => (i === s.seat ? n : n + h), 0)
    const need = missing(s.cards, plans[0].price)
    const resource = highest(
      resources.filter((k) => need[k]),
      (k) => s.hands.reduce((n, _, i) => (i === s.seat ? n : n + income(s.board, i)[k]), 0),
    )
    if (resource && rivals >= 7) return { type: 'pioneersMonopoly', resource }
  }
  for (const g of plans) {
    const trade = swap(s, g.price)
    if (trade) return trade
  }
  return { type: 'pioneersEnd' }
}
// Accept only a swap that moves this seat closer to its own plans, and never
// feed someone who is one good turn from winning.
export function considers(s: BotSight, active: number, offer: Offer): boolean {
  if (!covers(s.cards, offer.want) || s.points[active] >= s.target - 2) return false
  const after = { ...s.cards }
  for (const k of resources) after[k] += offer.give[k] - offer.want[k]
  return handValue(s, after) > handValue(s, s.cards) + 0.05
}

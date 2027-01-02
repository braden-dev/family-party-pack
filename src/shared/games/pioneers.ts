// Pure rules and geometry. The room, the bots and every screen share these
// functions, so a phone can never offer a spot that the room would refuse.
export const resources = ['wood', 'brick', 'wool', 'grain', 'ore'] as const
export type Resource = (typeof resources)[number]
export type Cards = Record<Resource, number>
export type Terrain = Resource | 'desert'
export type PortKind = Resource | 'any'
export const devCards = ['knight', 'victory', 'roads', 'plenty', 'monopoly'] as const
export type DevCard = (typeof devCards)[number]
export type DevHand = Record<DevCard, number>
export type Piece = 'road' | 'town' | 'city'

export const noCards = (): Cards => ({ wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 })
export const noDev = (): DevHand => ({ knight: 0, victory: 0, roads: 0, plenty: 0, monopoly: 0 })
export const cards = (some: Partial<Cards>): Cards => ({ ...noCards(), ...some })
export const total = (c: Partial<Cards>) => resources.reduce((n, k) => n + (c[k] ?? 0), 0)
export const covers = (hand: Cards, price: Partial<Cards>) =>
  resources.every((k) => hand[k] >= (price[k] ?? 0))
export const costs: Record<Piece | 'dev', Partial<Cards>> = {
  road: { wood: 1, brick: 1 },
  town: { wood: 1, brick: 1, wool: 1, grain: 1 },
  city: { grain: 2, ore: 3 },
  dev: { wool: 1, grain: 1, ore: 1 },
}
export const supply: Record<Piece, number> = { road: 15, town: 5, city: 4 }
export const bankSize = 19
export const devDeck: DevHand = { knight: 14, victory: 5, roads: 2, plenty: 2, monopoly: 2 }
export const pips = (token: number) => (token ? 6 - Math.abs(7 - token) : 0)

// ---------------------------------------------------------------- geometry
// Integer lattice: one X step is half a hex width, one Y step is half a hex
// side. Corners shared by several hexes land on the same integers, so there
// is no floating-point rounding anywhere in the topology.
const corners = [
  [0, -2], // north, then clockwise
  [1, -1],
  [1, 1],
  [0, 2],
  [-1, 1],
  [-1, -1],
] as const
export const side = 100
const px = (x: number) => (x * side * Math.sqrt(3)) / 2
const py = (y: number) => (y * side) / 2

export type Hex = {
  id: number
  q: number
  r: number
  x: number
  y: number
  vertices: number[]
  near: number[]
}
export type Vertex = {
  id: number
  x: number
  y: number
  hexes: number[]
  near: number[]
  edges: number[]
}
export type Edge = { id: number; a: number; b: number; hexes: number[] }
export type Port = {
  id: number
  edge: number
  a: number
  b: number
  x: number
  y: number
  angle: number
}

function build() {
  const axial: { q: number; r: number }[] = []
  for (let r = -2; r <= 2; r++)
    for (let q = Math.max(-2, -2 - r); q <= Math.min(2, 2 - r); q++) axial.push({ q, r })
  const center = ({ q, r }: { q: number; r: number }) => [2 * q + r, 3 * r] as const
  const key = (x: number, y: number) => y * 100 + x
  const points = new Map<number, readonly [number, number]>()
  for (const h of axial) {
    const [cx, cy] = center(h)
    for (const [dx, dy] of corners) points.set(key(cx + dx, cy + dy), [cx + dx, cy + dy])
  }
  // Canonical IDs read like a page: top to bottom, then left to right.
  const ordered = [...points.entries()].sort(([a], [b]) => a - b)
  const index = new Map(ordered.map(([k], i) => [k, i]))
  const hexes: Hex[] = axial.map((h, id) => {
    const [cx, cy] = center(h)
    return {
      id,
      ...h,
      x: px(cx),
      y: py(cy),
      vertices: corners.map(([dx, dy]) => index.get(key(cx + dx, cy + dy))!),
      near: [],
    }
  })
  const vertices: Vertex[] = ordered.map(([, [x, y]], id) => ({
    id,
    x: px(x),
    y: py(y),
    hexes: hexes.filter((h) => h.vertices.includes(id)).map((h) => h.id),
    near: [],
    edges: [],
  }))
  const sides = new Map<number, Omit<Edge, 'id'>>()
  for (const h of hexes)
    h.vertices.forEach((v, i) => {
      const w = h.vertices[(i + 1) % 6]
      const a = Math.min(v, w),
        b = Math.max(v, w)
      const known = sides.get(a * 100 + b)
      if (known) known.hexes.push(h.id)
      else sides.set(a * 100 + b, { a, b, hexes: [h.id] })
    })
  const edges: Edge[] = [...sides.entries()].sort(([a], [b]) => a - b).map(([, e], id) => ({ id, ...e }))
  for (const e of edges) {
    vertices[e.a].near.push(e.b)
    vertices[e.b].near.push(e.a)
    vertices[e.a].edges.push(e.id)
    vertices[e.b].edges.push(e.id)
    if (e.hexes.length === 2) {
      hexes[e.hexes[0]].near.push(e.hexes[1])
      hexes[e.hexes[1]].near.push(e.hexes[0])
    }
  }
  // Each hex lists its corners clockwise, so its seaward sides already point
  // clockwise around the island. Walk them from vertex 0.
  const onward = new Map<number, { edge: number; to: number }>()
  for (const e of edges)
    if (e.hexes.length === 1) {
      const ring = hexes[e.hexes[0]].vertices
      const from = ring[(ring.indexOf(e.a) + 1) % 6] === e.b ? e.a : e.b
      onward.set(from, { edge: e.id, to: from === e.a ? e.b : e.a })
    }
  const coast: number[] = []
  for (let at = 0; coast.length < 30;) {
    const step = onward.get(at)!
    coast.push(step.edge)
    at = step.to
  }
  const ports: Port[] = [29, 2, 6, 9, 12, 16, 19, 22, 26].map((position, id) => {
    const {
      id: edge,
      a,
      b,
      hexes: [land],
    } = edges[coast[position]]
    const x = (vertices[a].x + vertices[b].x) / 2,
      y = (vertices[a].y + vertices[b].y) / 2
    const dx = x - hexes[land].x,
      dy = y - hexes[land].y
    // The sign floats 0.62 of a side out to sea, square to its edge.
    const reach = (0.62 * side) / Math.hypot(dx, dy)
    return {
      id,
      edge,
      a,
      b,
      x: x + dx * reach,
      y: y + dy * reach,
      angle: (Math.atan2(dy, dx) * 180) / Math.PI,
    }
  })
  return { hexes, vertices, edges, coast, ports }
}
export const { hexes, vertices, edges, coast, ports } = build()
export const viewBox = '-484 -472 1020 944'
export const edgeBetween = (a: number, b: number) =>
  edges.findIndex((e) => e.a === Math.min(a, b) && e.b === Math.max(a, b))

// ------------------------------------------------------------------- board
export type Town = { seat: number; city: boolean }
export type Board = {
  terrain: Terrain[] // by hex
  tokens: number[] // by hex, 0 on the desert
  ports: PortKind[] // by port
  robber: number
  roads: (number | null)[] // by edge, the owner's seat
  towns: (Town | null)[] // by vertex
}
export const boardModes = ['balanced', 'random'] as const
export type BoardMode = (typeof boardModes)[number]
const tiles: Terrain[] = [
  ...Array<Terrain>(4).fill('wood'),
  ...Array<Terrain>(4).fill('wool'),
  ...Array<Terrain>(4).fill('grain'),
  ...Array<Terrain>(3).fill('brick'),
  ...Array<Terrain>(3).fill('ore'),
  'desert',
]
// The printed A to R order. Counterclockwise from any outside corner with the
// desert skipped, this never puts two red numbers (or two equal ones) together.
export const tokenSpiral = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11]
const classicPorts: PortKind[] = ['any', 'grain', 'ore', 'any', 'wool', 'any', 'any', 'brick', 'wood']
const outer = [7, 12, 16, 17, 18, 15, 11, 6, 2, 1, 0, 3] // counterclockwise from the west corner
const inner = [8, 13, 14, 10, 5, 4]
export const spiral = (corner: number) => [
  ...outer.slice(corner * 2),
  ...outer.slice(0, corner * 2),
  ...inner.slice(corner),
  ...inner.slice(0, corner),
  9,
]
const red = (n: number) => n === 6 || n === 8
export const redsApart = (tokens: number[]) =>
  hexes.every((h) => !red(tokens[h.id]) || h.near.every((n) => !red(tokens[n])))
// The largest patch of one terrain. Balanced boards cap it at two tiles.
export function largestPatch(terrain: Terrain[]) {
  const seen = new Set<number>()
  let largest = 0
  for (const h of hexes) {
    if (seen.has(h.id)) continue
    const patch = [h.id]
    seen.add(h.id)
    for (const id of patch)
      for (const n of hexes[id].near)
        if (!seen.has(n) && terrain[n] === terrain[id]) {
          seen.add(n)
          patch.push(n)
        }
    largest = Math.max(largest, patch.length)
  }
  return largest
}
export function createBoard(mode: BoardMode, random: () => number = Math.random): Board {
  const mix = <T>(items: readonly T[]) => {
    const copy = [...items]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
  }
  let terrain = mix(tiles)
  let tokens: number[] = []
  const deal = (order: number[], values: number[]) => {
    let next = 0
    tokens = Array(19).fill(0)
    for (const h of order) if (terrain[h] !== 'desert') tokens[h] = values[next++]
  }
  if (mode === 'balanced') {
    for (let i = 0; i < 200 && largestPatch(terrain) > 2; i++) terrain = mix(tiles)
    deal(spiral(Math.floor(random() * 6)), tokenSpiral)
  } else {
    const order = hexes.map((h) => h.id)
    for (let i = 0; i < 200; i++) {
      deal(order, mix(tokenSpiral))
      if (redsApart(tokens)) break
    }
    // One in seven shuffles passes, so this only guards a broken random source.
    if (!redsApart(tokens)) deal(spiral(0), tokenSpiral)
  }
  return {
    terrain,
    tokens,
    ports: mode === 'balanced' ? [...classicPorts] : mix(classicPorts),
    robber: terrain.indexOf('desert'),
    roads: Array(72).fill(null),
    towns: Array(54).fill(null),
  }
}

// ------------------------------------------------------------------- rules
export const pieces = (b: Board, seat: number): Record<Piece, number> => ({
  road: b.roads.filter((s) => s === seat).length,
  town: b.towns.filter((t) => t?.seat === seat && !t.city).length,
  city: b.towns.filter((t) => t?.seat === seat && t.city).length,
})
export const left = (b: Board, seat: number, piece: Piece) => supply[piece] - pieces(b, seat)[piece]
const roomy = (b: Board, v: number) => !b.towns[v] && vertices[v].near.every((n) => !b.towns[n])
const mark = <T>(items: { id: number }[], ok: (id: number) => T) =>
  items.filter((i) => ok(i.id)).map((i) => i.id)

export const foundingSpots = (b: Board) => mark(vertices, (v) => roomy(b, v))
export const foundingRoads = (b: Board, vertex: number) =>
  vertices[vertex].edges.filter((e) => b.roads[e] === null)
export const townSpots = (b: Board, seat: number) =>
  left(b, seat, 'town')
    ? mark(vertices, (v) => roomy(b, v) && vertices[v].edges.some((e) => b.roads[e] === seat))
    : []
export const citySpots = (b: Board, seat: number) =>
  left(b, seat, 'city') ? mark(vertices, (v) => b.towns[v]?.seat === seat && !b.towns[v]!.city) : []
function connects(b: Board, seat: number, edge: number) {
  const { a, b: z } = edges[edge]
  return [a, z].some((v) => {
    const town = b.towns[v]
    if (town) return town.seat === seat // A rival's building blocks this end.
    return vertices[v].edges.some((e) => e !== edge && b.roads[e] === seat)
  })
}
export const roadSpots = (b: Board, seat: number) =>
  left(b, seat, 'road') ? mark(edges, (e) => b.roads[e] === null && connects(b, seat, e)) : []
export const withRoad = (b: Board, seat: number, edge: number): Board => ({
  ...b,
  roads: b.roads.map((s, e) => (e === edge ? seat : s)),
})
// Road Building places two roads, or as many as the supply and the map allow.
export function freeRoads(b: Board, seat: number, chosen: number[]) {
  let board = b
  for (const e of chosen) {
    if (!roadSpots(board, seat).includes(e)) return { ok: false, more: [] as number[] }
    board = withRoad(board, seat, e)
  }
  const more = chosen.length < 2 ? roadSpots(board, seat) : []
  return { ok: chosen.length > 0 && !more.length, more }
}
export const spots = (b: Board, seat: number, piece: Piece) =>
  ({ road: roadSpots, town: townSpots, city: citySpots })[piece](b, seat)

// Longest trail: an edge counts once, a junction may be crossed again, and a
// rival's building ends the walk. Fifteen roads keep the search tiny.
export function roadLength(b: Board, seat: number) {
  const used = new Set<number>()
  const walk = (at: number): number => {
    let longest = 0
    for (const e of vertices[at].edges) {
      if (b.roads[e] !== seat || used.has(e)) continue
      const to = edges[e].a === at ? edges[e].b : edges[e].a
      const town = b.towns[to]
      used.add(e)
      longest = Math.max(longest, 1 + (town && town.seat !== seat ? 0 : walk(to)))
      used.delete(e)
    }
    return longest
  }
  return Math.max(0, ...vertices.map((v) => walk(v.id)))
}
// The holder keeps the card on a tie. If the holder drops out of first place
// and several rivals tie, nobody has it until someone leads alone.
export function longestHolder(lengths: number[], holder: number | null) {
  const high = Math.max(...lengths)
  if (high < 5) return null
  if (holder !== null && lengths[holder] === high) return holder
  const leaders = lengths.flatMap((n, seat) => (n === high ? [seat] : []))
  return leaders.length === 1 ? leaders[0] : null
}
export function armyHolder(knights: number[], holder: number | null) {
  const high = Math.max(...knights)
  if (high < 3 || (holder !== null && knights[holder] === high)) return holder
  return knights.indexOf(high)
}
export function rates(b: Board, seat: number): Cards {
  const owned = ports.flatMap((p) =>
    [p.a, p.b].some((v) => b.towns[v]?.seat === seat) ? [b.ports[p.id]] : [],
  )
  const base = owned.includes('any') ? 3 : 4
  return Object.fromEntries(resources.map((k) => [k, owned.includes(k) ? 2 : base])) as Cards
}
export const victims = (b: Board, hex: number, seat: number, hands: number[]) =>
  [...new Set(hexes[hex].vertices.flatMap((v) => b.towns[v]?.seat ?? []))]
    .filter((s) => s !== seat && hands[s] > 0)
    .sort()
export function production(b: Board, roll: number, seats: number): Cards[] {
  const due = Array.from({ length: seats }, noCards)
  for (const h of hexes) {
    const kind = b.terrain[h.id]
    if (kind === 'desert' || b.tokens[h.id] !== roll || b.robber === h.id) continue
    for (const v of h.vertices) {
      const town = b.towns[v]
      if (town) due[town.seat][kind] += town.city ? 2 : 1
    }
  }
  return due
}
// A short bank pays nobody that resource, unless only one player is owed it.
export function payout(due: Cards[], bank: Cards) {
  const gains = due.map((d) => ({ ...d }))
  const short: Resource[] = []
  for (const k of resources) {
    if (due.reduce((n, d) => n + d[k], 0) <= bank[k]) continue
    short.push(k)
    const owed = due.filter((d) => d[k]).length
    for (const g of gains) g[k] = owed === 1 ? Math.min(g[k], bank[k]) : 0
  }
  return { gains, short }
}
// Nobody may give cards away, or swap a resource for itself.
export const fairShape = (give: Cards, want: Cards) =>
  total(give) > 0 && total(want) > 0 && resources.every((k) => !give[k] || !want[k])

// -------------------------------------------------------------- wire types
export const targets = [8, 10] as const
export const botModes = ['three', 'four', 'off'] as const
export type Options = {
  target: (typeof targets)[number]
  bots: (typeof botModes)[number]
  board: BoardMode
}
export type Reply = { answer: 'yes' | 'no' } | { answer: 'counter'; give: Cards; want: Cards }
// Both piles are always written from the active player's side of the table.
export type Offer = { give: Cards; want: Cards; to: number | null; replies: (Reply | null)[] }
export type Deed =
  | { kind: 'found'; seat: number; vertex: number; edge: number; gains?: Cards }
  | { kind: 'roll'; seat: number; dice: [number, number]; gains: Cards[]; short: Resource[] }
  | { kind: 'discard'; seat: number; count: number }
  | { kind: 'robber'; seat: number; hex: number; from: number | null; knight: boolean }
  | { kind: 'road' | 'town' | 'city'; seat: number; at: number }
  | { kind: 'dev'; seat: number }
  | { kind: 'roads'; seat: number; edges: number[] }
  | { kind: 'plenty'; seat: number; take: Resource[] }
  | { kind: 'monopoly'; seat: number; resource: Resource; taken: number[] }
  | { kind: 'bank'; seat: number; give: Resource; count: number; want: Resource }
  | { kind: 'trade'; seat: number; with: number; give: Cards; want: Cards }
  | { kind: 'longest'; seat: number | null; length: number }
  | { kind: 'army'; seat: number; knights: number }
export type Entry = Deed & { seq: number }
export type PublicSeat = {
  id: string
  name: string
  avatar: number
  bot: boolean
  away: boolean
  hand: number
  dev: number
  knights: number
  road: number
  points: number // public points until the awards, then the final total
  victory?: number // revealed at the awards only
}
export type PioneersView = {
  id: 'pioneers'
  options: Options
  board: Board
  seats: PublicSeat[]
  active: number
  founding: boolean
  rolled: boolean
  dice?: [number, number]
  stock: Cards // what the bank pile looks like, never more than 5
  deck: number
  longest: number | null
  army: number | null
  owed: number[]
  ready: number
  needed: number
  offer?: Offer
  log: Entry[]
  winner?: number
  calledEarly?: boolean
  mine?: {
    seat: number
    cards: Cards
    dev: DevHand
    fresh: DevHand // bought this turn, so not playable yet
    played: boolean // a development card was already played this turn
    points: number // includes hidden victory cards
    coveredAt?: number
    // The stolen card, known only to the two players involved.
    swipe?: { seq: number; resource: Resource; gained: boolean; seat: number }
  }
}
// Why a development card cannot be played, or undefined when it can.
export function devBlocked(g: PioneersView, card: DevCard): string | undefined {
  const me = g.mine
  if (!me?.dev[card]) return 'You don’t have this card.'
  if (card === 'victory') return 'Counts automatically. Keep it secret!'
  if (me.seat !== g.active) return 'Play on your turn'
  if (me.dev[card] <= me.fresh[card]) return 'Bought this turn. Play it next turn.'
  if (me.played) return 'One card per turn.'
  if (card === 'roads' && !roadSpots(g.board, me.seat).length) return 'No open road spots.'
  if (card === 'plenty' && !total(g.stock)) return 'The bank is empty.'
}

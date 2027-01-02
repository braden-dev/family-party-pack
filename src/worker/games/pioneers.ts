import {
  armyHolder,
  cards as pile,
  costs,
  covers,
  createBoard,
  devDeck,
  bankSize,
  fairShape,
  foundingRoads,
  foundingSpots,
  freeRoads,
  longestHolder,
  noCards,
  noDev,
  payout,
  production,
  rates,
  resources,
  roadLength,
  spots,
  total,
  vertices,
  victims,
  type Board,
  type Cards,
  type Deed,
  type DevCard,
  type DevHand,
  type Entry,
  type Offer,
  type Options,
  type PioneersView,
  type Resource,
} from '../../shared/games/pioneers'
import { avatars } from '../../shared/catalog'
import type { Command, Player } from '../../shared/protocol'
import {
  best,
  chillTime,
  fail,
  finish,
  phase,
  player,
  present,
  shuffle,
  type Change,
  type Room,
} from '../state'
import * as bot from './pioneers.bot'

type Stats = { road: number; trades: number; robbed: number; sevens: number; knights: number }
type Seat = {
  id: string
  name: string
  avatar: number
  bot: boolean
  cards: Cards
  dev: DevHand
  fresh: DevHand
  knights: number
  coverAt?: number
  coveredAt?: number
  swipe?: NonNullable<PioneersView['mine']>['swipe']
}
export type PioneersState = {
  id: 'pioneers'
  options: Options
  board: Board
  seats: Seat[]
  active: number
  founded: number // founding turns taken, two per seat
  rolled: boolean
  played: boolean
  dice?: [number, number]
  bank: Cards
  deck: DevCard[]
  longest: number | null
  army: number | null
  owed: number[]
  offer?: Offer
  log: Entry[]
  seq: number
  stats: Record<string, Stats> // seated humans only, so bots never take a ribbon
  owing: number // how many seats had to discard on this seven
  ranking: { id: string; score: number }[] // humans in finishing order, filled at the end
  idle: number // human turns in a row that ended without a human choice
  botAt?: number
  buildLeft?: number // milliseconds left on the build clock while an offer is open
  winner?: number
  calledEarly?: boolean
}
type Of<T extends Command['type']> = Extract<Command, { type: T }>

const beat = 800
const abandoned = 5 // silent rounds before the game is called
const botNames = ['Waddles', 'Mall Santa', 'Crumbs', 'Blitzen', 'Jingle Bot', 'Brrrnard'].concat([
  'Catrick',
  'Frosty',
  'Foxtrot',
  'Moosletoe',
  'Owl Capone',
  'Hopalong',
])

export const publicPoints = (g: PioneersState, seat: number) =>
  g.board.towns.reduce((n, t) => n + (t?.seat === seat ? (t.city ? 2 : 1) : 0), 0) +
  (g.longest === seat ? 2 : 0) +
  (g.army === seat ? 2 : 0)
export const finalPoints = (g: PioneersState, seat: number) =>
  publicPoints(g, seat) + g.seats[seat].dev.victory
const hands = (g: PioneersState) => g.seats.map((s) => total(s.cards))
const say = (g: PioneersState, deed: Deed) => {
  g.log = [...g.log, { ...deed, seq: ++g.seq }].slice(-12)
}
const move = (from: Cards, to: Cards, some: Partial<Cards>) => {
  for (const k of resources) {
    from[k] -= some[k] ?? 0
    to[k] += some[k] ?? 0
  }
}
// A finished action retires every button drawn for the old board, so a double
// tap cannot buy twice. It leaves the build clock alone.
const settled = (r: Room) => void r.turn++

// ---------------------------------------------------------------- lifecycle
export function begin(r: Room, now: number) {
  const options: Options = { target: 10, bots: 'four', board: 'balanced' }
  r.game = {
    id: 'pioneers',
    options,
    board: createBoard(options.board),
    seats: [],
    active: 0,
    founded: 0,
    rolled: false,
    played: false,
    bank: pile(Object.fromEntries(resources.map((k) => [k, bankSize]))),
    deck: shuffle(
      (Object.keys(devDeck) as DevCard[]).flatMap((k) => Array<DevCard>(devDeck[k]).fill(k)),
    ),
    longest: null,
    army: null,
    owed: [],
    log: [],
    seq: 0,
    stats: {},
    owing: 0,
    ranking: [],
    idle: 0,
  }
  r.rounds = options.target
  phase(r, 'setup', now, chillTime(r, 45))
}
export function configure(r: Room, g: PioneersState, c: Of<'pioneersSetup'>) {
  g.options = {
    target: c.target ?? g.options.target,
    bots: c.bots ?? g.options.bots,
    board: c.board ?? g.options.board,
  }
  // Tapping the chosen board style again deals another island.
  if (c.board) g.board = createBoard(c.board)
  r.rounds = g.options.target
}
function seatEveryone(r: Room, g: PioneersState, now: number) {
  const humans = present(r).slice(0, 4)
  const size = { three: 3, four: 4, off: 0 }[g.options.bots]
  // A lone player always gets company. Two humans may play alone.
  const count = Math.max(humans.length, size, humans.length < 2 ? 3 : 2)
  const seats = humans.map((id) => {
    const { name, avatar } = player(r, id)!
    return { id, name, avatar, bot: false }
  })
  const free = [4, 10, 7, 2, 5, 11, 8, 1, 3, 6, 0, 9].filter((a) => !seats.some((s) => s.avatar === a))
  for (let i = 0; seats.length < count; i++) {
    const avatar = free[i] % avatars.length
    const taken = r.players.some((p) => p.name.toLowerCase() === botNames[avatar].toLowerCase())
    seats.push({ id: 'bot' + i, name: botNames[avatar] + (taken ? ' Jr.' : ''), avatar, bot: true })
  }
  g.seats = shuffle(seats).map((s) => ({
    ...s,
    cards: noCards(),
    dev: noDev(),
    fresh: noDev(),
    knights: 0,
  }))
  g.owed = g.seats.map(() => 0)
  for (const s of g.seats)
    if (!s.bot) g.stats[s.id] = { road: 0, trades: 0, robbed: 0, sevens: 0, knights: 0 }
  g.active = 0
  phase(r, 'settle', now)
}
// Seats 1, 2, 3, 4, then 4, 3, 2, 1. The first seat then opens the game.
const founder = (g: PioneersState) => {
  const n = g.seats.length
  return g.founded < n ? g.founded : 2 * n - 1 - g.founded
}
function startTurn(r: Room, g: PioneersState, seat: number, now: number) {
  g.active = seat
  g.rolled = g.played = false
  g.dice = undefined
  // Points can arrive on a rival's turn. They only win once your own begins.
  if (wins(r, g, now)) return
  phase(r, 'roll', now)
}
function endTurn(r: Room, g: PioneersState, now: number) {
  const s = g.seats[g.active]
  s.fresh = noDev()
  if (!s.bot) g.idle++
  if (g.idle >= abandoned * g.seats.filter((s) => !s.bot).length) {
    g.calledEarly = true
    return conclude(r, g, now)
  }
  startTurn(r, g, (g.active + 1) % g.seats.length, now)
}
function scores(r: Room, g: PioneersState) {
  let high = 1
  g.seats.forEach((s, i) => {
    const points = publicPoints(g, i)
    high = Math.max(high, points)
    const p = s.bot ? undefined : player(r, s.id)
    // Scores are visible to the whole room, so hidden cards stay out until the end.
    if (p) p.score = points
    if (!s.bot) g.stats[s.id].road = Math.max(g.stats[s.id].road, roadLength(g.board, i))
  })
  r.round = Math.min(high, r.rounds)
}
function wins(r: Room, g: PioneersState, now: number) {
  if (finalPoints(g, g.active) < g.options.target) return false
  g.winner = g.active
  conclude(r, g, now)
  return true
}
function conclude(r: Room, g: PioneersState, now: number) {
  g.offer = g.botAt = undefined
  g.owed = g.seats.map(() => 0)
  g.seats.forEach((s, i) => {
    const p = s.bot ? undefined : player(r, s.id)
    if (p) p.score = finalPoints(g, i)
  })
  // Winner first, even if a rival holds more points that they never got to claim.
  g.ranking = g.seats
    .map((s, i) => ({ id: s.id, bot: s.bot, score: g.winner === i ? 99 : finalPoints(g, i) }))
    .filter((s) => !s.bot)
    .sort((a, b) => b.score - a.score)
    .map(({ id, score }) => ({ id, score }))
  r.round = r.rounds
  finish(r, now, [
    best(g.stats, 'Road Tycoon', (s) => s.road, 'roads in a row', 'road in a row'),
    best(g.stats, 'Wheeler Dealer', (s) => s.trades, 'trades'),
    best(g.stats, 'Robbed Blind', (s) => s.robbed, 'cards stolen', 'card stolen'),
    best(g.stats, 'Seven Magnet', (s) => s.sevens, 'sevens rolled', 'seven rolled'),
    best(g.stats, 'Night Shift', (s) => s.knights, 'knights'),
  ])
}

// --------------------------------------------------------------- special cards
function awardRoad(g: PioneersState) {
  const lengths = g.seats.map((_, i) => roadLength(g.board, i))
  const holder = longestHolder(lengths, g.longest)
  if (holder === g.longest) return
  g.longest = holder
  say(g, { kind: 'longest', seat: holder, length: Math.max(...lengths) })
}
function awardArmy(g: PioneersState) {
  const holder = armyHolder(
    g.seats.map((s) => s.knights),
    g.army,
  )
  if (holder === null || holder === g.army) return
  g.army = holder
  say(g, { kind: 'army', seat: holder, knights: g.seats[holder].knights })
}
// Close an action by the active player: scores, a possible win, then a new turn number.
function done(r: Room, g: PioneersState, now: number) {
  scores(r, g)
  if (!wins(r, g, now)) settled(r)
  return {}
}

// ------------------------------------------------------------------- actions
function roll(r: Room, g: PioneersState, now: number) {
  const die = () => 1 + Math.floor(Math.random() * 6)
  const dice: [number, number] = [die(), die()]
  const sum = dice[0] + dice[1]
  const me = g.seats[g.active]
  g.dice = dice
  g.rolled = true
  if (sum === 7) {
    say(g, { kind: 'roll', seat: g.active, dice, gains: g.seats.map(noCards), short: [] })
    if (!me.bot) g.stats[me.id].sevens++
    g.owed = hands(g).map((n) => (n > 7 ? Math.floor(n / 2) : 0))
    g.owing = g.owed.filter(Boolean).length
    return phase(r, g.owing ? 'discard' : 'robber', now)
  }
  const { gains, short } = payout(production(g.board, sum, g.seats.length), g.bank)
  gains.forEach((gain, i) => move(g.bank, g.seats[i].cards, gain))
  say(g, { kind: 'roll', seat: g.active, dice, gains, short })
  phase(r, 'build', now)
}
function discard(r: Room, g: PioneersState, seat: number, some: Cards, now: number): Change {
  if (!g.owed[seat]) return { ignore: true }
  if (total(some) !== g.owed[seat] || !covers(g.seats[seat].cards, some))
    return fail('Choose exactly ' + g.owed[seat] + ' cards.')
  move(g.seats[seat].cards, g.bank, some)
  say(g, { kind: 'discard', seat, count: g.owed[seat] })
  g.owed[seat] = 0
  if (!g.owed.some(Boolean)) phase(r, 'robber', now)
  return {}
}
function rob(g: PioneersState, hex: number, from: number | undefined, knight: boolean): Change {
  if (hex === g.board.robber) return fail('Move the robber to a different tile.')
  const choices = victims(g.board, hex, g.active, hands(g))
  if (from === undefined ? choices.length > 1 : !choices.includes(from))
    return fail('Choose who to take a card from.')
  const victim = from ?? choices[0]
  g.board.robber = hex
  say(g, { kind: 'robber', seat: g.active, hex, from: victim ?? null, knight })
  if (victim === undefined) return {}
  const target = g.seats[victim],
    me = g.seats[g.active]
  const resource = shuffle(resources.flatMap((k) => Array<Resource>(target.cards[k]).fill(k)))[0]
  move(target.cards, me.cards, { [resource]: 1 })
  me.swipe = { seq: g.seq, resource, gained: true, seat: victim }
  target.swipe = { seq: g.seq, resource, gained: false, seat: g.active }
  if (!target.bot) g.stats[target.id].robbed++
  return {}
}
function place(r: Room, g: PioneersState, c: Of<'pioneersBuild'>, now: number): Change {
  const me = g.seats[g.active]
  if (!covers(me.cards, costs[c.piece])) return fail('You need more resources for that.')
  if (!spots(g.board, g.active, c.piece).includes(c.at)) return fail('You can’t build there.')
  move(me.cards, g.bank, costs[c.piece])
  if (c.piece === 'road') g.board.roads[c.at] = g.active
  else g.board.towns[c.at] = { seat: g.active, city: c.piece === 'city' }
  say(g, { kind: c.piece, seat: g.active, at: c.at })
  // A new settlement can also cut a rival's road in two.
  if (c.piece !== 'city') awardRoad(g)
  return done(r, g, now)
}
function unready(g: PioneersState, card: DevCard): Change | undefined {
  const me = g.seats[g.active]
  if (g.played) return fail('You can play one development card per turn.')
  if (me.dev[card] <= me.fresh[card]) return fail('That card isn’t ready yet.')
}
function spend(g: PioneersState, card: DevCard) {
  g.seats[g.active].dev[card]--
  g.played = true
}
function found(r: Room, g: PioneersState, c: Of<'pioneersFound'>, now: number): Change {
  if (!foundingSpots(g.board).includes(c.vertex))
    return fail('Settle two or more steps from a neighbor.')
  if (!foundingRoads(g.board, c.vertex).includes(c.edge))
    return fail('Attach the road to that settlement.')
  const seat = g.active
  g.board.towns[c.vertex] = { seat, city: false }
  g.board.roads[c.edge] = seat
  let gains: Cards | undefined
  if (g.founded >= g.seats.length) {
    gains = noCards()
    for (const h of vertices[c.vertex].hexes) {
      const kind = g.board.terrain[h]
      if (kind !== 'desert') gains[kind]++
    }
    move(g.bank, g.seats[seat].cards, gains)
  }
  say(g, { kind: 'found', seat, vertex: c.vertex, edge: c.edge, gains })
  g.founded++
  scores(r, g)
  if (g.founded < 2 * g.seats.length) {
    g.active = founder(g)
    phase(r, 'settle', now)
  } else startTurn(r, g, 0, now)
  return {}
}
function closeOffer(r: Room, g: PioneersState, now: number) {
  g.offer = undefined
  phase(r, 'build', now, chillTime(r, Math.max(20, (g.buildLeft ?? 0) / 1000)))
  g.buildLeft = undefined
}
function deal(r: Room, g: PioneersState, seat: number, now: number): Change {
  const reply = g.offer?.replies[seat]
  if (!g.offer || !reply || reply.answer === 'no') return fail('They haven’t agreed to that.')
  const { give, want } = reply.answer === 'counter' ? reply : g.offer
  const me = g.seats[g.active],
    partner = g.seats[seat]
  if (!covers(me.cards, give)) return fail('You don’t have those cards.')
  if (!covers(partner.cards, want)) return fail('They no longer have those cards.')
  move(me.cards, partner.cards, give)
  move(partner.cards, me.cards, want)
  for (const s of [me, partner]) if (!s.bot) g.stats[s.id].trades++
  say(g, { kind: 'trade', seat: g.active, with: seat, give, want })
  closeOffer(r, g, now)
  return {}
}

// Every seat, human or bot, comes through here.
function command(r: Room, g: PioneersState, seat: number, c: Command, now: number): Change {
  const me = g.seats[seat]
  if (r.phase === 'discard')
    return c.type === 'pioneersDiscard' ? discard(r, g, seat, c.cards, now) : { ignore: true }
  if (r.phase === 'trade' && c.type === 'pioneersReply') {
    const { offer } = g
    if (!offer || seat === g.active || (offer.to !== null && offer.to !== seat)) return { ignore: true }
    if (c.answer === 'counter') {
      if (!c.give || !c.want || !fairShape(c.give, c.want)) return fail('Offer something on both sides.')
      if (!covers(me.cards, c.want)) return fail('You don’t have those cards.')
      offer.replies[seat] = { answer: 'counter', give: c.give, want: c.want }
    } else {
      if (c.answer === 'yes' && !covers(me.cards, offer.want)) return fail('You don’t have those cards.')
      offer.replies[seat] = { answer: c.answer }
    }
    return {}
  }
  if (seat !== g.active) return { ignore: true }
  if (r.phase === 'settle') return c.type === 'pioneersFound' ? found(r, g, c, now) : { ignore: true }
  if (r.phase === 'robber') {
    if (c.type !== 'pioneersRobber') return { ignore: true }
    const change = rob(g, c.hex, c.from, false)
    if (!change.error) phase(r, 'build', now)
    return change
  }
  if (r.phase === 'trade') {
    if (c.type === 'pioneersDeal') return deal(r, g, c.seat, now)
    if (c.type !== 'pioneersCancel') return { ignore: true }
    closeOffer(r, g, now)
    return {}
  }
  if (r.phase === 'roll' && c.type === 'pioneersRoll') {
    roll(r, g, now)
    return {}
  }
  if (r.phase !== 'roll' && r.phase !== 'build') return { ignore: true }
  // Development cards work before the roll as well as after it.
  switch (c.type) {
    case 'pioneersKnight': {
      const refused = unready(g, 'knight') ?? rob(g, c.hex, c.from, true)
      if (refused.error) return refused
      spend(g, 'knight')
      me.knights++
      if (!me.bot) g.stats[me.id].knights++
      awardArmy(g)
      return done(r, g, now)
    }
    case 'pioneersRoads': {
      const { ok, more } = freeRoads(g.board, seat, c.edges)
      if (!ok) return fail(more.length ? 'Place your second road too.' : 'You can’t build there.')
      const refused = unready(g, 'roads')
      if (refused) return refused
      spend(g, 'roads')
      for (const e of c.edges) g.board.roads[e] = seat
      say(g, { kind: 'roads', seat, edges: c.edges })
      awardRoad(g)
      return done(r, g, now)
    }
    case 'pioneersPlenty': {
      const take = noCards()
      for (const k of c.take) take[k]++
      if (c.take.length !== Math.min(2, total(g.bank)) || !covers(g.bank, take))
        return fail('The bank doesn’t have those cards.')
      const refused = unready(g, 'plenty')
      if (refused) return refused
      spend(g, 'plenty')
      move(g.bank, me.cards, take)
      say(g, { kind: 'plenty', seat, take: c.take })
      return done(r, g, now)
    }
    case 'pioneersMonopoly': {
      const refused = unready(g, 'monopoly')
      if (refused) return refused
      spend(g, 'monopoly')
      const taken = g.seats.map((s, i) => (i === seat ? 0 : s.cards[c.resource]))
      taken.forEach((n, i) => move(g.seats[i].cards, me.cards, { [c.resource]: n }))
      say(g, { kind: 'monopoly', seat, resource: c.resource, taken })
      return done(r, g, now)
    }
  }
  if (r.phase !== 'build') return { ignore: true }
  switch (c.type) {
    case 'pioneersBuild':
      return place(r, g, c, now)
    case 'pioneersDev': {
      if (!g.deck.length) return fail('The development cards are gone.')
      if (!covers(me.cards, costs.dev)) return fail('You need more resources for that.')
      move(me.cards, g.bank, costs.dev)
      const card = g.deck.pop()!
      me.dev[card]++
      me.fresh[card]++
      say(g, { kind: 'dev', seat })
      return done(r, g, now)
    }
    case 'pioneersBank': {
      const count = rates(g.board, seat)[c.give]
      if (c.give === c.want || me.cards[c.give] < count) return fail('You need ' + count + ' of those.')
      if (!g.bank[c.want]) return fail('The bank is out of those.')
      move(me.cards, g.bank, { [c.give]: count })
      move(g.bank, me.cards, { [c.want]: 1 })
      say(g, { kind: 'bank', seat, give: c.give, count, want: c.want })
      settled(r)
      return {}
    }
    case 'pioneersOffer': {
      if (!fairShape(c.give, c.want)) return fail('Offer something on both sides.')
      if (!covers(me.cards, c.give)) return fail('You don’t have those cards.')
      if (c.to !== undefined && (c.to === seat || !g.seats[c.to])) return fail('Choose someone else.')
      g.buildLeft = r.phaseEndsAt === null ? undefined : r.phaseEndsAt - now
      g.offer = { give: c.give, want: c.want, to: c.to ?? null, replies: g.seats.map(() => null) }
      phase(r, 'trade', now)
      return {}
    }
    case 'pioneersEnd':
      endTurn(r, g, now)
      return {}
  }
  return { ignore: true }
}

// ------------------------------------------------------------ bots and absences
export const sight = (g: PioneersState, seat: number): bot.BotSight => {
  const s = g.seats[seat]
  return {
    board: g.board,
    seat,
    cards: s.cards,
    dev: s.dev,
    fresh: s.fresh,
    played: g.played,
    hands: hands(g),
    points: g.seats.map((_, i) => publicPoints(g, i)),
    knights: g.seats.map((s) => s.knights),
    army: g.army,
    longest: g.longest,
    bank: g.bank,
    deck: g.deck.length,
    target: g.options.target,
  }
}
// A bot plays to win. An absent human only does what the table is waiting for:
// it never spends their cards, plays their development cards or trades.
function autopilot(r: Room, g: PioneersState, seat: number): Command {
  const s = sight(g, seat)
  const thinks = g.seats[seat].bot
  switch (r.phase) {
    case 'settle':
      return bot.found(g.board, seat)
    case 'roll':
      return thinks ? bot.roll(s) : { type: 'pioneersRoll' }
    case 'discard':
      return { type: 'pioneersDiscard', cards: bot.discard(s, g.owed[seat]) }
    case 'robber':
      return { type: 'pioneersRobber', ...bot.robber(s) }
    case 'trade':
      if (seat === g.active) return { type: 'pioneersCancel' }
      return {
        type: 'pioneersReply',
        answer: thinks && bot.considers(s, g.active, g.offer!) ? 'yes' : 'no',
      }
    default:
      return thinks ? bot.build(s) : { type: 'pioneersEnd' }
  }
}
// Who is the table waiting for right now?
function waiting(r: Room, g: PioneersState): number[] {
  if (r.phase === 'discard') return g.owed.flatMap((n, i) => (n ? [i] : []))
  if (r.phase === 'trade' && g.offer) {
    const { to, replies } = g.offer
    const asked = replies.flatMap((a, i) =>
      !a && i !== g.active && (to === null || to === i) ? [i] : [],
    )
    return [...asked, g.active]
  }
  return ['settle', 'roll', 'robber', 'build'].includes(r.phase) ? [g.active] : []
}
// Keep the longer Chill wait local to this game. A lobby or a different game
// should still use the room's normal connection grace period.
export function connection(r: Room, g: PioneersState, p: Player, now: number) {
  const seat = g.seats.find((s) => s.id === p.id)
  if (seat) seat.coverAt = !p.connected && r.settings.pace === 'chill' ? now + 45_000 : undefined
}
function nextAuto(r: Room, g: PioneersState, now: number) {
  const here = present(r)
  // With every player away the table simply waits for them.
  if (!g.seats.some((s) => !s.bot && here.includes(s.id))) return
  // Other discards and trade replies can proceed during a reconnect.
  let pending: { seat: number; at: number } | undefined
  for (const seat of waiting(r, g)) {
    const s = g.seats[seat]
    if (!s.bot && here.includes(s.id)) continue
    const at = s.coverAt ?? 0
    if (at <= now) return { seat, at }
    if (!pending || at < pending.at) pending = { seat, at }
  }
  return pending
}
// Keep one pending beat while a bot or an absent seat holds things up.
export function schedule(r: Room, g: PioneersState, now: number) {
  const next = nextAuto(r, g, now)
  if (!next) g.botAt = undefined
  else if (next.at > now) g.botAt = next.at
  else {
    // Let everyone watch the dice land before a bot starts building.
    const delay = r.phase === 'build' && r.phaseStartedAt === now ? 2 * beat : beat
    if (!g.botAt || g.botAt > now + 2 * beat) g.botAt = now + delay
  }
}
function automate(r: Room, g: PioneersState, seat: number, now: number) {
  const s = g.seats[seat]
  if (!s.bot && !player(r, s.id)?.connected) s.coveredAt = now
  const change = command(r, g, seat, autopilot(r, g, seat), now)
  if (!change.error && !change.ignore) return
  // A confused bot must never stall the family. Fall back to the plainest legal move.
  if (r.phase === 'roll') roll(r, g, now)
  else if (r.phase === 'build') endTurn(r, g, now)
  else if (r.phase === 'trade') closeOffer(r, g, now)
}
export function tick(r: Room, g: PioneersState, now: number) {
  if (g.botAt === undefined || g.botAt > now) return
  g.botAt = undefined
  const next = nextAuto(r, g, now)
  if (next && next.at <= now) automate(r, g, next.seat, now)
  schedule(r, g, now)
}
export const rosterChanged = (r: Room, g: PioneersState, now: number) => schedule(r, g, now)

// The host's Skip and the Classic clock share one rule: resolve whatever the
// table is waiting for, or hurry a bot through the rest of its turn.
export function next(r: Room, g: PioneersState, now: number) {
  g.botAt = undefined
  if (r.phase === 'setup') seatEveryone(r, g, now)
  else if (r.phase === 'discard') for (const i of waiting(r, g)) automate(r, g, i, now)
  else if (r.phase === 'trade') closeOffer(r, g, now)
  else {
    const { active } = g
    const hurry = g.seats[active].bot && r.phase !== 'settle'
    automate(r, g, active, now)
    for (let i = 0; hurry && i < 60 && g.active === active && waiting(r, g)[0] === active; i++)
      automate(r, g, active, now)
  }
  schedule(r, g, now)
}

export function play(r: Room, g: PioneersState, p: Player, c: Command, now: number): Change {
  if (r.phaseEndsAt !== null && now >= r.phaseEndsAt) return { ignore: true }
  const seat = g.seats.findIndex((s) => s.id === p.id)
  if (seat < 0) return fail('You’re in the cheering section this game.')
  if (!c.type.startsWith('pioneers')) return { ignore: true }
  // Any choice proves somebody is still at the table.
  g.idle = 0
  const change = command(r, g, seat, c, now)
  if (!change.error && !change.ignore) schedule(r, g, now)
  return change
}

// --------------------------------------------------------------------- views
export function view(r: Room, g: PioneersState, id?: string): PioneersView {
  const over = r.phase === 'awards'
  const seat = id ? g.seats.findIndex((s) => s.id === id) : -1
  const me = g.seats[seat]
  return {
    id: 'pioneers',
    options: g.options,
    board: g.board,
    // List every public field. Never spread a private seat into the room.
    seats: g.seats.map((s, i) => ({
      id: s.id,
      name: s.name,
      avatar: s.avatar,
      bot: s.bot,
      away: !s.bot && !player(r, s.id)?.connected,
      hand: total(s.cards),
      dev: Object.values(s.dev).reduce((n, v) => n + v, 0),
      knights: s.knights,
      road: roadLength(g.board, i),
      points: over ? finalPoints(g, i) : publicPoints(g, i),
      victory: over ? s.dev.victory : undefined,
    })),
    active: g.active,
    founding: r.phase === 'settle',
    rolled: g.rolled,
    dice: g.dice,
    stock: pile(Object.fromEntries(resources.map((k) => [k, Math.min(5, g.bank[k])]))),
    deck: g.deck.length,
    longest: g.longest,
    army: g.army,
    owed: g.owed,
    // The shared Timer pill turns these into "1 / 3 locked in" while seats discard.
    ready: r.phase === 'discard' ? g.owing - g.owed.filter(Boolean).length : 0,
    needed: r.phase === 'discard' ? g.owing : 0,
    offer: g.offer,
    log: g.log,
    winner: g.winner,
    calledEarly: g.calledEarly,
    mine: me && {
      seat,
      cards: me.cards,
      dev: me.dev,
      fresh: me.fresh,
      played: g.played && seat === g.active,
      points: finalPoints(g, seat),
      coveredAt: me.coveredAt,
      swipe: me.swipe,
    },
  }
}

import { nearest } from '../src/client/games/pioneers/Island'
import { considers } from '../src/worker/games/pioneers.bot'
import { sight } from '../src/worker/games/pioneers'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  armyHolder,
  cards,
  coast,
  createBoard,
  devBlocked,
  devDeck,
  edgeBetween,
  edges,
  foundingSpots,
  freeRoads,
  hexes,
  longestHolder,
  noCards,
  payout,
  ports,
  production,
  rates,
  redsApart,
  resources,
  roadLength,
  roadSpots,
  spiral,
  tokenSpiral,
  total,
  townSpots,
  vertices,
  type Board,
  type Cards,
  type DevCard,
} from '../src/shared/games/pioneers'
import { parseMessage } from '../src/worker/commands'
import { connection, deadline, expire, restoreRoom } from '../src/worker/engine'
import { finalPoints } from '../src/worker/games/pioneers'
import { party, phone, tv } from './party'

afterEach(() => vi.restoreAllMocks())

// A bare board whose fixed terrain makes every expectation below readable.
function bare(): Board {
  const b = createBoard('balanced', () => 0)
  b.terrain = hexes.map(() => 'wood')
  b.terrain[9] = 'desert'
  b.tokens = hexes.map((h) => (h.id === 9 ? 0 : 5))
  b.ports = ['any', 'grain', 'ore', 'any', 'wool', 'any', 'any', 'brick', 'wood']
  b.robber = 9
  return b
}
const path = (b: Board, seat: number, ...stops: number[]) => {
  for (let i = 1; i < stops.length; i++) b.roads[edgeBetween(stops[i - 1], stops[i])] = seat
}
// Start a humans-only game past the founding round with a controlled table.
function table(count: number, setup: { target?: 8 | 10; pace?: 'timed' } = {}) {
  const p = party(count)
  if (setup.pace) p.ok({ type: 'settings', pace: setup.pace })
  p.ok({ type: 'select', game: 'pioneers' })
  p.ok({ type: 'start' })
  p.next()
  p.ok({ type: 'pioneersSetup', bots: 'off', target: setup.target })
  p.next()
  const g = p.state('pioneers')
  while (p.r.phase === 'settle') p.next()
  Object.assign(g.board, { ...bare(), towns: Array(54).fill(null), roads: Array(72).fill(null) })
  g.longest = null
  for (const s of g.seats) s.cards = noCards()
  g.bank = cards({ wood: 19, brick: 19, wool: 19, grain: 19, ore: 19 })
  const id = (seat: number) => g.seats[seat].id
  const give = (seat: number, some: Partial<Cards>) => {
    for (const k of resources) {
      g.bank[k] -= some[k] ?? 0
      g.seats[seat].cards[k] += some[k] ?? 0
    }
  }
  const dice = (a: number, b: number) =>
    vi
      .spyOn(Math, 'random')
      .mockReturnValueOnce((a - 0.5) / 6)
      .mockReturnValueOnce((b - 0.5) / 6)
  const roll = (a: number, b: number) => {
    dice(a, b)
    p.ok({ type: 'pioneersRoll' }, id(g.active))
    vi.restoreAllMocks()
  }
  const town = (seat: number, vertex: number, city = false) => (g.board.towns[vertex] = { seat, city })
  const dev = (seat: number, card: DevCard, n = 1) => (g.seats[seat].dev[card] += n)
  return { ...p, g, id, give, roll, town, dev }
}
const everyone = { wood: 3, brick: 3, wool: 3, grain: 3, ore: 3 }

describe('island geometry', () => {
  it('has 19 hexes, 54 vertices, 72 edges, 30 coastal edges and 9 separate ports', () => {
    expect([hexes.length, vertices.length, edges.length, coast.length, ports.length]).toEqual([
      19, 54, 72, 30, 9,
    ])
    expect(new Set(coast).size).toBe(30)
    expect(hexes[0].vertices).toEqual([0, 4, 8, 12, 7, 3])
    expect(hexes[9].vertices).toEqual([18, 24, 30, 35, 29, 23])
    expect(vertices.filter((v) => v.near.length === 2)).toHaveLength(18)
    expect(vertices.filter((v) => v.near.length === 3)).toHaveLength(36)
    expect([1, 2, 3].map((n) => vertices.filter((v) => v.hexes.length === n).length)).toEqual([
      18, 12, 24,
    ])
    for (const v of vertices) {
      expect(v.edges).toHaveLength(v.near.length)
      for (const n of v.near) expect(vertices[n].near).toContain(v.id)
      for (const h of v.hexes) expect(hexes[h].vertices).toContain(v.id)
    }
    for (const e of edges) {
      const length = Math.hypot(vertices[e.a].x - vertices[e.b].x, vertices[e.a].y - vertices[e.b].y)
      expect(length).toBeCloseTo(100, 8)
    }
    expect(ports.map((p) => [p.a, p.b])).toEqual([
      [0, 3],
      [1, 5],
      [10, 15],
      [26, 32],
      [42, 46],
      [49, 52],
      [47, 51],
      [33, 38],
      [11, 16],
    ])
    expect(new Set(ports.flatMap((p) => [p.a, p.b])).size).toBe(18)
  })
  it('deals the exact tile and token mix and never lets two red numbers touch', () => {
    for (let i = 0; i < 2000; i++) {
      const b = createBoard(i % 2 ? 'random' : 'balanced')
      expect(redsApart(b.tokens)).toBe(true)
      expect(b.terrain[b.robber]).toBe('desert')
      expect(b.tokens[b.robber]).toBe(0)
      expect(b.tokens.filter(Boolean).sort()).toEqual([...tokenSpiral].sort())
      expect([...b.terrain].sort().join()).toBe(
        'brick,brick,brick,desert,grain,grain,grain,grain,ore,ore,ore,wood,wood,wood,wood,wool,wool,wool,wool',
      )
      expect(b.ports.filter((k) => k === 'any')).toHaveLength(4)
      expect(new Set(b.ports).size).toBe(6)
    }
  })
  it('keeps the classic spiral legal from every corner around every desert', () => {
    for (let corner = 0; corner < 6; corner++) {
      expect(new Set(spiral(corner)).size).toBe(19)
      for (let desert = 0; desert < 19; desert++) {
        let n = 0
        const tokens = Array<number>(19).fill(0)
        for (const h of spiral(corner)) if (h !== desert) tokens[h] = tokenSpiral[n++]
        expect(redsApart(tokens)).toBe(true)
      }
    }
    expect(redsApart(createBoard('random', () => 0.999).tokens)).toBe(true)
  })
})

describe('building rules', () => {
  it('applies the distance rule to neighbors on any side, including rivals', () => {
    const b = bare()
    b.towns[18] = { seat: 1, city: false }
    for (const v of [18, ...vertices[18].near]) expect(foundingSpots(b)).not.toContain(v)
    expect(foundingSpots(b)).toHaveLength(50)
  })
  it('needs an own road for a settlement and stops a road at a rival building', () => {
    const b = bare()
    path(b, 0, 18, 24, 30)
    expect(townSpots(b, 0).sort()).toEqual([18, 24, 30])
    expect(townSpots(b, 1)).toEqual([])
    const beyond = edgeBetween(30, 36)
    expect(roadSpots(b, 0)).toContain(beyond)
    b.towns[30] = { seat: 1, city: false }
    expect(roadSpots(b, 0)).not.toContain(beyond)
    b.towns[30] = { seat: 0, city: false }
    expect(roadSpots(b, 0)).toContain(beyond)
    // A second own road reaching the far side of the rival still opens that side.
    b.towns[30] = { seat: 1, city: false }
    path(b, 0, 36, 41)
    expect(roadSpots(b, 0)).toContain(beyond)
  })
  it('respects the supply of 15 roads, 5 settlements and 4 cities', () => {
    const b = bare()
    path(b, 0, 0, 4, 8, 12, 7, 3, 0)
    path(b, 0, 8, 13, 18, 23, 17, 12)
    path(b, 0, 18, 24, 30, 35)
    expect(b.roads.filter((s) => s === 0)).toHaveLength(14)
    expect(roadSpots(b, 0).length).toBeGreaterThan(0)
    path(b, 0, 35, 40)
    expect(roadSpots(b, 0)).toEqual([])
    for (const v of [0, 8, 17, 24, 40]) b.towns[v] = { seat: 0, city: false }
    expect(townSpots(b, 0)).toEqual([])
    b.towns[0]!.city = true // The upgrade returns a settlement to the supply.
    expect(townSpots(b, 0).length).toBeGreaterThan(0)
  })
})

describe('longest road', () => {
  it('measures chains, forks, loops and figure eights without reusing a road', () => {
    const b = bare()
    path(b, 0, 7, 12, 17, 23, 18)
    expect(roadLength(b, 0)).toBe(4)
    path(b, 0, 17, 22) // a one-road spur
    expect(roadLength(b, 0)).toBe(4)
    const loop = bare()
    path(loop, 0, ...hexes[9].vertices, hexes[9].vertices[0])
    expect(roadLength(loop, 0)).toBe(6)
    path(loop, 0, 18, 13) // a tail on the loop is walked too
    expect(roadLength(loop, 0)).toBe(7)
    const eight = bare()
    path(eight, 0, ...hexes[9].vertices, hexes[9].vertices[0])
    path(eight, 0, 18, 13, 8, 12, 17, 23) // shares the side 18-23
    expect(roadLength(eight, 0)).toBe(11)
  })
  it('lets a road end at a rival building but never pass through it', () => {
    const b = bare()
    path(b, 0, 7, 12, 17, 23, 29, 34)
    expect(roadLength(b, 0)).toBe(5)
    b.towns[34] = { seat: 1, city: false }
    expect(roadLength(b, 0)).toBe(5)
    b.towns[23] = { seat: 1, city: false }
    expect(roadLength(b, 0)).toBe(3)
    b.towns[23] = { seat: 0, city: true }
    expect(roadLength(b, 0)).toBe(5)
    // A loop cut at one corner still counts all six of its sides.
    const loop = bare()
    path(loop, 0, ...hexes[9].vertices, hexes[9].vertices[0])
    loop.towns[18] = { seat: 1, city: false }
    expect(roadLength(loop, 0)).toBe(6)
  })
  it.each([
    { lengths: [4, 4, 0], holder: null, next: null, why: 'four is not enough' },
    { lengths: [5, 4, 0], holder: null, next: 0, why: 'first to five' },
    { lengths: [5, 5, 0], holder: 0, next: 0, why: 'the holder keeps a tie' },
    { lengths: [5, 6, 0], holder: 0, next: 1, why: 'strictly longer takes it' },
    { lengths: [3, 6, 5], holder: 0, next: 1, why: 'broken road, one clear leader' },
    { lengths: [3, 6, 6], holder: 0, next: null, why: 'broken road, rivals tie: set aside' },
    { lengths: [5, 5, 5], holder: 0, next: 0, why: 'broken but still level: keeps it' },
    { lengths: [4, 3, 2], holder: 0, next: null, why: 'nobody has five any more' },
    { lengths: [3, 7, 6], holder: null, next: 1, why: 'set aside until someone leads alone' },
  ])('$why', ({ lengths, holder, next }) => expect(longestHolder(lengths, holder)).toBe(next))
  it('moves the card and its points when a rival settlement splits the road', () => {
    const t = table(3)
    path(t.g.board, 0, 7, 12, 17, 23, 29, 34)
    t.town(0, 7)
    path(t.g.board, 1, 18, 24, 30, 36, 41, 46)
    path(t.g.board, 1, 18, 23)
    t.town(1, 46)
    t.g.longest = 0
    t.g.board.roads[edgeBetween(46, 41)] = null // the rival has exactly five
    t.g.active = 1
    t.g.rolled = true
    t.r.phase = 'build'
    t.give(1, { wood: 1, brick: 1, wool: 1, grain: 1 })
    expect(t.g.board.towns[23]).toBeNull()
    t.ok({ type: 'pioneersBuild', piece: 'town', at: 23 }, t.id(1))
    expect(t.g.longest).toBe(1)
    expect(t.score(t.id(0))).toBe(1)
    expect(t.score(t.id(1))).toBe(4)
  })
})

it('moves Largest Army only to a strictly larger army of three or more', () => {
  expect(armyHolder([2, 2], null)).toBeNull()
  expect(armyHolder([3, 2], null)).toBe(0)
  expect(armyHolder([3, 3], 0)).toBe(0)
  expect(armyHolder([3, 4], 0)).toBe(1)
})

describe('production', () => {
  it('pays one per settlement and two per city, and nothing under the robber', () => {
    const b = bare()
    b.towns[18] = { seat: 0, city: false } // touches hexes 4, 5 and 9 (desert)
    b.towns[13] = null
    expect(vertices[18].hexes).toEqual([4, 5, 9])
    expect(production(b, 5, 2)[0].wood).toBe(2)
    b.towns[18]!.city = true
    expect(production(b, 5, 2)[0].wood).toBe(4)
    b.robber = 4
    expect(production(b, 5, 2)[0].wood).toBe(2)
    expect(total(production(b, 6, 2)[0])).toBe(0)
  })
  it('handles a short bank per resource', () => {
    const due = [cards({ wood: 2, ore: 1 }), cards({ wood: 1 })]
    const short = payout(due, cards({ wood: 2, ore: 5 }))
    expect(short.gains).toEqual([cards({ ore: 1 }), noCards()])
    expect(short.short).toEqual(['wood'])
    expect(payout([cards({ wood: 3 }), noCards()], cards({ wood: 2 })).gains[0].wood).toBe(2)
    expect(payout(due, cards({ wood: 3, ore: 1 })).short).toEqual([])
  })
})

describe('the founding round', () => {
  it('snakes through the seats and pays only for the second settlement', () => {
    const p = party(4)
    p.start('pioneers')
    p.next()
    const g = p.state('pioneers')
    const order = []
    while (p.r.phase === 'settle') {
      const seat = g.active
      order.push(seat)
      const before = total(g.seats[seat].cards)
      const vertex = foundingSpots(g.board)[0]
      const rival = g.seats[(seat + 1) % 4].id
      expect(
        p.send({ type: 'pioneersFound', vertex, edge: vertices[vertex].edges[0] }, rival).ignore,
      ).toBe(true)
      const stray = edges.find((e) => e.a !== vertex && e.b !== vertex)!.id
      expect(p.send({ type: 'pioneersFound', vertex, edge: stray }, g.seats[seat].id).error).toBeTruthy()
      p.ok({ type: 'pioneersFound', vertex, edge: vertices[vertex].edges[0] }, g.seats[seat].id)
      const land = vertices[vertex].hexes.filter((h) => g.board.terrain[h] !== 'desert').length
      expect(total(g.seats[seat].cards) - before).toBe(order.length > 4 ? land : 0)
      if (p.r.phase === 'settle')
        expect(
          p.send(
            { type: 'pioneersFound', vertex, edge: vertices[vertex].edges[1] },
            g.seats[g.active].id,
          ).error,
        ).toBeTruthy()
    }
    expect(order).toEqual([0, 1, 2, 3, 3, 2, 1, 0])
    expect(g.active).toBe(0)
    expect(p.r.phase).toBe('roll')
  })
  it('seats four of five humans, fills with bots and never leaves a solo player alone', () => {
    const five = party(5)
    five.start('pioneers')
    five.next()
    expect(five.get('pioneers').seats.every((s) => !s.bot)).toBe(true)
    expect(five.get('pioneers').seats).toHaveLength(4)
    expect(five.get('pioneers', 'p5').mine).toBeUndefined()
    expect(five.send({ type: 'pioneersRoll' }, 'p5').error).toBeTruthy()
    for (const [humans, bots, seats] of [
      [1, 'three', 3],
      [1, 'four', 4],
      [1, 'off', 3],
      [2, 'off', 2],
      [2, 'three', 3],
      [4, 'three', 4],
    ] as const) {
      const p = party(humans)
      p.start('pioneers')
      p.ok({ type: 'pioneersSetup', bots }, 'p1')
      p.next()
      expect(p.get('pioneers').seats).toHaveLength(seats)
      expect(p.get('pioneers').seats.filter((s) => !s.bot)).toHaveLength(humans)
    }
    const guest = party(2)
    guest.start('pioneers')
    expect(guest.send({ type: 'pioneersSetup', target: 8 }, 'p2').error).toBeTruthy()
  })
})

describe('sevens and the robber', () => {
  it('collects every discard at once, then moves the robber, then steals', () => {
    const t = table(3)
    t.give(0, { wood: 8 })
    t.give(1, { brick: 9 })
    t.give(2, { ore: 7 })
    t.town(1, 18)
    t.town(2, 30)
    t.roll(3, 4)
    expect(t.r.phase).toBe('discard')
    expect(t.g.owed).toEqual([4, 4, 0])
    expect(t.get('pioneers')).toMatchObject({ ready: 0, needed: 2 })
    const drop = (seat: number, some: Partial<Cards>) =>
      t.send({ type: 'pioneersDiscard', cards: cards(some) }, t.id(seat))
    expect(drop(1, { brick: 3 }).error).toBeTruthy()
    expect(drop(1, { ore: 4 }).error).toBeTruthy()
    expect(drop(2, { ore: 3 }).ignore).toBe(true)
    const turn = t.r.turn
    drop(1, { brick: 4 })
    expect(t.r.turn).toBe(turn) // Other phones keep a valid turn while they choose.
    expect(t.get('pioneers')).toMatchObject({ ready: 1, needed: 2 })
    expect(drop(1, { brick: 4 }).ignore).toBe(true)
    drop(0, { wood: 4 })
    expect(t.r.phase).toBe('robber')
    const rob = (hex: number, from?: number) => t.send({ type: 'pioneersRobber', hex, from }, t.id(0))
    expect(rob(9).error).toBeTruthy() // must move
    t.town(2, 8) // now hex 4 touches two rivals with cards
    expect(rob(4).error).toBeTruthy() // must choose
    expect(rob(4, 0).error).toBeTruthy() // not yourself
    rob(4, 1)
    expect(t.g.seats[1].cards.brick).toBe(4)
    expect(t.g.seats[0].cards).toEqual(cards({ wood: 4, brick: 1 }))
    expect(t.r.phase).toBe('build')
  })
  it('skips discards at exactly seven cards and skips the steal when nobody can be robbed', () => {
    const t = table(3)
    t.give(0, { wood: 7 })
    t.town(0, 18)
    t.town(1, 30) // touches the robber's target but holds no cards
    t.roll(1, 6)
    expect(t.r.phase).toBe('robber')
    t.ok({ type: 'pioneersRobber', hex: 10 }, t.id(0))
    expect(vertices[30].hexes).toContain(10)
    expect(t.g.seats[0].cards.wood).toBe(7)
    expect(t.g.log.at(-1)).toMatchObject({ kind: 'robber', from: null })
  })
  it('tells only the two players involved which card was stolen', () => {
    const t = table(3)
    t.give(1, { ore: 1 })
    t.town(1, 18)
    t.roll(1, 6)
    t.ok({ type: 'pioneersRobber', hex: 4 }, t.id(0)) // one victim, so no choice needed
    expect(t.get('pioneers', t.id(0)).mine!.swipe).toMatchObject({
      resource: 'ore',
      gained: true,
      seat: 1,
    })
    expect(t.get('pioneers', t.id(1)).mine!.swipe).toMatchObject({
      resource: 'ore',
      gained: false,
      seat: 0,
    })
    for (const id of [t.id(2), undefined]) {
      const g = t.get('pioneers', id)
      expect(g.mine?.swipe).toBeUndefined()
      expect(JSON.stringify(g.log.at(-1))).not.toContain('ore') // the robber entry
    }
  })
})

describe('development cards', () => {
  it('blocks a card bought this turn and a second card in one turn', () => {
    const t = table(3)
    t.roll(1, 1)
    t.give(0, { wool: 2, grain: 2, ore: 2 })
    t.g.deck.push('knight')
    t.ok({ type: 'pioneersDev' }, t.id(0))
    expect(t.send({ type: 'pioneersKnight', hex: 0 }, t.id(0)).error).toBeTruthy()
    t.dev(0, 'knight') // an older copy is playable
    t.ok({ type: 'pioneersKnight', hex: 0 }, t.id(0))
    expect(t.g.seats[0]).toMatchObject({ knights: 1 })
    expect(t.g.seats[0].dev.knight).toBe(1)
    t.dev(0, 'monopoly')
    expect(t.send({ type: 'pioneersMonopoly', resource: 'wood' }, t.id(0)).error).toBeTruthy()
    t.ok({ type: 'pioneersEnd' }, t.id(0))
    for (const seat of [1, 2]) {
      t.roll(1, 1)
      t.ok({ type: 'pioneersEnd' }, t.id(seat))
    }
    t.ok({ type: 'pioneersKnight', hex: 1 }, t.id(0)) // before the roll
    expect(t.r.phase).toBe('roll')
    expect(t.g.seats[0].knights).toBe(2)
  })
  it('rejects an illegal knight without using the card', () => {
    const t = table(3)
    t.dev(0, 'knight')
    expect(t.send({ type: 'pioneersKnight', hex: 9 }, t.id(0)).error).toBeTruthy()
    expect(t.g.seats[0].dev.knight).toBe(1)
    expect(t.g.played).toBe(false)
  })
  it('builds two free roads, one when only one fits, and none when boxed in', () => {
    const b = bare()
    b.towns[0] = { seat: 0, city: false }
    const first = edgeBetween(0, 4)
    expect(freeRoads(b, 0, [first]).ok).toBe(false) // a second road is still possible
    expect(freeRoads(b, 0, [first, edgeBetween(4, 8)]).ok).toBe(true) // may start from the first
    expect(freeRoads(b, 0, [edgeBetween(4, 8), first]).ok).toBe(false) // but order matters
    expect(freeRoads(b, 0, [first, first]).ok).toBe(false)
    b.towns[4] = null
    path(b, 1, 3, 0)
    b.towns[8] = { seat: 1, city: false }
    path(b, 1, 4, 1)
    path(b, 1, 4, 8)
    expect(freeRoads(b, 0, [first])).toEqual({ ok: true, more: [] }) // nowhere for a second
    path(b, 1, 0, 4)
    expect(roadSpots(b, 0)).toEqual([])
    const t = table(3)
    t.dev(0, 'roads')
    expect(t.send({ type: 'pioneersRoads', edges: [0] }, t.id(0)).error).toBeTruthy()
    expect(t.g.seats[0].dev.roads).toBe(1)
  })
  it('allows one free road when only one is left in the supply', () => {
    const b = bare()
    path(b, 0, 0, 4, 8, 12, 7, 3, 0)
    path(b, 0, 8, 13, 18, 23, 17, 12)
    path(b, 0, 18, 24, 30, 35)
    expect(freeRoads(b, 0, [edgeBetween(35, 40)])).toEqual({ ok: true, more: [] })
  })
  it('takes what a nearly empty bank can give for Year of Plenty', () => {
    const t = table(3)
    t.dev(0, 'plenty', 3)
    t.g.bank = cards({ ore: 1 })
    const take = (...k: (keyof Cards)[]) => t.send({ type: 'pioneersPlenty', take: k }, t.id(0))
    expect(take('ore', 'ore').error).toBeTruthy()
    expect(take('wood').error).toBeTruthy()
    expect(take('ore').error).toBeUndefined()
    expect(t.g.seats[0].cards.ore).toBe(1)
    t.g.played = false
    expect(take('ore').error).toBeTruthy()
    t.g.bank = cards({ ore: 5, wood: 5 })
    expect(take('ore').error).toBeTruthy() // must take two when two exist
    expect(take('ore', 'ore').error).toBeUndefined()
  })
  it('collects a monopoly from every rival and reports only public counts', () => {
    const t = table(4)
    t.give(0, { wool: 1 })
    t.give(1, { wool: 3, ore: 1 })
    t.give(3, { wool: 2 })
    t.dev(0, 'monopoly')
    t.ok({ type: 'pioneersMonopoly', resource: 'wool' }, t.id(0))
    expect(t.g.seats.map((s) => s.cards.wool)).toEqual([6, 0, 0, 0])
    expect(t.g.log.at(-1)).toMatchObject({ taken: [0, 3, 0, 2] })
  })
  it('has 25 cards and stops selling at the last one', () => {
    expect(Object.values(devDeck).reduce((a, b) => a + b)).toBe(25)
    const t = table(3)
    expect(t.g.deck).toHaveLength(25)
    t.roll(1, 1)
    t.g.deck = []
    t.give(0, everyone)
    expect(t.send({ type: 'pioneersDev' }, t.id(0)).error).toBeTruthy()
    expect(total(t.g.seats[0].cards)).toBe(15)
  })
})

describe('trading', () => {
  it('uses the best port rate for each resource, even on the turn it is built', () => {
    const b = bare()
    expect(rates(b, 0)).toEqual(cards({ wood: 4, brick: 4, wool: 4, grain: 4, ore: 4 }))
    b.towns[ports[0].a] = { seat: 0, city: false }
    expect(rates(b, 0)).toEqual(cards({ wood: 3, brick: 3, wool: 3, grain: 3, ore: 3 }))
    b.towns[ports[2].b] = { seat: 0, city: true }
    expect(rates(b, 0)).toEqual(cards({ wood: 3, brick: 3, wool: 3, grain: 3, ore: 2 }))
    b.towns[ports[1].a] = { seat: 1, city: false }
    expect(rates(b, 0).grain).toBe(3) // a rival's port is no help
    const t = table(3)
    t.roll(1, 1)
    t.give(0, { ore: 5 })
    t.ok({ type: 'pioneersBank', give: 'ore', want: 'wood' }, t.id(0))
    expect(t.g.seats[0].cards).toEqual(cards({ ore: 1, wood: 1 }))
    t.give(0, { ore: 1 })
    t.town(0, ports[2].a)
    t.ok({ type: 'pioneersBank', give: 'ore', want: 'wood' }, t.id(0))
    expect(t.g.seats[0].cards).toEqual(cards({ wood: 2 }))
    expect(t.send({ type: 'pioneersBank', give: 'wood', want: 'wood' }, t.id(0)).error).toBeTruthy()
  })
  it('handles offers, counters, a change of heart and cards that vanished', () => {
    const t = table(3)
    t.roll(1, 1)
    t.give(0, { wood: 2 })
    t.give(1, { ore: 1 })
    t.give(2, { grain: 2 })
    const offer = (give: Partial<Cards>, want: Partial<Cards>, to?: number) =>
      t.send({ type: 'pioneersOffer', give: cards(give), want: cards(want), to }, t.id(0))
    expect(offer({ wood: 1 }, {}).error).toBeTruthy() // no gifts
    expect(offer({ wood: 1 }, { wood: 1, ore: 1 }).error).toBeTruthy() // not the same resource
    expect(offer({ wood: 3 }, { ore: 1 }).error).toBeTruthy()
    expect(offer({ wood: 1 }, { ore: 1 }, 0).error).toBeTruthy()
    expect(offer({ wood: 1 }, { ore: 1 }).error).toBeUndefined()
    expect(t.r.phase).toBe('trade')
    const turn = t.r.turn
    const reply = (seat: number, answer: 'yes' | 'no') =>
      t.send({ type: 'pioneersReply', answer }, t.id(seat))
    expect(reply(2, 'yes').error).toBeTruthy() // has no ore
    reply(1, 'yes')
    t.ok(
      { type: 'pioneersReply', answer: 'counter', give: cards({ wood: 2 }), want: cards({ grain: 1 }) },
      t.id(2),
    )
    expect(t.r.turn).toBe(turn)
    expect(t.send({ type: 'pioneersBuild', piece: 'road', at: 0 }, t.id(0)).ignore).toBe(true)
    reply(1, 'no')
    expect(t.send({ type: 'pioneersDeal', seat: 1 }, t.id(0)).error).toBeTruthy()
    t.ok({ type: 'pioneersDeal', seat: 2 }, t.id(0))
    expect(t.g.seats[0].cards).toEqual(cards({ grain: 1 }))
    expect(t.g.seats[2].cards).toEqual(cards({ grain: 1, wood: 2 }))
    expect(t.r.phase).toBe('build')
    expect(t.g.offer).toBeUndefined()
    offer({ grain: 1 }, { ore: 1 }, 1)
    expect(reply(2, 'yes').ignore).toBe(true) // offered to someone else
    reply(1, 'yes')
    t.g.seats[1].cards.ore = 0
    expect(t.send({ type: 'pioneersDeal', seat: 1 }, t.id(0)).error).toBeTruthy()
    t.ok({ type: 'pioneersCancel' }, t.id(0))
    expect(t.r.phase).toBe('build')
  })
  it('gives the build clock back after an offer in Classic Timed', () => {
    const t = table(3, { pace: 'timed' })
    t.roll(1, 1)
    t.give(0, { wood: 1 })
    const start = t.r.phaseStartedAt
    expect(t.r.phaseEndsAt).toBe(start + 120000)
    const trade = { type: 'pioneersOffer', give: cards({ wood: 1 }), want: cards({ ore: 1 }) } as const
    t.ok(trade, t.id(0), start + 30000)
    expect(t.r.phaseEndsAt).toBe(start + 60000)
    t.ok({ type: 'pioneersCancel' }, t.id(0), start + 50000)
    expect(t.r.phaseEndsAt).toBe(start + 140000)
  })
})

describe('winning', () => {
  it('counts a victory card on the turn it is bought and reveals it only at the end', () => {
    const t = table(3, { target: 8 })
    for (const v of [0, 2, 17]) t.town(0, v, true)
    t.town(0, 20)
    t.roll(1, 1)
    t.give(0, { wool: 1, grain: 1, ore: 1 })
    t.g.deck.push('victory')
    expect(t.g.winner).toBeUndefined()
    t.ok({ type: 'pioneersDev' }, t.id(0))
    expect(t.r.phase).toBe('awards')
    expect(t.g.winner).toBe(0)
    expect(t.score(t.id(0))).toBe(8)
    expect(t.r.podium[0]).toBe(t.id(0))
    expect(t.get('pioneers').seats[0]).toMatchObject({ points: 8, victory: 1 })
    expect(t.r.round).toBe(t.r.rounds)
  })
  it('keeps hidden points out of every public score', () => {
    const t = table(3)
    t.dev(0, 'victory', 2)
    t.town(0, 0)
    t.roll(1, 1)
    t.give(0, { wood: 1, brick: 1 })
    t.ok({ type: 'pioneersBuild', piece: 'road', at: edgeBetween(0, 4) }, t.id(0))
    expect(t.score(t.id(0))).toBe(1)
    expect(t.get('pioneers', t.id(0)).mine!.points).toBe(3)
    expect(t.get('pioneers', t.id(1)).seats[0]).toMatchObject({ points: 1, dev: 2, victory: undefined })
  })
  it('waits for your own turn to win and puts the winner first on the podium', () => {
    const t = table(3, { target: 8 })
    t.g.active = 1
    for (const v of [0, 2, 17, 20]) t.town(0, v, true)
    for (const v of [39, 41, 45]) t.town(1, v, true)
    t.town(1, 49)
    path(t.g.board, 1, 41, 46)
    t.roll(1, 1)
    expect(finalPoints(t.g, 0)).toBe(8) // reached on someone else's turn
    expect(t.r.phase).toBe('build')
    t.g.board.towns[20]!.city = false
    t.dev(0, 'victory', 3) // ten points now, still unclaimed
    path(t.g.board, 1, 47, 51)
    t.give(1, { wood: 1, brick: 1, wool: 1, grain: 1 })
    t.ok({ type: 'pioneersBuild', piece: 'town', at: 47 }, t.id(1))
    expect(t.r.phase).toBe('awards')
    expect(t.r.podium.slice(0, 2)).toEqual([t.id(1), t.id(0)])
    const late = table(3, { target: 8 })
    late.g.active = 2
    for (const v of [0, 2, 17, 20]) late.town(0, v, true)
    late.roll(1, 1)
    late.ok({ type: 'pioneersEnd' }, late.id(2))
    expect(late.r.phase).toBe('awards') // claimed before the roll
  })
  it('calls an abandoned game without a winner and still shares out the podium', () => {
    const t = table(2)
    t.town(1, 0)
    for (let i = 0; i < 80 && t.r.phase !== 'awards'; i++) t.next()
    expect(t.r.phase).toBe('awards')
    expect(t.get('pioneers')).toMatchObject({ calledEarly: true, winner: undefined })
  })
})

describe('privacy', () => {
  it('sends hands, development cards and deck order to nobody else', () => {
    const t = table(4)
    t.give(0, { wood: 1, brick: 2, wool: 3, grain: 1, ore: 0 })
    t.dev(0, 'monopoly')
    t.dev(0, 'victory')
    const watcher = t.join(true)
    for (const id of [undefined, watcher, ...[1, 2, 3].map(t.id)]) {
      const g = t.get('pioneers', id)
      expect(g.seats[0]).toEqual({
        id: t.id(0),
        name: expect.any(String),
        avatar: 0,
        bot: false,
        away: false,
        hand: 7,
        dev: 2,
        knights: 0,
        road: 0,
        points: 0,
        victory: undefined,
      })
      expect(Object.keys(g)).not.toContain('bank')
      expect(Array.isArray(g.deck)).toBe(false)
      expect(g.stock.wood).toBe(5) // a pile, not a card count
      if (id === undefined || id === watcher) expect(g.mine).toBeUndefined()
      else expect(g.mine!.seat).not.toBe(0)
    }
    expect(t.get('pioneers', t.id(0)).mine!.cards.wool).toBe(3)
  })
})

describe('bots, absences and pauses', () => {
  it('plays bots one beat at a time through the room alarm', () => {
    const p = party(1)
    p.start('pioneers')
    p.next()
    const g = p.state('pioneers')
    for (let i = 0; i < 4000 && p.r.phase !== 'awards'; i++) {
      const me = g.seats.findIndex((s) => s.id === 'p1')
      if (g.active === me || g.owed[me]) {
        expect(g.owed[me] || g.botAt === undefined).toBeTruthy()
        break
      }
      const at = deadline(p.r)
      expect(Number.isFinite(at)).toBe(true)
      expect(expire(p.r, at - 1)).toBe(false)
      expect(expire(p.r, at)).toBe(true)
      expect(deadline(p.r)).toBeGreaterThan(at)
    }
  })
  it('freezes bots with the TV and resumes the same beat', () => {
    const p = party(1)
    p.start('pioneers')
    p.next()
    const g = p.state('pioneers')
    if (g.botAt === undefined) p.next()
    const due = g.botAt!
    connection(p.r, tv, false, 2000)
    expect(deadline(p.r)).toBe(Infinity)
    connection(p.r, tv, true, 62000)
    expect(g.botAt).toBe(due + 60000)
  })
  it('keeps a pending bot beat when the room wakes from storage in Chill mode', () => {
    const p = party(1)
    p.start('pioneers')
    p.next()
    if (p.state('pioneers').botAt === undefined) p.next()
    const due = p.state('pioneers').botAt
    const saved = structuredClone(p.r)
    restoreRoom(saved, 5000)
    expect(deadline(saved)).toBe(due)
  })
  it('keeps development cards readable but unplayable off-turn', () => {
    const t = table(3)
    t.dev(1, 'knight')
    expect(devBlocked(t.get('pioneers', t.id(1)), 'knight')).toBe('Play on your turn')
    t.roll(2, 2)
    t.next()
    expect(devBlocked(t.get('pioneers', t.id(1)), 'knight')).toBeUndefined()
  })
  it('gives a disconnected Chill seat 45 seconds before playing without spending its cards', () => {
    const t = table(3)
    t.give(0, everyone)
    t.dev(0, 'knight')
    t.connect(t.id(0), false)
    expect(t.g.botAt).toBeUndefined()
    expect(t.get('pioneers').seats[0].away).toBe(true)
    t.grace()
    expect(t.g.botAt).toBe(46_000)
    vi.spyOn(Math, 'random').mockReturnValue(0.1) // a pair of ones
    t.tick()
    expect(t.r.phase).toBe('build')
    t.tick()
    expect(t.g.active).toBe(1)
    expect(total(t.g.seats[0].cards)).toBe(15)
    expect(t.g.seats[0].dev.knight).toBe(1)
    t.connect(t.id(0), true)
    expect(t.g.botAt).toBeUndefined()
    expect(t.get('pioneers', t.id(0)).mine?.coveredAt).toBeGreaterThanOrEqual(46_000)
    expect(t.get('pioneers', t.id(1)).mine?.coveredAt).toBeUndefined()
  })
  it('keeps the turn on a short absence and allows immediate host intervention', () => {
    const t = table(3)
    t.roll(2, 2)
    t.connect(t.id(0), false)
    t.grace()
    connection(t.r, phone(t.id(0)), true, 45_999)
    expect(t.g.botAt).toBeUndefined()
    expect(t.r.phase).toBe('build')
    expect(t.get('pioneers', t.id(0)).mine?.coveredAt).toBeUndefined()
    connection(t.r, phone(t.id(0)), false, 46_000)
    t.ok({ type: 'next' }, undefined, 46_001)
    expect(t.g.active).toBe(1)
    expect(t.get('pioneers', t.id(0)).mine?.coveredAt).toBe(46_001)
  })
  it('protects a pending discard until the end of Chill grace', () => {
    const t = table(3)
    t.give(1, everyone)
    t.roll(3, 4)
    t.connect(t.id(1), false)
    t.grace()
    expect(t.g.botAt).toBe(46_000)
    expect(t.g.owed[1]).toBe(7)
    t.tick()
    expect(t.r.phase).toBe('robber')
    expect(t.g.seats[1].coveredAt).toBe(46_000)
  })
  it('preserves normal timed grace', () => {
    const t = table(3, { pace: 'timed' })
    t.roll(2, 2)
    t.connect(t.id(0), false)
    t.grace()
    expect(t.g.botAt).toBe(7800)
    t.tick()
    expect(t.g.active).toBe(1)
  })
  it('waits for the family when every player is away', () => {
    const p = party(1)
    p.start('pioneers')
    p.next()
    connection(p.r, phone('p1'), false, 1000)
    while (Object.keys(p.r.grace).length) expire(p.r, deadline(p.r))
    expect(p.state('pioneers').botAt).toBeUndefined()
    expect(deadline(p.r)).toBe(p.r.handoffAt) // nothing left but the host handoff
    p.connect('p1', true)
    expect(p.r.phase).toBe('settle')
  })
  it('drops a double tap on a stale turn so it cannot buy twice', () => {
    const t = table(3)
    t.roll(1, 1)
    t.give(0, everyone)
    const turn = t.r.turn
    t.ok({ type: 'pioneersDev' }, t.id(0))
    expect(t.r.turn).toBe(turn + 1) // room.ts refuses the second packet via validTurn
    expect(t.r.phase).toBe('build')
  })
})

it('bounds every command on the wire', () => {
  const ok = (c: object) => parseMessage(JSON.stringify({ turn: 1, ...c }))
  const some = cards({ wood: 1 })
  expect(ok({ type: 'pioneersFound', vertex: 53, edge: 71 })).toBeTruthy()
  expect(ok({ type: 'pioneersRoads', edges: [1, 2] })).toBeTruthy()
  for (const bad of [
    { type: 'pioneersSetup', target: 12 },
    { type: 'pioneersFound', vertex: 54, edge: 0 },
    { type: 'pioneersFound', vertex: 0, edge: 72 },
    { type: 'pioneersRobber', hex: 19 },
    { type: 'pioneersRobber', hex: 1, from: 4 },
    { type: 'pioneersRoads', edges: [] },
    { type: 'pioneersRoads', edges: [1, 2, 3] },
    { type: 'pioneersPlenty', take: ['gold'] },
    { type: 'pioneersDiscard', cards: { ...some, wood: -1 } },
    { type: 'pioneersDiscard', cards: { wood: 1 } },
    { type: 'pioneersOffer', give: some, want: { ...some, ore: 1.5 } },
    { type: 'pioneersReply', answer: 'maybe' },
  ])
    expect(ok(bad)).toBeNull()
})

it('snaps only to legal corners within 92 units and always favors the closer one', () => {
  const pick = { kind: 'vertex' as const, ids: [3, 0], onPick: () => {} }
  const { x, y } = vertices[0]
  expect(nearest(pick, x - 42, y + 24)).toBe(0)
  expect(nearest(pick, x - 46, y + 27)).toBe(3)
  expect(nearest(pick, x, y - 92)).toBe(0)
  expect(nearest(pick, x, y - 92.1)).toBeUndefined()
  expect(nearest(pick, vertices[4].x, vertices[4].y)).toBeUndefined()
})
it('bots accept a useful swap, decline a useless one and avoid helping a near winner', () => {
  const { g, town, give } = table(2)
  town(1, 18)
  give(1, { grain: 2, ore: 2, wool: 2 })
  const s = sight(g, 1)
  const offer = { give: cards({ ore: 1 }), want: cards({ wool: 1 }), to: null, replies: [null, null] }
  expect(considers(s, 0, offer)).toBe(true)
  expect(considers(s, 0, { ...offer, give: cards({ grain: 1 }) })).toBe(false)
  s.points[0] = s.target - 2
  expect(considers(s, 0, offer)).toBe(false)
})

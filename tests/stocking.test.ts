import { describe, expect, it } from 'vitest'
import { soundtrack } from '../src/client/audio/bgm'
import {
  gifts,
  giftPot,
  loneBonus,
  traps,
  type Decision,
  type StockingCard,
} from '../src/shared/games/stocking'
import { deal } from '../src/worker/games/stocking'
import { connection, expire } from '../src/worker/engine'
import { party, phone } from './party'

function raid(count: number, ...cards: StockingCard[]) {
  const p = party(count)
  p.start('stocking')
  const g = p.state('stocking')
  // Keep the random opening gift and control the following pulls.
  g.deck.splice(1, cards.length, ...cards)
  const choose = (id: string, choice: Decision) =>
    p.ok({ type: 'decision', choice }, id, p.r.phaseStartedAt + 700)
  const all = (choice: Decision) => {
    for (const id of p.ids) if (g.runners[id].banked === undefined) choose(id, choice)
  }
  return { ...p, g, choose, all }
}

describe('Greedy Stocking', () => {
  it('deals a fresh 18-card deck, one ribbon, three of each trap and escalating gifts', () => {
    let previous = 0
    for (let round = 1; round <= 5; round++) {
      const deck = deal(round)
      expect(deck.length).toBe(18)
      expect(Object.keys(gifts)).toContain(deck[0])
      for (const gift of Object.keys(gifts)) expect(deck).toContain(gift)
      expect(deck.filter((c) => c === 'ribbon')).toHaveLength(1)
      for (const t of traps) expect(deck.filter((c) => c === t)).toHaveLength(3)
      const amount = deck.reduce(
        (total, c) => total + (c in gifts ? gifts[c as keyof typeof gifts].value : 0),
        0,
      )
      expect(amount).toBeGreaterThan(previous)
      previous = amount
    }
  })
  it('keeps private picks hidden, enforces the guard, fast-forwards, and splits stash and floor loot without fractional points', () => {
    const p = raid(4, 'train', 'star', 'ribbon')
    expect(p.r.phase).toBe('pull')
    expect(p.r.phaseEndsAt! - p.r.phaseStartedAt).toBe(2500)
    const opening = gifts[p.g.card as keyof typeof gifts].value * 2
    const stash = Math.floor(opening / 4)
    expect(p.g.floor).toBe(opening % 4)
    expect(p.g.runners.p1.roundStash).toBe(stash)
    expect(p.get('stocking')).not.toHaveProperty('deck')
    expect(p.send({ type: 'decision', choice: 'bank' }, 'p1').error).toBeTruthy()
    p.tick()
    expect(p.r.phaseEndsAt! - p.r.phaseStartedAt).toBe(9000)
    expect(p.ok({ type: 'decision', choice: 'bank' }, 'p1', p.r.phaseStartedAt + 699).ignore).toBe(true)
    expect(p.get('stocking').ready).toBe(0)
    p.choose('p1', 'bank')
    expect(p.choose('p1', 'stay').ignore).toBe(true)
    expect(p.get('stocking', 'p1').mine).toBe('bank')
    expect(p.get('stocking', 'p2').mine).toBeUndefined()
    expect(p.get('stocking').exits).toEqual([])
    expect(p.score('p1')).toBe(0)
    p.choose('p2', 'bank')
    p.choose('p3', 'stay')
    expect(p.r.phase).toBe('decision')
    p.choose('p4', 'stay')
    expect(p.r.phase).toBe('pull')
    expect(p.g.card).toBe('train')
    const split = Math.floor((opening % 4) / 2)
    expect(p.score('p1')).toBe(stash + split)
    expect(p.score('p2')).toBe(stash + split)
    expect(p.g.floor).toBe((opening % 4) % 2)
    expect(p.g.runners.p3.roundStash).toBe(stash + 25)
    p.tick()
    expect(p.send({ type: 'decision', choice: 'bank' }, 'p1').error).toBeTruthy()
    expect(p.ok({ type: 'cheer', emoji: '😱' }, 'p1').burst?.type).toBe('cheer')
    const floor = p.g.floor
    p.choose('p3', 'bank')
    p.choose('p4', 'stay')
    expect(p.g.exits).toEqual(['p3'])
    expect(p.g.floor).toBe(0)
    expect(p.g.loot).toBe(floor)
    expect(p.score('p3')).toBe(stash + 25 + floor + loneBonus(stash + 25, 4))
    expect(p.g.runners.p4.roundStash).toBe(stash + 25 + 150)
    p.tick()
    p.choose('p4', 'stay')
    expect(p.g.runners.p4.roundStash).toBe((stash + 25 + 150) * 2)
    expect(p.score('p4')).toBe(0)
    expect(p.score('p3')).toBe(stash + 25 + floor + loneBonus(stash + 25, 4))
    p.tick()
    p.choose('p4', 'bank')
    expect(p.r.phase).toBe('wrap')
    expect(p.r.phaseEndsAt! - p.r.phaseStartedAt).toBe(4000)
    expect(p.score('p4')).toBe((stash + 25 + 150) * 2 + loneBonus((stash + 25 + 150) * 2, 4))
  })
  it.each(traps)(
    'warns for different traps, then the second %s busts all and only greedy players',
    (t) => {
      const other = traps.find((x) => x !== t)!
      const p = raid(3, t, other, 'star', t)
      expect(soundtrack(p.snapshot())).toBe('/audio/action.mp3')
      p.tick()
      p.choose('p1', 'bank')
      p.choose('p2', 'stay')
      p.choose('p3', 'stay')
      expect(p.g.warnings).toEqual([t])
      expect(p.g.bust).toBeUndefined()
      const banked = p.score('p1')
      expect(banked).toBeGreaterThanOrEqual(20)
      p.tick()
      p.all('stay')
      expect(p.g.warnings).toEqual([t, other])
      expect(soundtrack(p.snapshot())).toBe('/audio/sneaky.mp3')
      expect(p.g.bust).toBeUndefined()
      p.tick()
      p.all('stay')
      const loss = p.g.runners.p2.roundStash
      expect(loss).toBeGreaterThan(37)
      p.tick()
      p.all('stay')
      expect(p.g.bust).toBe(t)
      expect(p.g.runners.p2).toEqual({ lost: loss, roundStash: 0 })
      expect(p.g.runners.p3).toEqual({ lost: loss, roundStash: 0 })
      expect(p.g.runners.p1).toMatchObject({ banked, roundStash: 0 })
      expect(p.g.stats.p2.loss).toBe(loss)
      expect(p.score('p1')).toBe(banked)
      expect(p.score('p3')).toBe(0)
      p.tick()
      expect(p.r.phase).toBe('wrap')
      p.tick()
      expect(p.r.round).toBe(2)
      expect(p.get('stocking').warnings).toEqual([])
      expect(p.score('p1')).toBe(banked)
      expect(p.get('stocking').runners.p1.banked).toBeUndefined()
    },
  )
  it('holds a choosing seat through grace, auto-banks a dropout and includes new arrivals next round', () => {
    const p = raid(2, 'coal', 'coal')
    const late = p.join()
    expect(p.g.runners[late]).toBeUndefined()
    p.tick()
    p.connect('p2', false)
    p.choose('p1', 'bank')
    expect(p.r.phase).toBe('decision')
    const saved = p.g.runners.p2.roundStash
    p.grace()
    expect(p.r.phase).toBe('wrap')
    expect(p.g.runners.p2).toEqual({ banked: saved, roundStash: 0, automatic: true })
    expect(p.score('p2')).toBe(saved)
    p.connect('p2', true)
    p.tick()
    expect(p.get('stocking').runners[late]).toBeDefined()
  })
  it('ends at five and gives human awards from cumulative stats, including a single largest loss', () => {
    const p = raid(4)
    for (let round = 1; round <= 5; round++) {
      const g = p.state('stocking')
      expect(p.r.round).toBe(round)
      g.deck.splice(1, 4, 'candy', 'coal', 'coal')
      p.tick()
      for (const id of p.ids) p.choose(id, 'stay')
      p.tick()
      p.choose('p1', 'bank')
      for (const id of p.ids.slice(1)) p.choose(id, 'stay')
      p.tick()
      for (const id of p.ids.slice(1)) p.choose(id, 'stay')
      p.tick()
      expect(p.r.phase).toBe('wrap')
      p.tick()
    }
    expect(p.r.phase).toBe('awards')
    expect(p.r.awards.map((x) => x.title)).toEqual([
      'Biggest Gambler',
      'Captain Safe',
      'Greediest Bust',
      ...(p.g.stats.p1.loot ? ['Floor Sweeper'] : []),
      'Learned Nothing',
    ])
    expect(p.r.awards[1].id).toBe('p1')
    expect(p.r.awards.at(-1)!.id).not.toBe('p1')
    expect(p.r.awards.every((x) => p.ids.includes(x.id))).toBe(true)
    expect(p.score('p1')).toBeGreaterThanOrEqual(120)
    expect(p.score('p2')).toBe(0)
  })
})

describe('Stocking table stakes and attendance', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    'scales the pot at deal time for %i active seats',
    (count) => {
      const p = raid(count, 'star')
      const total = gifts[p.g.card as keyof typeof gifts].value * Math.max(1, Math.ceil(count / 2))
      expect(p.g.share * count + p.g.floor).toBe(total)
      expect(giftPot(75, count)).toBe(75 * Math.ceil(count / 2))
      p.tick()
      p.all('bank')
      if (count === 1) expect(p.score('p1')).toBe(total)
      expect(loneBonus(200, count)).toBe(count === 1 ? 0 : 50)
      expect(loneBonus(12, count)).toBe(count === 1 ? 0 : 10)
    },
  )
  it('sits out a runner after two missed picks, until they opt back in', () => {
    const p = raid(3, 'train', 'star')
    for (let i = 0; i < 2; i++) {
      p.tick()
      p.choose('p1', 'stay')
      p.choose('p2', 'stay')
      p.tick()
      expect(p.get('stocking', 'p3').idle).toBe(i === 1)
    }
    expect(p.g.runners.p3.automatic).toBe(true)
    expect(p.g.runners.p3.banked).toBe(p.score('p3'))
    p.tick()
    p.choose('p1', 'bank')
    p.choose('p2', 'bank')
    expect(p.r.phase).toBe('wrap')
    p.tick()
    expect(p.get('stocking').activeCount).toBe(2)
    expect(p.get('stocking').runners.p3).toBeUndefined()
    p.ok({ type: 'stockingReady' }, 'p3')
    p.tick()
    p.choose('p1', 'bank')
    p.choose('p2', 'bank')
    p.tick()
    expect(p.get('stocking').activeCount).toBe(3)
    expect(p.get('stocking').runners.p3).toBeDefined()
  })
  it('banks a missing runner before dealing if the lease and the choice end together', () => {
    const p = raid(2, 'train')
    p.tick()
    const stash = p.g.runners.p2.roundStash
    p.choose('p1', 'stay')
    const end = p.r.phaseEndsAt!
    connection(p.r, phone('p2'), false, end - 6000)
    expect(expire(p.r, end)).toBe(true)
    expect(p.g.runners.p2).toMatchObject({ automatic: true, banked: stash })
    expect(p.g.runners.p1.roundStash).toBe(stash + gifts.train.value)
    expect(p.r.phase).toBe('pull')
  })
  it('does not risk another pull when the last silent player drops just before the deadline', () => {
    const p = raid(2, 'train')
    p.tick()
    const saved = p.g.runners.p2.roundStash
    p.choose('p1', 'bank')
    const end = p.r.phaseEndsAt!
    connection(p.r, phone('p2'), false, end - 500)
    expect(expire(p.r, end)).toBe(true)
    expect(p.r.phase).toBe('wrap')
    expect(p.g.pull).toBe(1)
    expect(p.g.runners.p2).toMatchObject({ automatic: true, banked: saved })
  })
  it('does not start another pull for only silent or dropped runners', () => {
    const p = raid(2, 'train')
    p.tick()
    p.choose('p1', 'bank')
    p.tick()
    expect(p.r.phase).toBe('wrap')
    expect(p.g.pull).toBe(1)
    expect(p.g.runners.p2.automatic).toBe(true)
    p.tick()
    p.tick()
    p.connect('p1', false)
    p.connect('p2', false)
    p.grace()
    expect(p.r.phase).toBe('wrap')
    expect(p.get('stocking').needed).toBe(0)
    expect(p.get('stocking').runners.p1.automatic).toBe(true)
  })
})

import { describe, expect, it } from 'vitest'
import { arrangeGallery, launch, modifiers, position, targets } from '../src/shared/games/doodle'
import { validTurn } from '../src/worker/engine'
import { party } from './party'

describe('Doodle Toss', () => {
  it('accepts secret seat artwork, fast forwards on dropout and drops in during a wave', () => {
    const { r, start, connect, ok, join, get, next, tick, grace } = party(2)
    start('doodle')
    expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(20000)
    const initial = ok({ type: 'drawing', png: 'art' }, 'p1').art!
    expect(get('doodle', 'p2').mine).toBeUndefined()
    expect(get('doodle', 'p1').mine).toBe(initial.id)
    const turn = r.turn
    connect('p2', false)
    expect(r.phase).toBe('sketch')
    connect('p2', true)
    expect(r.grace).toEqual({})
    connect('p2', false)
    grace()
    expect(validTurn(r, { type: 'drawing', png: 'art' }, turn)).toBe(true)
    expect(validTurn(r, { type: 'drawing', png: 'art' }, turn - 1)).toBe(false)
    expect(validTurn(r, { type: 'next' }, turn)).toBe(false)
    expect(r.phase).toBe('wave')
    const guest = join()
    const updated = ok({ type: 'drawing', png: 'other' }, guest).art!
    expect(get('doodle', guest).mine).toBe(updated.id)
    for (let wave = 1; wave <= 3; wave++) {
      expect(r.round).toBe(wave)
      expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(40000)
      for (let i = 0; i < 3; i++)
        ok({ type: 'throw', aim: -1, power: 1, tap: false }, guest, r.phaseStartedAt + i * 500)
      expect(get('doodle').hits).toBeGreaterThan(0)
      tick()
      if (wave < 3) {
        expect(r.phase).toBe('interlude')
        expect(r.phaseEndsAt! - r.phaseStartedAt).toBe(6000)
        next()
      }
    }
    expect(r.phase).toBe('awards')
    expect(get('doodle').gallery[0].art).toBe(updated.id)
    expect(r.awards.length).toBe(3)
  })
  it.each(modifiers)('shares the collision point and assists after two misses with %s', (modifier) => {
    for (const wave of [1, 2, 3]) {
      const data = {
        wave,
        modifier,
        start: 0,
        now: 2000,
        id: 'p1',
        random: 0.24,
        power: 1,
        aim: -1,
        misses: 2,
        tap: false,
      }
      const path = launch(data)
      expect(path.hit).toBe(true)
      expect(position(path, 0)).toEqual(path.from)
      expect(position(path, 1).x).toBeCloseTo(path.to.x)
      expect(position(path, 1).y).toBeCloseTo(path.to.y)
      expect(
        targets(wave, data.now + path.duration).some(
          (t) => Math.hypot(t.x - path.to.x, t.y - path.to.y) < t.r,
        ),
      ).toBe(true)
    }
  })
})

it('spaces taps by 700ms, rewards flicks and preserves a slower child on the gallery', () => {
  const { start, next, r, get, ok } = party(4)
  start('doodle')
  next()
  const t = r.phaseStartedAt
  const tap = { type: 'throw', tap: true, aim: 0, power: 0.5 } as const
  ok(tap, 'p1', t)
  expect(ok(tap, 'p1', t + 699).burst).toBeUndefined()
  expect(ok(tap, 'p1', t + 700).burst?.type).toBe('toss')
  ok(tap, 'p1', t + 1400)
  for (let i = 0; i < 55; i++) for (const id of ['p2', 'p3', 'p4']) ok(tap, id, t + 710 * i)
  expect(get('doodle').gallery.length).toBe(48)
  expect(get('doodle').gallery.some((o) => o.id === 'p1')).toBe(true)
  expect(get('doodle', 'p2').gallery).toEqual([])
  for (const o of get('doodle').gallery.filter((o) => o.star)) expect([o.x, o.y]).toEqual([600, 159])
  const flick = launch({
    id: 'p1',
    wave: 2,
    modifier: 'Moon Gravity',
    now: 1700,
    start: 0,
    aim: 0,
    power: 0.4,
    misses: 0,
    tap: false,
    random: 0,
  })
  expect(flick.points).toBe(50)
})

it('keeps drafts private, restores them after reconnect and carries them through a host skip', () => {
  const { start, ok, r, get, connect, next } = party(2)
  start('doodle')
  const send = { type: 'drawing', draft: true, png: 'handmade' } as const
  const first = ok(send, 'p1').art!
  expect(get('doodle', 'p1').draft).toBe(first.id)
  expect(get('doodle', 'p2').draft).toBeUndefined()
  expect(get('doodle').drawings).toEqual({})
  expect(get('doodle').ready).toBe(0)
  ok({ type: 'eraseDraft' }, 'p1')
  expect(get('doodle', 'p1').draft).toBeUndefined()
  const last = ok(send, 'p1').art!
  connect('p1', false)
  connect('p1', true)
  expect(get('doodle', 'p1').draft).toBe(last.id)
  next()
  expect(r.phase).toBe('wave')
  expect(get('doodle', 'p1').mine).toBe(last.id)
  expect(get('doodle').drawings).toEqual({ p1: last.id })
})

it('hangs overlapping tosses on distinct hooks in the keepsake', () => {
  for (const n of [1, 12, 16, 22, 28, 36, 48]) {
    const tree = arrangeGallery(
      Array.from({ length: n }, (_, i) => ({ id: 'p' + i, x: 600, y: 159, star: true })),
    )
    expect(new Set(tree.map((item) => item.id)).size).toBe(n)
    expect(tree[0]).toMatchObject({ x: 600, y: 159 })
    for (const [i, item] of tree.entries()) {
      expect(
        tree.slice(i + 1).every((o) => Math.hypot(o.x - item.x, o.y - item.y) > 2 * item.radius),
      ).toBe(true)
    }
  }
})

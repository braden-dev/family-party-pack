import { describe, expect, it } from 'vitest'
import { parts, stickers } from '../src/shared/games/snow'
import { party } from './party'

describe('Snowbody Knows', () => {
  it('uses eight distinct choices for each of three parts', () => {
    expect(parts).toHaveLength(3)
    for (const part of parts) expect(new Set(stickers[part]).size).toBe(8)
  })
  it.each([1, 2, 3, 7, 13])('makes a complete two-round parade for %i makers', (count) => {
    const { r, ids, start, tick, ok, get } = party(count)
    start('snow')
    const first = get('snow', 'p1')
    for (let round = 1; round <= 2; round++) {
      if (round === 2) {
        expect(get('snow').theme).not.toEqual(first.theme)
        expect(get('snow', 'p1').assigned[0]).not.toBe(first.assigned[0])
      }
      expect(new Set(ids.flatMap((id) => get('snow', id).assigned)).size).toBe(3)
      for (const id of ids)
        for (const part of get('snow', id).assigned) {
          ok({ type: 'make', part, sticker: 4, tint: 3, png: 'art' }, id)
          if (r.phase === 'build') {
            expect(get('snow').parade).toBeUndefined()
            expect(get('snow').made).toEqual({})
            expect(get('snow', id).made[part]?.art).toBeTruthy()
          }
        }
      expect(r.phase).toBe('parade')
      const parade = get('snow').parade!
      expect(parade.length).toBeGreaterThanOrEqual(4)
      expect(parade.every((m) => parts.some((p) => m[p].maker))).toBe(true)
      expect(new Set(parade.flatMap((m) => parts.map((p) => m[p].maker).filter(Boolean))).size).toBe(
        count,
      )
      tick()
      for (const id of ids) {
        ok({ type: 'snowVote', index: 1 }, id)
        if (r.phase === 'voting') expect(get('snow').counts).toBeUndefined()
      }
      expect(r.phase).toBe('crown')
      expect(get('snow').winner).toBe(1)
      expect(get('snow').counts![1]).toBe(count)
      tick()
    }
    expect(r.phase).toBe('awards')
  })
  it('fills missing parts, rejects other assignments, and never waits on an absent voter', () => {
    const { r, start, tick, ok, send, get, join, connect, grace } = party(3)
    start('snow')
    const id = join()
    expect(get('snow', id).assigned).toHaveLength(3)
    ok({ type: 'make', part: 'feet', sticker: 1, tint: 4, draft: true }, 'p1')
    expect(get('snow', 'p1').drafts.feet).toEqual({ sticker: 1, tint: 4 })
    expect(get('snow').drafts).toEqual({})
    expect(get('snow', 'p2').drafts).toEqual({})
    tick()
    expect(get('snow').parade!.some((man) => man.feet.maker === 'p1' && man.feet.sticker === 1)).toBe(
      true,
    )
    for (const man of get('snow').parade!)
      for (const part of parts) {
        if (part !== 'feet') expect(man[part].maker).toBeUndefined()
        expect(stickers[part][man[part].sticker]).toBeTruthy()
      }
    tick()
    for (const voter of ['p1', 'p2', 'p3']) ok({ type: 'snowVote', index: 0 }, voter)
    expect(send({ type: 'snowVote', index: 1 }, 'p1').error).toBeTruthy()
    connect(id, false)
    grace()
    expect(r.phase).toBe('crown')
  })
})

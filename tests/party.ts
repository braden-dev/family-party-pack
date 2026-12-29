import { expect } from 'vitest'
import type { GameId } from '../src/shared/catalog'
import type { Command, GameView } from '../src/shared/protocol'
import { act, buildSnapshotFor, connection, createRoom, deadline, expire } from '../src/worker/engine'
import type { Game, Viewer } from '../src/worker/state'

export const tv: Viewer = { role: 'tv' }
export const phone = (id: string): Viewer => ({ role: 'player', playerId: 'private-token-' + id })
export const viewer = (id?: string) => (id ? phone(id) : tv)

export function party(count: number, withTV = true) {
  const r = createRoom('YUMS', withTV ? 'private-tv-key' : '', 1000)
  if (withTV) connection(r, tv, true, 1000)
  let now = 1000
  const send = (c: Command, id?: string, at = now) => act(r, viewer(id), c, at)
  const ok = (c: Command, id?: string, at = now) => {
    const result = send(c, id, at)
    expect(result.error).toBeUndefined()
    return result
  }
  const join = (isSpectator = false) => {
    const id = `p${r.nextSeat}`
    ok({ type: 'join', avatar: 0, name: '', isSpectator }, id)
    return id
  }
  const ids = Array.from({ length: count }, () => join())
  const snapshot = (id?: string) => buildSnapshotFor(r, viewer(id))
  const get = <T extends GameId>(key: T, id?: string) => {
    const g = snapshot(id).game
    if (g?.id !== key) throw Error('Expected ' + key)
    return g as Extract<GameView, { id: T }>
  }
  const state = <T extends GameId>(key: T) => {
    if (r.game?.id !== key) throw Error('Expected ' + key)
    return r.game as Extract<Game, { id: T }>
  }
  const tick = () => {
    if (!Number.isFinite(deadline(r))) throw Error('No deadline in ' + r.phase)
    const turn = r.turn
    // Alarms for Wi-Fi grace and discussion can precede the phase timer.
    while (r.turn === turn) {
      now = deadline(r)
      if (!Number.isFinite(now)) throw Error('Missing alarm in ' + r.phase)
      expect(expire(r, now - 1)).toBe(false)
      expect(expire(r, now)).toBe(true)
      if (deadline(r) <= now) throw Error('Alarm did not advance in ' + r.phase)
    }
  }
  const start = (game: GameId) => {
    ok({ type: 'select', game })
    ok({ type: 'start' })
    expect(r.phase).toBe('intro')
    expect(r.phaseEndsAt).toBeNull()
    ok({ type: 'next' })
  }
  const next = () => ok({ type: 'next' })
  // Simulate host progression for untimed input screens, alarms for animations.
  const step = () => {
    if (r.phaseEndsAt === null && !(r.phase === 'debate' && r.game?.id === 'grinch' && r.game.lockAt))
      next()
    else tick()
  }
  const grace = () => {
    const until = Math.min(...Object.values(r.grace))
    expect(until - now).toBeGreaterThan(0)
    expect(until - now).toBeLessThanOrEqual(6000)
    expect(expire(r, until - 1)).toBe(false)
    now = until
    expect(expire(r, now)).toBe(true)
  }
  const connect = (id: string, online: boolean) => connection(r, phone(id), online, now)
  const score = (id: string) => r.players.find((p) => p.id === id)!.score
  return { r, ids, grace, send, ok, join, snapshot, get, state, tick, step, start, next, connect, score }
}

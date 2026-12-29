import { describe, expect, it } from 'vitest'
import { keys } from '../src/shared/catalog'
import { contentThemes, defaultSettings, getTheme, themeIds } from '../src/shared/themes'
import { parseMessage } from '../src/worker/commands'
import { restoreRoom } from '../src/worker/engine'
import { party } from './party'

describe('room settings', () => {
  it('defaults to Family Party Pack and defines every game for each theme', () => {
    const p = party(1)
    expect(p.snapshot().settings).toEqual({
      theme: 'general',
      content: 'match',
      pace: 'chill',
      guestSettings: true,
      allowLateJoin: true,
    })
    expect(getTheme('general').packTitle).toBe('Family Party Pack')
    expect(themeIds).toHaveLength(7)
    for (const theme of themeIds) {
      const t = getTheme(theme)
      for (const id of keys) {
        expect(t.games[id].title).toBeTruthy()
        expect(t.games[id].hook).toBeTruthy()
      }
      expect(contentThemes({ ...defaultSettings, theme })).toEqual(
        theme === 'general' ? ['general'] : ['general', theme],
      )
      expect(contentThemes({ ...defaultSettings, theme, content: 'general' })).toEqual(['general'])
      expect(contentThemes({ ...defaultSettings, theme, content: 'mix' })).toEqual(themeIds)
    }
  })
  it('keeps holiday surveys out of general mode and matches the Christmas catalog', () => {
    const p = party(4)
    p.start('feud')
    expect(p.state('feud').holidays).toEqual([false, false, false, false])
    p.ok({ type: 'lobby' })
    p.ok({ type: 'settings', theme: 'christmas' })
    p.start('feud')
    expect(p.state('feud').holidays.filter(Boolean)).toHaveLength(2)
    p.ok({ type: 'lobby' })
    p.ok({ type: 'settings', content: 'general' })
    p.start('feud')
    expect(p.state('feud').holidays).toEqual([false, false, false, false])
  })
  it('draws only year-round puzzles and taboo cards in General mode', () => {
    const p = party(4)
    p.start('wheel')
    const tosses = new Set<number>()
    for (let i = 0; i < 10; i++) {
      expect(p.get('wheel').category).not.toBe('Holiday Classics')
      tosses.add(p.state('wheel').puzzle)
      p.next()
      p.next()
      expect(p.get('wheel').category).not.toBe('Holiday Classics')
      p.ok({ type: 'lobby' })
      p.start('wheel')
    }
    expect(tosses.size).toBe(10)
    p.ok({ type: 'lobby' })
    p.start('taboo')
    const game = p.state('taboo')
    p.ok({ type: 'tabooGo' }, game.giver)
    for (let i = 0; i < 80; i++) {
      expect(p.get('taboo', game.giver).card?.category).not.toBe('Holiday & Winter')
      p.ok({ type: 'tabooJudge', result: 'skip', seq: game.seq }, game.giver, game.shownAt + 700)
    }
  })
  it('validates settings on the wire and requires a turn', () => {
    const parse = (patch: object) =>
      parseMessage(JSON.stringify({ type: 'settings', turn: 1, ...patch }))
    expect(parse({ theme: 'newyears', content: 'mix', pace: 'timed' })).toBeTruthy()
    for (const bad of [
      { theme: 'unknown' },
      { pace: 'fast' },
      { content: 'everyday' },
      { guestSettings: 1 },
      { allowLateJoin: 'false' },
      { turn: undefined },
    ])
      expect(parse(bad)).toBeNull()
    expect(parseMessage('{"type":"resetStars","turn":1}')).toBeTruthy()
  })
  it('syncs connected guests, enforces host-only switches atomically and respects a lock', () => {
    const p = party(2)
    const watch = p.join(true)
    p.ok({ type: 'settings', theme: 'newyears', pace: 'timed', content: 'mix' }, 'p2')
    for (const id of ['p1', 'p2', watch, undefined])
      expect(p.snapshot(id).settings).toMatchObject({ theme: 'newyears', pace: 'timed', content: 'mix' })
    expect(p.send({ type: 'settings', guestSettings: false, theme: 'spring' }, 'p2').error).toBeTruthy()
    expect(p.send({ type: 'settings', allowLateJoin: false }, watch).error).toBeTruthy()
    expect(p.r.settings.theme).toBe('newyears')
    p.ok({ type: 'settings', guestSettings: false }, 'p1')
    expect(p.send({ type: 'settings', theme: 'summer' }, 'p2').error).toBeTruthy()
    expect(p.send({ type: 'settings', content: 'general' }, 'p2').error).toBeTruthy()
    p.ok({ type: 'settings', theme: 'halloween' }, 'p1')
    p.ok({ type: 'settings', theme: 'christmas', guestSettings: true })
    p.connect('p2', false)
    expect(p.send({ type: 'settings', theme: 'summer' }, 'p2').error).toBeTruthy()
    expect(p.r.settings.theme).toBe('christmas')
    expect(party(1, false).send({ type: 'settings', guestSettings: false }).error).toBeTruthy()
  })
  it('renames live teams without changing a turn, seats or active rules', () => {
    const p = party(6)
    p.start('wheel')
    const before = p.get('wheel')
    const turn = p.r.turn
    p.ok({ type: 'settings', theme: 'spring' }, 'p2')
    expect(p.get('wheel').seats.map((s) => s.name)).toEqual(getTheme('spring').wheelTeams)
    expect(p.get('wheel').seats.map((s) => s.members)).toEqual(before.seats.map((s) => s.members))
    expect(p.r.turn).toBe(turn)
    for (const id of [undefined, 'p1', 'p2']) {
      expect(p.send({ type: 'settings', pace: 'timed' }, id).error).toBeTruthy()
      expect(p.send({ type: 'settings', content: 'mix', theme: 'christmas' }, id).error).toBeTruthy()
    }
    expect(p.r.settings).toMatchObject({ theme: 'spring', pace: 'chill', content: 'match' })
  })
  it('lets spectators and returning seats in while late play is closed', () => {
    const p = party(2)
    p.ok({ type: 'settings', allowLateJoin: false }, 'p1')
    p.join()
    p.start('sketch')
    const join = { type: 'join', name: 'Newbie', avatar: 0, isSpectator: false } as const
    p.connect('p2', false)
    expect(p.send(join, 'p4')).toMatchObject({ error: expect.any(String), watchOnly: true })
    expect(p.r.nextSeat).toBe(4)
    p.ok(join, 'p2')
    expect(p.snapshot('p2').me).toBe('p2')
    expect(p.r.players[1].connected).toBe(true)
    const spectator = p.join(true)
    expect(p.send({ type: 'spectate', watch: false }, spectator).error).toBeTruthy()
    p.ok({ type: 'settings', allowLateJoin: true })
    expect(p.join()).toBe('p5')
  })
  it('resets only night-long stars for all seats when an admin requests it', () => {
    const p = party(3)
    p.connect('p3', false)
    for (const id of ['p1', undefined]) {
      for (const player of p.r.players) {
        player.stars = 9
        player.score = 12
      }
      expect(p.send({ type: 'resetStars' }, 'p2').error).toBeTruthy()
      expect(p.r.players.every((s) => s.stars === 9)).toBe(true)
      p.ok({ type: 'resetStars' }, id)
      expect(p.r.players.every((s) => s.stars === 0 && s.score === 12)).toBe(true)
    }
  })
  it('migrates older rooms without losing scores or partial settings', () => {
    const p = party(2)
    p.r.players[0].stars = 7
    const saved = JSON.parse(JSON.stringify(p.r))
    delete saved.settings
    restoreRoom(saved, 5000)
    expect(saved.settings).toEqual(defaultSettings)
    expect(saved.players[0].stars).toBe(7)
    saved.settings = { theme: 'thanksgiving', allowLateJoin: false }
    restoreRoom(saved, 6000)
    expect(saved.settings).toEqual({ ...defaultSettings, theme: 'thanksgiving', allowLateJoin: false })
  })
  it('keeps chill typing untimed and restores a running competitive countdown on wake', () => {
    const p = party(2)
    p.start('trivia')
    p.next()
    expect(p.r.phaseEndsAt).toBeNull()
    p.ok({ type: 'lobby' })
    p.ok({ type: 'settings', pace: 'timed' })
    p.ok({ type: 'start' })
    p.tick()
    expect(p.r.phase).toBe('category')
    p.tick()
    expect(p.r.phase).toBe('question')
    const end = p.r.phaseStartedAt + 20000
    restoreRoom(p.r, end - 500)
    expect(p.r.phaseEndsAt).toBe(end)
    p.tick()
    expect(p.r.phase).toBe('answer')
  })
  it.each(keys)('advances every timed %s phase through to awards even when nobody responds', (game) => {
    const p = party(4)
    p.ok({ type: 'settings', pace: 'timed' })
    p.ok({ type: 'select', game })
    p.ok({ type: 'start' })
    for (let i = 0; i < 200 && p.r.phase !== 'awards'; i++) {
      if (p.r.phase === 'draw') p.ok({ type: 'drawing', png: 'ink', draft: true }, 'p1')
      expect(p.r.phaseEndsAt, p.r.phase).not.toBeNull()
      p.tick()
    }
    expect(p.r.phase).toBe('awards')
    expect(p.r.phaseEndsAt).toBeNull()
  })
})

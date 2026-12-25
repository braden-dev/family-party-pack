import { avatars, games } from '../shared/catalog'
import type { Command, GameView, Player, Snapshot } from '../shared/protocol'
import {
  active,
  complete,
  fail,
  phase,
  player,
  seat,
  type Change,
  type Room,
  type Viewer,
} from './state'
import * as doodle from './games/doodle'
import * as snow from './games/snow'
import * as choir from './games/choir'
import * as sleigh from './games/sleigh'
import * as grinch from './games/grinch'

export function createRoom(code: string, tvKey: string, now = Date.now()): Room {
  return {
    code,
    tvKey,
    credentials: {},
    players: [],
    selected: 'doodle',
    spoken: false,
    phase: 'lobby',
    turn: 1,
    phaseStartedAt: now,
    phaseEndsAt: null,
    round: 0,
    rounds: 0,
    awards: [],
    grace: {},
    artNext: 0,
    lastCheer: {},
  }
}
function gameView(r: Room, id?: string): GameView | undefined {
  const g = r.game
  switch (g?.id) {
    case 'doodle':
      return doodle.view(r, g, id)
    case 'snow':
      return snow.view(r, g, id)
    case 'choir':
      return choir.view(g, id)
    case 'sleigh':
      return sleigh.view(r, g, id)
    case 'grinch':
      return grinch.view(r, g, id)
  }
}
// Deliberately construct every public field. Internal credentials, unrevealed
// votes, roles, future questions and the board index of the secret stay here.
export function buildSnapshotFor(r: Room, viewer: Viewer): Snapshot {
  const me = seat(r, viewer)?.id
  return {
    code: r.code,
    players: r.players,
    me,
    host: r.host,
    selected: r.selected,
    spoken: r.spoken,
    turn: r.turn,
    phase: r.phase,
    phaseStartedAt: r.phaseStartedAt,
    phaseEndsAt: r.phaseEndsAt,
    round: r.round,
    rounds: r.rounds,
    game: gameView(r, me),
    awards: r.awards,
  }
}

export function advance(r: Room, now: number) {
  if (r.phase === 'awards' || r.phase === 'lobby') return
  if (r.phase === 'intro') {
    const count = active(r).length
    if (count < games[r.selected].min) {
      lobby(r, now)
      return
    }
    r.round = 1
    r.rounds = { doodle: 3, snow: 2, choir: 2, sleigh: Math.min(8, count), grinch: 2 }[r.selected]
    return { doodle, snow, choir, sleigh, grinch }[r.selected].begin(r, now)
  }
  const g = r.game
  switch (g?.id) {
    case 'doodle':
      return doodle.next(r, g, now)
    case 'snow':
      return snow.next(r, g, now)
    case 'choir':
      return choir.next(r, g, now)
    case 'sleigh':
      return sleigh.next(r, g, now)
    case 'grinch':
      return grinch.next(r, g, now)
  }
}
export function deadline(r: Room) {
  return Math.min(r.phaseEndsAt ?? Infinity, ...Object.values(r.grace))
}
export function expire(r: Room, now: number) {
  if (r.phaseEndsAt !== null && r.phaseEndsAt <= now) {
    advance(r, now)
    return true
  }
  if (deadline(r) > now) return false
  for (const [id, until] of Object.entries(r.grace)) if (until <= now) delete r.grace[id]
  fastForward(r, now)
  return true
}
// Redrawing remains valid through all three waves, including the instant
// between two phases. An earlier game or a future turn may never write art.
export function validTurn(r: Room, command: Command, turn?: number) {
  if (command.type === 'join' || command.type === 'cheer' || turn === r.turn) return true
  return (
    command.type === 'drawing' &&
    r.game?.id === 'doodle' &&
    r.phase !== 'awards' &&
    turn !== undefined &&
    turn >= r.game.sketchTurn &&
    turn < r.turn
  )
}
function fastForward(r: Room, now: number) {
  const g = r.game
  if (!g) return
  // Grace belongs to this phase only. The original timer is never extended.
  if (Object.values(r.grace).some((until) => now < until)) return
  const ready =
    (g.id === 'doodle' && r.phase === 'sketch' && complete(doodle.readiness(r, g))) ||
    (g.id === 'snow' &&
      (r.phase === 'build' || r.phase === 'voting') &&
      complete(snow.readiness(r, g))) ||
    (g.id === 'sleigh' && r.phase === 'pick' && complete(sleigh.readiness(r, g))) ||
    (g.id === 'grinch' &&
      ((r.phase === 'clue' && r.spoken && !active(r).includes(g.speaker ?? '')) ||
        ((r.phase === 'debate' || (r.phase === 'clue' && !r.spoken)) &&
          complete(grinch.readiness(r, g)))))
  if (ready) {
    if (g.id === 'grinch' && r.phase === 'debate') grinch.lock(r, g, now)
    else advance(r, now)
  }
}
function rosterChanged(r: Room, now: number) {
  if (r.game?.id === 'snow') snow.joined(r, r.game)
  if (r.game?.id === 'choir') choir.rosterChanged(r, r.game, now)
  fastForward(r, now)
}
export function connection(r: Room, v: Viewer, connected: boolean, now: number) {
  const p = seat(r, v)
  if (!p || p.connected === connected) return false
  p.connected = connected
  const g = r.game
  const pending =
    g &&
    ((g.id === 'doodle' && r.phase === 'sketch' && !g.drawings[p.id]) ||
      (g.id === 'snow' &&
        ((r.phase === 'build' && g.assignments[p.id]?.some((part) => !g.made[p.id]?.[part])) ||
          (r.phase === 'voting' && g.votes[p.id] === undefined))) ||
      (g.id === 'sleigh' &&
        r.phase === 'pick' &&
        g.roster.includes(p.id) &&
        g.choices[p.id] === undefined) ||
      (g.id === 'grinch' &&
        g.roster.includes(p.id) &&
        ((r.phase === 'clue' && (r.spoken ? g.speaker === p.id : !g.clues[p.id])) ||
          (r.phase === 'debate' && !g.votes[p.id]))))
  if (!connected && !p.isSpectator && pending) r.grace[p.id] = now + 6000
  else delete r.grace[p.id]
  if (!connected && g?.id === 'grinch' && r.phase === 'steal' && g.accused === p.id) advance(r, now)
  rosterChanged(r, now)
  return true
}
function displayName(r: Room, c: { name: string; avatar: number }, id: string) {
  const base = c.name || avatars[c.avatar]
  let name = base
  for (let i = 2; r.players.some((p) => p.id !== id && p.name.toLowerCase() === name.toLowerCase()); i++)
    name = `${Array.from(base).slice(0, 15).join('')} ${i}`
  return name
}
function join(r: Room, v: Viewer, c: Extract<Command, { type: 'join' }>, now: number): Change {
  if (v.role !== 'player') return fail('Join on your phone.')
  if (seat(r, v)) {
    connection(r, v, true, now)
    return { privateOnly: true }
  }
  if (r.players.length >= 48) return fail('All seats are full. Ask the TV to create a new room.')
  const id = `p${r.players.length + 1}`
  const name = displayName(r, c, id)
  r.players.push({ id, name, avatar: c.avatar, isSpectator: c.isSpectator, connected: true, score: 0 })
  r.credentials[v.playerId] = id
  r.host ??= id
  rosterChanged(r, now)
  return {}
}
function lobby(r: Room, now: number) {
  r.game = undefined
  r.awards = []
  r.round = r.rounds = 0
  phase(r, 'lobby', now)
}
function hostAction(r: Room, c: Command, now: number): Change {
  switch (c.type) {
    case 'select':
      if (r.phase !== 'lobby') break
      r.selected = c.game
      return {}
    case 'spoken':
      if (r.phase !== 'lobby') break
      r.spoken = c.on
      return {}
    case 'start': {
      if (r.phase !== 'lobby' && r.phase !== 'awards') break
      const min = games[r.selected].min
      if (active(r).length < min) return fail(`Invite ${min} player${min === 1 ? '' : 's'} to start!`)
      for (const p of r.players) p.score = 0
      r.game = undefined
      r.awards = []
      r.round = r.rounds = 0
      phase(r, 'intro', now, 5)
      return {}
    }
    case 'next':
      advance(r, now)
      return {}
    case 'lobby':
      lobby(r, now)
      return {}
    case 'extend':
      if (r.game?.id !== 'grinch' || r.phase !== 'debate' || r.game.locking || !r.phaseEndsAt) break
      r.phaseEndsAt += 30000
      return {}
    case 'song':
      if (r.game?.id !== 'choir' || r.phase !== 'setup') break
      choir.changeSong(r, r.game, c.index)
      return {}
  }
  return fail('That option is unavailable now.')
}
function play(r: Room, p: Player, c: Command, now: number): Change {
  const g = r.game
  if (r.phase === 'awards' || !g) return fail('The next game is coming up.')
  switch (g.id) {
    case 'doodle':
      return doodle.play(r, g, p, c, now)
    case 'snow':
      return snow.play(r, g, p, c)
    case 'choir':
      return choir.play(r, g, p, c, now)
    case 'sleigh':
      return sleigh.play(r, g, p, c)
    case 'grinch':
      return grinch.play(r, g, p, c, now)
  }
}
export function act(r: Room, v: Viewer, c: Command, now = Date.now()): Change {
  if (c.type === 'join') return join(r, v, c, now)
  const p = seat(r, v)
  if (v.role !== 'tv' && !p?.connected) return fail('Join the party first!')
  if (c.type === 'promote') {
    if (v.role !== 'tv' || !player(r, c.id)?.connected)
      return fail('Promote a connected player on the TV.')
    r.host = c.id
    return {}
  }
  if (['select', 'spoken', 'start', 'next', 'lobby', 'song', 'extend'].includes(c.type)) {
    if (v.role !== 'tv' && r.host !== p?.id) return fail('The host controls the TV.')
    return hostAction(r, c, now)
  }
  if (!p) return fail('Play from a phone.')
  if (c.type === 'cheer') {
    if (now - (r.lastCheer[p.id] ?? -1000) < 400) return { ignore: true }
    r.lastCheer[p.id] = now
    return { burst: { type: 'cheer', id: p.id, emoji: c.emoji } }
  }
  if (c.type === 'profile') {
    if (r.phase !== 'lobby') return fail('Edit your player at the game shelf.')
    p.name = displayName(r, c, p.id)
    p.avatar = c.avatar
    return {}
  }
  if (c.type === 'spectate') {
    if (r.phase !== 'lobby') return fail('Switch play mode at the game shelf.')
    p.isSpectator = c.watch
    return {}
  }
  if (p.isSpectator) return fail('Cheer from the sidelines!')
  const change = play(r, p, c, now)
  if (!change.error && !change.burst && !change.privateOnly) fastForward(r, now)
  return change
}

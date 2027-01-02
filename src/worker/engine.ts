import { defaultSettings } from '../shared/themes'
import { tabooTurns } from './decks/taboo.logic'
import * as feud from './games/feud'
import * as wheel from './games/wheel'
import * as taboo from './games/taboo'
import * as trivia from './games/trivia'
import { avatars, games, keys } from '../shared/catalog'
import type { Command, GameView, Player, Snapshot } from '../shared/protocol'
import {
  active,
  complete,
  fail,
  phase,
  present,
  player,
  seat,
  turnSeconds,
  type Change,
  type Room,
  type Viewer,
} from './state'
import * as sketch from './games/sketch'
import * as stocking from './games/stocking'
import * as choir from './games/choir'
import * as sleigh from './games/sleigh'
import * as grinch from './games/grinch'
import * as kart from './games/kart'
import * as pioneers from './games/pioneers'

export function createRoom(code: string, tvKey: string, now = Date.now()): Room {
  return {
    settings: { ...defaultSettings },
    code,
    tvKey,
    tvConnected: false,
    hadTv: false,
    credentials: {},
    connectedAt: {},
    nextSeat: 1,
    podium: [],
    players: [],
    selected: 'sketch',
    spoken: false,
    ready: [],
    sketchMode: 'bluff',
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
    case 'sketch':
      return sketch.view(r, g, id)
    case 'stocking':
      return stocking.view(r, g, id)
    case 'choir':
      return choir.view(g, id)
    case 'sleigh':
      return sleigh.view(r, g, id)
    case 'grinch':
      return grinch.view(r, g, id)
    case 'feud':
      return feud.view(r, g, id)
    case 'wheel':
      return wheel.view(r, g, id)
    case 'taboo':
      return taboo.view(r, g, id)
    case 'trivia':
      return trivia.view(r, g, id)
    case 'kart':
      return kart.view(r, g)
    case 'pioneers':
      return pioneers.view(r, g, id)
  }
}
// Deliberately construct every public field. Internal credentials, unrevealed
// votes, roles, future questions and the board index of the secret stay here.
export function buildSnapshotFor(r: Room, viewer: Viewer): Snapshot {
  const me = seat(r, viewer)?.id
  return {
    settings: r.settings,
    code: r.code,
    tvConnected: r.tvConnected,
    hadTv: r.hadTv,
    displayOnly: viewer.role === 'tv' && !r.tvKey,
    players: r.players,
    me,
    host: r.host,
    selected: r.selected,
    spoken: r.spoken,
    ready: r.ready,
    sketchMode: r.sketchMode,
    turn: r.turn,
    phase: r.phase,
    pausedAt: r.pausedAt,
    phaseStartedAt: r.phaseStartedAt,
    phaseEndsAt: r.phaseEndsAt,
    round: r.round,
    rounds: r.rounds,
    game: gameView(r, me),
    awards: r.awards,
    podium: r.podium,
  }
}

export function advance(r: Room, now: number) {
  if (r.pausedAt !== undefined || r.phase === 'awards' || r.phase === 'lobby') return
  if (r.phase === 'intro') {
    const count = present(r).length
    if (count < games[r.selected].min) {
      lobby(r, now)
      return
    }
    r.ready = []
    r.round = 1
    r.dealt = {}
    r.rounds = {
      sketch: Math.min(count, 6),
      stocking: 5,
      choir: 2,
      sleigh: Math.max(4, Math.min(8, count)),
      grinch: count >= 5 ? 3 : 2,
      kart: 4,
      feud: 4,
      wheel: 3,
      taboo: tabooTurns(count),
      trivia: 8,
      pioneers: 10,
    }[r.selected]
    return { sketch, stocking, choir, sleigh, grinch, kart, feud, wheel, taboo, trivia, pioneers }[
      r.selected
    ].begin(r, now)
  }
  const g = r.game
  switch (g?.id) {
    case 'sketch':
      return sketch.next(r, g, now)
    case 'stocking':
      return stocking.next(r, g, now)
    case 'choir':
      return choir.next(r, g, now)
    case 'sleigh':
      return sleigh.next(r, g, now)
    case 'grinch':
      return grinch.next(r, g, now)
    case 'feud':
      return feud.next(r, g, now)
    case 'wheel':
      return wheel.next(r, g, now)
    case 'taboo':
      return taboo.next(r, g, now)
    case 'trivia':
      return trivia.next(r, g, now)
    case 'kart':
      return kart.next(r, g, now)
    case 'pioneers':
      return pioneers.next(r, g, now)
  }
}
export function deadline(r: Room) {
  const lock = r.phase === 'debate' && r.game?.id === 'grinch' ? r.game.lockAt : undefined
  const wheelTick = r.game?.id === 'wheel' ? r.game.revealAt : undefined
  const botMove = r.game?.id === 'pioneers' ? r.game.botAt : undefined
  // Network leases and the host remote run on wall time, even while the game is frozen.
  const game =
    r.pausedAt === undefined
      ? Math.min(r.phaseEndsAt ?? Infinity, lock ?? Infinity, wheelTick ?? Infinity, botMove ?? Infinity)
      : Infinity
  return Math.min(game, r.handoffAt ?? Infinity, ...Object.values(r.grace))
}
export function expire(r: Room, now: number) {
  if (deadline(r) > now) return false
  for (const [id, until] of Object.entries(r.grace)) if (until <= now) delete r.grace[id]
  if (r.handoffAt !== undefined && r.handoffAt <= now) {
    r.originalHost ??= r.host
    r.host = nextHost(r)
    delete r.handoffAt
  }
  if (r.pausedAt !== undefined) return true
  if (r.phase === 'debate' && r.game?.id === 'grinch' && (r.game.lockAt ?? Infinity) <= now)
    advance(r, now)
  else if (r.phaseEndsAt !== null && r.phaseEndsAt <= now) advance(r, now)
  else {
    if (r.game?.id === 'wheel') wheel.reveal(r, r.game, now)
    if (r.game?.id === 'pioneers') pioneers.tick(r, r.game, now)
    rosterChanged(r, now)
  }
  return true
}
// Commands from an old screen must never act on the next drawing or pull.
export function validTurn(r: Room, command: Command, turn?: number) {
  return command.type === 'join' || command.type === 'cheer' || turn === r.turn
}
function fastForward(r: Room, now: number) {
  const g = r.game
  if (!g) return
  if (g.id === 'trivia' && complete(trivia.readiness(r, g))) return advance(r, now)
  if (g.id === 'grinch' && r.phase === 'steal' && !present(r).includes(g.accused ?? '')) {
    advance(r, now)
    return
  }
  if (g.id === 'grinch' && r.phase === 'debate') return grinch.scheduleDebate(r, g, now)
  const ready =
    (g.id === 'sketch' &&
      ['draw', 'bluff', 'vote'].includes(r.phase) &&
      complete(sketch.readiness(r, g))) ||
    (g.id === 'stocking' && r.phase === 'decision' && complete(stocking.readiness(r, g))) ||
    (g.id === 'sleigh' && r.phase === 'pick' && complete(sleigh.readiness(r, g))) ||
    (g.id === 'grinch' &&
      ((r.phase === 'deal' && complete(grinch.readiness(r, g))) ||
        (r.phase === 'clue' && r.spoken && !present(r).includes(g.speaker ?? '')) ||
        (r.phase === 'clue' && !r.spoken && complete(grinch.readiness(r, g)))))
  if (ready) advance(r, now)
}
function rosterChanged(r: Room, now: number) {
  if (r.pausedAt !== undefined) return
  if (r.phase === 'awards') return
  if (r.game?.id === 'feud') feud.rosterChanged(r, r.game, now)
  if (r.game?.id === 'wheel') wheel.rosterChanged(r, r.game, now)
  if (r.game?.id === 'taboo') taboo.rosterChanged(r, r.game, now)
  if (r.game?.id === 'stocking') stocking.rosterChanged(r, r.game, now)
  if (r.game?.id === 'kart') kart.checkFinish(r, r.game, now)
  if (r.game?.id === 'choir') choir.rosterChanged(r, r.game, now)
  if (r.game?.id === 'pioneers') pioneers.rosterChanged(r, r.game, now)
  fastForward(r, now)
}
function nextHost(r: Room) {
  return r.players
    .filter((p) => p.connected)
    .sort((a, b) => r.connectedAt[a.id] - r.connectedAt[b.id])[0]?.id
}
function welcome(r: Room, id: string, now: number) {
  r.connectedAt[id] = now
  if (id === r.originalHost) {
    r.host = id
    delete r.originalHost
  }
  r.host ??= id
  if (r.host === id) delete r.handoffAt
}
function television(r: Room, connected: boolean, now: number) {
  const changed = r.tvConnected !== connected
  r.tvConnected = connected
  if (connected) r.hadTv = true
  if (!connected && r.hadTv) {
    if (r.pausedAt !== undefined) return changed
    r.pausedAt = now
    return true
  }
  if (r.pausedAt === undefined) return changed
  const delay = Math.max(0, now - r.pausedAt)
  delete r.pausedAt
  r.phaseStartedAt += delay
  if (r.phaseEndsAt !== null) r.phaseEndsAt += delay
  const g = r.game
  if (g?.id === 'grinch' && g.lockAt !== undefined) g.lockAt += delay
  if (g?.id === 'wheel') wheel.resume(g, delay)
  if (g?.id === 'taboo') g.shownAt += delay
  if (g?.id === 'kart') kart.resume(g, delay)
  if (g?.id === 'pioneers' && g.botAt !== undefined) g.botAt += delay
  rosterChanged(r, now)
  return true
}
export function connection(r: Room, v: Viewer, connected: boolean, now: number) {
  if (v.role === 'tv') return television(r, connected, now)
  const p = seat(r, v)
  if (!p || p.connected === connected) return false
  p.connected = connected
  if (connected) welcome(r, p.id, now)
  else {
    delete r.connectedAt[p.id]
    if (r.host === p.id) r.handoffAt = now + 30000
  }
  if (r.game?.id === 'pioneers') pioneers.connection(r, r.game, p, now)
  if (!connected && !p.isSpectator) r.grace[p.id] = now + 6000
  else delete r.grace[p.id]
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
export const canJoinGame = (r: Room) =>
  r.settings.allowLateJoin || r.phase === 'lobby' || r.phase === 'awards'
function join(r: Room, v: Viewer, c: Extract<Command, { type: 'join' }>, now: number): Change {
  if (v.role !== 'player') return fail('Join on your phone.')
  if (seat(r, v)) {
    connection(r, v, true, now)
    return { privateOnly: true }
  }
  if (!c.isSpectator && !canJoinGame(r))
    return {
      error: 'This game is already underway. Watch and cheer, or join at the game shelf.',
      watchOnly: true,
    }
  if (r.players.length >= 48) return fail('All seats are full. Ask the host to create a new room.')
  const id = `p${r.nextSeat++}`
  const name = displayName(r, c, id)
  r.players.push({
    id,
    name,
    avatar: c.avatar,
    isSpectator: c.isSpectator,
    connected: true,
    score: 0,
    stars: 0,
  })
  r.credentials[v.playerId] = id
  welcome(r, id, now)
  rosterChanged(r, now)
  return {}
}
function lobby(r: Room, now: number) {
  r.game = undefined
  r.awards = []
  r.podium = []
  r.round = r.rounds = 0
  r.ready = []
  phase(r, 'lobby', now)
}
// Rooms can wake from SQLite after an update. Keep seats, scores and history,
// but retire an incompatible live game safely back to the shelf.
export function restoreRoom(r: Room, now: number) {
  r.settings = { ...defaultSettings, ...r.settings }
  r.tvConnected ??= false
  r.hadTv ??= !!r.tvKey
  r.grace ??= {}
  r.podium ??= []
  r.connectedAt ??= {}
  r.nextSeat ??= Math.max(0, ...r.players.map((p) => Number(p.id.slice(1)))) + 1
  for (const p of r.players) {
    p.stars ??= 0
    if (p.connected) r.connectedAt[p.id] ??= now
  }
  if (r.host && !player(r, r.host)?.connected) r.handoffAt ??= now + 30000
  r.ready ??= []
  r.sketchMode ??= 'bluff'
  if (
    !keys.includes(r.selected) ||
    (r.game?.id === 'stocking' && !('misses' in r.game)) ||
    (r.game?.id === 'choir' && !('lastJingle' in r.game))
  ) {
    if (!keys.includes(r.selected)) r.selected = 'sketch'
    lobby(r, now)
  }
  if (r.game?.id === 'sleigh') {
    for (const stats of Object.values(r.game.stats)) stats.guesses ??= stats.hits
  }
  if (r.game?.id === 'kart') {
    r.game.assists ??= []
    for (const entry of Object.values(r.game.entries)) entry.driftCharge ??= 0
  }
  if (r.settings.pace === 'chill' && turnSeconds[r.phase] !== undefined) r.phaseEndsAt = null
  if (r.game?.id === 'grinch') {
    r.game.acknowledged ??= []
    if (r.phase === 'debate') grinch.scheduleDebate(r, r.game, r.pausedAt ?? now)
  }
  if (r.game?.id === 'wheel') {
    if (r.game.spin) {
      r.game.spin.at ??= r.phaseStartedAt
      r.game.spin.from ??= 0
    }
    if ('speedUp' in r.game) {
      if (r.phase === 'letter' && r.game.speedUp) phase(r, 'spin', now)
      delete r.game.speedUp
    }
  }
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
      r.ready = []
      r.podium = []
      if (r.selected === 'sketch') {
        r.sketchMode =
          r.phase === 'awards'
            ? r.sketchMode
            : active(r).length === 2
              ? 'family'
              : (r.preferredSketchMode ?? 'bluff')
      }
      phase(r, 'intro', now)
      return {}
    }
    case 'sketchMode':
      if (r.phase !== 'intro' || r.selected !== 'sketch') break
      if (r.sketchMode !== c.mode) r.ready = []
      r.preferredSketchMode = r.sketchMode = c.mode
      return {}
    case 'next':
      advance(r, now)
      return {}
    case 'lobby':
      lobby(r, now)
      return {}
    case 'song':
      if (r.game?.id !== 'choir' || r.phase !== 'setup') break
      choir.changeSong(r, r.game, c.index)
      return {}
    case 'kartSetup':
      if (r.game?.id !== 'kart' || r.phase !== 'setup') break
      kart.configure(r, r.game, c)
      return {}
    case 'pioneersSetup':
      if (r.game?.id !== 'pioneers' || r.phase !== 'setup') break
      pioneers.configure(r, r.game, c)
      return {}
  }
  return fail('That option is unavailable now.')
}
function play(r: Room, p: Player, c: Command, now: number): Change {
  const g = r.game
  if (r.phase === 'awards' || !g) return fail('The next game is coming up.')
  switch (g.id) {
    case 'sketch':
      return sketch.play(r, g, p, c, now)
    case 'stocking':
      return stocking.play(r, g, p, c, now)
    case 'choir':
      return choir.play(r, g, p, c, now)
    case 'sleigh':
      return sleigh.play(r, g, p, c)
    case 'grinch':
      return grinch.play(r, g, p, c, now)
    case 'feud':
      return feud.play(r, g, p, c, now)
    case 'wheel':
      return wheel.play(r, g, p, c, now)
    case 'taboo':
      return taboo.play(r, g, p, c, now)
    case 'trivia':
      return trivia.play(r, g, p, c, now)
    case 'kart':
      return kart.play(r, g, p, c, now)
    case 'pioneers':
      return pioneers.play(r, g, p, c, now)
  }
}
export function act(r: Room, v: Viewer, c: Command, now = Date.now()): Change {
  // A TV added by room code is a display. Only the creating TV has admin rights.
  if (v.role === 'tv' && !r.tvKey) return fail('Use the host phone to control this room.')
  if (c.type === 'join') return join(r, v, c, now)
  const p = seat(r, v)
  if (v.role !== 'tv' && !p?.connected) return fail('Join the party first!')
  if (c.type === 'phoneOnly') {
    if (!p || r.host !== p.id || r.tvConnected) return fail('Only the host can resume on phones.')
    r.hadTv = false
    television(r, false, now)
    return {}
  }
  if (r.pausedAt !== undefined) return { ignore: true }
  const admin = v.role === 'tv' || r.host === p?.id
  if (c.type === 'settings') {
    if (
      !admin &&
      (!r.settings.guestSettings || c.guestSettings !== undefined || c.allowLateJoin !== undefined)
    )
      return fail('Only the host can change these settings.')
    if (r.phase !== 'lobby' && (c.content !== undefined || c.pace !== undefined))
      return fail('Change pacing and prompts at the game shelf.')
    r.settings = {
      theme: c.theme ?? r.settings.theme,
      content: c.content ?? r.settings.content,
      pace: c.pace ?? r.settings.pace,
      guestSettings: c.guestSettings ?? r.settings.guestSettings,
      allowLateJoin: c.allowLateJoin ?? r.settings.allowLateJoin,
    }
    return {}
  }
  if (c.type === 'resetStars') {
    if (!admin) return fail('Only the host can reset party stars.')
    for (const player of r.players) player.stars = 0
    return {}
  }
  if (c.type === 'remove') {
    if (v.role !== 'tv' || r.phase !== 'lobby' || !player(r, c.id))
      return fail('Remove players from the TV crew list at the shelf.')
    const credential = Object.keys(r.credentials).find((key) => r.credentials[key] === c.id)
    if (credential) delete r.credentials[credential]
    r.players = r.players.filter((p) => p.id !== c.id)
    delete r.grace[c.id]
    delete r.connectedAt[c.id]
    delete r.lastCheer[c.id]
    if (r.originalHost === c.id) delete r.originalHost
    if (r.host === c.id) {
      r.host = nextHost(r)
      delete r.handoffAt
    }
    return { removed: credential }
  }
  if (c.type === 'promote') {
    if (v.role !== 'tv' || !player(r, c.id)?.connected)
      return fail('Promote a connected player on the TV.')
    r.host = c.id
    delete r.originalHost
    delete r.handoffAt
    return {}
  }
  if (
    [
      'select',
      'sketchMode',
      'spoken',
      'start',
      'next',
      'lobby',
      'song',
      'kartSetup',
      'pioneersSetup',
    ].includes(c.type)
  ) {
    if (v.role !== 'tv' && r.host !== p?.id) return fail('Only the host can do that.')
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
  if (c.type === 'ready') {
    if (r.phase !== 'intro') return fail('Wait for the instructions.')
    r.ready = r.ready.filter((id) => id !== p.id)
    if (c.on) r.ready.push(p.id)
    return {}
  }
  const change = play(r, p, c, now)
  if (!change.ignore && !change.error && !change.burst && !change.privateOnly) fastForward(r, now)
  return change
}

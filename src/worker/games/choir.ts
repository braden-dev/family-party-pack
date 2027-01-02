import { clamp } from '../../shared/catalog'
import {
  assignLanes,
  bellJam,
  harmony,
  missAfter,
  tapInterval,
  chart,
  encore,
  highway,
  hitWindow,
  latePacket,
  performanceAt,
  recordRing,
  songPool,
  type ChoirView,
  type Encore,
  type Ring,
} from '../../shared/games/choir'
import type { Player } from '../../shared/protocol'
import type { Command } from '../commands'
import {
  active,
  present,
  best,
  drawIndex,
  fail,
  finish,
  phase,
  plurality,
  points,
  shuffle,
  type Change,
  type Room,
} from '../state'

export type ChoirState = Omit<ChoirView, 'myVote'> & {
  votes: Record<string, Encore>
  lastJingle: Record<string, number>
  stats: Record<string, { perfect: number; clanks: number; shakes: number; last: number }>
}
function choirPoolKey(r: Room) {
  if (r.settings.content === 'mix') return 'choir:mix'
  return r.settings.theme === 'christmas' && r.settings.content !== 'general'
    ? 'choir:xmas'
    : 'choir'
}
export function begin(r: Room, now: number, prev?: ChoirState) {
  const pool = songPool(r.settings.theme, r.settings.content)
  r.game = {
    id: 'choir',
    song: pool[drawIndex(r, choirPoolKey(r), pool.length)],
    instrument: 'bells',
    shakers: prev?.shakers ?? [],
    lanes: [],
    stats: prev?.stats ?? {},
    votes: {},
    hits: [],
    clanks: {},
    away: {},
    excused: [],
    lastJingle: {},
    best: prev?.best ?? 0,
    performed: prev?.performed ?? 0,
    possible: prev?.possible ?? 0,
  }
  phase(r, 'setup', now)
  rosterChanged(r, r.game)
}
export function rosterChanged(r: Room, g: ChoirState, now = r.phaseStartedAt) {
  if (r.phase === 'song') {
    const elapsed = now - r.phaseStartedAt
    const online = new Set(active(r))
    for (const { id } of g.lanes) {
      if (!online.has(id)) g.away[id] ??= elapsed
      else if (g.away[id] !== undefined) {
        // Returning musicians keep earlier hits and misses. Only windows that
        // closed while the phone was away are forgiven.
        for (const n of highway(g)) {
          if (
            n.owner === id &&
            n.at + missAfter >= g.away[id] &&
            n.at + missAfter < elapsed &&
            !g.hits.includes(n.index)
          )
            g.excused.push(n.index)
        }
        delete g.away[id]
      }
    }
    return
  }
  // Lock lanes for the whole performance, including through reconnects.
  if (r.phase !== 'setup') return
  const ids = present(r)
  const bells = ids.filter((id) => !g.shakers.includes(id))
  // An all-kid group can still play the melody, one timed shake at a time.
  g.lanes = assignLanes(g.song, bells.length ? bells : ids)
}
export function view(g: ChoirState, id?: string): ChoirView {
  const { song, instrument, lanes, shakers, hits, clanks, best, performed, possible } = g
  return {
    id: 'choir',
    song,
    instrument,
    lanes,
    shakers,
    hits,
    clanks,
    away: g.away,
    excused: g.excused,
    roundPercent: g.roundPercent,
    best,
    performed,
    possible,
    myVote: id ? g.votes[id] : undefined,
  }
}
export function changeSong(r: Room, g: ChoirState, index: number) {
  g.song = index
  const pool = songPool(r.settings.theme, r.settings.content)
  const history = r.drawn?.[choirPoolKey(r)]
  const pos = pool.indexOf(index)
  if (history && pos >= 0) {
    history.pop()
    const existing = history.indexOf(pos)
    if (existing >= 0) history.splice(existing, 1)
    history.push(pos)
  }
  rosterChanged(r, g)
}
export function next(r: Room, g: ChoirState, now: number) {
  if (r.phase === 'setup') {
    if (r.round === 2) g.instrument = plurality(Object.values(g.votes)) ?? shuffle(encore)[0]
    rosterChanged(r, g)
    phase(r, 'song', now, chart(g.song, g.instrument, g.lanes.length).duration / 1000)
    for (const stats of Object.values(g.stats)) stats.last = -1000
    rosterChanged(r, g, now)
  } else if (r.phase === 'song') {
    const result = performanceAt(g, highway(g), now - r.phaseStartedAt)
    g.roundPercent = harmony(result.performed, result.possible)
    g.possible += result.possible
    g.performed += result.performed
    phase(r, 'rating', now, 7)
  } else if (r.round === 1) {
    r.round++
    begin(r, now, g)
  } else {
    finish(r, now, [
      best(g.stats, 'Golden Timing', (s) => s.perfect, 'perfect'),
      best(g.stats, 'Enthusiastic Clanker', (s) => s.clanks, 'clanks'),
      best(g.stats, 'Sleigh Bell MVP', (s) => s.shakes, 'jingles'),
    ])
  }
}
export function play(r: Room, g: ChoirState, p: Player, c: Command, now: number): Change {
  const id = p.id
  if (r.phase === 'setup') {
    if (c.type === 'shaker') {
      g.shakers = g.shakers.filter((s) => s !== id)
      if (c.on) g.shakers.push(id)
      rosterChanged(r, g)
      return {}
    }
    if (c.type === 'instrument' && r.round === 2) {
      g.votes[id] = c.vote
      return {}
    }
  }
  if (r.phase !== 'song' || c.type !== 'ring') return fail('Ring when the music starts!')
  const shaker = g.shakers.includes(id)
  if (!shaker && !g.lanes.some((l) => l.id === id)) return fail('Join at the next setup!')
  const stats = (g.stats[id] ??= { perfect: 0, clanks: 0, shakes: 0, last: -1000 })
  // Phone time is ping-synchronized. Do not accept a late packet after
  // clients have declared the note a miss, or a replay of an earlier hit.
  const elapsed = clamp(c.at, now - latePacket, now + 45) - r.phaseStartedAt
  if (elapsed - stats.last < tapInterval(shaker) || elapsed < (g.clanks[id]?.jamUntil ?? 0))
    return { ignore: true }
  stats.last = elapsed
  const notes = highway(g)
  const offset = (note: { at: number }) => Math.abs(note.at - elapsed)
  const accompaniment = shaker && !g.lanes.some((lane) => lane.id === id)
  const target = notes
    .filter(
      (n) =>
        (accompaniment
          ? n.index > (g.lastJingle[id] ?? -1)
          : n.owner === id &&
            (shaker || n.bell === c.bell) &&
            !g.hits.includes(n.index) &&
            !g.excused.includes(n.index)) && offset(n) <= hitWindow,
    )
    .sort((a, b) => offset(a) - offset(b))[0]
  const ring: Ring = { id, bell: c.bell, grade: 'CLANK!', pitch: 0, points: 0, best: g.best }
  if (shaker && !target) return { ignore: true }
  if (target && accompaniment) {
    // Accompaniment has every beat available, not just one musician's share.
    // It cannot consume somebody else's note or inflate the choir's Harmony.
    g.lastJingle[id] = target.index
    ring.grade = 'JINGLE!'
    ring.points = 1
    stats.shakes++
  } else if (target) {
    const perfect = offset(target) <= 85
    ring.grade = perfect ? 'PERFECT!' : 'GOOD!'
    ring.pitch = target.pitch
    ring.index = target.index
    ring.points = shaker ? (perfect ? 10 : 6) : perfect ? 25 : 15
    if (shaker) stats.shakes++
    else if (perfect) stats.perfect++
  } else {
    stats.clanks++
    ring.jamUntil = elapsed + bellJam
    ring.points = p.score ? -Math.min(10, p.score) : 0
  }
  recordRing(g, ring)
  if (ring.index !== undefined) {
    g.best = Math.max(g.best, performanceAt(g, notes, now - r.phaseStartedAt).streak)
    ring.best = g.best
  }
  points(r, id, ring.points)
  return { burst: { type: 'ring', ring, score: p.score } }
}

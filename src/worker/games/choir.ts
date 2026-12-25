import { clamp } from '../../shared/catalog'
import {
  assignLanes,
  chart,
  countsForFamily,
  encore,
  highway,
  songs,
  type ChoirView,
  type Encore,
  type Grade,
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
  stats: Record<string, { perfect: number; clangs: number; shakes: number; last: number }>
  lastHit: number
}
export function begin(r: Room, now: number, prev?: ChoirState) {
  const song = drawIndex(r, 'choir', songs.length),
    shakers = prev?.shakers ?? []
  const lanes = assignLanes(
    song,
    present(r).filter((id) => !shakers.includes(id)),
  )
  r.game = {
    id: 'choir',
    song,
    absences: {},
    instrument: 'bells',
    shakers,
    lanes,
    stats: prev?.stats ?? {},
    votes: {},
    hits: [],
    streak: 0,
    best: prev?.best ?? 0,
    lastHit: -1,
    performed: prev?.performed ?? 0,
    possible: prev?.possible ?? 0,
  }
  phase(r, 'setup', now, 15)
}
export function rosterChanged(r: Room, g: ChoirState, now: number) {
  const ids = r.phase === 'setup' ? present(r) : active(r)
  if (r.phase === 'setup') {
    g.lanes = assignLanes(
      g.song,
      ids.filter((id) => !g.shakers.includes(id)),
    )
  } else if (r.phase === 'song') {
    const elapsed = now - r.phaseStartedAt
    for (const { id } of g.lanes) {
      const spans = (g.absences[id] ??= [])
      const last = spans.at(-1)
      if (!ids.includes(id) && (!last || last.until !== undefined)) spans.push({ from: elapsed })
      if (ids.includes(id) && last && last.until === undefined) last.until = elapsed
    }
    // Keep existing lanes fixed through disconnects. A new arrival can
    // immediately jingle without moving anyone else's upcoming notes.
    for (const id of ids)
      if (!g.lanes.some((l) => l.id === id) && !g.shakers.includes(id)) g.shakers.push(id)
  }
}
export function view(g: ChoirState, id?: string): ChoirView {
  return {
    id: 'choir',
    song: g.song,
    instrument: g.instrument,
    lanes: g.lanes,
    shakers: g.shakers,
    absences: g.absences,
    myVote: id ? g.votes[id] : undefined,
    hits: g.hits,
    streak: g.streak,
    best: g.best,
    performed: g.performed,
    possible: g.possible,
  }
}
export function changeSong(r: Room, g: ChoirState, index: number) {
  g.song = index
  // An explicit host choice takes precedence over the rotation.
  const history = r.drawn?.choir
  if (history) {
    history.pop()
    const existing = history.indexOf(index)
    if (existing >= 0) history.splice(existing, 1)
    history.push(index)
  }
  rosterChanged(r, g, r.phaseStartedAt)
}
export function next(r: Room, g: ChoirState, now: number) {
  if (r.phase === 'setup') {
    if (r.round === 2) g.instrument = plurality(Object.values(g.votes)) ?? shuffle(encore)[0]
    rosterChanged(r, g, r.phaseStartedAt)
    phase(r, 'song', now, chart(g.song, g.instrument).duration / 1000)
  } else if (r.phase === 'song') {
    const notes = highway(g),
      hits = new Set(g.hits)
    g.possible += notes.filter(
      (n) => n.at < now - r.phaseStartedAt + 300 && countsForFamily(g, notes, n, hits),
    ).length
    g.performed += g.hits.length
    phase(r, 'rating', now, 7)
  } else if (r.round === 1) {
    r.round++
    begin(r, now, g)
  } else {
    finish(r, now, [
      best(g.stats, 'Golden Timing', (s) => s.perfect, 'perfect'),
      best(g.stats, 'Enthusiastic Clanger', (s) => s.clangs, 'clangs'),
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
      rosterChanged(r, g, r.phaseStartedAt)
      return {}
    }
    if (c.type === 'instrument' && r.round === 2) {
      g.votes[id] = c.vote
      return {}
    }
  }
  if (r.phase !== 'song' || c.type !== 'ring') return fail('Ring when the music starts!')
  const stats = (g.stats[id] ??= { perfect: 0, clangs: 0, shakes: 0, last: -1000 })
  const shaker = g.shakers.includes(id)
  if (now - stats.last < (shaker ? 240 : 110)) return { ignore: true }
  stats.last = now
  let grade: Grade = 'Jingle!',
    pitch = 0,
    index: number | undefined,
    score = 2
  if (shaker) {
    stats.shakes++
  } else {
    const events = highway(g)
    // The phone clock is aligned using a ping round trip. Bound the correction
    // so a forged timestamp cannot replay earlier notes or reach future ones.
    const elapsed = clamp(c.at, now - 220, now + 45) - r.phaseStartedAt
    const hit = new Set(g.hits)
    const mine = events.filter((n) => n.owner === id && !hit.has(n.index))
    const offset = (n: { at: number }) => Math.abs(elapsed - n.at)
    const closest = mine.reduce<(typeof mine)[number] | undefined>(
      (a, b) => (!a || offset(b) < offset(a) ? b : a),
      undefined,
    )
    if (closest && offset(closest) <= 240) {
      pitch = closest.pitch
      index = closest.index
      const perfect = offset(closest) <= 105
      grade = perfect ? 'Perfect!' : 'Good!'
      if (perfect) stats.perfect++
      score = perfect ? 25 : 15
      if (
        events
          .slice(g.lastHit + 1, index)
          .some((n) => !hit.has(n.index) && countsForFamily(g, events, n, hit))
      )
        g.streak = 0
      g.lastHit = Math.max(g.lastHit, index)
      g.hits.push(index)
      g.streak++
      g.best = Math.max(g.best, g.streak)
    } else {
      grade = 'Clang!'
      pitch = g.lanes.find((l) => l.id === id)?.pitches[0] ?? 60
      score = 0
      stats.clangs++
    }
  }
  points(r, id, score)
  return {
    burst: {
      type: 'ring',
      ring: { id, pitch, index, grade, points: score, streak: g.streak },
      score: p.score,
    },
  }
}

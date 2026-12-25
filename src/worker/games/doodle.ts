import {
  hang,
  launch,
  modifiers,
  type DoodleView,
  type Modifier,
  type Ornament,
} from '../../shared/games/doodle'
import type { Command } from '../commands'
import {
  present,
  artEntry,
  best,
  fail,
  finish,
  phase,
  points,
  progress,
  shuffle,
  type Change,
  type Room,
} from '../state'
import type { Player } from '../../shared/protocol'

type Stats = {
  tosses: number
  misses: number
  tree: number
  bandit: number
  gifts: number
  last: number
}
export type DoodleState = {
  id: 'doodle'
  sketchTurn: number
  modifiers: Modifier[]
  drafts: Record<string, string>
  drawings: Record<string, string>
  stats: Record<string, Stats>
  gallery: Ornament[]
  hits: number
  goal: number
}
export function begin(r: Room, now: number) {
  r.game = {
    id: 'doodle',
    sketchTurn: r.turn + 1,
    modifiers: shuffle(modifiers),
    drafts: {},
    drawings: {},
    stats: {},
    gallery: [],
    hits: 0,
    goal: 1,
  }
  phase(r, 'sketch', now, 20)
}
export const readiness = (r: Room, g: DoodleState) => progress(present(r), (id) => !!g.drawings[id])
export function view(r: Room, g: DoodleState, id?: string): DoodleView {
  return {
    id: g.id,
    modifier: g.modifiers[r.round - 1],
    mine: id ? g.drawings[id] : undefined,
    draft: id ? g.drafts[id] : undefined,
    drawings: id ? undefined : g.drawings,
    gallery: id ? [] : g.gallery,
    hits: g.hits,
    goal: g.goal,
    ...readiness(r, g),
  }
}
export function next(r: Room, g: DoodleState, now: number) {
  if (r.phase === 'wave') {
    if (r.round === 3) {
      finish(r, now, [
        best(g.stats, 'Tree Decorator', (s) => s.tree, 'hung'),
        best(g.stats, 'Bandit Bonker', (s) => s.bandit, 'bonks'),
        best(g.stats, 'Most Enthusiastic Flinger', (s) => s.tosses, 'tosses'),
      ])
    } else {
      r.round++
      phase(r, 'interlude', now, 6)
    }
    return
  }
  if (r.phase === 'sketch') {
    g.drawings = { ...g.drafts, ...g.drawings }
    g.drafts = {}
  }
  g.goal = Math.max(1, present(r).length) * 22
  g.hits = 0
  phase(r, 'wave', now, 40)
}
export function play(r: Room, g: DoodleState, p: Player, c: Command, now: number): Change {
  const { id } = p
  if (c.type === 'eraseDraft' && r.phase === 'sketch') {
    delete g.drafts[id]
    return { privateOnly: true }
  }
  if (c.type === 'drawing') {
    const art = artEntry(r, c.png)
    if (c.draft && r.phase === 'sketch') {
      if (g.drawings[id]) return { ignore: true }
      g.drafts[id] = art.id
      return { art, privateOnly: true }
    }
    if (c.draft && g.drawings[id]) return { ignore: true }
    delete g.drafts[id]
    g.drawings[id] = art.id
    return { art }
  }
  if (c.type !== 'throw' || r.phase !== 'wave') return fail('Wait for the next toss!')
  const stats = (g.stats[id] ??= { tosses: 0, misses: 0, tree: 0, bandit: 0, gifts: 0, last: -1000 })
  if (now - stats.last < (c.tap ? 700 : 250)) return { ignore: true }
  stats.last = now
  stats.tosses++
  const path = launch({
    id,
    art: g.drawings[id],
    wave: r.round,
    modifier: g.modifiers[r.round - 1],
    now,
    start: r.phaseStartedAt,
    aim: c.aim,
    power: c.power,
    tap: c.tap,
    misses: stats.misses,
    random: Math.random(),
  })
  stats.misses = path.hit ? 0 : stats.misses + 1
  if (path.hit) {
    g.hits++
    if (r.round === 1) {
      stats.tree++
      g.gallery = hang(g.gallery, path)
    } else if (r.round === 2) stats.bandit++
    else stats.gifts++
    points(r, id, path.points)
  }
  return { burst: { type: 'toss', path, score: p.score, hits: g.hits } }
}

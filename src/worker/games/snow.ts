import {
  paradeDuration,
  parts,
  themes,
  type Part,
  type PartArt,
  type Snowman,
  type SnowView,
} from '../../shared/games/snow'
import type { Player } from '../../shared/protocol'
import type { Command } from '../commands'
import {
  present,
  artEntry,
  best,
  drawIndex,
  fail,
  finish,
  phase,
  plurality,
  points,
  progress,
  shuffle,
  type Change,
  type Room,
} from '../state'

export type SnowState = {
  id: 'snow'
  theme: string
  assignments: Record<string, Part[]>
  made: Record<string, Partial<Record<Part, PartArt>>>
  drafts: Record<string, Partial<Record<Part, PartArt>>>
  parade: Snowman[]
  votes: Record<string, number>
  winner?: number
  stats: Record<string, { parts: number; votes: number; crowns: number }>
}
function assign(r: Room, g: SnowState) {
  const ids = present(r)
  for (const [i, id] of ids.entries()) {
    if (!g.assignments[id]) {
      const count = ids.length <= 4 ? 3 : ids.length <= 11 ? 2 : 1
      g.assignments[id] = Array.from({ length: count }, (_, j) => parts[(i + j + r.round - 1) % 3])
    }
  }
  // With one or two makers, give the missing pieces to the least busy elf.
  for (const part of parts) {
    if (!ids.length || ids.some((id) => g.assignments[id].includes(part))) continue
    const least = ids.reduce((a, b) => (g.assignments[a].length <= g.assignments[b].length ? a : b))
    g.assignments[least].push(part)
  }
}
export function joined(r: Room, g: SnowState) {
  if (r.phase === 'build') assign(r, g)
}
export function begin(r: Room, now: number, previous?: SnowState) {
  const g: SnowState = {
    id: 'snow',
    theme: themes[drawIndex(r, 'snow', themes.length)],
    assignments: {},
    made: {},
    drafts: {},
    parade: [],
    votes: {},
    stats: previous?.stats ?? {},
  }
  r.game = g
  assign(r, g)
  phase(r, 'build', now, present(r).length <= 11 ? 50 : 35)
}
export function readiness(r: Room, g: SnowState) {
  return progress(present(r), (id) =>
    r.phase === 'build'
      ? !!g.assignments[id]?.every((part) => !!g.made[id]?.[part])
      : g.votes[id] !== undefined,
  )
}
export function view(r: Room, g: SnowState, id?: string): SnowView {
  const crowned = r.phase === 'crown' || r.phase === 'awards'
  return {
    id: g.id,
    theme: g.theme,
    ...readiness(r, g),
    assigned: id ? (g.assignments[id] ?? []) : [],
    made: id ? (g.made[id] ?? {}) : {},
    drafts: id ? (g.drafts[id] ?? {}) : {},
    parade: r.phase === 'build' ? undefined : g.parade,
    myVote: id ? g.votes[id] : undefined,
    winner: crowned ? g.winner : undefined,
    counts: crowned
      ? g.parade.map((_, i) => Object.values(g.votes).filter((v) => v === i).length)
      : undefined,
  }
}
function assemble(g: SnowState) {
  const piles = parts.map((part) =>
    Object.entries(g.assignments)
      .filter(([, slots]) => slots.includes(part))
      .map(([id]) => (g.made[id]?.[part] ? { ...g.made[id][part], maker: id } : undefined)),
  )
  const size = Math.max(4, ...piles.map((p) => p.length))
  const makers = new Set(piles.flat().flatMap((piece) => (piece ? [piece.maker] : [])))
  let bestMix: Snowman[] = []
  let least = Infinity
  // Re-deal whole shuffled piles before reusing a piece. Prefer novel
  // combinations, a different maker for each part, and no empty entries.
  for (let attempt = 0; attempt < 32; attempt++) {
    const columns = piles.map((pile) => {
      const column = shuffle(pile)
      while (column.length < size) column.push(...(pile.length ? shuffle(pile) : [undefined]))
      return column
    })
    const parade: Snowman[] = []
    const seen = new Set<string>()
    let penalty = 0
    for (let i = 0; i < size; i++) {
      const man = {} as Snowman
      for (const [j, part] of parts.entries()) {
        const art = columns[j][i]
        // In a solo game the workshop makes three remixes, each retaining
        // at least one real part. The original always enters too.
        const replace = makers.size === 1 && i > 0 && i <= 3 && j === i - 1
        const original = columns[j][0]?.sticker ?? 0
        man[part] =
          art && !replace
            ? art
            : {
                sticker: (original + 1 + Math.floor(Math.random() * 7)) % 8,
                tint: Math.floor(Math.random() * 6),
              }
      }
      const people = new Set(parts.flatMap((part) => (man[part].maker ? [man[part].maker] : [])))
      penalty += Math.min(3, makers.size) - people.size
      if (!people.size) penalty += 10
      const key = parts.map((p) => [man[p].art, man[p].sticker, man[p].tint].join('.')).join('/')
      if (seen.has(key)) penalty += 6
      seen.add(key)
      parade.push(man)
    }
    if (penalty < least) {
      least = penalty
      bestMix = parade
    }
    if (!penalty) break
  }
  return shuffle(bestMix)
}
function stats(g: SnowState, id: string) {
  return (g.stats[id] ??= { parts: 0, votes: 0, crowns: 0 })
}
export function next(r: Room, g: SnowState, now: number) {
  if (r.phase === 'build') {
    for (const [id, drafts] of Object.entries(g.drafts)) {
      const made = (g.made[id] ??= {})
      for (const part of parts)
        if (!made[part] && drafts[part]) {
          made[part] = drafts[part]
          stats(g, id).parts++
          points(r, id, 10)
        }
    }
    g.drafts = {}
    g.parade = assemble(g)
    phase(r, 'parade', now, paradeDuration(g.parade.length) / 1000)
  } else if (r.phase === 'parade') {
    phase(r, 'voting', now, 20)
  } else if (r.phase === 'voting') {
    g.winner = plurality(Object.values(g.votes)) ?? 0
    g.parade.forEach((man, i) => {
      const count = Object.values(g.votes).filter((v) => v === i).length
      const makers = new Set(parts.map((part) => man[part].maker).filter((id) => id !== undefined))
      for (const id of makers) {
        const won = i === g.winner && count > 0
        points(r, id, count * 25 + (won ? 50 : 0))
        const s = stats(g, id)
        s.votes += count
        if (won) s.crowns++
      }
    })
    phase(r, 'crown', now, 7)
  } else if (r.round < r.rounds) {
    r.round++
    begin(r, now, g)
  } else {
    finish(r, now, [
      best(g.stats, 'Frost Royalty', (s) => s.crowns, 'crowns'),
      best(g.stats, 'Crowd Favorite', (s) => s.votes, 'votes'),
      best(g.stats, 'Busy Mittens', (s) => s.parts, 'parts'),
    ])
  }
}
export function play(r: Room, g: SnowState, { id }: Player, c: Command): Change {
  if (r.phase === 'build' && c.type === 'make' && g.assignments[id]?.includes(c.part)) {
    const made = (g.made[id] ??= {})
    if (made[c.part]) return fail('That part is already bundled up!')
    const art = c.png ? artEntry(r, c.png) : undefined
    const drafts = (g.drafts[id] ??= {})
    const piece = { sticker: c.sticker, tint: c.tint, art: art?.id }
    if (c.draft) {
      drafts[c.part] = piece
      return { art, privateOnly: true }
    }
    made[c.part] = piece
    delete drafts[c.part]
    stats(g, id).parts++
    points(r, id, 10)
    return { art }
  }
  if (r.phase === 'voting' && c.type === 'snowVote' && g.parade[c.index] && g.votes[id] === undefined) {
    g.votes[id] = c.index
    return {}
  }
  return fail('Wait for your turn in the parade.')
}

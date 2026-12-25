import {
  prompts,
  type Choice,
  type Picture,
  type Reveal,
  type SketchView,
} from '../../shared/games/sketch'
import type { Command, Player } from '../../shared/protocol'
import {
  artEntry,
  best,
  drawIndex,
  fail,
  finish,
  online,
  phase,
  points,
  present,
  progress,
  shuffle,
  type Change,
  type Room,
} from '../state'

type Option = { picture: Picture; author?: string; real?: boolean }
export type SketchState = {
  id: 'sketch'
  roster: string[]
  prompts: Record<string, number>
  drawings: Record<string, string>
  drafts: Record<string, string>
  show: string[]
  bluffs: Record<string, string>
  textDrafts: Record<string, string>
  options: Option[]
  votes: Record<string, number>
  likes: string[]
  stats: Record<string, { matches: number; fooled: number; correct: number; hearts: number }>
}
const artist = (r: Room, g: SketchState) => g.show[r.round - 1]
const normalized = (s: string) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

export function begin(r: Room, now: number) {
  const roster = present(r)
  r.game = {
    id: 'sketch',
    roster,
    prompts: Object.fromEntries(roster.map((id, i) => [id, drawIndex(r, 'sketch', prompts.length, i)])),
    drawings: {},
    drafts: {},
    show: [],
    bluffs: {},
    textDrafts: {},
    options: [],
    votes: {},
    likes: [],
    stats: Object.fromEntries(
      roster.map((id) => [id, { matches: 0, fooled: 0, correct: 0, hearts: 0 }]),
    ),
  }
  phase(r, 'draw', now, 45)
}
export function readiness(r: Room, g: SketchState) {
  const ids = online(r, g.roster).filter((id) => id !== artist(r, g))
  return progress(ids, (id) =>
    r.phase === 'draw'
      ? !!g.drawings[id]
      : r.phase === 'bluff'
        ? !!g.bluffs[id]
        : g.votes[id] !== undefined,
  )
}
function card(r: Room, picture: Picture): Picture {
  return r.sketchMode === 'family' ? picture : { title: picture.title }
}
function choices(r: Room, g: SketchState) {
  const real = prompts[g.prompts[artist(r, g)]]
  const options: Option[] = [{ picture: real, real: true }]
  const used = new Set([normalized(real.title)])
  // A committed title takes priority over a disconnected player's partial draft.
  for (const [author, title] of Object.entries({ ...g.bluffs, ...g.textDrafts })) {
    if (used.has(normalized(title))) continue
    options.push({ author, picture: { title } })
    used.add(normalized(title))
  }
  // Never give away another artist's assignment with a decoy. Leave at least
  // three choices even on a phone that must hide its own entry.
  const dealt = new Set(Object.values(g.prompts))
  const alternatives = shuffle(prompts.filter((p, i) => !dealt.has(i) && !used.has(normalized(p.title))))
  const target = r.sketchMode === 'family' ? 4 : Math.max(4, g.roster.length)
  while (options.length < target && alternatives.length) options.push({ picture: alternatives.pop()! })
  g.options = shuffle(options)
}
function revealed(r: Room, g: SketchState): Reveal[] {
  return g.options
    .map(({ picture, author, real }, index) => ({
      choice: { index, ...card(r, picture) },
      real: !!real,
      author,
      voters: Object.keys(g.votes).filter((id) => g.votes[id] === index),
    }))
    .filter((x) => x.real || x.voters.length)
    .sort((a, b) => Number(a.real) - Number(b.real))
}

export function view(r: Room, g: SketchState, id?: string): SketchView {
  const who = artist(r, g)
  const view: SketchView = {
    id: g.id,
    mode: r.sketchMode,
    roster: g.roster,
    ...readiness(r, g),
    hearts: g.likes.length,
  }
  if (r.phase === 'draw' && id && g.roster.includes(id)) {
    view.prompt = card(r, prompts[g.prompts[id]])
    view.mine = g.drawings[id]
    view.draft = g.drafts[id]
  }
  if (r.phase === 'awards') {
    view.gallery = Object.entries(g.drawings).map(([artist, art]) => ({
      artist,
      art,
      title: prompts[g.prompts[artist]].title,
      hearts: g.stats[artist].hearts,
    }))
  } else if (who) {
    view.artist = who
    view.art = g.drawings[who]
    if (r.phase === 'bluff' && id) {
      view.myBluff = g.bluffs[id]
      view.textDraft = g.textDrafts[id]
    }
    if (r.phase === 'vote') {
      view.options = g.options.flatMap(({ author, picture }, index): Choice[] =>
        id && author === id ? [] : [{ index, ...card(r, picture) }],
      )
      if (id) view.myVote = g.votes[id]
    }
    if (r.phase === 'reveal') {
      view.reveals = revealed(r, g)
      view.liked = !!id && g.likes.includes(id)
    }
  }
  return view
}

function showtime(r: Room, g: SketchState, now: number) {
  g.likes = []
  g.bluffs = {}
  g.textDrafts = {}
  g.votes = {}
  g.options = []
  if (r.sketchMode === 'family') {
    choices(r, g)
    phase(r, 'vote', now, 25)
  } else phase(r, 'bluff', now, 35)
}
function awards(r: Room, g: SketchState, now: number) {
  finish(r, now, [
    best(g.stats, 'Master Artist', (s) => s.matches, 'matches'),
    r.sketchMode === 'bluff'
      ? best(g.stats, 'Smooth Bluffer', (s) => s.fooled, 'players fooled', 'player fooled')
      : best(g.stats, 'Eagle Eye', (s) => s.correct, 'correct guesses'),
    best(g.stats, 'Crowd Favorite', (s) => s.hearts, 'hearts'),
  ])
}
export function next(r: Room, g: SketchState, now: number) {
  switch (r.phase) {
    case 'draw':
      g.drawings = { ...g.drafts, ...g.drawings }
      g.drafts = {}
      g.show = shuffle(Object.keys(g.drawings)).slice(0, 6)
      r.rounds = Math.max(1, g.show.length)
      if (!g.show.length) return awards(r, g, now)
      return showtime(r, g, now)
    case 'bluff':
      choices(r, g)
      phase(r, 'vote', now, 25)
      return
    case 'vote': {
      const who = artist(r, g)
      for (const [id, index] of Object.entries(g.votes)) {
        const { real, author } = g.options[index]
        if (real) {
          g.stats[id].correct++
          g.stats[who].matches++
          points(r, id, 100)
          points(r, who, 50)
        } else if (author) {
          g.stats[author].fooled++
          points(r, author, 100)
        }
      }
      phase(r, 'reveal', now, 12)
      return
    }
    case 'reveal':
      if (r.round === r.rounds) return awards(r, g, now)
      r.round++
      showtime(r, g, now)
  }
}
export function play(r: Room, g: SketchState, { id }: Player, c: Command, now: number): Change {
  if (!g.roster.includes(id)) return fail('You can draw in the next game!')
  if (r.phase === 'draw' && !g.drawings[id]) {
    if (c.type === 'eraseDraft') {
      delete g.drafts[id]
      return { privateOnly: true }
    }
    if (c.type === 'drawing') {
      const art = artEntry(r, c.png)
      if (c.draft) g.drafts[id] = art.id
      else {
        g.drawings[id] = art.id
        delete g.drafts[id]
      }
      return { art, privateOnly: c.draft }
    }
  }
  const who = artist(r, g)
  if (id === who) return fail('It’s your masterpiece. Let the others guess!')
  if (r.phase === 'bluff' && c.type === 'bluff' && !g.bluffs[id]) {
    const title = normalized(c.text)
    // Invalid draft edits clear stale text. A rejected submission itself
    // must not mutate state behind a private error response.
    if (c.draft) delete g.textDrafts[id]
    if (!title) return c.draft ? { privateOnly: true } : fail('Try a title with a few words!')
    if (title === normalized(prompts[g.prompts[who]].title))
      return c.draft ? { privateOnly: true } : fail("Whoa, that's the REAL prompt! Write a sneaky fake!")
    if (Object.values(g.bluffs).some((s) => normalized(s) === title))
      return c.draft ? { privateOnly: true } : fail('Someone beat you to that one! Try another title.')
    if (c.draft) {
      g.textDrafts[id] = c.text
      return { privateOnly: true }
    }
    delete g.textDrafts[id]
    g.bluffs[id] = c.text
    return {}
  }
  if (
    r.phase === 'vote' &&
    c.type === 'sketchVote' &&
    g.votes[id] === undefined &&
    g.options[c.index] &&
    g.options[c.index].author !== id
  ) {
    if (now < r.phaseStartedAt + 700) return { ignore: true }
    g.votes[id] = c.index
    return {}
  }
  if (r.phase === 'reveal' && c.type === 'heart' && !g.likes.includes(id)) {
    g.likes.push(id)
    g.stats[who].hearts++
    return {}
  }
  return fail('Hold that thought for the next drawing!')
}

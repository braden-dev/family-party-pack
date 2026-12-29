import {
  prompts,
  revealSeconds,
  type Choice,
  type Picture,
  type Reveal,
  type SketchView,
} from '../../shared/games/sketch'
import type { Command, Player } from '../../shared/protocol'
import {
  artEntry,
  best,
  drawThemed,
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
import { contentThemes } from '../../shared/themes'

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
const promptTags = prompts.map((p) => p.theme)
const artist = (r: Room, g: SketchState) => g.show[r.round - 1]
const stopWords = new Set(
  'a an the to in into on of at by for and or with from is it its his her their your my'.split(' '),
)
function words(text: string) {
  return (
    text
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  )
}
const meaningful = (tokens: string[]) => tokens.filter((word) => !stopWords.has(word))
// Only two edits matter. Keep one row of the Levenshtein table (titles are ≤42 characters).
function withinTwo(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return false
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1]
    for (let j = 0; j < b.length; j++)
      next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + Number(a[i] !== b[j])))
    row = next
  }
  return row[b.length] <= 2
}
export function tooClose(a: string, b: string) {
  const originalA = words(a),
    originalB = words(b)
  const tokensA = meaningful(originalA),
    tokensB = meaningful(originalB)
  const left = new Set(tokensA),
    right = new Set(tokensB)
  const overlap = [...left].filter((word) => right.has(word)).length
  // Also compare the original text with spaces removed, since joining all
  // words would otherwise disguise the articles and defeat the token filter.
  return (
    overlap >= 0.6 * Math.min(left.size, right.size) ||
    withinTwo(tokensA.join(''), tokensB.join('')) ||
    withinTwo(originalA.join(''), originalB.join(''))
  )
}
const sentenceCase = (text: string) =>
  text
    .toLowerCase()
    .replace(/\p{L}/u, (first) => first.toUpperCase())
    .replace(
      /\b(santa|grandma|christmas|grandpa|rudolph|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gu,
      (word) => word[0].toUpperCase() + word.slice(1),
    )
const newStats = () => ({ matches: 0, fooled: 0, correct: 0, hearts: 0 })

export function begin(r: Room, now: number) {
  const roster = present(r)
  r.game = {
    id: 'sketch',
    roster,
    prompts: Object.fromEntries(roster.map((id) => [id, drawThemed(r, 'sketch', promptTags)])),
    drawings: {},
    drafts: {},
    show: [],
    bluffs: {},
    textDrafts: {},
    options: [],
    votes: {},
    likes: [],
    stats: Object.fromEntries(roster.map((id) => [id, newStats()])),
  }
  phase(r, 'draw', now)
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
  // Moving on accepts valid unfinished titles under the same collision rules as Submit.
  for (const [author, text] of Object.entries(g.textDrafts)) {
    if (g.bluffs[author] || !meaningful(words(text)).length) continue
    if ([real.title, ...Object.values(g.bluffs)].some((title) => tooClose(text, title))) continue
    g.bluffs[author] = sentenceCase(text)
  }
  g.textDrafts = {}
  for (const [author, title] of Object.entries(g.bluffs)) options.push({ author, picture: { title } })
  const allowed = contentThemes(r.settings)
  const dealt = new Set(Object.values(g.prompts))
  const alternatives = shuffle(
    prompts.filter(
      (p, i) =>
        allowed.includes(promptTags[i]) &&
        !dealt.has(i) &&
        !options.some((o) => tooClose(p.title, o.picture.title)),
    ),
  )
  const sameSubject = (p: Picture) => p.icons?.[0] === real.icons?.[0]
  if (r.sketchMode === 'family') {
    // Give young readers a reason to look at the second picture clue.
    const match = alternatives.findIndex(sameSubject)
    if (match >= 0) options.push({ picture: alternatives.splice(match, 1)[0] })
  } else {
    alternatives.sort((a, b) => Number(sameSubject(a)) - Number(sameSubject(b)))
  }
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
    .sort((a, b) => Number(a.real) - Number(b.real) || a.voters.length - b.voters.length)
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
      const picked = new Set(Object.values(g.votes))
      view.unpicked = g.options.flatMap(({ author, picture }, index) =>
        author && !picked.has(index) ? [{ author, title: picture.title }] : [],
      )
      view.liked = !!id && g.likes.includes(id)
    }
  }
  return view
}

function showtime(r: Room, g: SketchState, now: number) {
  // Admit arrivals only between drawings, before the new voting pool is fixed.
  for (const id of present(r)) {
    if (g.roster.includes(id)) continue
    g.roster.push(id)
    g.stats[id] = newStats()
  }
  g.likes = []
  g.bluffs = {}
  g.textDrafts = {}
  g.votes = {}
  g.options = []
  if (r.sketchMode === 'family') {
    choices(r, g)
    phase(r, 'vote', now)
  } else phase(r, 'bluff', now)
}
function awards(r: Room, g: SketchState, now: number) {
  const misunderstood = g.show.filter((id) => !g.stats[id].matches)
  finish(r, now, [
    best(g.stats, 'Master Artist', (s) => s.matches, 'matches'),
    r.sketchMode === 'bluff'
      ? best(g.stats, 'Smooth Bluffer', (s) => s.fooled, 'players fooled', 'player fooled')
      : best(g.stats, 'Eagle Eye', (s) => s.correct, 'correct guesses'),
    best(g.stats, 'Crowd Favorite', (s) => s.hearts, 'hearts'),
    misunderstood.length
      ? { title: 'Misunderstood Genius', value: '0 matches', tied: misunderstood }
      : undefined,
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
      phase(r, 'vote', now)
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
      phase(r, 'reveal', now, revealSeconds(revealed(r, g).length))
      return
    }
    case 'reveal':
      if (r.round === r.rounds) return awards(r, g, now)
      r.round++
      showtime(r, g, now)
  }
}
export function play(r: Room, g: SketchState, { id }: Player, c: Command, now: number): Change {
  if (!g.roster.includes(id)) return fail('Jump in on the next drawing!')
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
    if (c.draft) {
      if (c.text) g.textDrafts[id] = c.text
      else delete g.textDrafts[id]
      return { privateOnly: true }
    }
    if (!meaningful(words(c.text)).length) return fail('Try a title with a few words!')
    // The reply must not identify whether a collision is real or another guest’s bluff.
    const reserved = [prompts[g.prompts[who]].title, ...Object.values(g.bluffs)]
    if (reserved.some((title) => tooClose(c.text, title)))
      return fail('Too close to another title! Try a different idea.')
    delete g.textDrafts[id]
    g.bluffs[id] = sentenceCase(c.text)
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

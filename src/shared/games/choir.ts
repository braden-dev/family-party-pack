// Monophonic, transposed bell charts. The source scans and editions are
// listed in MUSIC.md. A dash sustains the preceding beat and a dot is a rest.
const degrees: Record<string, number> = {
  f: 53,
  g: 55,
  a: 57,
  b: 59,
  1: 60,
  2: 62,
  3: 64,
  4: 65,
  5: 67,
  6: 69,
  7: 71,
  8: 72,
}
const jingle = `g321 g--g g321 a--a a432 b--b 5542 3---
  g321 g--- g321 a--a a432 5555 6542 1---
  333- 333- 351- 23-- 4444 3333 3223 2-5-
  333- 333- 351- 23-- 4444 3333 5542 1---`
// Each line follows a system of the printed edition. Durations have
// been simplified to keep close consecutive notes playable on touch screens.
const deck = `5--4 3-2- 1-2- 3-1- 2342 3--2 1-b- 1---
  5--4 3-2- 1-2- 3-1- 2342 3--2 1-b- 1---
  2--3 4-2- 3--4 5-2- 3-34 5-8- 7-6- 5---
  5--4 3--2 1--2 3-1- 2642 5--4 3-2- 1---`
// The Wartburg score is in 2/4, eight sixteenths per measure.
const joy = `8---7--6 5-----4- 3---2--- 1-----5-
  6-----6- 7-----7- 8-----8- 8-7-6-5-
  4--32-8- 8-7-6-5- 4--32-2- 2-2-2-23
  4-----32 1-1-1-12 3-----21 1-8---6-
  5--43-4- 2---1--- 1-------`
// Eighth-note grid for the 6/8 verse and the common-time refrain.
const wassail = `g-ab-a g-ab-a g-22-2 2-----
  3-32-b 2--1-b a-ga-b 1---
  b-1- 2---5-3- 2---b-1- 2-2-5-3-
  2---b-1- 2---3-b- 1-a-g-f-
  g--ab-g- 1---b-1- 2---3-b- 1-a-g-f- g---`
// Public-domain year-round classics (indices 4-7) for non-Christmas themes.
const odeToJoy = `3-3- 4-5- 5-4- 3-2- 1-1- 2-3- 3--2 2---
  3-3- 4-5- 5-4- 3-2- 1-1- 2-3- 2--1 1---
  2-2- 3-1- 2-34 3-1- 2-34 3-2- 1-2- g---
  3-3- 4-5- 5-4- 3-2- 1-1- 2-3- 2--1 1---`
const saints = `1-3- 4-5- 5--1 3-4- 5--- 1-3- 4-5- 3-1-
  3-2- 2--3 3-2- 1--1 3-5- 5-4- 4--3 4-5-
  3-1- 2-1- 1-2- 3-4- 5--6 5-3- 1-3- 4-5-
  3-1- 3-2- 2-3- 2-1- 1-3- 5-6- 5-4- 3-2- 1---`
const twinkle = `1-1- 5-5- 6-6- 5--- 4-4- 3-3- 2-2- 1---
  5-5- 4-4- 3-3- 2--- 5-5- 4-4- 3-3- 2---
  1-1- 5-5- 6-6- 5--- 4-4- 3-3- 2-2- 1---
  5-4- 3-2- 1-2- 3-4- 5-6- 5-4- 3-2- 1---`
const yankee = `1-1- 2-3- 1-3- 2-g- 1-1- 2-3- 1--- b---
  1-1- 2-3- 4-3- 2-1- b-g- a-b- 1--- 1---
  a--b a-g- a-b- 1--- g--a g-f- g--- ----
  a--b a-g- a-b- 1-a- g-1- 2-b- 1--- 1---`
type Song = { title: string; music: string; step: number; holiday?: boolean }
export const songs: Song[] = [
  { title: 'Jingle Bells', music: jingle, step: 315, holiday: true },
  { title: 'Deck the Halls', music: deck, step: 315, holiday: true },
  { title: 'Joy to the World', music: joy, step: 244, holiday: true },
  { title: 'Here We Come A-Wassailing', music: wassail, step: 290, holiday: true },
  { title: 'Ode to Joy', music: odeToJoy, step: 310 },
  { title: 'When the Saints Go Marching In', music: saints, step: 290 },
  { title: 'Twinkle, Twinkle, Little Star', music: twinkle, step: 310 },
  { title: 'Yankee Doodle', music: yankee, step: 310 },
]
export function songPool(theme: string, content: string) {
  if (content === 'mix') return songs.map((_, i) => i)
  const holiday = theme === 'christmas' && content !== 'general'
  return songs.flatMap((s, i) => (Boolean(s.holiday) === holiday ? [i] : []))
}
export const encore = ['cats', 'chickens', 'retro', 'kazoo', 'turbo'] as const
export type Encore = (typeof encore)[number]
export type Instrument = 'bells' | Encore
export const instruments: Record<Instrument, string> = {
  bells: '🔔 Classic Bells',
  cats: '🐱 Meowing Cats',
  chickens: '🐔 Rubber Chickens',
  retro: '👾 Retro 8-Bit',
  kazoo: '🎺 Kazoo',
  turbo: '🚀 Turbo Bells',
}
export const bellColors = ['#ff615a', '#ffcf4a', '#58b9ff']
export const bellShapes = ['●', '▲', '★']
export const hitWindow = 185
export const bellJam = 450
export const tapInterval = (shaker: boolean) => (shaker ? 235 : 100)
// Allow the same bounded transit time on stage as at the server.
export const latePacket = 110
export const missAfter = hitWindow + latePacket

export type Lane = { id: string; pitches: number[]; mapping: Record<number, number> }
export type Grade = 'PERFECT!' | 'GOOD!' | 'CLANK!' | 'JINGLE!'
export type Ring = {
  id: string
  bell: number
  pitch: number
  grade: Grade
  index?: number
  jamUntil?: number
  points: number
  best: number
}
export type ChoirView = {
  id: 'choir'
  song: number
  instrument: Instrument
  lanes: Lane[]
  shakers: string[]
  myVote?: Encore
  hits: number[]
  clanks: Record<string, { count: number; reset: number; jamUntil: number }>
  away: Record<string, number>
  excused: number[]
  roundPercent?: number
  best: number
  performed: number
  possible: number
}
export const noteName = (pitch: number) =>
  'C D E F G A B'.split(' ')[[0, 2, 4, 5, 7, 9, 11].indexOf(pitch % 12)] + (Math.floor(pitch / 12) - 1)

// One verse. In large choirs, re-strike long held tones in relay so even
// the tenth musician has a turn every few seconds. Every strike needs a tap.
const prepared = songs.map(({ music, step }) => {
  const score = music.replace(/\s/g, '')
  const notes = Array.from(score).flatMap((symbol, i) =>
    degrees[symbol] ? [{ at: i * step, pitch: degrees[symbol] }] : [],
  )
  const relay = notes.flatMap(({ at, pitch }, i) => {
    const length = (notes[i + 1]?.at ?? score.length * step) - at
    const strikes = Math.ceil(length / 640)
    return Array.from({ length: strikes }, (_, j) => ({ at: at + (j * length) / strikes, pitch }))
  })
  return { notes, relay, length: score.length * step }
})
export function chart(song: number, instrument: Instrument, seats = 1) {
  const { notes, relay, length } = prepared[song]
  const scale = instrument === 'bells' ? 1 : instrument === 'turbo' ? 0.85 : 1.13
  return {
    notes: (seats > 5 ? relay : notes).map((n) => ({
      ...n,
      at: Math.round((instrument === 'turbo' ? 3200 * scale : 3200) + n.at * scale),
    })),
    duration:
      instrument === 'turbo' ? Math.round((5200 + length) * scale) : 5200 + Math.round(length * scale),
  }
}

// Deal successive notes around the choir. Assign the busiest three pitches
// to separate buttons and balance the rest between them. A given pitch always
// uses the same shape for that musician, even in a one-person choir. Each
// button is labelled with its next actual pitch, not a transposed substitute.
export function assignLanes(song: number, ids: string[]): Lane[] {
  const { notes } = chart(song, 'bells', ids.length)
  return ids.map((id, index) => {
    const mine = notes.filter((_, i) => i % ids.length === index)
    const counts = new Map<number, number>()
    for (const n of mine) counts.set(n.pitch, (counts.get(n.pitch) ?? 0) + 1)
    const ranked = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!)
    const pitches = ranked.slice(0, 3).sort((a, b) => a - b)
    const mapping: Record<number, number> = {}
    const loads = pitches.map((pitch, i) => {
      mapping[pitch] = i
      return counts.get(pitch)!
    })
    for (const pitch of ranked.slice(3)) {
      const bell = loads.indexOf(Math.min(...loads))
      mapping[pitch] = bell
      loads[bell] += counts.get(pitch)!
    }
    // Extra-large groups can have fewer than three distinct notes per seat.
    for (const { pitch } of notes) {
      if (pitches.length === 3) break
      if (!pitches.includes(pitch)) pitches.push(pitch)
    }
    return { id, pitches, mapping }
  })
}
export function highway({ song, instrument, lanes }: Pick<ChoirView, 'song' | 'instrument' | 'lanes'>) {
  if (!lanes.length) return []
  return chart(song, instrument, lanes.length).notes.map(({ at, pitch }, index) => {
    const lane = lanes[index % lanes.length]
    return { at, pitch, index, owner: lane.id, bell: lane.mapping[pitch] }
  })
}
export type Note = ReturnType<typeof highway>[number]
export function themedRating(percent: number, christmas: boolean) {
  return percent >= 90
    ? 'Carnegie Hall'
    : percent >= 75
      ? christmas
        ? 'Holiday Magic'
        : 'Standing Ovation'
      : percent >= 55
        ? 'Charming Trainwreck'
        : percent >= 35
          ? christmas
            ? 'Neighbors Called Ho-Ho-911'
            : 'Neighbors Called 911'
          : christmas
            ? 'BANNED FROM THE NORTH POLE!'
            : 'BANNED FROM THE STAGE!'
}
export function rating(percent: number) {
  return themedRating(percent, true)
}
export function harmony(hits: number, possible: number) {
  return possible === 0 ? 0 : Math.min(100, Math.round((100 * hits) / possible))
}

export const banned = (g: ChoirView) => harmony(g.performed, g.possible) < 35

// Misses are elapsed notes without a human hit. Derive them from the same
// clock on every screen and when scoring, with no per-note timer or sound.
export function performanceAt(
  g: Pick<ChoirView, 'hits' | 'clanks' | 'away' | 'excused'>,
  notes: Note[],
  elapsed: number,
  id?: string,
) {
  const hits = new Set(g.hits)
  let possible = 0,
    performed = 0,
    streak = 0
  const hitsByOwner = new Map<string, number>()
  const excused = new Set(g.excused)
  // A clank interrupts its owner's streak only. A missed note still breaks the ensemble's.
  const sinceClank = id ? new Set(g.hits.slice(g.clanks[id]?.reset ?? 0)) : hits
  const furthest = Math.max(-1, ...g.hits)
  for (const note of notes) {
    if (id && note.owner !== id) continue
    const hit = hits.has(note.index)
    if (!hit && (excused.has(note.index) || note.at + missAfter >= (g.away[note.owner] ?? Infinity)))
      continue
    if (hit) {
      hitsByOwner.set(note.owner, (hitsByOwner.get(note.owner) ?? 0) + 1)
      possible++
      performed++
      if (sinceClank.has(note.index)) streak++
    } else if (note.at + missAfter < elapsed) {
      possible++
      streak = 0
    } else if (note.index < furthest) {
      // Adjacent windows can overlap. Don't credit an uninterrupted streak
      // through a gap while the earlier strike may still be in transit.
      streak = 0
    }
  }
  // Each player's errors are capped at their own elapsed notes. Misses
  // already spent part of that allowance, so only their hits leave room
  // for extra clanks. Otherwise one silent, mashing lane can ban a duet.
  for (const [owner, count] of hitsByOwner) possible += Math.min(count, g.clanks[owner]?.count ?? 0)
  // Start the live meter full. A skipped performance still earns no rating credit.
  return { possible, performed, streak, percent: possible ? harmony(performed, possible) : 100 }
}

export function recordRing(g: ChoirView, ring: Ring) {
  if (ring.index !== undefined) g.hits.push(ring.index)
  if (ring.grade === 'CLANK!') {
    const count = (g.clanks[ring.id]?.count ?? 0) + 1
    g.clanks[ring.id] = { count, reset: g.hits.length, jamUntil: ring.jamUntil! }
  }
  g.best = Math.max(g.best, ring.best)
}

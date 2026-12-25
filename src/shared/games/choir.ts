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
type Song = { title: string; music: string; step: number; repeats: number }
export const songs: Song[] = [
  { title: 'Jingle Bells', music: jingle, step: 315, repeats: 2 },
  { title: 'Deck the Halls', music: deck, step: 315, repeats: 2 },
  { title: 'Joy to the World', music: joy, step: 244, repeats: 2 },
  { title: 'Here We Come A-Wassailing', music: wassail, step: 290, repeats: 2 },
]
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
export type Lane = { id: string; pitches: number[]; quotas?: number[] }
export type Absences = Record<string, { from: number; until?: number }[]>
export type Grade = 'Perfect!' | 'Good!' | 'Clang!' | 'Jingle!'
export type Ring = {
  id: string
  pitch: number
  grade: Grade
  index?: number
  points: number
  streak: number
}
export type ChoirView = {
  id: 'choir'
  song: number
  instrument: Instrument
  lanes: Lane[]
  shakers: string[]
  myVote?: Encore
  absences: Absences
  hits: number[]
  streak: number
  best: number
  performed: number
  possible: number
}
export const noteName = (pitch: number) =>
  'C D E F G A B'.split(' ')[[0, 2, 4, 5, 7, 9, 11].indexOf(pitch % 12)] + (Math.floor(pitch / 12) - 1)
export const pitchColor = (pitch: number) =>
  ['#ffd166', '#84edd1', '#f68ca6', '#a4cdff', '#d9a5ff', '#ffad70', '#afe58d', '#fff3ae'][
    [60, 62, 64, 65, 67, 69, 71, 72].indexOf(pitch)
  ] ?? '#c7d8ff'
const prepared = songs.map(({ music, step, repeats }) => {
  const score = music.replace(/\s/g, '').repeat(repeats)
  const notes = Array.from(score).flatMap((symbol, i) =>
    degrees[symbol] ? [{ at: 3200 + i * step, pitch: degrees[symbol] }] : [],
  )
  return { notes, duration: 5200 + score.length * step }
})
export function chart(song: number, instrument: Instrument) {
  const music = prepared[song]
  return instrument === 'turbo'
    ? { duration: music.duration * 0.8, notes: music.notes.map((n) => ({ ...n, at: n.at * 0.8 })) }
    : music
}

// Fit the written note counts into two-pitch parts, sharing busy pitches
// between seats. Pick the fullest balanced deal over nearby target sizes.
// With too few hands, any uncovered pitches belong to the ghost.
export function assignLanes(song: number, ids: string[]): Lane[] {
  if (!ids.length) return []
  const counts: Record<number, number> = {}
  for (const { pitch } of prepared[song].notes) counts[pitch] = (counts[pitch] ?? 0) + 1
  const pitches = Object.keys(counts)
    .map(Number)
    .sort((a, b) => counts[b] - counts[a])
  const total = pitches.slice(0, ids.length * 2).reduce((sum, p) => sum + counts[p], 0)
  let best: Lane[] = [],
    bestValue = -Infinity
  for (
    let target = Math.ceil(total / ids.length);
    target >= Math.max(1, Math.floor((total / ids.length) * 0.65));
    target--
  ) {
    const remaining = { ...counts }
    const lanes: Lane[] = []
    for (const id of ids) {
      const pool = pitches.filter((p) => remaining[p] > 0).sort((a, b) => remaining[a] - remaining[b])
      let pair = pool.slice(-2),
        cost = Infinity
      for (let i = 0; i < pool.length; i++) {
        const a = pool[i]
        for (let j = i; j < pool.length; j++) {
          const b = pool[j]
          const load = remaining[a] + (i === j ? 0 : remaining[b])
          const delta = load - target
          if (delta < 0) continue
          const fit = delta + (i === j ? 0 : 0.01)
          if (fit < cost) {
            cost = fit
            pair = i === j ? [a] : [a, b]
          }
        }
      }
      let left = target
      const lane: Required<Lane> = { id, pitches: [], quotas: [] }
      for (const p of pair) {
        const quota = Math.min(left, remaining[p])
        if (quota) {
          lane.pitches.push(p)
          lane.quotas.push(quota)
        }
        remaining[p] -= quota
        left -= quota
      }
      lanes.push(lane)
    }
    const loads = lanes.map((l) => l.quotas!.reduce((a, b) => a + b, 0))
    const spread = Math.max(...loads) - Math.min(...loads)
    const value = loads.reduce((a, b) => a + b, 0) - spread * 2
    if (value > bestValue && Math.min(...loads) > 0) {
      best = lanes
      bestValue = value
    }
  }
  return best
}
export function highway({ song, instrument, lanes }: Pick<ChoirView, 'song' | 'instrument' | 'lanes'>) {
  const notes = chart(song, instrument).notes
  const groups = new Map<number, { id?: string; quota: number; served: number }[]>()
  for (const pitch of new Set(notes.map((n) => n.pitch))) {
    const count = notes.filter((n) => n.pitch === pitch).length
    const group = lanes
      .filter((l) => l.pitches.includes(pitch))
      .map((l) => ({
        id: l.id,
        quota: l.quotas?.[l.pitches.indexOf(pitch)] ?? count,
        served: 0,
      }))
    const missing = count - group.reduce((sum, slot) => sum + slot.quota, 0)
    groups.set(pitch, missing > 0 ? [...group, { quota: missing, served: 0 }] : group)
  }
  return notes.map(({ at, pitch }, index) => {
    const group = groups.get(pitch)!
    const next = group.reduce((a, b) =>
      (a.served + 0.5) / a.quota <= (b.served + 0.5) / b.quota ? a : b,
    )
    next.served++
    return { at, pitch, index, owner: next.id }
  })
}
export function countsForFamily(
  g: Pick<ChoirView, 'absences'>,
  notes: Note[],
  note: Note,
  hits: Set<number>,
) {
  if (!note.owner) return false
  if (hits.has(note.index)) return true
  const away = g.absences[note.owner]?.some(
    (window) => note.at >= window.from && note.at < (window.until ?? Infinity),
  )
  return !away && !needsElf(notes, note, new Set([note.owner]), hits)
}
export function rating(percent: number) {
  return percent >= 85
    ? 'Carnegie Hall!'
    : percent >= 60
      ? 'Standing ovation!'
      : percent >= 28
        ? 'Charming chaos!'
        : 'BANNED FROM THE NORTH POLE!'
}
export function harmony(hits: number, possible: number) {
  return possible === 0 ? 100 : Math.min(100, Math.round((100 * hits) / possible))
}
export type Note = ReturnType<typeof highway>[number]
// For an idle bell, listen for two misses before the elf takes over.
// An absent seat or missing pitch is covered on the very first beat.
export function needsElf(notes: Note[], note: Note, connected: Set<string>, hits: Set<number>) {
  if (hits.has(note.index)) return false
  if (!note.owner || !connected.has(note.owner)) return true
  let missed = 0
  for (let i = note.index - 1; i >= 0; i--) {
    if (notes[i].owner !== note.owner) continue
    if (hits.has(i)) return false
    if (++missed === 2) return true
  }
  return false
}

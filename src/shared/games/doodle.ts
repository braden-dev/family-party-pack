import { clamp } from '../catalog'

export const waves = [
  { title: 'Trim the Tree', tip: 'Fill the glowing circles. Catch the moving star!' },
  { title: 'Cookie Bandit', tip: 'Bonk the raccoon before he steals the cookies!' },
  { title: 'Chimney Drop', tip: 'Watch the wind and land a gift in a chimney!' },
]
export const modifiers = ['Giant Doodles', 'Moon Gravity', 'Bouncy Jelly', 'Snowy Gust'] as const
export type Modifier = (typeof modifiers)[number]
export type Point = { x: number; y: number }
export type Target = Point & { r: number; star?: boolean }
export type Ornament = Point & { id: string; art?: string; star?: boolean; landed?: number }
export type Throw = {
  id: string
  art?: string
  at: number
  duration: number
  from: Point
  to: Point
  lift: number
  wind: number
  hit: boolean
  star: boolean
  points: number
  wave: number
}
export type DoodleView = {
  id: 'doodle'
  modifier: Modifier
  mine?: string
  draft?: string
  drawings?: Record<string, string>
  ready: number
  needed: number
  gallery: Ornament[]
  hits: number
  goal: number
}

// World coordinates are independent of screen size. The server and the stage
// use the same clock and geometry, so a toss lands where the player sees it.
export const world = { width: 1200, height: 650 }
export function targets(wave: number, ms: number): Target[] {
  const t = Math.max(0, ms / 1000)
  if (wave === 1) {
    const slots: Target[] = [{ x: 600 + Math.sin(t * 1.5) * 138, y: 92, r: 64, star: true }]
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < row + 2; i++)
        slots.push({
          x: 600 + (i - (row + 1) / 2) * 140,
          y: 205 + row * 106 + (i % 2) * 9,
          r: 57,
        })
    }
    return slots
  }
  if (wave === 2) {
    const hop = t / 2.35
    const position = [2, 0, 3, 1, 4, 2, 3, 0, 4, 1][Math.floor(hop) % 10]
    const rise = Math.min(1, Math.sin((hop % 1) * Math.PI) * 3)
    return [{ x: 172 + position * 214, y: 422 - rise * 150 + Math.sin(t * 5) * 9, r: 114 }]
  }
  return [165, 450, 748, 1030].map((x, i) => ({ x, y: [348, 409, 320, 386][i], r: 83 }))
}
export const breeze = (wave: number, modifier: Modifier, ms: number) =>
  (modifier === 'Snowy Gust' ? 104 : wave === 3 ? 48 : 0) * Math.sin(ms / 2600 + 0.6)

export function launch(input: {
  id: string
  art?: string
  wave: number
  modifier: Modifier
  now: number
  start: number
  aim: number
  power: number
  misses: number
  tap: boolean
  random: number
}): Throw {
  const { id, art, wave, modifier, now, start, aim, power, misses, tap, random } = input
  const duration = modifier === 'Moon Gravity' ? 1250 : 850
  const ms = now - start
  const goals = targets(wave, ms + duration)
  const wind = breeze(wave, modifier, ms)
  // A tap is deliberately forgiving. Flick angle steers, distance aims high.
  let to = {
    x: clamp(600 + aim * 540 + wind, 44, 1156),
    y: wave === 1 ? clamp(610 - power * 550, 64, 550) : 360,
  }
  if (tap) {
    const pick = goals[Math.floor(random * goals.length)]
    to = { x: pick.x + Math.sin(random * 47) * pick.r * 1.08 + wind * 0.3, y: pick.y }
  }
  if (!tap && wave === 2) {
    const visible = targets(wave, ms)[0]
    const offset = to.x - visible.x
    if (Math.abs(offset) < 156) to.x = goals[0].x + offset * 0.55
  }
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
  const target = goals.reduce((best, g) => (distance(to, g) < distance(to, best) ? g : best))
  if (wave !== 1) to.y = target.y
  const d = distance(to, target)
  const radius = target.r + (modifier === 'Giant Doodles' ? 32 : 4)
  const assist = misses >= 2
  const hit = d <= radius || assist
  if (hit) {
    const ratio = wave === 1 ? Math.min(0.65, 36 / Math.max(1, d)) : 0.14
    to = { x: target.x + (to.x - target.x) * ratio, y: target.y + (to.y - target.y) * ratio }
  }
  const star = hit && !!target.star
  const points = hit ? (star ? 50 : wave === 2 ? 25 : 20) * (tap ? 1 : 2) : 0
  return {
    id,
    art,
    wave,
    at: now,
    duration,
    from: { x: 600 - aim * 90, y: 674 },
    to,
    lift: Math.min(modifier === 'Moon Gravity' ? 370 : 235, to.y + 72),
    wind,
    hit,
    star,
    points,
  }
}
export function position(path: Throw, progress: number): Point {
  const t = clamp(progress, 0, 1)
  return {
    x: path.from.x + (path.to.x - path.from.x) * t + path.wind * Math.sin(t * Math.PI) * 0.65,
    y: path.from.y + (path.to.y - path.from.y) * t - 4 * path.lift * t * (1 - t),
  }
}

// Evict the oldest ornament from the most represented seat. A child who
// lands one toss is still on the keepsake tree at the end of the game.
export function hang(gallery: Ornament[], path: Throw) {
  const ornament = {
    ...(path.star ? { x: 600, y: 159 } : path.to),
    id: path.id,
    art: path.art,
    star: path.star,
    landed: path.at + path.duration,
  }
  const next = [...gallery, ornament]
  if (next.length > 48) {
    const counts: Record<string, number> = {}
    for (const o of next) counts[o.id] = (counts[o.id] ?? 0) + 1
    const highest = Math.max(...Object.values(counts))
    next.splice(
      next.findIndex((o) => counts[o.id] === highest),
      1,
    )
  }
  return next
}

// At the finale, find the closest free hook to each landing. A busy
// branch can't conceal a quieter player's ornament in the saved picture.
export function arrangeGallery(gallery: Ornament[]) {
  const rows =
    gallery.length <= 16
      ? [1, 2, 3, 4, 6]
      : gallery.length <= 28
        ? [1, 3, 5, 5, 6, 8]
        : [1, 4, 5, 6, 7, 7, 8, 10]
  const radius = rows.length === 5 ? 38 : rows.length === 6 ? 32 : 23
  const hooks = rows.flatMap((count, row) =>
    Array.from({ length: count }, (_, column) => ({
      x: 600 + (column - (count - 1) / 2) * Math.min(120, 590 / Math.max(count - 1, 1), radius * 2.8),
      y: 159 + (row * 374) / (rows.length - 1) + Math.sin(column * 3.7 + row) * 3,
    })),
  )
  return [...gallery]
    .sort((a, b) => Number(!!b.star) - Number(!!a.star))
    .map((o) => {
      const distance = (p: Point) => Math.hypot(o.x - p.x, o.y - p.y)
      let nearest = 0
      for (let i = 1; i < hooks.length; i++)
        if (distance(hooks[i]) < distance(hooks[nearest])) nearest = i
      return { ...o, ...hooks.splice(nearest, 1)[0], radius }
    })
}

export const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const validCode = (code: string) =>
  code.length === 4 && [...code].every((c) => alphabet.includes(c))
export const cheers = ['🎄', '😂', '❤️', '🔥', '❄️', '👏'] as const
export const avatars = [
  'Cozy Penguin',
  'Jolly Santa',
  'Sugar Cookie',
  'Rosy Reindeer',
  'Sprout the Elf',
  'Snowy Bear',
  'Peppermint Cat',
  'Snowball',
  'Cocoa Fox',
  'Merry Moose',
  'Starry Owl',
  'Mittens Bunny',
]
export const keys = ['doodle', 'snow', 'choir', 'sleigh', 'grinch', 'kart'] as const
export type GameId = (typeof keys)[number]
export const games = {
  doodle: {
    title: 'Doodle Toss',
    age: 4,
    minutes: 3,
    stars: 1,
    min: 1,
    hook: 'Flick your art onto the tree. Bonk a cookie thief!',
    steps: ['Draw or stamp', 'Swipe up to toss', 'Aim for the glow'],
    icons: ['🖍️', '☝️', '⭐'],
  },
  snow: {
    title: 'Snowbody Knows',
    age: 4,
    minutes: 4,
    stars: 1,
    min: 1,
    hook: 'Mix up snowman parts. Crown the funniest mashup!',
    steps: ['Make your part', 'Meet the mashups', 'Vote for the funniest'],
    icons: ['🎩', '⛄', '👑'],
  },
  choir: {
    title: 'The Terrible Bell Choir',
    age: 5,
    minutes: 4,
    stars: 2,
    min: 1,
    hook: 'Ring along to carols. Try it again with cats!',
    steps: ['Pick bell or shaker', 'Find your lane', 'Tap on the gold line'],
    icons: ['🔔', '👀', '👆'],
  },
  sleigh: {
    title: 'Sleigh Dilemmas',
    age: 7,
    minutes: 5,
    stars: 3,
    min: 2,
    hook: 'Predict the wild choice your family would make.',
    steps: ['Meet the hot seat', 'Guess their pick', 'See who knows them'],
    icons: ['🪑', '🤔', '🎉'],
  },
  grinch: {
    title: 'Grinch Undercover',
    age: 10,
    minutes: 6,
    stars: 4,
    min: 2,
    hook: 'Give a clue. Spot the bluffer before they steal!',
    steps: ['Peek in secret', 'Give a subtle clue', 'Catch the Grinch'],
    icons: ['🤫', '💬', '🕵️'],
  },
  kart: {
    title: 'Sleigh Kart Grand Prix',
    age: 5,
    minutes: '4–10',
    stars: 3,
    min: 1,
    hook: 'Drift, boost and race for the cup! Kid Smart-Steer included.',
    steps: ['Tilt or steer sideways', 'Drift, then let go', 'Grab gifts and fire!'],
    icons: ['🏎️', '🔥', '🎁'],
  },
} as const satisfies Record<
  GameId,
  {
    title: string
    age: number
    minutes: number | string
    stars: number
    min: number
    hook: string
    steps: readonly string[]
    icons: readonly string[]
  }
>
export const complexity = (id: GameId) => '★'.repeat(games[id].stars) + '☆'.repeat(4 - games[id].stars)
export const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))

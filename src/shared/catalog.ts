export const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const validCode = (code: string) =>
  code.length === 4 && [...code].every((c) => alphabet.includes(c))
export const cheers = ['🎄', '😂', '❤️', '🔥', '😱', '👏'] as const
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
export const keys = ['sketch', 'stocking', 'choir', 'sleigh', 'grinch', 'kart'] as const
export type GameId = (typeof keys)[number]
export const games = {
  sketch: {
    title: 'Sketch & Bluff',
    age: 4,
    minutes: 5,
    stars: 2,
    min: 2,
    hook: 'Draw silly holiday prompts — guess the real one or fool the room!',
    steps: ['Draw your secret prompt', 'Write a fake title for each picture', 'Spot the real title'],
    icons: ['🎨', '✏️', '🔍'],
    stakes:
      '+100 per player you fool or correct guess. Artists get +50 per correct guess. Most points wins!',
    summary: ['Draw the secret prompt on your phone.', 'Fool friends with fakes. Find the truth!'],
  },
  stocking: {
    title: 'Greedy Stocking',
    age: 4,
    minutes: 4,
    stars: 1,
    min: 1,
    hook: 'Grab gifts from the stocking — bank safe or get greedy and BUST!',
    steps: [
      'Split each gift with everyone still in',
      'Stay for more or bank & run',
      'Two matching traps wipe out your stash!',
    ],
    icons: ['🎁', '🏃', '💥'],
    stakes:
      'Split the floor loot. Bank alone in multiplayer for +25% (at least 10). Biggest vault after 5 rounds wins!',
    summary: ['Run to save your gifts or stay for more.', 'A repeat trap wipes out unbanked gifts!'],
  },
  choir: {
    title: 'The Terrible Bell Choir',
    age: 5,
    minutes: 4,
    stars: 2,
    min: 1,
    hook: 'Ring along to carols. Try it again with cats!',
    steps: [
      'Follow your three tracks',
      'Match the shape on the gold line',
      'Wrong bell? CLANK! Miss? Silence!',
    ],
    stakes:
      'Perfect +25 · Good +15 · Clank −10 and a short jam. Shake on the beat. Below 35% Harmony? Banned!',
    summary: ['Match the shape as it hits the gold line.', 'Misses and sour clanks cost Harmony!'],
    icons: ['🔔', '👀', '👆'],
  },
  sleigh: {
    title: 'Sleigh Dilemmas',
    age: 7,
    minutes: 5,
    stars: 3,
    min: 2,
    hook: 'Predict the wild choice your family would make.',
    steps: ['One player takes the Hot Seat', 'Everyone predicts their pick', 'Watch the answers flip'],
    stakes:
      'Match for +100 each in pairs. Larger group? Hot Seat gets +50 per match (max 200), or +50 for fooling 3+ guessers!',
    summary: ['In the Hot Seat? Choose your favorite.', 'Everyone else guesses for +100!'],
    icons: ['🪑', '🤔', '🎉'],
  },
  grinch: {
    title: 'Grinch Undercover',
    age: 10,
    minutes: 6,
    stars: 4,
    min: 2,
    hook: 'Give a clue. Spot the bluffer before they steal!',
    steps: ['Peek at your secret role', 'Give a clue or bluff', 'Vote to catch a Grinch'],
    stakes:
      'Stop the steal for +100 each. Voted for the caught Grinch? +50 extra! Escape +200 · Steal +150.',
    summary: ['Give a clue without saying the word.', 'Vote for a bluffer or steal if caught!'],
    icons: ['🤫', '💬', '🕵️'],
  },
  kart: {
    title: 'Sleigh Kart Grand Prix',
    age: 5,
    minutes: '4–10',
    stars: 3,
    min: 1,
    hook: 'Drift, boost and race for the cup! Kid Assist keeps you on track.',
    steps: [
      'Tilt or drag to steer',
      'Drift through turns, then release to boost',
      'Grab gifts and tap Item to fire',
    ],
    stakes: 'Finish 1st to 6th for 15, 12, 10, 8, 6 or 4 points. Most points wins. Falls cost time!',
    summary: ['Steer by touch or tilt. Hold Drift to turn.', 'Release for a boost. Tap Item to fire!'],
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
    stakes: string
    summary: readonly string[]
  }
>
export const complexity = (id: GameId) => '★'.repeat(games[id].stars) + '☆'.repeat(4 - games[id].stars)
export const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))

export const familyGuide = {
  steps: ['Draw the two pictures together', 'Look at the artwork on TV', 'Tap the matching picture'],
  icons: ['🎨', '👀', '👆'],
  stakes: 'Correct guess +100. Artist +50 per match. Wrong guesses earn nothing. Most points wins!',
  summary: ['Draw your secret picture on your phone.', 'Tap the matching picture to win points!'],
}

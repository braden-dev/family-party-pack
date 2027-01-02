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
export const keys = [
  'kart',
  'feud',
  'wheel',
  'taboo',
  'trivia',
  'sketch',
  'stocking',
  'choir',
  'sleigh',
  'grinch',
  'pioneers',
] as const
export type GameId = (typeof keys)[number]
// Three lines each: the goal, the twist, how you win. Nothing else on the intro.
const feud = [
  'Guess the most popular answers to a survey.',
  'Three strikes and the other team can steal it all.',
  'Round 4 pays double. Highest score wins.',
] as const
const wheel = [
  'Spin, call letters and solve the puzzle.',
  'Hit Bankrupt and this round’s cash is gone.',
  'Only the solver keeps their cash. Most money wins.',
] as const
const taboo = [
  'Get your team to say the word before time runs out.',
  'Five words are off-limits, and the other team is listening.',
  'Correct +1. Buzzed −1. Highest score wins.',
] as const
const trivia = [
  'Take your time. Quick answers earn a bonus.',
  'The room votes on what comes next.',
  'Bet up to everything on the final question. Top score wins.',
] as const
const classics = {
  feud: {
    title: 'Holiday Feud',
    age: 6,
    minutes: 6,
    stars: 2,
    min: 2,
    hook: 'We surveyed the North Pole. What did they say?',
    steps: feud,
    summary: feud,
    stakes: '',
    icons: ['📋', '❌', '🏆'],
  },
  wheel: {
    title: 'Wheel of Noel',
    age: 8,
    minutes: 7,
    stars: 2,
    min: 2,
    hook: 'Big wheel. Missing letters. One very rude Bankrupt.',
    steps: wheel,
    summary: wheel,
    stakes: '',
    icons: ['🎡', '💀', '💰'],
  },
  taboo: {
    title: 'Festive Taboo',
    age: 10,
    minutes: 6,
    stars: 3,
    min: 2,
    hook: 'Describe a snowman without saying “carrot.” Good luck.',
    steps: taboo,
    summary: taboo,
    stakes: '',
    icons: ['💬', '🚨', '🏆'],
  },
  trivia: {
    title: 'Grand Trivia Night',
    age: 8,
    minutes: 6,
    stars: 2,
    min: 1,
    hook: 'Seven decades, eight categories, one reckless final bet.',
    steps: trivia,
    summary: trivia,
    stakes: '',
    icons: ['⚡', '🗳️', '🎲'],
  },
} as const

export const games = {
  ...classics,
  sketch: {
    title: 'Sketch & Bluff',
    age: 4,
    minutes: 5,
    stars: 2,
    min: 2,
    hook: 'Draw silly holiday prompts — guess the real one or fool the room!',
    steps: [
      'Draw your secret prompt.',
      'Write a fake title for each picture.',
      'Score for spotting the truth or fooling friends.',
    ],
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
      'Split each gift with everyone still in.',
      'Bank your share or stay for more.',
      'A repeat trap wipes out unbanked gifts!',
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
      'Watch the shapes on your three tracks.',
      'Tap the matching bell at the gold line.',
      'Keep Harmony above 35% to stay on stage!',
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
    steps: [
      'One player takes the Hot Seat.',
      'Everyone else predicts their pick.',
      'Match their answer for 100 points.',
    ],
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
    steps: [
      'Give a clue without saying the secret word.',
      'Grinch? Bluff your way through.',
      'Catch a Grinch before they steal the word!',
    ],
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
      'Steer with the stick or tilt. Acceleration is automatic!',
      'Hold Drift into turns, then release to boost',
      'Tap Item to fire. Hold Brake / Rev to back up',
    ],
    stakes:
      'Finish 1st to 6th for 15, 12, 10, 8, 6 or 4 points. Most points wins. Off-road slows you down!',
    summary: [
      'Steer with the stick or tilt. Hold Drift on 2 for Rocket Start!',
      'Release Drift to boost. Tap Item to fire!',
    ],
    icons: ['🏎️', '🔥', '🎁'],
  },
  pioneers: {
    title: 'North Pole Pioneers',
    age: 8,
    minutes: '30–60',
    stars: 4,
    min: 1,
    hook: 'Settle the snow, swap the sheep and blame the dice.',
    steps: [
      'Roll for resources. Your towns collect from the tiles they touch.',
      'Trade, then build roads, settlements and cities.',
      'Roll a 7 and the robber moves. First to the target wins!',
    ],
    icons: ['🎲', '🏠', '🏆'],
    stakes:
      'Settlement 1. City 2. Longest Road 2. Largest Army 2. Hidden cards 1 each. Win on your own turn!',
    summary: ['Collect, trade and build on your turn.', 'First to the target score wins!'],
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
  steps: [
    'Draw the picture on your phone.',
    'Look at the artwork.',
    'Tap the matching picture to score.',
  ],
  icons: ['🎨', '👀', '👆'],
  stakes: 'Correct guess +100. Artist +50 per match. Wrong guesses earn nothing. Most points wins!',
  summary: ['Draw your secret picture on your phone.', 'Tap the matching picture to win points!'],
}

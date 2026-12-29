import type { ThemeId } from '../themes'
export type SketchMode = 'bluff' | 'family'
export type Picture = { title: string; icons?: readonly string[]; theme?: ThemeId }
export type Choice = Picture & { index: number }
export type Masterpiece = { artist: string; art: string; title: string; hearts: number }
export type Reveal = {
  choice: Choice
  real: boolean
  author?: string
  voters: string[]
}
export type SketchView = {
  id: 'sketch'
  mode: SketchMode
  ready: number
  needed: number
  roster: string[]
  prompt?: Picture
  mine?: string
  draft?: string
  artist?: string
  art?: string
  myBluff?: string
  textDraft?: string
  options?: Choice[]
  myVote?: number
  reveals?: Reveal[]
  unpicked?: { title: string; author: string }[]
  liked?: boolean
  hearts: number
  gallery?: Masterpiece[]
}

// Each con gets its own beat. Leave extra time for the truth and the unpicked jokes.
export const cardSeconds = 2.4
export const revealSeconds = (cards: number) => 5 + cardSeconds * cards

// Holiday-free titles in the original 72. The rest are Christmas, plus one carved turkey.
const generalTitles = new Set([
  'Penguin on a terrible first date',
  'Penguin riding a rocket',
  'Penguin stuck in a vending machine',
  'Penguin walking a sausage dog',
  'Penguin slipping on a banana peel',
  'Penguin stealing hot cocoa',
  'Penguin skateboarding on ice',
  'Penguin running from the police',
  'Grandma skiing backwards',
  'Grandma boxing a polar bear',
  'Grandma winning a hot dog contest',
  'Grandma riding a motorcycle',
  'Grandma yelling at the smart speaker',
  'Cat stuck in Grandma’s sweater',
  'Uncle asleep before the movie title',
  'Uncle losing a fight with a folding chair',
  'Uncle stepping on a toy brick',
  'Uncle guarding the thermostat',
])
const classicTheme = (title: string): ThemeId =>
  generalTitles.has(title)
    ? 'general'
    : title === 'Uncle carving turkey with a chainsaw'
      ? 'thanksgiving'
      : 'christmas'
const themed = (theme: ThemeId, rows: string[][]): (Picture & { theme: ThemeId })[] =>
  rows.map(([title, ...icons]) => ({ title, icons, theme }))

// Two picture clues per prompt allow pre-readers to match an entire scene.
// The client only receives its own assignment and the current choice cards.
const classicPrompts = [
  ['Santa stuck in a tiny chimney', '🎅', '🏠'],
  ['Reindeer on a skateboard', '🦌', '🛹'],
  ['Snowman melting in a hot tub', '⛄', '🛁'],
  ['Cat knocking over the tree', '🐱', '🎄'],
  ['Penguin on a terrible first date', '🐧', '💐'],
  ['Elf riding a T-Rex', '🧝', '🦖'],
  ['Grandma wrestling fruitcake', '👵', '🍰'],
  ['Sleigh in a drive-thru', '🛷', '🍔'],
  ['Santa surfing on a cookie', '🎅', '🍪'],
  ['Reindeer taking a bubble bath', '🦌', '🛁'],
  ['Snowman lifting weights', '⛄', '🏋️'],
  ['Cat wrapped like a present', '🐱', '🎁'],
  ['Penguin riding a rocket', '🐧', '🚀'],
  ['Elf calling in sick from the beach', '🧝', '🏖️'],
  ['Grandma skiing backwards', '👵', '⛷️'],
  ['Sleigh pulled by chickens', '🛷', '🐔'],
  ['Santa stuck in the doggy door', '🎅', '🐶'],
  ['Reindeer with a disco ball nose', '🦌', '🪩'],
  ['Snowman eating spicy peppers', '⛄', '🌶️'],
  ['Cat judging your gift wrapping', '🐱', '✂️'],
  ['Penguin stuck in a vending machine', '🐧', '🍫'],
  ['Elf stuck in a giant mug', '🧝', '☕'],
  ['Grandma boxing a polar bear', '👵', '🐻‍❄️'],
  ['Sleigh with a flat tire', '🛷', '🛞'],
  ['Santa riding a unicorn', '🎅', '🦄'],
  ['Reindeer in a tutu', '🦌', '🩰'],
  ['Snowman losing to a hair dryer', '⛄', '💨'],
  ['Cat playing a candy cane guitar', '🐱', '🎸'],
  ['Penguin walking a sausage dog', '🐧', '🐶'],
  ['Elf painting a giant banana', '🧝', '🍌'],
  ['Grandma winning a hot dog contest', '👵', '🌭'],
  ['Sleigh getting a parking ticket', '🛷', '👮'],
  ['Santa in bunny slippers', '🎅', '🐰'],
  ['Reindeer stuck in airport security', '🦌', '🛄'],
  ['Snowman with a pickle nose', '⛄', '🥒'],
  ['Cat throwing up tinsel', '🐱', '✨'],
  ['Penguin slipping on a banana peel', '🐧', '🍌'],
  ['Elf juggling snowballs', '🧝', '⚪'],
  ['Grandma riding a motorcycle', '👵', '🏍️'],
  ['Sleigh landing on the moon', '🛷', '🌙'],
  ['Santa caught raiding the fridge', '🎅', '🧀'],
  ['Reindeer wearing rocket boots', '🦌', '🚀'],
  ['Snowman sitting on a cactus', '⛄', '🌵'],
  ['Cat surfing on a gingerbread man', '🐱', '🍪'],
  ['Penguin stealing hot cocoa', '🐧', '☕'],
  ['Elf ironing Santa’s underpants', '🧝', '🩲'],
  ['Grandma climbing the Christmas tree', '👵', '🎄'],
  ['Sleigh crashing into a snowman', '🛷', '⛄'],
  ['Santa falling off a trampoline', '🎅', '🤸'],
  ['Reindeer stuck in a donut', '🦌', '🍩'],
  ['Snowman roasting marshmallows', '⛄', '🔥'],
  ['Cat stealing Santa’s beard', '🐱', '🎅'],
  ['Penguin skateboarding on ice', '🐧', '🛹'],
  ['Elf in an inflatable duck', '🧝', '🦆'],
  ['Grandma yelling at the smart speaker', '👵', '🔊'],
  ['Sleigh stuck in the car wash', '🛷', '🧽'],
  ['Santa losing his pants on the roof', '🎅', '👖'],
  ['Reindeer fart powering the sleigh', '🦌', '💨'],
  ['Snowman eating his own nose', '⛄', '🥕'],
  ['Cat stuck in Grandma’s sweater', '🐱', '🧶'],
  ['Penguin running from the police', '🐧', '👮'],
  ['Elf plunging Santa out of the chimney', '🧝', '🪠'],
  ['Grandma arm wrestling Santa', '👵', '💪'],
  ['Sleigh chased by a shark', '🛷', '🦈'],
  ['Uncle asleep before the movie title', '👨', '📺'],
  ['Uncle losing a fight with a folding chair', '👨', '🪑'],
  ['Uncle carving turkey with a chainsaw', '👨', '🦃'],
  ['Uncle tangled in 4,000 lights', '👨', '💡'],
  ['Uncle stepping on a toy brick', '👨', '🧱'],
  ['Uncle wearing wrapping paper as a cape', '👨', '🎁'],
  ['Uncle guarding the thermostat', '👨', '🌡️'],
  ['Uncle deep-frying a snowball', '👨', '🍳'],
].map(([title, ...icons]) => ({ title, icons, theme: classicTheme(title) }))

// Append only. Rooms save prompt indexes.
export const prompts: (Picture & { theme: ThemeId })[] = [
  ...classicPrompts,
  ...themed('general', [
    ['Dad grilling in a hurricane', '🧔', '🌪️'],
    ['Dad backing the trailer into a pool', '🧔', '🏊'],
    ['Dad turning the sink into a fountain', '🧔', '⛲'],
    ['Dad losing a fight with a tent', '🧔', '⛺'],
    ['Baby driving the getaway car', '👶', '🚗'],
    ['Baby giving the dog a haircut', '👶', '✂️'],
    ['Baby firing everyone at the office', '👶', '💼'],
    ['Baby bench-pressing a watermelon', '👶', '🍉'],
    ['Raccoon running a hot dog stand', '🦝', '🌭'],
    ['Raccoon in a wedding dress', '🦝', '👗'],
    ['Raccoon robbing a bank with a spatula', '🦝', '🏦'],
    ['Raccoon getting a spa massage', '🦝', '💆'],
    ['Goose holding a kitchen knife', '🪿', '🔪'],
    ['Goose chasing the mail carrier', '🪿', '📬'],
    ['Goose directing rush-hour traffic', '🪿', '🚦'],
    ['Goose bombing a job interview', '🪿', '👔'],
    ['Dog eating the homework and the desk', '🐶', '📝'],
    ['Dog flying first class', '🐶', '✈️'],
    ['Dog wedged in the cat door', '🐶', '🚪'],
    ['Dog winning the race for mayor', '🐶', '🗳️'],
    ['Octopus folding fitted sheets', '🐙', '🛏️'],
    ['Octopus playing eight drums', '🐙', '🥁'],
    ['Octopus answering every phone at once', '🐙', '📞'],
    ['Octopus trying on shoes', '🐙', '👟'],
    ['Shark at the dentist', '🦈', '🦷'],
    ['Shark stuck in a kiddie pool', '🦈', '🛟'],
    ['Shark taking a bathroom selfie', '🦈', '🤳'],
    ['Shark scared of a rubber duck', '🦈', '🦆'],
    ['Grandpa breakdancing at a wedding', '👴', '🕺'],
    ['Grandpa chasing his hat into traffic', '👴', '🎩'],
    ['Grandpa riding the baggage carousel', '👴', '🧳'],
    ['Grandpa fighting the self-checkout', '👴', '🛒'],
  ]),
  ...themed('newyears', [
    ['Champagne cork taking out a chandelier', '🍾', '💡'],
    ['Champagne cork hitting the boss', '🍾', '👔'],
    ['Disco ball chasing the crowd downhill', '🪩', '🏃'],
    ['Disco ball flattening a hot dog cart', '🪩', '🌭'],
    ['Grandpa snoring in a party hat', '👴', '😴'],
    ['Grandpa kissing the TV at midnight', '👴', '📺'],
    ['Dad quitting the gym after one squat', '🧔', '🏋️'],
    ['Dad banging pans in his bathrobe', '🧔', '🍳'],
  ]),
  ...themed('halloween', [
    ['Vampire flossing his fangs', '🧛', '🪥'],
    ['Vampire stuck in a tanning bed', '🧛', '☀️'],
    ['Ghost tangled up in the laundry', '👻', '🧺'],
    ['Ghost terrified of a toddler', '👻', '👶'],
    ['Witch getting pulled over on her broom', '🧙', '🚓'],
    ['Witch microwaving a potion', '🧙', '🧪'],
    ['Zombie doing downward dog', '🧟', '🧘'],
    ['Zombie losing his arm at bowling', '🧟', '🎳'],
  ]),
  ...themed('thanksgiving', [
    ['Turkey disguised as a chicken', '🦃', '🐔'],
    ['Turkey boarding a plane to Mexico', '🦃', '✈️'],
    ['Turkey hiding under Grandma’s bed', '🦃', '🛏️'],
    ['Turkey making everyone eat salad', '🦃', '🥗'],
    ['Squirrel stealing the mashed potatoes', '🐿️', '🥔'],
    ['Squirrel cannonballing into raked leaves', '🐿️', '🍂'],
    ['Pumpkin pie sliding off the car roof', '🥧', '🚗'],
    ['Pumpkin pie exploding in the oven', '🥧', '💥'],
  ]),
  ...themed('spring', [
    ['Easter Bunny wedged under a fence', '🐰', '🚧'],
    ['Easter Bunny shocked to lay an egg', '🐰', '🥚'],
    ['Chick hatching in the frying pan', '🐣', '🍳'],
    ['Chick driving a bulldozer', '🐣', '🚜'],
    ['Bee allergic to flowers', '🐝', '🤧'],
    ['Bee popping a balloon animal', '🐝', '🎈'],
    ['Gardener wrestling a giant carrot', '🧑‍🌾', '🥕'],
    ['Gardener chased by his own hose', '🧑‍🌾', '💦'],
  ]),
  ...themed('summer', [
    ['Seagull stealing an entire pizza', '🐦', '🍕'],
    ['Seagull wearing a bikini', '🐦', '👙'],
    ['Crab pinching a sunbather', '🦀', '🏖️'],
    ['Crab lighting the fireworks', '🦀', '🧨'],
    ['Mosquito wearing a lobster bib', '🦟', '🦞'],
    ['Mosquito unzipping the tent', '🦟', '⛺'],
    ['Watermelon doing a cannonball', '🍉', '💦'],
    ['Watermelon escaping the picnic', '🍉', '🧺'],
  ]),
]

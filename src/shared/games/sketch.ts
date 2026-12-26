export type SketchMode = 'bluff' | 'family'
export type Picture = { title: string; icons?: readonly string[] }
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

// Two picture clues per prompt allow pre-readers to match an entire scene.
// The client only receives its own assignment and the current choice cards.
export const prompts: Picture[] = [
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
].map(([title, ...icons]) => ({ title, icons }))

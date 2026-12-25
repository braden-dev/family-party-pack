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
  liked?: boolean
  hearts: number
  gallery?: Masterpiece[]
}

// Two picture clues per prompt allow pre-readers to match an entire scene.
// The client only receives its own assignment and the current choice cards.
export const prompts: Picture[] = [
  ['Santa stuck in a tiny chimney', '🎅', '🏠'],
  ['Reindeer on a skateboard', '🦌', '🛹'],
  ['Snowman melting in a hot tub', '⛄', '🛁'],
  ['Cat knocking over the tree', '🐱', '🎄'],
  ['Penguin eating pizza', '🐧', '🍕'],
  ['Elf riding a T-Rex', '🧝', '🦖'],
  ['Grandma wrestling fruitcake', '👵', '🍰'],
  ['Sleigh in a drive-thru', '🛷', '🍔'],
  ['Santa surfing on a cookie', '🎅', '🍪'],
  ['Reindeer taking a bubble bath', '🦌', '🛁'],
  ['Snowman lifting weights', '⛄', '🏋️'],
  ['Cat wrapped like a present', '🐱', '🎁'],
  ['Penguin riding a rocket', '🐧', '🚀'],
  ['Elf hiding in a stocking', '🧝', '🧦'],
  ['Grandma skiing backwards', '👵', '⛷️'],
  ['Sleigh pulled by chickens', '🛷', '🐔'],
  ['Santa dropping his ice cream', '🎅', '🍦'],
  ['Reindeer with a disco ball nose', '🦌', '🪩'],
  ['Snowman eating spicy peppers', '⛄', '🌶️'],
  ['Cat wearing a wreath', '🐱', '🎀'],
  ['Penguin playing drums', '🐧', '🥁'],
  ['Elf stuck in a giant mug', '🧝', '☕'],
  ['Grandma boxing a polar bear', '👵', '🐻‍❄️'],
  ['Sleigh with a flat tire', '🛷', '🛞'],
  ['Santa riding a unicorn', '🎅', '🦄'],
  ['Reindeer in a tutu', '🦌', '🩰'],
  ['Snowman riding a bicycle', '⛄', '🚲'],
  ['Cat playing a candy cane guitar', '🐱', '🎸'],
  ['Penguin walking a sausage dog', '🐧', '🐶'],
  ['Elf painting a giant banana', '🧝', '🍌'],
  ['Grandma doing a cartwheel', '👵', '🤸'],
  ['Sleigh full of popcorn', '🛷', '🍿'],
  ['Santa in bunny slippers', '🎅', '🐰'],
  ['Reindeer brushing its teeth', '🦌', '🪥'],
  ['Snowman with a pickle nose', '⛄', '🥒'],
  ['Cat sleeping in a mitten', '🐱', '🧤'],
  ['Penguin hatching a golden egg', '🐧', '🥚'],
  ['Elf juggling snowballs', '🧝', '⚪'],
  ['Grandma riding a motorcycle', '👵', '🏍️'],
  ['Sleigh landing on the moon', '🛷', '🌙'],
  ['Santa singing in the shower', '🎅', '🚿'],
  ['Reindeer wearing rocket boots', '🦌', '🚀'],
  ['Snowman sitting on a cactus', '⛄', '🌵'],
  ['Cat surfing on a gingerbread man', '🐱', '🍪'],
  ['Penguin stealing hot cocoa', '🐧', '☕'],
  ['Elf racing a snail', '🧝', '🐌'],
  ['Grandma climbing the Christmas tree', '👵', '🎄'],
  ['Sleigh crashing into a snowman', '🛷', '⛄'],
  ['Santa falling off a trampoline', '🎅', '🤸'],
  ['Reindeer stuck in a donut', '🦌', '🍩'],
  ['Snowman roasting marshmallows', '⛄', '🔥'],
  ['Cat stealing Santa’s beard', '🐱', '🎅'],
  ['Penguin skateboarding on ice', '🐧', '🛹'],
  ['Elf in an inflatable duck', '🧝', '🦆'],
  ['Grandma dancing with a robot', '👵', '🤖'],
  ['Sleigh towed by a tractor', '🛷', '🚜'],
  ['Santa swallowing a watermelon', '🎅', '🍉'],
  ['Reindeer playing the trumpet', '🦌', '🎺'],
  ['Snowman wearing sunglasses', '⛄', '🕶️'],
  ['Cat asleep in a snow globe', '🐱', '❄️'],
  ['Penguin with a pineapple hat', '🐧', '🍍'],
  ['Elf fishing for candy', '🧝', '🎣'],
  ['Grandma drinking giant cocoa', '👵', '☕'],
  ['Sleigh chased by a shark', '🛷', '🦈'],
].map(([title, ...icons]) => ({ title, icons }))

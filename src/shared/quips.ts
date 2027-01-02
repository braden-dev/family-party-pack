// Hash the seed: r.turn advances by 2 per Stocking pull, so turn % 4 would only ever show 2 of 4 lines.
export const pick = (lines: readonly string[], seed: number, name = '') =>
  lines[(Math.imul(seed + 1, 2654435761) >>> 16) % lines.length].replaceAll('{n}', () => name)

export const busts = {
  coal: [
    'Two coals. That’s not bad luck, that’s a review.',
    '{n} had it all. {n} now has a rock.',
    'Santa saw the greed. Santa responded.',
  ],
  fruitcake: [
    'Killed by a dessert nobody even likes.',
    'That fruitcake is older than {n}.',
    'It’s the same fruitcake. It’s always been the same fruitcake.',
  ],
  grinch: [
    'He took the gifts. He took the tape. He took {n}’s dignity.',
    '{n} said “one more.” We all heard it.',
    'Robbed by a guy in a box.',
  ],
} as const
// Keep “Sneaky Exit!” in the sign: scripts/holiday.mjs:202 waits for it.
export const loneExits = [
  'Sneaky Exit! {n} just left you all in there.',
  'Sneaky Exit! {n} said “bathroom” and took the money.',
  'Sneaky Exit! {n} loves you, but the money was right there.',
]
export const groupExits = [
  '{n} cowards. All of them richer than you.',
  '{n} people suddenly “have an early morning.”',
  '{n} left together. Suspicious.',
]
export const drawingTips = [
  'No letters. No numbers. No talent required.',
  'If it looks like a potato, commit to the potato.',
  'Someone here is using way too much brown.',
  'Keep it secret. Especially if it’s another potato.',
]
export const trainwrecks = [
  '{n} is playing a different song.',
  '{n}, the bells have feelings too.',
  '{n} has discovered a fourth bell. It’s the floor.',
]
export const crowd = {
  banned: [
    'The conductor is covering both ears!',
    'The neighbors have asked to be let outside.',
    'A goose has filed a noise complaint.',
    'Somewhere, a piano just locked itself.',
    'This counts as weather.',
  ],
  rough: [
    'The neighbors just turned their lights off.',
    'Grandma is smiling with only her mouth.',
    'The judges are pretending to get a phone call.',
  ],
  okay: [
    'Legally, this is music.',
    'Three people nodded. One of them meant it.',
    'The tree is leaning away, but politely.',
  ],
  good: ['Wait. Are we… good?', 'The conductor uncovered ONE ear.', 'A judge is crying. The nice kind.'],
  perfect: ['Nobody breathe.', 'Who ARE you people?', 'The conductor just texted his mom about this.'],
} as const
export const crowdTier = (percent: number): keyof typeof crowd =>
  percent < 35
    ? 'banned'
    : percent < 55
      ? 'rough'
      : percent < 75
        ? 'okay'
        : percent < 90
          ? 'good'
          : 'perfect'
// Printed under rating(). The five titles are pinned by tests and are already good.
export const verdicts = {
  banned: [
    'The bells have asked for a lawyer.',
    'Please return the bells. Slowly.',
    'Even the cats walked out.',
  ],
  rough: [
    'Officer Snowflake just wants to talk.',
    'The good news: it ended.',
    'You were loud AND wrong.',
  ],
  okay: [
    'The wreck was yours. So was the charm.',
    'A proud day for people who can’t hear.',
    'Like a real choir falling downstairs.',
  ],
  good: [
    'Suspiciously competent.',
    'Somebody has been practicing. Confess.',
    'Grandma’s crying. Good crying!',
  ],
  perfect: [
    'Quit your jobs. Quit school. Tour.',
    'The angels want their song back.',
    'We checked. No one cheated.',
  ],
} as const
export const dilemmaNobody = [
  'NOBODY guessed it. Have you people met {n}?',
  '{n} has been a stranger this whole time.',
  'Nobody knows {n}! Defend your answer!',
]
export const dilemmaEveryone = [
  'EVERYONE knew. {n} has no secrets and no mystery.',
  '{n} is the most predictable person in this house.',
  'We didn’t even need {n} here for that.',
]
export const dilemmaSome = [
  'If you got it wrong, {n} is a little bit hurt.',
  '{n}, you have eight seconds to defend that.',
  'Some of you listen to {n}. The rest of you… wow.',
]
export const grinchCaught = [
  'Nice try, {n}. Christmas is saved!',
  '{n}, please return the presents. And the tape.',
  'Christmas is safe. {n} is on dish duty.',
]
export const innocent = [
  'INNOCENT! Everyone apologize to {n}.',
  'INNOCENT! {n} will bring this up at every family dinner.',
  'WRONG! {n} is just like that.',
]
export const kartHits = {
  snowball: [
    '{a} snowballed {b} right in the ego!',
    '{b} ate snow. {a} served it.',
    '{a} → {b}. No remorse.',
  ],
  cane: [
    '{a}’s candy cane hunted {b} for sport!',
    '{b} can’t outrun dessert. Thanks, {a}!',
    '{a} hooked {b}. Off the stage!',
  ],
  fruitcake: [
    '{b} hit {a}’s fruitcake. It didn’t even dent!',
    '{a} finally got rid of the fruitcake. Sorry, {b}!',
    '{b} was stopped by a cake from 1987!',
  ],
} as const

// The worker keeps stable award IDs. TV and phone share the same party names.
const ribbons: Record<string, [string, string]> = {
  'Master Artist': ['Accidentally Talented', 'People knew what it was. Unsettling.'],
  'Smooth Bluffer': ['Certified Liar', 'Check their gift receipts.'],
  'Eagle Eye': ['Potato Whisperer', 'Saw a blob. Saw the truth.'],
  'Crowd Favorite': ['Fridge Door Famous', 'Mom is already looking for a magnet.'],
  'Biggest Gambler': ['Do Not Take To Vegas', '"One more" is not a plan.'],
  'Captain Safe': ['Reads the Terms & Conditions', 'Never busted. Never lived.'],
  'Greediest Bust': ['Had It All, Lost It All', 'A tragedy in one stocking.'],
  'Floor Sweeper': ['Couch Cushion Millionaire', 'Found money and told no one.'],
  'Golden Timing': ['Has Actual Rhythm', 'Not from this side of the family.'],
  'Enthusiastic Clanker': ['Clank Sinatra', 'Did it their way. All wrong.'],
  'Sleigh Bell MVP': ['Would Not Stop Shaking It', 'We asked. Nicely.'],
  'Mind Reader': ['Knows Too Much', 'Has been reading your texts.'],
  'Plot Twist!': ['International Person of Mystery', 'Has this family ever met them?'],
  'Open Book': ['Zero Secrets', 'Their password is "password".'],
  'Sleigh Detective': ['Nosy, But Correct', 'Has always suspected everyone.'],
  'Great Escape': ['Got Caught, Got Away With It', 'Future politician.'],
  'Holiday Hero': ["Insufferable Until New Year's", 'Will mention this at breakfast.'],
  'Drift Wizard': ['Refuses to Drive Straight', 'Do not let them take the real car.'],
  'Snowball Sniper': ['Holiday Menace', 'Chose violence. Festively.'],
  'Boost Junkie': ['Had Too Much Cocoa', 'Has not blinked since lap one.'],
  'Clean Driver': ['Drives Like Grandma', "And Grandma's insurance is excellent."],
  'Learned Nothing': ['Learned Nothing', 'Same stocking. Same mistake.'],
  'Fruitcake Magnet': ['Fruitcake Magnet', 'The cake chose them.'],
  'Misunderstood Genius': ['Misunderstood Genius', 'Worth millions after New Year’s.'],
  'Road Tycoon': ['Would Rather Drive', 'Paved paradise. Forgot the parking lot.'],
  'Wheeler Dealer': ['Sells Ice to Penguins', 'You all agreed to those trades.'],
  'Robbed Blind': ['Human Piggy Bank', 'Keep an eye on their fries, too.'],
  'Seven Magnet': ['Blame The Dice', 'Statistically, this is personal.'],
  'Night Shift': ['Hired Muscle', 'Knows a knight. Knows several.'],
  'New Here?': ['New Here?', 'Has known these people for years.'],
}
export const ribbon = (title: string) => ribbons[title] ?? [title, '']

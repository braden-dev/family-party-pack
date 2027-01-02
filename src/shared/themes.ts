import { games, type GameId } from './catalog.ts'
import type { Trap } from './games/stocking'
import type { Team } from './teams'

export const themeIds = [
  'general',
  'christmas',
  'newyears',
  'halloween',
  'thanksgiving',
  'spring',
  'summer',
] as const
export const contentModes = ['match', 'general', 'mix'] as const
export const paceModes = ['chill', 'timed'] as const
export type ThemeId = (typeof themeIds)[number]
export type ContentMode = (typeof contentModes)[number]
export type PaceMode = (typeof paceModes)[number]
export type RoomSettings = {
  theme: ThemeId
  content: ContentMode
  pace: PaceMode
  guestSettings: boolean
  allowLateJoin: boolean
}
export const defaultSettings: Readonly<RoomSettings> = {
  theme: 'general',
  content: 'match',
  pace: 'chill',
  guestSettings: true,
  allowLateJoin: true,
}

export function contentThemes({ theme, content }: RoomSettings): readonly ThemeId[] {
  if (content === 'mix') return themeIds
  return content === 'general' || theme === 'general' ? ['general'] : ['general', theme]
}

type Theme = {
  label: string
  icon: string
  packTitle: string
  packSubtitle: string
  games: Record<GameId, { title: string; hook: string }>
  teams: Record<Team, { name: string; icon: string }>
  wheelTeams: [string, string, string]
  traps: Record<Trap, string>
  trapIcons: Record<Trap, string>
  spyName: string
  spyPlural: string
}
const game = (title: string, hook: string) => ({ title, hook })
const team = (name: string, icon: string) => ({ name, icon })

export const themes: Record<ThemeId, Theme> = {
  general: {
    label: 'General',
    icon: '🎲',
    packTitle: 'Family Party Pack',
    packSubtitle: 'Family Game Night',
    games: {
      kart: game('Grand Prix Kart', 'Drift, boost and blame the controller.'),
      feud: game('Family Feud', 'We surveyed your relatives. They had opinions.'),
      wheel: game('Wheel of Fortune', 'Big wheel. Missing letters. One very rude Bankrupt.'),
      taboo: game('Party Taboo', 'Describe a birthday without saying “cake.” Good luck.'),
      trivia: game('Grand Trivia Night', 'Seven decades, eight categories, one reckless final bet.'),
      sketch: game('Sketch & Bluff', 'Draw a disaster. Then lie about what it is.'),
      stocking: game('Greedy Vault', 'Grab the loot and get out. Or say “one more” and BUST!'),
      choir: game('The Terrible Bell Choir', 'Three bells each. No talent required. Try it with cats!'),
      sleigh: game('Hot Seat Dilemmas', 'Find out how predictable you really are.'),
      grinch: game('Spy Undercover', 'Everyone knows the word but one. Act natural.'),
      pioneers: game('Island Pioneers', 'Build roads. Trade sheep. Remember who robbed you.'),
    },
    teams: { red: team('Hot Sauce', '🌶️'), green: team('Pickles', '🥒') },
    wheelTeams: ['High Rollers', 'Lucky Ducks', 'Smooth Talkers'],
    traps: { coal: 'Alarm', fruitcake: 'Banana Peel', grinch: 'Guard Dog' },
    trapIcons: { coal: '🚨', fruitcake: '🍌', grinch: '🐕' },
    spyName: 'Spy',
    spyPlural: 'Spies',
  },
  christmas: {
    label: 'Christmas',
    icon: '🎄',
    packTitle: 'North Pole Party Pack',
    packSubtitle: 'Christmas at the Lodge',
    games, // The catalog already holds the Christmas titles and hooks.
    teams: { red: team('Candy Canes', '🎅'), green: team('Evergreens', '🎄') },
    wheelTeams: ['Sleigh Bells', 'Snow Angels', 'Gumdrops'],
    traps: { coal: 'Coal', fruitcake: 'Fruitcake', grinch: 'Grinch' },
    trapIcons: { coal: '🪨', fruitcake: '🍰', grinch: '🎁' },
    spyName: 'Grinch',
    spyPlural: 'Grinches',
  },
  newyears: {
    label: 'New Year’s Eve',
    icon: '🥂',
    packTitle: 'Midnight Party Pack',
    packSubtitle: 'Awake Until Midnight. Allegedly.',
    games: {
      kart: game('Countdown Kart', 'Ten, nine, eight… you already hit a wall.'),
      feud: game('Midnight Feud', 'Guess what everyone said before they fell asleep.'),
      wheel: game('Wheel of Resolutions', 'Spin big. Go Bankrupt. Start fresh on Monday.'),
      taboo: game('Midnight Taboo', 'Say “champagne” without saying “bubbles.” Hurry.'),
      trivia: game('Countdown Trivia', 'New year, same uncle who knows everything.'),
      sketch: game('Sketch & Sparkle', 'Start the year with bad art and worse lies.'),
      stocking: game('Midnight Vault', 'Leave the party early or stay and regret it.'),
      choir: game('The Midnight Bell Choir', 'Ring in the new year. The neighbors are thrilled.'),
      sleigh: game('Midnight Dilemmas', 'Guess who’s breaking which resolution first.'),
      grinch: game('Crasher Undercover', 'Someone here was not invited. Ask about the word.'),
      pioneers: game('Midnight Pioneers', 'New year, new island, same terrible dice.'),
    },
    teams: { red: team('Cork Poppers', '🍾'), green: team('Night Owls', '🦉') },
    wheelTeams: ['Ball Droppers', 'Toast Masters', 'Early Snoozers'],
    traps: { coal: 'Bedtime', fruitcake: 'Gym Contract', grinch: 'Karaoke' },
    trapIcons: { coal: '😴', fruitcake: '🏋️', grinch: '🎤' },
    spyName: 'Party Crasher',
    spyPlural: 'Party Crashers',
  },
  halloween: {
    label: 'Halloween',
    icon: '🎃',
    packTitle: 'Spooky Party Pack',
    packSubtitle: 'Fright Night',
    games: {
      kart: game('Phantom Kart', 'Drive like something is behind you. Something is.'),
      feud: game('Fright Feud', 'We surveyed the graveyard. It took a while.'),
      wheel: game('Wheel of Doom', 'Spin the wheel. Meet the skull. Lose the money.'),
      taboo: game('Spooky Taboo', 'Describe a vampire without saying “blood.”'),
      trivia: game('Fright Night Trivia', 'The scariest part is your cousin’s confidence.'),
      sketch: game('Sketch & Shriek', 'Your drawing will be the scariest thing here.'),
      stocking: game('Trick-or-Treat Bag', 'One more house. What could go wrong?'),
      choir: game('The Ghastly Bell Choir', 'Loud enough to wake the dead. They’ve complained.'),
      sleigh: game('Spooky Dilemmas', 'Guess who checks the basement alone.'),
      grinch: game('Monster Undercover', 'One of you is a monster. More than usual.'),
      pioneers: game('Haunted Pioneers', 'The robber is the nicest one on this island.'),
    },
    teams: { red: team('Vampires', '🧛'), green: team('Zombies', '🧟') },
    wheelTeams: ['Boo Crew', 'Broom Squad', 'Grave Diggers'],
    traps: { coal: 'Toothbrush', fruitcake: 'Raisins', grinch: 'Clown' },
    trapIcons: { coal: '🪥', fruitcake: '🍇', grinch: '🤡' },
    spyName: 'Monster',
    spyPlural: 'Monsters',
  },
  thanksgiving: {
    label: 'Thanksgiving',
    icon: '🍁',
    packTitle: 'Harvest Party Pack',
    packSubtitle: 'Loosen Your Belt',
    games: {
      kart: game('Turkey Trot Kart', 'Burn off dinner without leaving the couch.'),
      feud: game('Turkey Day Feud', 'A family argument, but with points.'),
      wheel: game('Wheel of Leftovers', 'Spin it, solve it, wrap it in foil.'),
      taboo: game('Table Talk Taboo', 'Finally, a list of things nobody may say at dinner.'),
      trivia: game('Turkey Day Trivia', 'Settle who the smart one is. Before pie.'),
      sketch: game('Sketch & Stuffing', 'Draw it badly. Stuff the ballot with lies.'),
      stocking: game('Greedy Cornucopia', 'Take your plate and run, or go back for thirds.'),
      choir: game('The Dinner Bell Choir', 'Dinner’s ready. So is the noise complaint.'),
      sleigh: game('Drumstick Dilemmas', 'Predict what your family would do for pie.'),
      grinch: game('Turkey Undercover', 'One guest is the main course. Act natural.'),
      pioneers: game('Harvest Pioneers', 'Pass the grain. Nobody passes the grain.'),
    },
    teams: { red: team('Apple Pies', '🍎'), green: team('Sweet Peas', '🫛') },
    wheelTeams: ['Gravy Train', 'Pie Hards', 'Leaf Peepers'],
    traps: { coal: 'Burnt Turkey', fruitcake: 'Politics', grinch: 'Raccoon' },
    trapIcons: { coal: '🦃', fruitcake: '🗣️', grinch: '🦝' },
    spyName: 'Turkey',
    spyPlural: 'Turkeys',
  },
  spring: {
    label: 'Spring',
    icon: '🌷',
    packTitle: 'Springtime Party Pack',
    packSubtitle: 'Easter in Bloom',
    games: {
      kart: game('Meadow Kart', 'Stop and smell the flowers. At 90 miles an hour.'),
      feud: game('Spring Feud', 'We surveyed the garden. The gnomes know things.'),
      wheel: game('Spring Wheel', 'Pick letters. Grow money. Lose it to a skull.'),
      taboo: game('Spring Taboo', 'Describe a bunny without saying “hop.”'),
      trivia: game('Spring Trivia Night', 'Clear the cobwebs out of your brain.'),
      sketch: game('Sketch & Sprout', 'Plant a lie. Watch it grow.'),
      stocking: game('Golden Basket', 'Grab the good eggs. Run before the bad one.'),
      choir: game('The Blooming Bell Choir', 'The birds were singing. They’ve stopped.'),
      sleigh: game('Spring Dilemmas', 'Guess who’d elbow a child at the egg hunt.'),
      grinch: game('Fox Undercover', 'There’s a fox in the henhouse. It’s probably Dad.'),
      pioneers: game('Meadow Pioneers', 'Lovely flowers. Shame if someone built a road through them.'),
    },
    teams: { red: team('Ladybugs', '🐞'), green: team('Caterpillars', '🐛') },
    wheelTeams: ['Egg Heads', 'Busy Bees', 'Mud Puddles'],
    traps: { coal: 'Rotten Egg', fruitcake: 'Bees', grinch: 'Rain Cloud' },
    trapIcons: { coal: '🥚', fruitcake: '🐝', grinch: '🌧️' },
    spyName: 'Fox',
    spyPlural: 'Foxes',
  },
  summer: {
    label: 'Summer',
    icon: '🎆',
    packTitle: 'Summer Starlight Pack',
    packSubtitle: 'Fourth of July at the Lake',
    games: {
      kart: game('Boardwalk Kart', 'No running on the boardwalk. Nobody said driving.'),
      feud: game('Backyard Feud', 'We surveyed the cookout. The burgers are burnt.'),
      wheel: game('Summer Wheel', 'Spin for cash before your luck melts.'),
      taboo: game('Summer Taboo', 'Describe a sunburn without saying “red.”'),
      trivia: game('Star-Spangled Trivia', 'Finish with a bang. Or a very quiet zero.'),
      sketch: game('Sketch & Splash', 'Belly-flop into art. Lie your way out.'),
      stocking: game('Cooler Raid', 'Grab the cold ones. Avoid the potato salad.'),
      choir: game('The Boardwalk Bell Choir', 'Even the seagulls want their money back.'),
      sleigh: game('Summer Dilemmas', 'Guess who needs rescuing from the kiddie pool.'),
      grinch: game('Pirate Undercover', 'One of you is after the treasure. Arrr you?'),
      pioneers: game('Lakeside Pioneers', 'Beachfront property. Terrible neighbors.'),
    },
    teams: { red: team('Firecrackers', '🧨'), green: team('Palm Trees', '🌴') },
    wheelTeams: ['Cannonballs', 'Sandcastles', 'Sunburns'],
    traps: { coal: 'Potato Salad', fruitcake: 'Crab', grinch: 'Seagull' },
    trapIcons: { coal: '🥔', fruitcake: '🦀', grinch: '🐦' },
    spyName: 'Pirate',
    spyPlural: 'Pirates',
  },
}

// Both the home ribbon and TV header emphasize the final two words.
export function splitPackTitle(title: string) {
  const words = title.split(' ')
  return [words.slice(0, -2).join(' '), words.slice(-2).join(' ')]
}

export const getTheme = (id: ThemeId) => themes[id]

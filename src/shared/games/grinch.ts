export const boards = [
  {
    theme: 'Christmas Movies',
    cards: [
      'Home Alone',
      'Elf',
      'The Polar Express',
      'A Christmas Story',
      'Miracle on 34th Street',
      'The Santa Clause',
      'Arthur Christmas',
      'White Christmas',
      'The Muppet Christmas Carol',
      'Christmas Vacation',
      'Klaus',
      'The Holiday',
      'Jingle All the Way',
      'The Snowman',
      'It’s a Wonderful Life',
      'The Nutcracker',
    ],
  },
  {
    theme: 'Holiday Treats',
    cards: [
      'Gingerbread',
      'Candy cane',
      'Fruitcake',
      'Fudge',
      'Peppermint bark',
      'Hot cocoa',
      'Eggnog',
      'Sugar cookie',
      'Yule log',
      'Cinnamon roll',
      'Marshmallow',
      'Roasted chestnuts',
      'Pumpkin pie',
      'Toffee',
      'Figgy pudding',
      'Caramel popcorn',
    ],
  },
  {
    theme: 'Holiday Chaos & Traditions',
    cards: [
      'Tangled lights',
      'Gift wrap',
      'Caroling',
      'Ugly sweater',
      'Secret Santa',
      'Snow angels',
      'Midnight snack',
      'Family photo',
      'Cracked ornament',
      'Burnt turkey',
      'Advent calendar',
      'Missing batteries',
      'Tree topper',
      'Matching pajamas',
      'Mistletoe',
      'Cookie swap',
    ],
  },
  {
    theme: 'Winter Places',
    cards: [
      'Ice rink',
      'Log cabin',
      'Ski lodge',
      'North Pole',
      'Frozen lake',
      'Toy workshop',
      'Tree farm',
      'Snow fort',
      'Penguin colony',
      'Christmas market',
      'Ice hotel',
      'Reindeer barn',
      'Mountain peak',
      'Train station',
      'Chimney',
      'Sledding hill',
    ],
  },
  {
    theme: 'Christmas Songs',
    cards: [
      'Jingle Bells',
      'Silent Night',
      'Deck the Halls',
      'Joy to the World',
      'O Holy Night',
      'Let It Snow',
      'White Christmas',
      'Silver Bells',
      'Feliz Navidad',
      'Sleigh Ride',
      'Santa Baby',
      'Little Drummer Boy',
      'Winter Wonderland',
      'The First Noel',
      'O Christmas Tree',
      'Blue Christmas',
    ],
  },
  {
    theme: 'Stocking Stuffers',
    cards: [
      'Yo-yo',
      'Socks',
      'Chocolate coins',
      'Tangerine',
      'Lip balm',
      'Bouncy ball',
      'Kazoo',
      'Bubble gum',
      'Silly putty',
      'Toy car',
      'Stickers',
      'Puzzle cube',
      'Flashlight',
      'Crayons',
      'Tiny dinosaur',
      'Lump of coal',
    ],
  },
]
export type Outcome = 'escaped' | 'stolen' | 'caught'
export type GrinchView = {
  id: 'grinch'
  board: number
  roster: string[]
  spoken: boolean
  speaker?: string
  card?: { role: 'grinch' } | { role: 'nice'; word: string }
  myClue?: string
  myVote?: string
  ready: number
  needed: number
  clues?: Record<string, string>
  votes?: Record<string, string>
  accused?: string
  caught?: boolean
  result?: Outcome
  culprits?: string[]
  secret?: string
  guess?: string
  locking?: boolean
}

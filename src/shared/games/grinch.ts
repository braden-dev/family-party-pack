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
    theme: 'Heard at Christmas Dinner',
    cards: [
      'Who made this?',
      'Is it done yet?',
      'Pass the gravy',
      'I’m not crying',
      'Where’s the tape?',
      'It’s fine!',
      'One more photo!',
      'We said no gifts',
      'I kept the receipt',
      'Who ate it?',
      'Are you seeing anyone?',
      'Is something burning?',
      'Put the phone away',
      'I’m so full',
      'Is there dessert?',
      'Don’t touch that!',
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
    theme: 'Worst Gifts Ever',
    cards: [
      'Bathroom scale',
      'One sock',
      'Used candle',
      'Gym membership',
      'Live goose',
      'Vacuum cleaner',
      'Expired coupon',
      'Self-help book',
      'Itchy sweater',
      'Broken toaster',
      'Bag of ice',
      'Someone else’s mug',
      'Half a puzzle',
      'Kid’s drum set',
      'Nose hair trimmer',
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
  card?: { role: 'grinch'; partner?: string } | { role: 'nice'; word: string }
  myClue?: string
  myVote?: string
  ready: number
  needed: number
  clues?: Record<string, string>
  votes?: Record<string, string>
  accused?: string
  tied?: boolean
  caught?: boolean
  result?: Outcome
  culprits?: string[]
  secret?: string
  guess?: string
  acknowledged?: boolean
  locking?: boolean
}

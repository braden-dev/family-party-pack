type Dilemma = { question: string; choices: { icon: string; label: string }[] }
function card(question: string, ...answers: [string, string, string, string]): Dilemma {
  return {
    question,
    choices: answers.map((answer) => {
      const space = answer.indexOf(' ')
      return { icon: answer.slice(0, space), label: answer.slice(space + 1) }
    }),
  }
}
export const dilemmas = [
  card(
    'Santa needs a substitute reindeer. Who gets the job?',
    '🦆 One loud duck',
    '🐌 Turbo snail',
    '🦖 T. rex on skis',
    '🐈 The family cat',
  ),
  card(
    'You can put one thing on the naughty list. What goes?',
    '🧦 Wet socks',
    '🥦 Broccoli',
    '⏰ Alarm clocks',
    '🧩 Missing pieces',
  ),
  card(
    'Your sweater comes to life at dinner. What does it do?',
    '🪩 Starts a disco',
    '📣 Tells your secrets',
    '🍝 Eats your dinner',
    '🎤 Sings off-key',
  ),
  card(
    'Your chimney is full of pudding. How does Santa get in?',
    '🪟 Tiny window',
    '🚀 Roof catapult',
    '🚪 Rings the bell',
    '🥄 Eats his way in',
  ),
  card(
    'You get a new Christmas laugh for a year. Pick your sound.',
    '🦭 Barking seal',
    '🛎️ Hotel bell',
    '🐐 Yelling goat',
    '🎺 Sad trombone',
  ),
  card(
    'The sleigh has one luxury upgrade. Which one?',
    '🍕 Pizza oven',
    '💺 Heated seats',
    '🛁 Hot tub',
    '🕹️ Arcade machine',
  ),
  card(
    'Your snowman needs a nose. The carrots are gone.',
    '🍌 Banana',
    '🥒 Pickle',
    '🥖 Entire baguette',
    '🎷 Saxophone',
  ),
  card(
    'The elves are on strike. What would win you back?',
    '🛏️ Mandatory naps',
    '🍪 Cookie fountain',
    '🦄 Unicorn rides',
    '🏖️ Beach Fridays',
  ),
  card(
    'You must wrap a present in something from the kitchen.',
    '🥞 Giant pancake',
    '🍝 Spaghetti',
    '🧻 Paper towels',
    '🧇 Waffle sandwich',
  ),
  card(
    'Your Christmas tree grows one snack every hour. What is it?',
    '🍩 Tiny donuts',
    '🍟 Curly fries',
    '🍓 Strawberries',
    '🥟 Dumplings',
  ),
  card(
    'A penguin follows you home. What do you name it?',
    '👑 Sir Waddles',
    '🥔 Potato',
    '🕶️ Agent Ice',
    '👔 Kevin',
  ),
  card(
    'Pick a sport for the North Pole Olympics.',
    '🥛 Milk surfing',
    '🛷 Couch sledding',
    '🦌 Antler limbo',
    '🎁 Speed unwrapping',
  ),
  card(
    'A magical snowball hits you. What comes out of your ears?',
    '🍿 Popcorn',
    '🫧 Bubbles',
    '🎶 Elevator music',
    '❄️ More snowballs',
  ),
  card(
    'Your stocking has a button marked DO NOT PUSH. What now?',
    '👆 Push twice',
    '🧐 Read fine print',
    '🤝 Ask a cousin',
    '🏃 Leave town',
  ),
  card(
    'Santa is asleep on your sofa. How do you wake him?',
    '🥁 Drum solo',
    '🥓 Sizzle bacon',
    '🪶 Tickle his toes',
    '🤫 Let him sleep',
  ),
  card(
    'You are stuck in a snow globe. Who is in there with you?',
    '🦙 Spitting llama',
    '🧑‍🍳 Pastry chef',
    '🤖 Dancing robot',
    '👵 Grandma',
  ),
  card(
    'The elves built you a robot. What is its only job?',
    '🛏️ Make my bed',
    '🤣 Laugh at my jokes',
    '🧦 Find lost socks',
    '🥤 Refill my drink',
  ),
  card(
    'Your family starts a Christmas band. Pick your instrument.',
    '🥄 Two spoons',
    '🎸 Candy cane guitar',
    '📯 Giant tuba',
    '🎤 Lead yodeler',
  ),
  card(
    'Your gingerbread house needs extra security. Hire a guard.',
    '🐕 Tiny angry dog',
    '🦀 Pinchy crab',
    '🐲 Frosting dragon',
    '🪿 Honking goose',
  ),
  card(
    'You have to hide a hippo until Christmas morning. Where?',
    '🛁 Bathtub',
    '🎄 Behind the tree',
    '🧢 Put a hat on it',
    '🚗 Neighbor’s garage',
  ),
  card(
    'The North Pole just invented a new perfume. Pick a scent.',
    '🍞 Warm bread',
    '🌲 Pine forest',
    '🔥 Toasted mallows',
    '🛞 New sleigh smell',
  ),
  card(
    'One family photo pose for the next ten years. Which one?',
    '🦩 One leg up',
    '🤪 Tongues out',
    '🗿 Dead serious',
    '🕺 Jazz hands',
  ),
  card(
    'Your shoes magically change on Christmas Eve. Into what?',
    '⛸️ Skates',
    '🐇 Bunny slippers',
    '🛼 Roller skates',
    '🥐 Croissants',
  ),
  card(
    'A talking turkey asks for a favor. What do you say yes to?',
    '🚕 Airport ride',
    '🪮 Feather makeover',
    '🏠 Move in forever',
    '🎬 Make it famous',
  ),
  card(
    'You are in charge of this year’s tree topper.',
    '🌮 Shiny taco',
    '👒 Fancy hat',
    '🪩 Disco ball',
    '🖼️ Photo of me',
  ),
  card(
    'A snowstorm shuts down the roads. What is your first move?',
    '🍫 Make cocoa',
    '⛄ Build an army',
    '🧣 Blanket fort',
    '🎲 Board game battle',
  ),
  card(
    'It is your turn to drive the sleigh. Where is your first stop?',
    '🌙 The moon',
    '🏝️ Warm beach',
    '🍔 Drive-through',
    '🏡 Home for a nap',
  ),
  card(
    'You can trade your voice for one Christmas superpower.',
    '🪽 Fly anywhere',
    '👀 See inside gifts',
    '🪄 Clean by magic',
    '🕰️ Freeze time',
  ),
  card(
    'Your gift has a tail sticking out. What do you hope it is?',
    '🐶 Puppy',
    '🧜‍♀️ Mermaid',
    '🐉 Baby dragon',
    '🦝 Trained raccoon',
  ),
  card(
    'Santa needs a new catchphrase. You are his writer.',
    '🛎️ Ding dong, folks!',
    '🤠 Yeehaw, snow!',
    '🧀 Say cheese!',
    '🛬 Nailed the landing!',
  ),
  card(
    'A tiny elf moves into your pocket. What does it complain about?',
    '🪙 Loose change',
    '📱 Loud phone',
    '🍪 Too many crumbs',
    '👖 No windows',
  ),
  card(
    'You won a lifetime supply of one thing. Pick your prize.',
    '🎁 Surprise boxes',
    '🧤 Cozy mittens',
    '🍦 Ice cream',
    '🔋 Batteries that fit',
  ),
]
export type SleighView = {
  id: 'sleigh'
  question: number
  hotSeat: string
  roster: string[]
  ready: number
  needed: number
  mine?: number
  guesses?: Record<string, number>
  answer?: number
  santa?: boolean
  bonus?: number
}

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
    'You’re Santa for one night. What do you do first?',
    '🍪 Eat every cookie',
    '😴 Nap in your bed',
    '🐕 Steal a dog',
    '🎁 Keep the good gifts',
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
    'Everyone is cleaning up after dinner. Where are you?',
    '🚽 “In the bathroom”',
    '📱 Fake phone call',
    '🍴 Drying one fork',
    '🛋️ Suddenly asleep',
  ),
  card(
    'Be honest. What do your wrapped gifts look like?',
    '📐 Department store',
    '🩹 Ninety percent tape',
    '🌯 A sad burrito',
    '🛍️ Still in the bag',
  ),
  card(
    'You’re hosting. How do you make everyone go home?',
    '🥱 Giant fake yawn',
    '🧹 Vacuum their feet',
    '🛌 Just go to bed',
    '🎤 Start singing',
  ),
  card(
    'A penguin follows you home. What do you name it?',
    '👑 Sir Waddles',
    '🥔 Potato',
    '🕶️ Agent Ice',
    '👔 Kevin',
  ),
  card(
    'What gets you kicked out of family game night?',
    '📖 Quoting the rules',
    '😭 Actual crying',
    '🃏 Obvious cheating',
    '🕺 The victory dance',
  ),
  card(
    'You just opened a truly awful gift. What is your face doing?',
    '😬 Frozen smile',
    '🎭 Oscar performance',
    '🤧 Hiding in a sneeze',
    '🧾 “Got the receipt?”',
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
    'It’s 2 a.m. on Christmas Eve. Where do we find you?',
    '🧀 Inside the fridge',
    '🎁 Panic-wrapping',
    '📺 Asleep on the remote',
    '🕵️ Shaking presents',
  ),
  card(
    'One family photo pose for the next ten years. Which one?',
    '🦩 One leg up',
    '🤪 Tongues out',
    '🗿 Dead serious',
    '🕺 Jazz hands',
  ),
  card(
    'There is one cookie left. What’s your move?',
    '🏃 Grab it and run',
    '👶 Blame a child',
    '😇 Offer it. Regret it.',
    '👅 Lick it. It’s mine.',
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
    'We’re snowed in together for a week. What breaks you first?',
    '🗣️ Small talk',
    '📶 No Wi-Fi',
    '🚽 One bathroom',
    '🎵 The same 4 songs',
  ),
  card(
    'It is your turn to drive the sleigh. Where is your first stop?',
    '🌙 The moon',
    '🏝️ Warm beach',
    '🍔 Drive-through',
    '🏡 Home for a nap',
  ),
  card(
    'What really put you on the naughty list?',
    '🙄 The eye rolls',
    '🍫 The missing fudge',
    '🤥 “Five minutes away!”',
    '🔇 Muted the group chat',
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
    'The smoke alarm is going off. What did you do?',
    '🍗 Cremated the turkey',
    '🕯️ Forty candles',
    '🍪 Forgot the cookies',
    '🧦 Oven-dried socks',
  ),
  card(
    'What are you secretly way too competitive about?',
    '🎁 Best gift giver',
    '🥔 Mashed potatoes',
    '🚗 Parking spots',
    '🎲 Board games',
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

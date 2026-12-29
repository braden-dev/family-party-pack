import type { ThemeId } from '../themes'
export type Dilemma = {
  question: string
  choices: { icon: string; label: string }[]
  theme: ThemeId
}
function card(question: string, ...answers: [string, string, string, string]): Omit<Dilemma, 'theme'> {
  return {
    question,
    choices: answers.map((answer) => {
      const space = answer.indexOf(' ')
      return { icon: answer.slice(0, space), label: answer.slice(space + 1) }
    }),
  }
}
const classicDilemmas = [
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
// Holiday-free questions in the original 32.
const generalQuestions = new Set([
  'Everyone is cleaning up after dinner. Where are you?',
  'You’re hosting. How do you make everyone go home?',
  'A penguin follows you home. What do you name it?',
  'What gets you kicked out of family game night?',
  'You just opened a truly awful gift. What is your face doing?',
  'One family photo pose for the next ten years. Which one?',
  'There is one cookie left. What’s your move?',
  'What are you secretly way too competitive about?',
])
const classicTheme = (question: string): ThemeId =>
  generalQuestions.has(question)
    ? 'general'
    : /turkey|smoke alarm/.test(question)
      ? 'thanksgiving'
      : 'christmas'
const themed = (theme: ThemeId, cards: Omit<Dilemma, 'theme'>[]) => cards.map((d) => ({ ...d, theme }))

// Append only. Rooms save question indexes.
export const dilemmas: Dilemma[] = [
  ...classicDilemmas.map((d) => ({ ...d, theme: classicTheme(d.question) })),
  ...themed('general', [
    card(
      'You clogged the toilet at a party. What’s the plan?',
      '🪟 Out the window',
      '🤫 Tell no one, ever',
      '🐕 Blame the dog',
      '🫡 Confess like a hero',
    ),
    card(
      'You texted “on my way.” Where are you really?',
      '🛁 In the shower',
      '🛏️ Still in bed',
      '🔑 Hunting for my keys',
      '🥪 Making a sandwich',
    ),
    card(
      'A stranger waves. You wave back. It wasn’t for you.',
      '💇 Pretend to fix hair',
      '🚶 Just keep walking',
      '👋 Wave even harder',
      '🌍 Move to a new town',
    ),
    card(
      'The waiter brings you the wrong food. What do you do?',
      '😋 Eat it. Say nothing.',
      '🙋 Send it back',
      '🚗 Complain in the car',
      '👀 Stare at it sadly',
    ),
    card(
      'Everyone is singing “Happy Birthday” to you. What do you do?',
      '😐 Stare straight ahead',
      '🎶 Sing along, loudly',
      '💨 Blow it out early',
      '🪑 Hide under the table',
    ),
    card(
      'You find $20 in the family couch. Whose is it?',
      '💸 Mine. Obviously.',
      '🤫 Ask around, quietly',
      '🍕 Everyone’s. Pizza!',
      '🛋️ The couch earned it',
    ),
    card(
      'Long drive. You control the music. What happens?',
      '🔁 One song on repeat',
      '🎙️ A six-hour podcast',
      '🎤 A concert, by me',
      '🤐 Total silence',
    ),
    card(
      'The group chat has 147 unread messages. What now?',
      '🔕 Mute it forever',
      '👍 One thumbs-up',
      '📜 Read every word',
      '🙈 “Just saw this!”',
    ),
    card(
      'There’s a huge spider in the bathroom. Who handles it?',
      '👟 Me, with a shoe',
      '🥛 Me, with a cup',
      '📣 I scream for backup',
      '🏠 It’s his house now',
    ),
    card(
      'There’s one sip of milk left in the carton. What do you do?',
      '🫣 Put it back',
      '🥛 Chug it at the fridge',
      '🛒 Buy more milk',
      '👉 Blame someone short',
    ),
    card(
      'You’re building furniture. When do you read the instructions?',
      '📖 Before I start',
      '🔩 When parts are left',
      '😭 After I cry',
      '🔥 Never. I burn them.',
    ),
    card(
      'Our family gets a reality show. What’s your role?',
      '👑 The main character',
      '🍿 Here for the drama',
      '🧯 The peacekeeper',
      '🚪 Storms out weekly',
    ),
    card(
      'It’s an all-you-can-eat buffet. What’s your strategy?',
      '🍤 Only the pricey stuff',
      '🥗 Salad, for show',
      '🍰 Dessert first',
      '👜 Rolls in my bag',
    ),
    card(
      'The airline allows one ridiculous carry-on. What is it?',
      '🛋️ My own recliner',
      '🍲 A full slow cooker',
      '🦚 A support peacock',
      '🥁 The drum kit',
    ),
    card(
      'The power goes out. What’s your first thought?',
      '🍦 Save the ice cream!',
      '📱 My phone’s at 4%',
      '👻 It’s ghosts',
      '🕯️ Finally, some peace',
    ),
    card(
      'You get a superpower, but it’s a bad one. Pick it.',
      '🔮 See 3 seconds ahead',
      '🐦 Talk only to pigeons',
      '👃 Smell every lie',
      '🫥 Invisible when alone',
    ),
    card(
      'Someone asks, “Remember me?” You don’t. What do you do?',
      '🤗 Hug them anyway',
      '😅 “Hey… you!”',
      '🕵️ Fish for clues',
      '🏃 Fake an emergency',
    ),
    card(
      'Be honest. How do you pack for a trip?',
      '🧦 Nine socks, no pants',
      '📋 Laminated checklist',
      '⏰ An hour before',
      '👗 My entire closet',
    ),
  ]),
  ...themed('newyears', [
    card(
      'It’s 10:30 on New Year’s Eve. Where are you?',
      '😴 Asleep. No regrets.',
      '🕺 Dancing on furniture',
      '🧀 At the cheese board',
      '👀 Watching the clock',
    ),
    card(
      'Which resolution do you break first?',
      '🏋️ The gym',
      '🍬 No more sugar',
      '📱 Less phone time',
      '💸 Saving money',
    ),
    card(
      'Midnight strikes! What do you do first?',
      '😘 Kiss someone',
      '🍳 Bang pots outside',
      '📱 Text everyone',
      '🛏️ Sprint to bed',
    ),
    card(
      'You can delete one thing from last year. What goes?',
      '💇 That haircut',
      '💳 The online shopping',
      '📧 One “reply all”',
      '🥗 The salad phase',
    ),
    card(
      'Who are you at the New Year’s party?',
      '🎤 The karaoke hog',
      '🐶 Busy with the dog',
      '🧥 Already in my coat',
      '🍾 Aiming the cork',
    ),
    card(
      'It’s January 9th. How is the new you?',
      '🪦 Rest in peace',
      '😅 “I start Monday”',
      '😇 Perfect. Unbearable.',
      '🍩 Eating a donut',
    ),
  ]),
  ...themed('halloween', [
    card(
      'Trick-or-treaters are here and the candy’s gone. Now what?',
      '🥫 Can of soup',
      '🍟 Old ketchup packets',
      '🦷 Dental floss',
      '💡 Lights off. Hide.',
    ),
    card(
      'Your new house is haunted, but the rent is great. What do you do?',
      '🧹 Give the ghost chores',
      '🤝 Become best friends',
      '😴 Sleep through it',
      '🏃 Leave my stuff. Run.',
    ),
    card(
      'We’re all in a horror movie. Who are you?',
      '🔦 Checks the basement',
      '💀 Gone in five minutes',
      '🧠 “Let’s not split up!”',
      '🛋️ Never left the couch',
    ),
    card(
      'How do you steal candy from your own family?',
      '🧾 “Candy tax”',
      '🔬 “Checking it’s safe”',
      '🌙 After bedtime',
      '😎 Openly. I pay rent.',
    ),
    card(
      'A vampire asks to come in. What do you say?',
      '🧄 “It’s garlic night!”',
      '🧽 “The house is a mess”',
      '🚪 “Nobody’s home!”',
      '🍝 “Stay for dinner!”',
    ),
    card(
      'You need a costume in five minutes. What are you?',
      '👻 Sad bedsheet ghost',
      '🧻 Toilet paper mummy',
      '🛋️ A couch',
      '🙄 “I’m dressed as me”',
    ),
  ]),
  ...themed('thanksgiving', [
    card(
      'You get one Thanksgiving job. Which do you want?',
      '🧊 Bringing the ice',
      '🦃 The entire turkey',
      '🥧 “Testing” the pies',
      '🧽 Dishes. Alone.',
    ),
    card(
      'The mashed potatoes are running low. What’s your move?',
      '🥄 Take it all',
      '🤥 “I haven’t had any!”',
      '🥔 Secret backup bowl',
      '🤝 Trade away a cousin',
    ),
    card(
      'Someone brings up politics at dinner. What do you do?',
      '🥧 Announce pie, early',
      '🍷 Spill something',
      '🍿 Get comfortable',
      '🚽 Take a long break',
    ),
    card(
      'It’s 4 p.m. and Thanksgiving dinner is over. Where are you?',
      '🛋️ Unbuttoned on a couch',
      '🏈 “Watching” the game',
      '🥪 On leftovers already',
      '🚗 Halfway home',
    ),
    card(
      'Say what you’re thankful for. Everyone’s listening.',
      '🥖 “The rolls”',
      '😭 Cry by word three',
      '📱 Google one',
      '⏩ “Same as them”',
    ),
    card(
      'It’s officially fall. What have you become?',
      '☕ Pumpkin spice person',
      '🍂 A leaf pile attacker',
      '🧣 Owner of 14 scarves',
      '🥶 Too cheap for heat',
    ),
  ]),
  ...themed('spring', [
    card(
      'You find a chocolate egg from last Easter. What now?',
      '😋 Eat it. No questions.',
      '🎁 Regift it',
      '🔬 Sniff test first',
      '🏺 Donate to a museum',
    ),
    card(
      'It’s spring cleaning. What do you refuse to throw out?',
      '🔌 The mystery cables',
      '👖 Jeans from 2009',
      '🛍️ The bag of bags',
      '📼 Unlabeled tapes',
    ),
    card(
      'How do you beat small children at an egg hunt?',
      '💪 Elbows',
      '🗺️ I hid them myself',
      '🤑 Bribery',
      '😇 I let them win. Sure.',
    ),
    card(
      'You’re eating a chocolate bunny. Where do you start?',
      '👂 Ears, like a human',
      '🦶 The feet. No escape.',
      '🐰 The tail. Don’t ask.',
      '😱 Straight to the face',
    ),
    card(
      'It’s allergy season. How are you coping?',
      '🤧 One long sneeze',
      '🪟 Never going outside',
      '💊 Pills for breakfast',
      '😭 “I’m NOT crying!”',
    ),
    card(
      'Your garden grew exactly one thing. What is it?',
      '🥒 Forty zucchini',
      '🌿 Prizewinning weeds',
      '🍅 One tiny tomato',
      '🐇 A very full rabbit',
    ),
  ]),
  ...themed('summer', [
    card(
      'We’re all at the beach. What’s your job?',
      '⛱️ Umbrella engineer',
      '🐦 Guarding the fries',
      '🦞 Medium-rare by noon',
      '😴 Asleep in an hour',
    ),
    card(
      'The pool is freezing. How do you get in?',
      '💣 Cannonball',
      '🐌 One toe per hour',
      '🫷 Someone pushes me',
      '😎 I don’t. I supervise.',
    ),
    card(
      'You’re handed the tongs. You run the grill now. What happens?',
      '🔥 Everything burns',
      '🍕 We order pizza',
      '🦀 I click them forever',
      '🧔 I become my father',
    ),
    card(
      'It’s the Fourth of July. What’s your job?',
      '🧨 Lighting the fuse',
      '🧯 Holding the hose',
      '🐶 Hiding with the dog',
      '🌭 Eating 11 hot dogs',
    ),
    card(
      'What makes you quit the camping trip?',
      '🐻 One bear',
      '🦟 One mosquito',
      '🧻 No toilet paper',
      '📵 No signal',
    ),
    card(
      'The ice cream truck is two streets away. What do you do?',
      '🏃 Sprint in socks',
      '🪙 Raid the change jar',
      '👶 Send a child',
      '🧊 “We have ice at home”',
    ),
  ]),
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

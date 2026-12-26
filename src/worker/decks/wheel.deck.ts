export type WheelCategory =
  | 'Movies & TV'
  | 'Phrases & Sayings'
  | 'Holiday Classics'
  | 'Food & Drink'
  | 'Places & Travel'
  | 'Music & Pop Culture'
export type Puzzle = { text: string; category: WheelCategory }

// 10–36 letters each. Every one fits the 12/14/14/12 board without splitting a word.
// Punctuation shows from the start, like on TV. Keep this file worker-side.
export const puzzles: Puzzle[] = [
  { text: 'THE EMPIRE STRIKES BACK', category: 'Movies & TV' },
  { text: 'RAIDERS OF THE LOST ARK', category: 'Movies & TV' },
  { text: 'FERRIS BUELLER’S DAY OFF', category: 'Movies & TV' },
  { text: 'MISTER ROGERS’ NEIGHBORHOOD', category: 'Movies & TV' },
  { text: 'THE GREAT BRITISH BAKE OFF', category: 'Movies & TV' },
  { text: 'THE GOLDEN GIRLS', category: 'Movies & TV' },
  { text: 'SATURDAY MORNING CARTOONS', category: 'Movies & TV' },
  { text: 'FALLING ASLEEP DURING THE MOVIE', category: 'Movies & TV' },
  { text: 'DON’T COUNT YOUR CHICKENS', category: 'Phrases & Sayings' },
  { text: 'THAT’S THE WAY THE COOKIE CRUMBLES', category: 'Phrases & Sayings' },
  { text: 'YOU CAN’T TEACH AN OLD DOG NEW TRICKS', category: 'Phrases & Sayings' },
  { text: 'NOT MY CIRCUS, NOT MY MONKEYS', category: 'Phrases & Sayings' },
  { text: 'THIS MEETING COULD HAVE BEEN AN EMAIL', category: 'Phrases & Sayings' },
  { text: 'WHO TOUCHED THE THERMOSTAT?', category: 'Phrases & Sayings' },
  { text: 'I’M NOT MAD, I’M JUST DISAPPOINTED', category: 'Phrases & Sayings' },
  { text: 'EASIER SAID THAN DONE', category: 'Phrases & Sayings' },
  { text: 'WE HAVE FOOD AT HOME', category: 'Phrases & Sayings' },
  { text: 'GRANDMA GOT RUN OVER BY A REINDEER', category: 'Holiday Classics' },
  { text: 'THE ISLAND OF MISFIT TOYS', category: 'Holiday Classics' },
  { text: 'CHESTNUTS ROASTING ON AN OPEN FIRE', category: 'Holiday Classics' },
  { text: 'MAKING A LIST AND CHECKING IT TWICE', category: 'Holiday Classics' },
  { text: 'UNTANGLING THE CHRISTMAS LIGHTS', category: 'Holiday Classics' },
  { text: 'BATTERIES NOT INCLUDED', category: 'Holiday Classics' },
  { text: 'MILK AND COOKIES FOR SANTA', category: 'Holiday Classics' },
  { text: 'THE GHOST OF CHRISTMAS PAST', category: 'Holiday Classics' },
  { text: 'LAST-MINUTE CHRISTMAS SHOPPING', category: 'Holiday Classics' },
  { text: 'BREAKFAST FOR DINNER', category: 'Food & Drink' },
  { text: 'EXTRA CRISPY FRENCH FRIES', category: 'Food & Drink' },
  { text: 'GRANDMA’S SECRET RECIPE', category: 'Food & Drink' },
  { text: 'PINEAPPLE ON PIZZA', category: 'Food & Drink' },
  { text: 'HOT COCOA WITH MARSHMALLOWS', category: 'Food & Drink' },
  { text: 'BOTTOMLESS CHIPS AND SALSA', category: 'Food & Drink' },
  { text: 'LEFTOVER TURKEY SANDWICH', category: 'Food & Drink' },
  { text: 'PEANUT BUTTER AND JELLY', category: 'Food & Drink' },
  { text: 'THE LEANING TOWER OF PISA', category: 'Places & Travel' },
  { text: 'STUCK IN THE MIDDLE SEAT', category: 'Places & Travel' },
  { text: 'THE WORLD’S LARGEST BALL OF TWINE', category: 'Places & Travel' },
  { text: 'LOST LUGGAGE AT THE AIRPORT', category: 'Places & Travel' },
  { text: 'PARIS IN THE SPRINGTIME', category: 'Places & Travel' },
  { text: 'THE GREAT WALL OF CHINA', category: 'Places & Travel' },
  { text: 'FREE CONTINENTAL BREAKFAST', category: 'Places & Travel' },
  { text: 'ONE LAST BATHROOM STOP', category: 'Places & Travel' },
  { text: 'BOHEMIAN RHAPSODY', category: 'Music & Pop Culture' },
  { text: 'DON’T STOP BELIEVIN’', category: 'Music & Pop Culture' },
  { text: 'ROCK AROUND THE CLOCK', category: 'Music & Pop Culture' },
  { text: 'MICHAEL JACKSON’S THRILLER', category: 'Music & Pop Culture' },
  { text: 'KARAOKE NIGHT GONE WRONG', category: 'Music & Pop Culture' },
  { text: 'TAYLOR SWIFT’S ERAS TOUR', category: 'Music & Pop Culture' },
  { text: 'I HEARD IT THROUGH THE GRAPEVINE', category: 'Music & Pop Culture' },
  { text: 'SINGING THE WRONG LYRICS', category: 'Music & Pop Culture' },
]

// Short, familiar, and a joy to shout. No overlap with the main puzzles.
export const tossUps: Puzzle[] = [
  { text: 'JEOPARDY CONTESTANT', category: 'Movies & TV' },
  { text: 'THE WIZARD OF OZ', category: 'Movies & TV' },
  { text: 'ARE WE THERE YET?', category: 'Phrases & Sayings' },
  { text: 'BECAUSE I SAID SO', category: 'Phrases & Sayings' },
  { text: 'UGLY SWEATER PARTY', category: 'Holiday Classics' },
  { text: 'DECK THE HALLS', category: 'Holiday Classics' },
  { text: 'SECOND HELPINGS', category: 'Food & Drink' },
  { text: 'MIDNIGHT SNACK', category: 'Food & Drink' },
  { text: 'NIAGARA FALLS', category: 'Places & Travel' },
  { text: 'LAS VEGAS STRIP', category: 'Places & Travel' },
  { text: 'DANCING QUEEN', category: 'Music & Pop Culture' },
  { text: 'AIR GUITAR SOLO', category: 'Music & Pop Culture' },
]

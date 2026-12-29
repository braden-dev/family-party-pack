import type { ThemeId } from '../../shared/themes'

export type WheelCategory =
  | 'Movies & TV'
  | 'Phrases & Sayings'
  | 'Holiday Classics'
  | 'Food & Drink'
  | 'Places & Travel'
  | 'Music & Pop Culture'
export type Puzzle = { text: string; category: WheelCategory; theme: ThemeId }

// 10–36 letters each. Every one fits the 12/14/14/12 board without splitting a word.
// Punctuation shows from the start, like on TV. Keep this file worker-side.
export const puzzles: Puzzle[] = [
  { text: 'THE EMPIRE STRIKES BACK', category: 'Movies & TV', theme: 'general' },
  { text: 'RAIDERS OF THE LOST ARK', category: 'Movies & TV', theme: 'general' },
  { text: 'FERRIS BUELLER’S DAY OFF', category: 'Movies & TV', theme: 'general' },
  { text: 'MISTER ROGERS’ NEIGHBORHOOD', category: 'Movies & TV', theme: 'general' },
  { text: 'THE GREAT BRITISH BAKE OFF', category: 'Movies & TV', theme: 'general' },
  { text: 'THE GOLDEN GIRLS', category: 'Movies & TV', theme: 'general' },
  { text: 'SATURDAY MORNING CARTOONS', category: 'Movies & TV', theme: 'general' },
  { text: 'FALLING ASLEEP DURING THE MOVIE', category: 'Movies & TV', theme: 'general' },
  { text: 'DON’T COUNT YOUR CHICKENS', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'THAT’S THE WAY THE COOKIE CRUMBLES', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'YOU CAN’T TEACH AN OLD DOG NEW TRICKS', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'NOT MY CIRCUS, NOT MY MONKEYS', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'THIS MEETING COULD HAVE BEEN AN EMAIL', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'WHO TOUCHED THE THERMOSTAT?', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'I’M NOT MAD, I’M JUST DISAPPOINTED', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'EASIER SAID THAN DONE', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'WE HAVE FOOD AT HOME', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'GRANDMA GOT RUN OVER BY A REINDEER', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'THE ISLAND OF MISFIT TOYS', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'CHESTNUTS ROASTING ON AN OPEN FIRE', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'MAKING A LIST AND CHECKING IT TWICE', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'UNTANGLING THE CHRISTMAS LIGHTS', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'BATTERIES NOT INCLUDED', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'MILK AND COOKIES FOR SANTA', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'THE GHOST OF CHRISTMAS PAST', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'LAST-MINUTE CHRISTMAS SHOPPING', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'BREAKFAST FOR DINNER', category: 'Food & Drink', theme: 'general' },
  { text: 'EXTRA CRISPY FRENCH FRIES', category: 'Food & Drink', theme: 'general' },
  { text: 'GRANDMA’S SECRET RECIPE', category: 'Food & Drink', theme: 'general' },
  { text: 'PINEAPPLE ON PIZZA', category: 'Food & Drink', theme: 'general' },
  { text: 'HOT COCOA WITH MARSHMALLOWS', category: 'Food & Drink', theme: 'general' },
  { text: 'BOTTOMLESS CHIPS AND SALSA', category: 'Food & Drink', theme: 'general' },
  { text: 'LEFTOVER TURKEY SANDWICH', category: 'Food & Drink', theme: 'thanksgiving' },
  { text: 'PEANUT BUTTER AND JELLY', category: 'Food & Drink', theme: 'general' },
  { text: 'THE LEANING TOWER OF PISA', category: 'Places & Travel', theme: 'general' },
  { text: 'STUCK IN THE MIDDLE SEAT', category: 'Places & Travel', theme: 'general' },
  { text: 'THE WORLD’S LARGEST BALL OF TWINE', category: 'Places & Travel', theme: 'general' },
  { text: 'LOST LUGGAGE AT THE AIRPORT', category: 'Places & Travel', theme: 'general' },
  { text: 'PARIS IN THE SPRINGTIME', category: 'Places & Travel', theme: 'spring' },
  { text: 'THE GREAT WALL OF CHINA', category: 'Places & Travel', theme: 'general' },
  { text: 'FREE CONTINENTAL BREAKFAST', category: 'Places & Travel', theme: 'general' },
  { text: 'ONE LAST BATHROOM STOP', category: 'Places & Travel', theme: 'general' },
  { text: 'BOHEMIAN RHAPSODY', category: 'Music & Pop Culture', theme: 'general' },
  { text: 'DON’T STOP BELIEVIN’', category: 'Music & Pop Culture', theme: 'general' },
  { text: 'ROCK AROUND THE CLOCK', category: 'Music & Pop Culture', theme: 'general' },
  { text: 'MICHAEL JACKSON’S THRILLER', category: 'Music & Pop Culture', theme: 'general' },
  { text: 'KARAOKE NIGHT GONE WRONG', category: 'Music & Pop Culture', theme: 'general' },
  { text: 'TAYLOR SWIFT’S ERAS TOUR', category: 'Music & Pop Culture', theme: 'general' },
  { text: 'I HEARD IT THROUGH THE GRAPEVINE', category: 'Music & Pop Culture', theme: 'general' },
  { text: 'SINGING THE WRONG LYRICS', category: 'Music & Pop Culture', theme: 'general' },
  { text: 'WHERE DID I PARK THE CAR?', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'REPLYING ALL BY ACCIDENT', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'HOUSTON, WE HAVE A PROBLEM', category: 'Movies & TV', theme: 'general' },
  { text: 'THE FIVE-SECOND RULE', category: 'Food & Drink', theme: 'general' },
  { text: 'RECALCULATING THE ROUTE', category: 'Places & Travel', theme: 'general' },
  { text: 'LIVIN’ ON A PRAYER', category: 'Music & Pop Culture', theme: 'general' },
  { text: 'ASLEEP BEFORE THE BALL DROPS', category: 'Phrases & Sayings', theme: 'newyears' },
  {
    text: 'NOBODY KNOWS THE WORDS TO AULD LANG SYNE',
    category: 'Music & Pop Culture',
    theme: 'newyears',
  },
  { text: 'THE CALL IS COMING FROM INSIDE THE HOUSE', category: 'Movies & TV', theme: 'halloween' },
  { text: 'FULL-SIZE CANDY BARS', category: 'Food & Drink', theme: 'halloween' },
  { text: 'UNBUTTONING MY PANTS AFTER DINNER', category: 'Phrases & Sayings', theme: 'thanksgiving' },
  { text: 'BANISHED TO THE KIDS’ TABLE', category: 'Places & Travel', theme: 'thanksgiving' },
  { text: 'APRIL SHOWERS BRING MAY FLOWERS', category: 'Phrases & Sayings', theme: 'spring' },
  { text: 'CHOCOLATE BUNNY WITH NO EARS', category: 'Food & Drink', theme: 'spring' },
  { text: 'THE DOG DAYS OF SUMMER', category: 'Phrases & Sayings', theme: 'summer' },
  { text: 'SAND IN EVERY SANDWICH', category: 'Food & Drink', theme: 'summer' },
]

// Short, familiar, and a joy to shout. No overlap with the main puzzles.
export const tossUps: Puzzle[] = [
  { text: 'JEOPARDY CONTESTANT', category: 'Movies & TV', theme: 'general' },
  { text: 'THE WIZARD OF OZ', category: 'Movies & TV', theme: 'general' },
  { text: 'ARE WE THERE YET?', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'BECAUSE I SAID SO', category: 'Phrases & Sayings', theme: 'general' },
  { text: 'UGLY SWEATER PARTY', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'DECK THE HALLS', category: 'Holiday Classics', theme: 'christmas' },
  { text: 'SECOND HELPINGS', category: 'Food & Drink', theme: 'general' },
  { text: 'MIDNIGHT SNACK', category: 'Food & Drink', theme: 'general' },
  { text: 'NIAGARA FALLS', category: 'Places & Travel', theme: 'general' },
  { text: 'LAS VEGAS STRIP', category: 'Places & Travel', theme: 'general' },
  { text: 'DANCING QUEEN', category: 'Music & Pop Culture', theme: 'general' },
  { text: 'AIR GUITAR SOLO', category: 'Music & Pop Culture', theme: 'general' },
]

export type TabooCard = {
  word: string
  forbidden: [string, string, string, string, string]
  category:
    'Holiday & Winter' | 'Movies & TV' | 'Pop Culture' | 'Everyday Life' | 'Food & Drink' | 'Places'
}

// Worker-side only: the TV and the guessing team must never receive the live card.
export const tabooCards: TabooCard[] = [
  // Holiday & Winter
  {
    word: 'Snowman',
    forbidden: ['Frosty', 'Carrot', 'Build', 'Melt', 'Winter'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Mistletoe',
    forbidden: ['Kiss', 'Hang', 'Doorway', 'Plant', 'Christmas'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Fruitcake',
    forbidden: ['Dessert', 'Christmas', 'Nuts', 'Loaf', 'Gross'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Ugly Sweater',
    forbidden: ['Christmas', 'Party', 'Wear', 'Knit', 'Tacky'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Secret Santa',
    forbidden: ['Gift', 'Office', 'Exchange', 'Draw', 'Names'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Eggnog',
    forbidden: ['Drink', 'Christmas', 'Rum', 'Nutmeg', 'Milk'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Rudolph',
    forbidden: ['Reindeer', 'Red', 'Nose', 'Sleigh', 'Santa'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Candy Cane',
    forbidden: ['Peppermint', 'Stripes', 'Hook', 'Red', 'White'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Gingerbread House',
    forbidden: ['Cookie', 'Candy', 'Icing', 'Build', 'Decorate'],
    category: 'Holiday & Winter',
  },
  {
    word: 'The Grinch',
    forbidden: ['Green', 'Steal', 'Whoville', 'Dr. Seuss', 'Christmas'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Ebenezer Scrooge',
    forbidden: ['Christmas', 'Ghosts', 'Dickens', 'Humbug', 'Miser'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Elf on the Shelf',
    forbidden: ['Doll', 'Move', 'Kids', 'Santa', 'Watch'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Advent Calendar',
    forbidden: ['December', 'Countdown', 'Chocolate', 'Doors', 'Days'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Chimney',
    forbidden: ['Santa', 'Fireplace', 'Smoke', 'Roof', 'Brick'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Stocking Stuffer',
    forbidden: ['Small', 'Gift', 'Sock', 'Fireplace', 'Hang'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Regifting',
    forbidden: ['Present', 'Unwanted', 'Again', 'Wrap', 'Pass on'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Black Friday',
    forbidden: ['Shopping', 'Thanksgiving', 'Sale', 'Deals', 'Store'],
    category: 'Holiday & Winter',
  },
  {
    word: 'New Year’s Resolution',
    forbidden: ['January', 'Promise', 'Goal', 'Gym', 'Quit'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Times Square Ball',
    forbidden: ['New Year’s', 'Drop', 'Midnight', 'New York', 'Countdown'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Snow Day',
    forbidden: ['School', 'Closed', 'Weather', 'Kids', 'Cancel'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Snowball Fight',
    forbidden: ['Throw', 'Winter', 'Kids', 'War', 'Cold'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Ice Skating',
    forbidden: ['Rink', 'Hockey', 'Blades', 'Figure', 'Frozen'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Penguin',
    forbidden: ['Bird', 'Antarctica', 'Tuxedo', 'Waddle', 'Fly'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Hot Chocolate',
    forbidden: ['Cocoa', 'Marshmallow', 'Drink', 'Winter', 'Mug'],
    category: 'Holiday & Winter',
  },
  { word: 'Igloo', forbidden: ['Snow', 'Ice', 'Dome', 'House', 'Arctic'], category: 'Holiday & Winter' },
  {
    word: 'The Nutcracker',
    forbidden: ['Ballet', 'Tchaikovsky', 'Soldier', 'Dance', 'Christmas'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Caroling',
    forbidden: ['Sing', 'Songs', 'Door to door', 'Neighbors', 'Christmas'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Wrapping Paper',
    forbidden: ['Gift', 'Tape', 'Scissors', 'Cover', 'Tear'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Christmas Lights',
    forbidden: ['Tree', 'String', 'Tangled', 'Bulbs', 'House'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Frostbite',
    forbidden: ['Cold', 'Fingers', 'Toes', 'Freeze', 'Skin'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Groundhog Day',
    forbidden: ['Shadow', 'February', 'Bill Murray', 'Winter', 'Repeat'],
    category: 'Holiday & Winter',
  },
  {
    word: 'North Pole',
    forbidden: ['Santa', 'Elves', 'Arctic', 'Workshop', 'South'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Ski Lift',
    forbidden: ['Mountain', 'Chair', 'Snow', 'Ride', 'Slopes'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Naughty List',
    forbidden: ['Santa', 'Nice', 'Coal', 'Bad', 'Kids'],
    category: 'Holiday & Winter',
  },
  {
    word: 'Dreidel',
    forbidden: ['Hanukkah', 'Spin', 'Top', 'Game', 'Gelt'],
    category: 'Holiday & Winter',
  },
  // Movies & TV
  {
    word: 'Titanic',
    forbidden: ['Ship', 'Iceberg', 'Sink', 'Leonardo DiCaprio', 'Movie'],
    category: 'Movies & TV',
  },
  {
    word: 'Jurassic Park',
    forbidden: ['Dinosaur', 'Movie', 'Island', 'T. rex', 'Spielberg'],
    category: 'Movies & TV',
  },
  {
    word: 'Darth Vader',
    forbidden: ['Star Wars', 'Luke', 'Father', 'Helmet', 'Dark Side'],
    category: 'Movies & TV',
  },
  {
    word: 'James Bond',
    forbidden: ['Spy', '007', 'Agent', 'Martini', 'British'],
    category: 'Movies & TV',
  },
  {
    word: 'The Simpsons',
    forbidden: ['Homer', 'Bart', 'Cartoon', 'Yellow', 'Springfield'],
    category: 'Movies & TV',
  },
  {
    word: 'Harry Potter',
    forbidden: ['Wizard', 'Hogwarts', 'Scar', 'Magic', 'Wand'],
    category: 'Movies & TV',
  },
  { word: 'Jaws', forbidden: ['Shark', 'Movie', 'Ocean', 'Bite', 'Spielberg'], category: 'Movies & TV' },
  {
    word: 'Jeopardy!',
    forbidden: ['Game show', 'Trivia', 'Alex Trebek', 'Question', 'Answer'],
    category: 'Movies & TV',
  },
  {
    word: 'Scooby-Doo',
    forbidden: ['Dog', 'Shaggy', 'Mystery', 'Cartoon', 'Van'],
    category: 'Movies & TV',
  },
  {
    word: 'The Wizard of Oz',
    forbidden: ['Dorothy', 'Toto', 'Kansas', 'Yellow Brick Road', 'Tornado'],
    category: 'Movies & TV',
  },
  {
    word: 'Sherlock Holmes',
    forbidden: ['Detective', 'Watson', 'London', 'Clue', 'Pipe'],
    category: 'Movies & TV',
  },
  {
    word: 'Reality TV',
    forbidden: ['Show', 'Survivor', 'Kardashian', 'Drama', 'Contestant'],
    category: 'Movies & TV',
  },
  {
    word: 'Binge-Watching',
    forbidden: ['Netflix', 'Episodes', 'Show', 'Couch', 'Series'],
    category: 'Movies & TV',
  },
  // Pop Culture
  {
    word: 'Elvis Presley',
    forbidden: ['King', 'Rock and roll', 'Graceland', 'Singer', 'Hips'],
    category: 'Pop Culture',
  },
  {
    word: 'Air Guitar',
    forbidden: ['Pretend', 'Play', 'Rock', 'Strum', 'Instrument'],
    category: 'Pop Culture',
  },
  {
    word: 'Karaoke',
    forbidden: ['Sing', 'Lyrics', 'Microphone', 'Bar', 'Song'],
    category: 'Pop Culture',
  },
  {
    word: 'Selfie',
    forbidden: ['Picture', 'Phone', 'Yourself', 'Camera', 'Stick'],
    category: 'Pop Culture',
  },
  {
    word: 'Barbie',
    forbidden: ['Doll', 'Ken', 'Pink', 'Dreamhouse', 'Mattel'],
    category: 'Pop Culture',
  },
  {
    word: 'Moonwalk',
    forbidden: ['Michael Jackson', 'Dance', 'Backward', 'Slide', 'Feet'],
    category: 'Pop Culture',
  },
  {
    word: 'Disco',
    forbidden: ['Dance', 'Seventies', 'Ball', 'Music', 'John Travolta'],
    category: 'Pop Culture',
  },
  { word: 'Emoji', forbidden: ['Text', 'Smiley', 'Face', 'Phone', 'Symbol'], category: 'Pop Culture' },
  { word: 'Pac-Man', forbidden: ['Ghosts', 'Dots', 'Arcade', 'Yellow', 'Eat'], category: 'Pop Culture' },
  { word: 'Mullet', forbidden: ['Hair', 'Business', 'Party', 'Front', 'Back'], category: 'Pop Culture' },
  // Everyday Life
  {
    word: 'Mother-in-Law',
    forbidden: ['Wife', 'Husband', 'Married', 'Spouse', 'Visit'],
    category: 'Everyday Life',
  },
  { word: 'Flat Tire', forbidden: ['Car', 'Spare', 'Change', 'Jack', 'Air'], category: 'Everyday Life' },
  {
    word: 'Snooze Button',
    forbidden: ['Alarm', 'Sleep', 'Wake', 'Clock', 'Morning'],
    category: 'Everyday Life',
  },
  {
    word: 'Traffic Jam',
    forbidden: ['Cars', 'Stuck', 'Highway', 'Rush hour', 'Slow'],
    category: 'Everyday Life',
  },
  {
    word: 'Dentist',
    forbidden: ['Teeth', 'Drill', 'Cavity', 'Mouth', 'Floss'],
    category: 'Everyday Life',
  },
  {
    word: 'Laundry',
    forbidden: ['Clothes', 'Wash', 'Dirty', 'Dryer', 'Fold'],
    category: 'Everyday Life',
  },
  {
    word: 'Wi-Fi Password',
    forbidden: ['Internet', 'Router', 'Type', 'Connect', 'Guest'],
    category: 'Everyday Life',
  },
  {
    word: 'Remote Control',
    forbidden: ['TV', 'Channel', 'Button', 'Batteries', 'Couch'],
    category: 'Everyday Life',
  },
  {
    word: 'Small Talk',
    forbidden: ['Weather', 'Conversation', 'Awkward', 'Chat', 'Strangers'],
    category: 'Everyday Life',
  },
  {
    word: 'Jury Duty',
    forbidden: ['Court', 'Judge', 'Trial', 'Summons', 'Twelve'],
    category: 'Everyday Life',
  },
  {
    word: 'Garage Sale',
    forbidden: ['Yard', 'Sell', 'Junk', 'Used', 'Bargain'],
    category: 'Everyday Life',
  },
  {
    word: 'Group Chat',
    forbidden: ['Text', 'Message', 'Friends', 'Phone', 'Mute'],
    category: 'Everyday Life',
  },
  {
    word: 'Dad Joke',
    forbidden: ['Pun', 'Funny', 'Father', 'Corny', 'Laugh'],
    category: 'Everyday Life',
  },
  {
    word: 'Babysitter',
    forbidden: ['Kids', 'Watch', 'Parents', 'Teenager', 'Night'],
    category: 'Everyday Life',
  },
  {
    word: 'Road Trip',
    forbidden: ['Car', 'Drive', 'Vacation', 'Snacks', 'Map'],
    category: 'Everyday Life',
  },
  {
    word: 'Midlife Crisis',
    forbidden: ['Forty', 'Sports car', 'Old', 'Age', 'Motorcycle'],
    category: 'Everyday Life',
  },
  {
    word: 'Tooth Fairy',
    forbidden: ['Pillow', 'Money', 'Lose', 'Kids', 'Dollar'],
    category: 'Everyday Life',
  },
  // Food & Drink
  { word: 'Sushi', forbidden: ['Fish', 'Raw', 'Rice', 'Roll', 'Japanese'], category: 'Food & Drink' },
  {
    word: 'Pineapple Pizza',
    forbidden: ['Hawaiian', 'Topping', 'Ham', 'Argue', 'Fruit'],
    category: 'Food & Drink',
  },
  {
    word: 'Leftovers',
    forbidden: ['Fridge', 'Food', 'Microwave', 'Tomorrow', 'Thanksgiving'],
    category: 'Food & Drink',
  },
  {
    word: 'Brain Freeze',
    forbidden: ['Ice cream', 'Cold', 'Headache', 'Slurpee', 'Fast'],
    category: 'Food & Drink',
  },
  {
    word: 'Drive-Thru',
    forbidden: ['Fast food', 'Window', 'Car', 'Order', 'McDonald’s'],
    category: 'Food & Drink',
  },
  {
    word: 'Avocado Toast',
    forbidden: ['Green', 'Millennial', 'Bread', 'Brunch', 'Guacamole'],
    category: 'Food & Drink',
  },
  {
    word: 'Fortune Cookie',
    forbidden: ['Chinese', 'Message', 'Crack', 'Restaurant', 'Future'],
    category: 'Food & Drink',
  },
  {
    word: 'Popcorn',
    forbidden: ['Movie', 'Butter', 'Kernel', 'Microwave', 'Snack'],
    category: 'Food & Drink',
  },
  // Places
  {
    word: 'Las Vegas',
    forbidden: ['Gamble', 'Casino', 'Nevada', 'Strip', 'Sin City'],
    category: 'Places',
  },
  {
    word: 'Eiffel Tower',
    forbidden: ['Paris', 'France', 'Tall', 'Iron', 'Landmark'],
    category: 'Places',
  },
  {
    word: 'Mount Rushmore',
    forbidden: ['Presidents', 'Faces', 'South Dakota', 'Carved', 'Stone'],
    category: 'Places',
  },
  {
    word: 'IKEA',
    forbidden: ['Furniture', 'Swedish', 'Assemble', 'Meatballs', 'Store'],
    category: 'Places',
  },
  {
    word: 'Disney World',
    forbidden: ['Mickey', 'Orlando', 'Rides', 'Castle', 'Theme park'],
    category: 'Places',
  },
  { word: 'Area 51', forbidden: ['Aliens', 'Nevada', 'UFO', 'Secret', 'Desert'], category: 'Places' },
  { word: 'The DMV', forbidden: ['License', 'Line', 'Wait', 'Car', 'Driver'], category: 'Places' },
]

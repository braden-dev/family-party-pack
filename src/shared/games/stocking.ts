export const gifts = {
  candy: { name: 'Candy Cane', value: 15, icon: '🍬' },
  train: { name: 'Toy Train', value: 25, icon: '🚂' },
  cocoa: { name: 'Cocoa Mug', value: 35, icon: '☕' },
  bell: { name: 'Golden Bell', value: 50, icon: '🔔' },
  star: { name: 'North Star Jackpot', value: 75, icon: '⭐' },
} as const
export const traps = ['coal', 'fruitcake', 'grinch'] as const
export type Trap = (typeof traps)[number]
export const trapNames = { coal: 'Coal', fruitcake: 'Fruitcake', grinch: 'Grinch' }
export const trapTitles = {
  coal: 'Lump of Coal',
  fruitcake: 'Cursed Fruitcake',
  grinch: 'Grinch Jack-in-the-Box',
}
export type StockingCard = keyof typeof gifts | 'ribbon' | Trap
export const isTrap = (c: StockingCard): c is Trap => c === 'coal' || c === 'fruitcake' || c === 'grinch'
export const cardName = (c: StockingCard) =>
  isTrap(c) ? trapTitles[c] : c === 'ribbon' ? '×2 Magic Ribbon' : gifts[c].name
export type Decision = 'stay' | 'bank'
export type Runner = {
  roundStash: number
  banked?: number
  lost?: number
}
export type StockingView = {
  id: 'stocking'
  runners: Record<string, Runner>
  pull: number
  card: StockingCard
  warnings: Trap[]
  bust?: Trap
  share: number
  floor: number
  exits: string[]
  loot: number
  ready: number
  needed: number
  mine?: Decision
}
export const stillIn = (runner: Runner) => runner.banked === undefined && runner.lost === undefined

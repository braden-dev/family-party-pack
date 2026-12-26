export const popDelay = 460
export const bustDelay = popDelay + 1100
export const gifts = {
  candy: { name: 'Pocket Candy Cane (Fuzzy)', value: 15, icon: '🍬' },
  train: { name: 'Some Other Kid’s Train', value: 25, icon: '🚂' },
  cocoa: { name: 'World’s Okayest Mug', value: 35, icon: '☕' },
  bell: { name: 'Probably Stolen Gold Bell', value: 50, icon: '🔔' },
  star: { name: 'NORTH STAR JACKPOT!!!', value: 75, icon: '⭐' },
} as const
export const traps = ['coal', 'fruitcake', 'grinch'] as const
export type Trap = (typeof traps)[number]
export const trapNames = { coal: 'Coal', fruitcake: 'Fruitcake', grinch: 'Grinch' }
export const trapTitles = {
  coal: 'Coal. Just Coal.',
  fruitcake: 'The 1987 Fruitcake',
  grinch: 'Grinch-in-a-Box',
}
export type StockingCard = keyof typeof gifts | 'ribbon' | Trap
export const isTrap = (c: StockingCard): c is Trap => c === 'coal' || c === 'fruitcake' || c === 'grinch'
export const cardName = (c: StockingCard) =>
  isTrap(c) ? trapTitles[c] : c === 'ribbon' ? '×2 Magic Ribbon' : gifts[c].name
export type Decision = 'stay' | 'bank'
export type Runner = {
  roundStash: number
  banked?: number
  automatic?: boolean
  bonus?: number
  lost?: number
}
export type StockingView = {
  id: 'stocking'
  runners: Record<string, Runner>
  pull: number
  card: StockingCard
  warnings: Trap[]
  bust?: Trap
  activeCount: number
  share: number
  idle?: boolean
  floor: number
  exits: string[]
  loot: number
  ready: number
  needed: number
  mine?: Decision
}
// Round size is locked at the deal. A smaller group staying in splits the same pot.
export const giftPot = (value: number, activeCount: number) =>
  Math.round(value * Math.max(1, Math.ceil(activeCount / 2)))
export const loneBonus = (stash: number, activeCount: number) =>
  activeCount >= 2 ? Math.max(10, Math.round(stash * 0.25)) : 0
export const stillIn = (runner: Runner) => runner.banked === undefined && runner.lost === undefined

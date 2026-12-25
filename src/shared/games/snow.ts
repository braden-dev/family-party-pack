export const themes = [
  'Beach Christmas',
  'Royal Holiday Gala',
  'Pajama Morning Chaos',
  'Rockstar Noel',
  'Outer Space Santa',
  'Cozy Cabin Knitwear',
]
export const parts = ['head', 'middle', 'feet'] as const
export type Part = (typeof parts)[number]
export const stickers = {
  head: [
    'Fancy whiskers',
    'Dino hat',
    'Scuba goggles',
    'Royal crown',
    'Sleepy cap',
    'Rock star',
    'Space helmet',
    'Pompom hat',
  ],
  middle: [
    'Cozy scarf',
    'Dino belly',
    'Flamingo float',
    'Tuxedo',
    'Star pajamas',
    'Electric guitar',
    'Rocket suit',
    'Ugly sweater',
  ],
  feet: [
    'Elf boots',
    'Dino slippers',
    'Flip-flops',
    'Ice skates',
    'Bunny slippers',
    'Stage platforms',
    'Rocket boots',
    'Striped socks',
  ],
} as const
export const tints = ['#e63946', '#149a82', '#9965d6', '#ffad32', '#367ad5', '#e95096']
export type PartArt = { sticker: number; tint: number; art?: string }
export type Snowman = Record<Part, PartArt & { maker?: string }>
export type SnowView = {
  id: 'snow'
  theme: string
  assigned: Part[]
  made: Partial<Record<Part, PartArt>>
  drafts: Partial<Record<Part, PartArt>>
  parade?: Snowman[]
  myVote?: number
  counts?: number[]
  winner?: number
  ready: number
  needed: number
}

export const paradeDuration = (size: number) => Math.min(30000, size * 6000)

import type { WheelView } from './classics'

// With five players one seat is still a solo player on a named team.
export const hasWheelTeams = (seats: WheelView['seats']) => seats.some((s) => s.members.length > 1)

export const boardRows = [12, 14, 14, 12] as const
export const vowelCost = 250
export const letters = (text: string) => text.toUpperCase().replace(/[^A-Z]/g, '')
export const isVowel = (letter: string) => 'AEIOU'.includes(letter)

// Final TV rotation for a wheel drawn clockwise with wedge 0 centered at the pointer.
// `drift` in −0.4…0.4 stops short of the wedge edges, so nobody argues about the line.
export const restAngle = (wedge: number, spins: number, drift: number) =>
  360 * spins - (wedge + drift) * 22.5

export type Wedge = {
  label: string
  kind: 'cash' | 'free' | 'mystery' | 'lose' | 'bankrupt'
  value: number // dollars per matching letter
  color: string
  ink: string
}
// Clockwise from the pointer. Sixteen wedges, 22.5° each. BANKRUPT hugs the $1000 on purpose.
export const wedges: Wedge[] = [
  { label: '$500', kind: 'cash', value: 500, color: '#e63946', ink: '#ffffff' },
  { label: '$300', kind: 'cash', value: 300, color: '#fff8ee', ink: '#1f130e' },
  { label: '$650', kind: 'cash', value: 650, color: '#1f7a4d', ink: '#ffffff' },
  { label: '★ FREE SPIN', kind: 'free', value: 500, color: '#ffd166', ink: '#1f130e' },
  { label: '$350', kind: 'cash', value: 350, color: '#e63946', ink: '#ffffff' },
  { label: '$800', kind: 'cash', value: 800, color: '#fff8ee', ink: '#1f130e' },
  { label: '$250', kind: 'cash', value: 250, color: '#1f7a4d', ink: '#ffffff' },
  { label: '❄️ LOSE A TURN', kind: 'lose', value: 0, color: '#bfe6f5', ink: '#0b241d' },
  { label: '$600', kind: 'cash', value: 600, color: '#e63946', ink: '#ffffff' },
  { label: '$400', kind: 'cash', value: 400, color: '#fff8ee', ink: '#1f130e' },
  { label: '🎁 MYSTERY', kind: 'mystery', value: 500, color: '#7b2d8b', ink: '#ffffff' },
  { label: '$450', kind: 'cash', value: 450, color: '#1f7a4d', ink: '#ffffff' },
  { label: '$700', kind: 'cash', value: 700, color: '#e63946', ink: '#ffffff' },
  { label: '$1000', kind: 'cash', value: 1000, color: '#ffb703', ink: '#1f130e' },
  { label: '💀 BANKRUPT', kind: 'bankrupt', value: 0, color: '#14100e', ink: '#ffffff' },
  { label: '$550', kind: 'cash', value: 550, color: '#1f7a4d', ink: '#ffffff' },
]

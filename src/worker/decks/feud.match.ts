import type { FeudBoard } from './feud.deck'

export type FeudResult =
  | { kind: 'hit'; index: number }
  | { kind: 'duplicate'; index: number } // already on the board: no strike, try again
  | { kind: 'unclear' } // names two answers at once, or nothing at all: no strike, try again
  | { kind: 'miss' } // strike!

const filler = new Set(
  (
    'a an the my your our his her their its it is are was were im i you we they he she of to for in on at ' +
    'and or with some any just really very'
  ).split(' '),
)
const singular = (w: string) => {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y'
  if (w.length > 4 && /(ch|sh|x|z|ss)es$/.test(w)) return w.slice(0, -2)
  return w.length > 3 && !/(ss|us|is)$/.test(w) ? w.replace(/s$/, '') : w
}
const tokens = (text: string) => {
  const all =
    text
      .normalize('NFKD')
      .toLowerCase()
      .replace(/\p{M}|['’]/gu, '')
      .match(/[\p{L}\p{N}]+/gu) ?? []
  const kept = all.filter((w) => !filler.has(w))
  return (kept.length ? kept : all).map(singular)
}
// Edit distance that counts a swapped pair of letters as one slip (“teh”).
function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]),
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  return d[a.length][b.length]
}
// Keep the original token for spelling checks. Compare possible verb roots
// separately so words like "stocking" still match their full spelling.
function roots(word: string) {
  const base = word.replace(/(ing|ed)$/, '')
  if (base === word || base.length < 3) return [word]
  const roots = [word, base, base + 'e']
  if (/([^aeiou])\1$/.test(base)) roots.push(base.slice(0, -1))
  return roots
}
function sameWord(a: string | undefined, b: string) {
  if (!a || a === b) return a === b
  const alternatives = roots(b)
  return roots(a).some((root) => alternatives.includes(root))
}
const contains = (outer: string[], inner: string[]) =>
  outer.some((_, i) => inner.every((w, j) => sameWord(outer[i + j], w)))

export function matchFeud(board: FeudBoard, guess: string, revealed: number[] = []): FeudResult {
  const said = tokens(guess)
  const compact = said.join('')
  if (!compact) return { kind: 'unclear' }
  const found = (index: number): FeudResult => ({
    kind: revealed.includes(index) ? 'duplicate' : 'hit',
    index,
  })
  const terms = board.answers.flatMap((a, index) =>
    [a.label, ...a.aliases].map((text) => ({ index, words: tokens(text) })),
  )

  // 1. Exactly the label or an alias, ignoring spaces, plurals and little words.
  const exact = terms.find((t) => t.words.join('') === compact)
  if (exact) return found(exact.index)
  const inflected = terms.find((t) => t.words.length === said.length && contains(said, t.words))
  if (inflected) return found(inflected.index)

  // 2. Thumb typos: one slip from 5 letters, two from 9. Short words must share a first letter.
  let best: { index: number; d: number } | undefined
  let tie = false
  for (const t of terms) {
    const word = t.words.join('')
    const length = Math.min(word.length, compact.length)
    const slack = length >= 9 ? 2 : length >= 5 ? 1 : 0
    if (!slack || Math.abs(word.length - compact.length) > slack) continue
    if (length < 9 && word[0] !== compact[0]) continue
    const d = distance(word, compact)
    if (d > slack) continue
    if (!best || d < best.d) {
      best = { index: t.index, d }
      tie = false
    } else if (d === best.d && best.index !== t.index) tie = true
  }
  if (best) return tie ? { kind: 'unclear' } : found(best.index)

  // 3. A longer sentence with an answer inside it. The most specific phrase wins.
  const inside = terms.filter((t) => t.words.join('').length >= 3 && contains(said, t.words))
  if (inside.length) {
    const size = (t: { words: string[] }) => t.words.join('').length
    const top = inside.reduce((a, b) => (size(b) > size(a) ? b : a))
    // “socks sweater candle” is a shopping list, not an answer.
    const rivals = inside.filter((t) => t.index !== top.index && !contains(top.words, t.words))
    return rivals.length ? { kind: 'unclear' } : found(top.index)
  }
  return { kind: 'miss' }
}

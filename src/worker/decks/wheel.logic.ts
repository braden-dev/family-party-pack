import { boardRows, isVowel, letters } from '../../shared/games/wheel'

// Whole words only, centered on the fewest rows that fit. Two- and three-line
// puzzles prefer the wide middle rows, exactly like the TV board.
export function layoutPuzzle(text: string): { row: number; col: number; text: string }[] {
  const words = text.split(' ')
  for (const rows of [[1], [1, 2], [0, 1, 2], [0, 1, 2, 3]]) {
    const lines: string[] = []
    let line = ''
    for (const word of words) {
      const longer = line ? `${line} ${word}` : word
      if (longer.length <= boardRows[rows[lines.length]]) line = longer
      else {
        lines.push(line)
        line = word
      }
      if (lines.length >= rows.length) break
    }
    lines.push(line)
    if (lines.length > rows.length || lines.some((l, i) => !l || l.length > boardRows[rows[i]])) continue
    return lines.map((l, i) => ({
      row: rows[i],
      col: Math.floor((boardRows[rows[i]] - l.length) / 2),
      text: l,
    }))
  }
  throw new Error(`Puzzle does not fit: ${text}`)
}
// The only version of an unsolved puzzle that may leave the worker.
export const maskPuzzle = (text: string, called: readonly string[]) =>
  text.replace(/[A-Z]/g, (letter) => (called.includes(letter) ? letter : '_'))
export const solved = (text: string, attempt: string) => letters(text) === letters(attempt)
export const countLetter = (text: string, letter: string) => letters(text).split(letter).length - 1
export const lettersLeft = (text: string, called: readonly string[]) => {
  const left = [...new Set(letters(text))].filter((l) => !called.includes(l))
  return { consonants: left.filter((l) => !isVowel(l)).length, vowels: left.filter(isVowel).length }
}

export const answerSeconds = 20
export const streakBonus = 150

// 1000 for an instant answer, sliding to 500 at the buzzer. `streak` counts this answer.
export function triviaPoints(correct: boolean, elapsedMs: number, streak: number) {
  if (!correct) return 0
  const used = Math.min(1, Math.max(0, elapsedMs / (answerSeconds * 1000)))
  return Math.round((1000 - 500 * used) / 10) * 10 + (streak >= 2 ? streakBonus : 0)
}
// Wager 0–100% of your score. Anyone under 500 may still bet up to 500 of Santa's money,
// so nobody sits out the finale. Losses never take a score below zero.
export const maxWager = (score: number) => Math.max(500, score)
export const settleWager = (score: number, wager: number, correct: boolean) => {
  const stake = Math.min(maxWager(score), Math.max(0, Math.round(wager)))
  return correct ? score + stake : Math.max(0, score - stake)
}
// Two questions per vote, then the finale, easing from warm-up to spicy.
// The final stays at medium: a wager should reward knowledge, not a coin flip.
export const difficultyRamp = [
  'easy',
  'medium',
  'easy',
  'medium',
  'medium',
  'spicy',
  'spicy',
  'medium',
] as const

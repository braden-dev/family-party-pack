import { banned, harmony } from '../../shared/games/choir'
import type { Snapshot } from '../../shared/protocol'
import type { Effect } from './synth'

// Only one cue owns a beat. Unmask, steal and the second trap wait for the visual reveal.
export function phaseCue({ phase, game }: Snapshot): Effect | undefined {
  if (phase === 'intro') return 'start'
  if (phase === 'rating' && game?.id === 'choir') {
    const percent = game.roundPercent ?? harmony(game.performed, game.possible)
    return percent >= 75 ? 'winner' : percent < 35 ? 'sad' : 'bonk'
  }
  if (phase === 'standings' && game?.id === 'kart')
    return game.standings.find((r) => r.place === 1)?.bot ? 'groan' : 'winner'
  if (phase === 'awards') {
    if (game?.id === 'choir' && banned(game)) return 'sad'
    if (game?.id === 'kart' && game.standings[0]?.bot) return 'groan'
    return 'winner'
  }
  if (phase === 'truth' && game?.id === 'sleigh')
    return !game.santa && !Object.values(game.guesses ?? {}).includes(game.answer!) ? 'groan' : 'reveal'
  if (phase === 'verdict' && game?.id === 'grinch' && !game.guess)
    return game.result === 'caught' ? 'fail' : undefined
}
export function revealCue({ phase, game }: Snapshot): Effect | undefined {
  if (phase === 'pull' && game?.id === 'stocking' && game.bust) return 'bust'
  if (game?.id !== 'grinch') return
  if (phase === 'unmask') return game.caught ? 'reveal' : 'groan'
  if (phase === 'verdict' && game.guess) return game.result === 'stolen' ? 'reveal' : 'fail'
}

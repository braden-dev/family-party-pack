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
    if (game?.id === 'pioneers' && game.winner !== undefined && game.seats[game.winner].bot)
      return 'groan'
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

// Some actions change a board without changing the room turn. Compare the
// previous public event so reconnects, cheers and roster edits stay quiet.
export function gameShowCue(state: Snapshot, previous: Snapshot): Effect | undefined {
  const g = state.game,
    before = previous.game
  if (state.phase === 'awards' || state.pausedAt !== undefined) return
  if (g?.id === 'feud' && before?.id === 'feud') {
    if (g.last && g.last.seq !== before.last?.seq) {
      if (g.last.result === 'miss') return 'strike'
      if (g.last.result === 'hit') return 'ding'
    }
    if (g.active && before.buzzOpensAt) return 'buzzIn'
  }
  if (
    g?.id === 'taboo' &&
    before?.id === 'taboo' &&
    state.phase === 'tabooTurn' &&
    g.seq !== before.seq
  ) {
    if (g.last?.result === 'buzz') return 'tabooHorn'
    if (g.last?.result === 'got') return 'ding'
    return 'card'
  }
  if (g?.id === 'wheel' && before?.id === 'wheel') {
    if (state.phase === 'tossup' && g.active && !before.active) return 'buzzIn'
    if (state.phase === 'solved' && previous.phase !== 'solved') return g.winner ? 'bank' : 'reveal'
    if (
      state.phase === 'tossup' &&
      previous.phase === 'tossup' &&
      g.rows.some((row, i) => row.text !== before.rows[i]?.text)
    )
      return 'letter'
    if (state.turn === previous.turn) return
    if (previous.phase === 'spinning' || previous.phase === 'mystery') {
      if (g.last?.result === 'bankrupt') return 'bankrupt'
      if (g.last?.result === 'lose') return 'groan'
      if (g.last?.result === 'gift') return 'bank'
      return 'pop'
    }
    if (g.called.length > before.called.length) return g.last?.hits ? 'letter' : 'bonk'
  }
  if (g?.id === 'pioneers' && before?.id === 'pioneers') {
    // One broadcast can hold several deeds. Sound only the biggest of them.
    const since = before.log.at(-1)?.seq ?? 0
    const fresh = g.log.filter((d) => d.seq > since)
    const has = (...kinds: string[]) => fresh.some((d) => kinds.includes(d.kind))
    const roll = fresh.find((d) => d.kind === 'roll')
    if (has('longest', 'army')) return 'reveal'
    if (roll) return roll.dice[0] + roll.dice[1] === 7 ? 'warning' : 'dice'
    if (has('robber', 'monopoly')) return 'groan'
    if (has('found', 'road', 'roads', 'town', 'city')) return 'hammer'
    if (has('trade', 'bank', 'plenty')) return 'bank'
    if (has('dev', 'discard')) return 'card'
    if (state.phase === 'trade' && previous.phase !== 'trade') return 'ding'
  }
  if (g?.id === 'trivia' && state.turn !== previous.turn) {
    if (state.phase === 'answer') return 'answer'
    if (state.phase === 'wager') return 'warning'
    if (state.phase === 'question') return 'card'
  }
}

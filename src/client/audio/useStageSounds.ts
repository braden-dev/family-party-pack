import { useEffect, useRef } from 'react'
import { bustDelay } from '../../shared/games/stocking'
import { useClock, useRoom } from '../room'
import { gameShowCue, phaseCue, revealCue } from './cues'
import { synth } from './synth'

export function useStageSounds() {
  const { state, now } = useRoom()
  const prev = useRef(state)
  const time = useClock(200)
  const seconds = state.phaseEndsAt ? Math.ceil((state.phaseEndsAt - time) / 1000) : 0
  useEffect(() => {
    if (state.players.length > prev.current.players.length) synth.effect('join')
    const showCue = gameShowCue(state, prev.current)
    if (showCue) synth.effect(showCue)
    if (state.turn !== prev.current.turn) {
      if (state.phase === 'racing') synth.raceLight(true)
      const cue = phaseCue(state)
      if (cue) synth.effect(cue)
    }
    prev.current = state
  }, [state])
  const delayed = revealCue(state)
  useEffect(() => {
    const roll = state.phase === 'unmask' || state.phase === 'guesses'
    if (state.pausedAt !== undefined || (!roll && !delayed)) return
    const duration =
      state.phase === 'guesses'
        ? 4000
        : state.phase === 'unmask'
          ? 2000
          : state.phase === 'pull'
            ? bustDelay
            : 1900
    let id: number
    const beat = () => {
      const t = (now() - state.phaseStartedAt) / duration
      if (t >= 1) {
        if (delayed && t < 1.15) synth.effect(delayed)
        return
      }
      if (roll) synth.snare(0.32 + 0.65 * t)
      id = window.setTimeout(beat, Math.min((1 - t) * duration, roll ? 145 - 95 * t : duration))
    }
    beat()
    return () => window.clearTimeout(id)
  }, [state.phase, state.phaseStartedAt, state.pausedAt, delayed, now])
  useEffect(() => {
    if (seconds < 1) return
    if (state.phase === 'countdown' && seconds <= 3) synth.raceLight(false)
    if (state.phase === 'tabooTurn' && seconds <= 5) synth.effect('tick')
  }, [seconds, state.phase])
  return time
}

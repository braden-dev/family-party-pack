import type { Snapshot } from '../../shared/protocol'
import { synth } from './synth'

const christmasKart = new Set(['evergreen', 'gingerbread', 'frostbite'])

export function soundtrack({ phase, selected, game, round, settings }: Snapshot) {
  const xmas = settings.theme === 'christmas'
  const lobby = xmas ? '/audio/christmas/lobby.mp3' : '/audio/lobby.mp3'
  const action = xmas ? '/audio/christmas/action.mp3' : '/audio/action.mp3'
  if (phase === 'lobby') return lobby
  if (selected === 'choir' && phase === 'song') return null
  if (selected === 'sketch') return phase === 'bluff' || phase === 'vote' ? '/audio/sneaky.mp3' : action
  if (selected === 'stocking')
    return game?.id === 'stocking' && game.warnings.length >= 2 && phase !== 'awards'
      ? '/audio/sneaky.mp3'
      : action
  if (selected === 'taboo' || (selected === 'trivia' && round === 8 && phase !== 'awards'))
    return '/audio/sneaky.mp3'
  if (selected === 'feud' || selected === 'wheel' || selected === 'trivia') return action
  if (selected === 'grinch' || selected === 'sleigh') return '/audio/sneaky.mp3'
  // Cozy lounge music for a long game, until somebody is two points from winning.
  if (
    game?.id === 'pioneers' &&
    phase !== 'awards' &&
    phase !== 'setup' &&
    round >= game.options.target - 2
  )
    return action
  if (game?.id === 'kart' && (phase === 'countdown' || phase === 'racing'))
    return (xmas && christmasKart.has(game.track) ? '/audio/christmas/' : '/audio/kart/') + game.track + '.mp3'
  return lobby
}

type Deck = { audio: HTMLAudioElement; bus: GainNode; stop?: number; path: string }

function fade(deck: Deck, level: number, seconds: number) {
  window.clearTimeout(deck.stop)
  const param = deck.bus.gain,
    now = deck.bus.context.currentTime
  const current = param.value
  param.cancelScheduledValues(now)
  param.setValueAtTime(current, now)
  param.linearRampToValueAtTime(level, now + seconds)
  if (!level) deck.stop = window.setTimeout(() => deck.audio.pause(), seconds * 1000 + 30)
}

// Two reusable streaming decks keep long tracks out of the decoded audio heap.
// Never construct a media element until a gesture has unlocked the shared context.
class Music {
  enabled = true
  private decks: Deck[] = []
  private current?: Deck

  play(path: string | null, immediate = false) {
    if (!this.enabled) path = null
    if (!path) {
      for (const deck of this.decks) fade(deck, 0, immediate ? 0.025 : 0.6)
      this.current = undefined
      return
    }
    if (this.current?.path === path && !this.current.audio.paused) return
    let deck = this.decks.find((d) => d.path === path) ?? this.decks.find((d) => d !== this.current)
    if (!deck) {
      const audio = new Audio()
      const bus = synth.musicChannel(audio)
      if (!bus) return
      audio.loop = true
      deck = { audio, bus, path: '' }
      this.decks.push(deck)
    }
    if (deck.path !== path) {
      deck.audio.pause()
      deck.audio.src = deck.path = path
      deck.bus.gain.cancelScheduledValues(0)
      deck.bus.gain.value = 0
    }
    if (this.current && this.current !== deck) fade(this.current, 0, 0.6)
    this.current = deck
    fade(deck, 0.35, 0.6)
    // A direct pointer or key gesture retries playback after an autoplay refusal.
    void deck.audio.play().catch(() => {})
  }
}

export const bgm = new Music()

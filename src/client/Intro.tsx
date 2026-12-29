import { getTheme } from '../shared/themes'
import { useEffect } from 'react'
import { Check, Crown } from 'lucide-react'
import { games, familyGuide } from '../shared/catalog'
import { Character, GameArt } from './art/Characters'
import { useRoom } from './room'
import { playing, Prop } from './ui'

function ModePicker() {
  const { state, send } = useRoom()
  return (
    <div className="sketch-modes" role="group" aria-label="Sketch mode">
      {(['bluff', 'family'] as const).map((mode) => (
        <button
          key={mode}
          aria-pressed={state.sketchMode === mode}
          onClick={(e) => {
            if (e.detail) e.currentTarget.blur()
            send({ type: 'sketchMode', mode })
          }}
        >
          <Prop symbol={mode === 'bluff' ? '🎭' : '🎨'} />
          <span>
            {mode === 'bluff' ? 'Drawful Bluff' : 'Family Picture'}
            <small>{mode === 'bluff' ? 'Write fake titles' : 'Ages 4+ · No typing'}</small>
          </span>
        </button>
      ))}
    </div>
  )
}
export function Intro() {
  const { state, tv, send, me } = useRoom()
  const theme = getTheme(state.settings.theme)
  const game = { ...games[state.selected], ...theme.games[state.selected] }
  const sketch = state.selected === 'sketch'
  const guide = sketch && state.sketchMode === 'family' ? familyGuide : game
  const host = tv ? !state.displayOnly : me?.id === state.host
  const ready = !!me && state.ready.includes(me.id)
  const group = playing(state)
  const steps =
    state.selected === 'feud' && group.length < 4
      ? [
          'Buzz in for the most popular answer.',
          'Take turns. Two misses and you’re out for the round.',
          'Round 4 pays double. Highest score wins.',
        ]
      : state.selected === 'taboo' && group.length < 4
        ? group.length === 2
          ? [
              'Take turns giving clues for 60 seconds.',
              'Avoid the five forbidden words.',
              'Get 15 words together in four turns.',
            ]
          : [
              'Take turns giving clues, guessing and buzzing.',
              'Avoid the five forbidden words or get buzzed.',
              'Giver and guesser score together. Most points wins.',
            ]
        : guide.steps.map((step) =>
            step
              .replaceAll('Grinch', theme.spyName)
              .replace(
                'Take your time.',
                state.settings.pace === 'timed' ? 'Beat the clock.' : 'Take your time.',
              ),
          )
  useEffect(() => {
    if (!tv || !host) return
    const key = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        (event.key !== 'Enter' && event.key !== ' ') ||
        document.querySelector('dialog[open]')
      )
        return
      if ((event.target as Element).closest?.('button,select,input,textarea')) return
      event.preventDefault()
      send({ type: 'next' })
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [tv, host, send])
  const start = (
    <button className="gold-btn intro-start" onClick={() => send({ type: 'next' })}>
      Got it — Let's Play! ▶
    </button>
  )
  if (!tv)
    return (
      <main className="phone-intro rise">
        <GameArt game={state.selected} />
        <h1>{game.title}</h1>
        {sketch &&
          (host ? (
            <ModePicker />
          ) : (
            <span className="kicker">
              {state.sketchMode === 'family' ? 'Family Picture' : 'Drawful Bluff'}
            </span>
          ))}
        <div>
          {steps.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        {host ? (
          start
        ) : me?.isSpectator ? null : (
          <button
            className={ready ? 'pine-btn' : 'gold-btn'}
            aria-pressed={ready}
            onClick={() => send({ type: 'ready', on: !ready })}
          >
            {ready ? <Check /> : '👍'} I'm Ready!
          </button>
        )}
        {!host && <small>{ready ? 'Ready! Tap again to undo.' : 'The host starts the game.'}</small>}
      </main>
    )
  return (
    <main className="intro rise">
      <h1>How to play</h1>
      {sketch && host && <ModePicker />}
      <div className="steps">
        {steps.map((step, i) => (
          <div className="step-card" key={step}>
            <b>{i + 1}</b>
            <Prop symbol={guide.icons[i]} />
            <h3>{step}</h3>
          </div>
        ))}
      </div>
      <div className="ready-crew" aria-label="Ready check">
        {group.map((p) => (
          <span className={state.ready.includes(p.id) ? 'checked' : ''} key={p.id}>
            <Character index={p.avatar} />
            <b>{p.name}</b>
            {p.id === state.host ? (
              <Crown aria-label="Host" />
            ) : state.ready.includes(p.id) ? (
              <Check aria-label="Ready" />
            ) : (
              <i />
            )}
          </span>
        ))}
      </div>
      {host ? start : <p>The host starts the game on their phone.</p>}
    </main>
  )
}

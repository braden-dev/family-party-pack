import { Shuffle } from 'lucide-react'
import { boardModes, botModes, type Options, type PioneersView } from '../../../shared/games/pioneers'
import { useRoom } from '../../room'
import { playing } from '../../ui'
import { Island } from './Island'

export function Setup({ game }: { game: PioneersView }) {
  const { state, me, tv, send } = useRoom()
  const host = tv ? !state.displayOnly : me?.id === state.host
  const humans = playing(state)
  const { options: o } = game
  const bots = Math.max(0, { three: 3, four: 4, off: humans.length < 2 ? 3 : 0 }[o.bots] - humans.length)
  function choice(label: string, patch: Partial<Options>, disabled = false) {
    const selected = Object.entries(patch).every(([key, value]) => o[key as keyof Options] === value)
    return (
      <button
        key={label}
        aria-pressed={selected}
        disabled={!host || disabled}
        onClick={() => send({ type: 'pioneersSetup', ...patch })}
      >
        {label}
      </button>
    )
  }
  return (
    <main className="pn-setup">
      <div className="pn-water">
        <Island board={game.board} theme={state.settings.theme} />
      </div>
      <section>
        <h2>Play to</h2>
        <div className="pn-row">
          {choice('10 Classic', { target: 10 })}
          {choice('8 Quick', { target: 8 })}
        </div>
        <h2>Bots</h2>
        <div className="pn-row">
          {botModes.map((b) =>
            choice(
              b === 'off'
                ? humans.length < 2
                  ? 'Needs 2 players'
                  : 'Off'
                : b === 'three'
                  ? 'Fill to 3'
                  : 'Fill to 4',
              { bots: b },
              b === 'off' && humans.length < 2,
            ),
          )}
        </div>
        <h2>Board</h2>
        <div className="pn-row">
          {boardModes.map((b) => choice(b === 'balanced' ? 'Balanced' : 'Random', { board: b }))}
          <button disabled={!host} onClick={() => send({ type: 'pioneersSetup', board: o.board })}>
            <Shuffle size={15} /> Shuffle island
          </button>
        </div>
        <div className="pn-roster">
          <b>
            {humans
              .slice(0, 4)
              .map((p) => p.name)
              .join(', ')}
          </b>
          {bots > 0 && ' + ' + bots + (bots === 1 ? ' bot' : ' bots')}
          {humans.length > 4 && (
            <p>
              {humans
                .slice(4)
                .map((p) => p.name)
                .join(', ')}{' '}
              watch this one
            </p>
          )}
        </div>
        {!tv &&
          (host ? (
            <button className="gold-btn" onClick={() => send({ type: 'next' })}>
              Start game
            </button>
          ) : (
            <b>Waiting for the host</b>
          ))}
      </section>
    </main>
  )
}

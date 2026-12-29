import { useEffect, type CSSProperties } from 'react'
import { Crown } from 'lucide-react'
import { cupTracks, tracks, type KartView } from '../../../shared/games/kart'
import { getTheme } from '../../../shared/themes'
import { ribbon } from '../../../shared/quips'
import { Character } from '../../art/Characters'
import { useRoom } from '../../room'
import { Confetti, HostControls, Prop } from '../../ui'
import { cupNames } from './theme'
import { Race, place } from './Race'
import { Postcard, Setup } from './Setup'
import './kart.css'
import './race.css'

function Standings({ game }: { game: KartView }) {
  const { state, tv, me, send } = useRoom()
  const next = cupTracks(game.cup)[state.round]
  return (
    <main className="k-results rise">
      <div className="k-next">
        <p className="kicker">
          Coming up · Race {state.round + 1} / {state.rounds}
        </p>
        <Postcard track={next} />
        <h2>{tracks[next].name}</h2>
        <p>{tracks[next].hint}</p>
        {!tv &&
          (state.host === me?.id ? (
            <button className="gold-btn" onClick={() => send({ type: 'next' })}>
              Next Race <span aria-hidden="true">▶</span>
            </button>
          ) : (
            <small>Waiting for the host to start the next race</small>
          ))}
      </div>
      <div className="k-table">
        <p className="kicker">
          {cupNames[state.settings.theme][game.cup]} · Race {state.round} complete
        </p>
        <h1>Cup standings</h1>
        <ol>
          {game.standings.map((p, i) => (
            <li
              key={p.id}
              className="rise"
              style={{ animationDelay: i * 0.065 + 's', '--kart': p.color } as CSSProperties}
            >
              <strong>{place(game.standings.findIndex((row) => row.points === p.points) + 1)}</strong>
              <Character index={p.avatar} />
              <b>{p.name}</b>
              <small>{p.gained ? '+' + p.gained : '—'}</small>
              <em>{p.points} pts</em>
            </li>
          ))}
        </ol>
      </div>
    </main>
  )
}

const awardIcons: Record<string, string> = {
  'Drift Wizard': '💫',
  'Snowball Sniper': '⚪',
  'Boost Junkie': '🔥',
  'Clean Driver': '⭐',
  'Fruitcake Magnet': '🍰',
}

function Awards({ game }: { game: KartView }) {
  const { state, tv } = useRoom()
  const cup = game.mode === 'cup'
  const overall = game.standings[0]
  const standings = game.standings.filter((p) => !p.bot)
  const podium = standings.filter((p) => state.podium.includes(p.id))
  const champion = podium[0]
  const winners = standings.filter((p) => p.points === champion.points)
  const ribbons = state.awards.map((a) => ({ ...a, racer: game.standings.find((p) => p.id === a.id) }))
  return (
    <main className="k-ceremony rise">
      <Confetti />
      <p className="kicker">
        {!tv && <>{getTheme(state.settings.theme).games.kart.title} · </>}
        {overall?.bot ? (
          <>{overall.name} snuck into first. No license. No shame!</>
        ) : (
          <>
            {cup ? cupNames[state.settings.theme][game.cup] : tracks[game.track].name} ·{' '}
            {cup ? 'Cup champion' : 'Race winner'}
          </>
        )}
      </p>
      <h1>
        <Prop symbol="🏆" />
        {winners.length > 1
          ? winners.length + ' drivers tie for first!'
          : (champion?.name ?? getTheme(state.settings.theme).games.kart.title) +
            (overall?.bot ? ' wins the human race!' : ' wins!')}
      </h1>
      <div className="k-platform">
        {podium.map((p) => {
          const rank = standings.findIndex((row) => row.points === p.points)
          return (
            <div className={'k-medal medal-' + rank} key={p.id}>
              {rank === 0 && <Crown />}
              <Character index={p.avatar} />
              <section>
                <b>{p.name}</b>
                <span>{p.points} pts</span>
                <strong>{place(rank + 1)}</strong>
              </section>
            </div>
          )
        })}
      </div>
      <div className="k-ribbons">
        {ribbons.map(({ title, value, racer }) => (
          <article key={title}>
            <Prop symbol={awardIcons[title]} />
            <div>
              <h3 title={ribbon(title)[1]}>{ribbon(title)[0]}</h3>
              <b>{racer?.name}</b>
              <small>{value}</small>
            </div>
          </article>
        ))}
      </div>
      {tv && !state.displayOnly && <HostControls />}
    </main>
  )
}
export function Kart({ game, camera }: { game: KartView; camera: number }) {
  const { state } = useRoom()
  useEffect(() => {
    // Fetch the renderer while the family is choosing the cup.
    void import('./Scene3D').catch(() => {})
  }, [])
  if (state.phase === 'setup') return <Setup game={game} />
  if (state.phase === 'standings') return <Standings game={game} />
  if (state.phase === 'awards') return <Awards game={game} />
  return <Race key={state.round} game={game} camera={camera} />
}

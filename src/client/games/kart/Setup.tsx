import { useId, type CSSProperties } from 'react'
import { Bot, Check, Flag, Trophy } from 'lucide-react'
import {
  cupTracks,
  tracks,
  type KartView,
  type Settings,
  type TrackId,
} from '../../../shared/games/kart'
import { getTheme } from '../../../shared/themes'
import { GameArt } from '../../art/Characters'
import { useRoom } from '../../room'
import { Prop } from '../../ui'
import { Assist } from './Controls'
import { atmospheres, cupNames, themes } from './theme'
import { trackMap } from './Race'

const icons: Record<TrackId, string> = {
  evergreen: '🎄',
  candycane: '🍭',
  gingerbread: '🍪',
  frostbite: '⛄',
  workshop: '🎁',
  reindeer: '🦌',
  chimney: '🏠',
  starlight: '⭐',
}
export function Postcard({ track }: { track: TrackId }) {
  const uid = useId()
  const { state } = useRoom()
  const theme = themes[track]
  const sky = atmospheres[state.settings.theme] ?? theme
  const { path } = trackMap(track)
  const space = track === 'starlight'
  return (
    <div className="k-art">
      <svg viewBox="0 0 340 132" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id={uid} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor={sky.zenith} />
            <stop offset="1" stopColor={sky.horizon} />
          </linearGradient>
        </defs>
        <path d="M0 0H340V132H0Z" fill={'url(#' + uid + ')'} />
        <circle cx="272" cy="36" r="19" fill={theme.night || sky.night ? '#faeffb' : '#fff4ac'} />
        {Array.from({ length: 32 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 97) % 340}
            cy={(i * 71 + i * i * 23) % 117}
            r={(i % 3) + 0.7}
            fill="#ffffff94"
          />
        ))}
        {space ? (
          <g fill="none" strokeWidth="11">
            {['#ff69ae', '#ffd457', '#4ce9c0', '#74bcff'].map((color, i) => (
              <path
                key={i}
                d="M-10 86Q60 46 141 82T355 30"
                transform={'translate(0 ' + i * 10 + ')'}
                stroke={color}
              />
            ))}
          </g>
        ) : (
          <>
            <path d="M0 87 56 27 115 87 176 35 227 89 306 38 340 71V132H0Z" fill={theme.shade} />
            <path
              d="M26 59 56 27 92 64 65 51 54 62 45 49ZM144 63 176 35 203 63 176 50 170 62 160 53ZM276 58 306 38 340 72 306 55 292 62Z"
              fill="#fff8e5"
            />
            <path d="M0 92Q95 68 179 96T340 78V132H0Z" fill={theme.ground} />
            {[0, 14, 112, 148, 253, 288, 321].map((n, i) => (
              <g key={n} transform={'translate(' + n + ' ' + (82 - (i % 3) * 14) + ')'}>
                <path d="M0 40 12 18H5L17-8 30 18H23L35 40Z" fill={i % 2 ? '#076662' : '#1c7468'} />
                <path d="M9 10 17-8 26 10 17 6Z" fill="#fff8ef" />
              </g>
            ))}
            <path d="M0 113Q110 76 340 119V132H0Z" fill="#fffcf7" />
          </>
        )}
        <g transform="translate(164 12) scale(1.11)" fill="none" strokeLinejoin="round">
          <path d={path} stroke="#231f43" strokeWidth="9" />
          <path d={path} stroke="#fff6da" strokeWidth="4" />
        </g>
      </svg>
      <Prop symbol={icons[track]} />
    </div>
  )
}
export function KartOptions({ game, compact = false }: { game: KartView; compact?: boolean }) {
  const { tv, me, send, state } = useRoom()
  const host = tv ? !state.displayOnly : state.host === me?.id
  const room = getTheme(state.settings.theme)
  const cups = cupNames[state.settings.theme]
  const gp = game.mode === 'cup'
  const change = (settings: Partial<Settings>) => send({ type: 'kartSetup', ...settings })
  const active = cupTracks(game.cup)
  return (
    <section className={'k-options' + (compact ? ' k-compact' : '')}>
      <div className="k-ticket ticket">
        {!compact && (
          <div className="k-title">
            <GameArt game="kart" />
            <div>
              <p className="kicker">{room.games.kart.title}</p>
              <h1>Race setup</h1>
            </div>
          </div>
        )}
        <div className="k-setting">
          <h3>Race mode</h3>
          <div className="k-choice">
            <button disabled={!host} aria-pressed={gp} onClick={() => change({ mode: 'cup' })}>
              <Trophy />
              Grand Prix<small>4-race cup</small>
            </button>
            <button disabled={!host} aria-pressed={!gp} onClick={() => change({ mode: 'single' })}>
              <Flag />
              Single Race<small>1 track</small>
            </button>
          </div>
        </div>
        <div className="k-tuning">
          <div className="k-setting">
            <h3>Laps</h3>
            <div className="k-choice">
              {([2, 3] as const).map((n) => (
                <button
                  key={n}
                  disabled={!host}
                  aria-label={n + ' laps'}
                  aria-pressed={game.laps === n}
                  onClick={() => change({ laps: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="k-setting">
            <h3>AI bot racers</h3>
            <button
              className="k-bots"
              disabled={!host}
              aria-label="AI Bot Racers"
              aria-pressed={game.bots}
              onClick={() => change({ bots: !game.bots })}
            >
              <Bot />
              {game.bots ? 'On' : 'Off'}
              <i />
            </button>
          </div>
        </div>
        {!compact && (
          <div className="k-directions">
            <Prop symbol={state.settings.theme === 'christmas' ? '🎁' : '🏁'} />
            <p>
              <b>Hold DRIFT on 2 for Rocket Start!</b>Acceleration is automatic. Steer with the stick or
              tilt. Hold DRIFT in turns, then release to boost.
            </p>
          </div>
        )}
      </div>
      <div className="k-pick">
        <h2>
          {!gp
            ? 'Pick a track'
            : state.settings.theme === 'general'
              ? 'Grand Prix Cups'
              : 'Choose your cup'}
        </h2>
        <div className="k-cups">
          {([0, 1] as const).map((c) => (
            <button
              key={c}
              disabled={!host}
              aria-label={cups[c]}
              aria-pressed={game.cup === c}
              onClick={() => change({ cup: c })}
            >
              <Prop symbol={c ? '⭐' : state.settings.theme === 'christmas' ? '🍭' : room.icon} />
              <span>
                {cups[c]}
                <small>{c ? 'Intermediate to spicy' : 'Beginner friendly'}</small>
              </span>
              {c === game.cup && <Check />}
            </button>
          ))}
        </div>
        <div className="k-courses">
          {active.map((id, i) => {
            const chosen = !gp && game.track === id
            const content = (
              <>
                {compact ? <Prop symbol={icons[id]} /> : <Postcard track={id} />}
                <div className="k-caption">
                  <b>{i + 1}</b>
                  <span>
                    {tracks[id].name}
                    {!compact && <small>{tracks[id].hint}</small>}
                  </span>
                  {chosen && <Check />}
                </div>
              </>
            )
            const style = { '--poster': themes[id].rail } as CSSProperties
            return gp ? (
              <article key={id} style={style}>
                {content}
              </article>
            ) : (
              <button
                key={id}
                style={style}
                disabled={!host}
                aria-label={tracks[id].name}
                aria-pressed={chosen}
                onClick={() => change({ track: id })}
              >
                {content}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
export function Setup({ game }: { game: KartView }) {
  const { tv, me, state, send } = useRoom()
  return (
    <main className="k-setup rise">
      {!tv && <h2>{getTheme(state.settings.theme).games.kart.title}</h2>}
      {!tv && !me?.isSpectator && <Assist />}
      <KartOptions game={game} compact={!tv} />
      {!tv && (
        <>
          {state.host === me?.id && (
            <button className="gold-btn" onClick={() => send({ type: 'next' })}>
              <Flag />
              Start race
            </button>
          )}
          <p>Auto-accelerate is on by default. Steer with the stick or tilt. Release DRIFT to boost!</p>
        </>
      )}
    </main>
  )
}

import { getTheme } from '../../../shared/themes'
import { useMemo, useRef, type CSSProperties } from 'react'
import {
  bellColors,
  bellShapes,
  hitWindow,
  performanceAt,
  encore,
  harmony,
  highway,
  noteName,
  songs,
  tapInterval,
  themedRating,
  type ChoirView,
} from '../../../shared/games/choir'
import { crowd, crowdTier, pick, trainwrecks, verdicts } from '../../../shared/quips'
import { useBurst, useClock, useRoom } from '../../room'
import { PlayerTag, Prop, ScoreStrip, Wait, playerById } from '../../ui'
import { Handbell, InstrumentName } from './Instruments'
import { Highway, nextPitch } from './Highway'
import './choir.css'

function Setup({ game: g }: { game: ChoirView }) {
  const { state, tv, send, me } = useRoom()
  const chaos = state.round === 2
  const shaker = g.shakers.includes(me?.id ?? '')
  const title = songs[g.song].title
  if (tv)
    return (
      <main className="choir-prep rise">
        <div className="bell-duet">
          <Handbell />
          <Handbell shaker />
        </div>
        <p className="kicker">
          {chaos ? 'Vote for a sound on your phone' : 'Choose three bells or Kid Mode'}
        </p>
        <h1>{chaos ? 'NOW DO IT WITH CATS!' : 'Classic Bells'}</h1>
        <h3>{title}</h3>
        {chaos ? (
          <div className="packs">
            {encore.map((e) => (
              <InstrumentName key={e} name={e} />
            ))}
          </div>
        ) : (
          <p>Ring on the gold line. Little hands can shake on the beat!</p>
        )}
        <div className="choir-roster">
          {state.players
            .filter((p) => p.connected && !p.isSpectator)
            .map((p) => (
              <div key={p.id}>
                <PlayerTag id={p.id} />
                <span>
                  {g.shakers.includes(p.id)
                    ? 'Shaker'
                    : g.lanes
                        .find((l) => l.id === p.id)
                        ?.pitches.map(noteName)
                        .join(' · ')}
                </span>
              </div>
            ))}
        </div>
      </main>
    )
  return (
    <main className="choose-role rise">
      <p className="kicker">{chaos ? 'Chaos encore' : 'Classic Bells'}</p>
      <h2>{title}</h2>
      <div className="instrument-choices">
        <button aria-pressed={!shaker} onClick={() => send({ type: 'shaker', on: false })}>
          <Handbell />
          <strong>Three Bells</strong>
          <small>Match ● ▲ ★ on the line</small>
        </button>
        <button aria-pressed={shaker} onClick={() => send({ type: 'shaker', on: true })}>
          <Handbell shaker />
          <strong>Kid Mode (Easy Shaker)</strong>
          <small>One big button</small>
        </button>
      </div>
      {chaos ? (
        <>
          <h3>Vote for a sound!</h3>
          <div className="instrument-votes">
            {encore.map((vote) => (
              <button
                key={vote}
                aria-label={vote}
                aria-pressed={vote === g.myVote}
                onClick={() => send({ type: 'instrument', vote })}
              >
                <InstrumentName name={vote} />
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>
          {shaker
            ? 'Shake when the button lights up!'
            : 'Follow the shapes on your phone. Ring on the gold line!'}
        </p>
      )}
    </main>
  )
}
export function Choir({ game: g }: { game: ChoirView }) {
  const { state, tv } = useRoom()
  if (state.phase === 'setup') return <Setup game={g} />
  if (state.phase === 'song') return <Concert game={g} />
  const percent = g.roundPercent ?? harmony(g.performed, g.possible)
  return (
    <main className="choir-rating rise">
      <Prop symbol={percent >= 75 ? '🏆' : '💫'} />
      <p className="kicker">Choir rating</p>
      <h1>{themedRating(percent, state.settings.theme === 'christmas')}</h1>
      <p>{pick(verdicts[crowdTier(percent)], state.turn)}</p>
      <h3>
        {percent}% harmony · Best streak {g.best}
      </h3>
      {state.round === 1 && <p>Next up · Chaos encore!</p>}
      {tv && <ScoreStrip />}
    </main>
  )
}

function Concert({ game: g }: { game: ChoirView }) {
  const { state, tv, send, me, now } = useRoom()
  const time = useClock(70) - state.phaseStartedAt
  const notes = useMemo(() => highway(g), [g.song, g.instrument, g.lanes])
  const result = performanceAt(g, notes, time)
  const mine = performanceAt(g, notes, time, me?.id)
  const lane = g.lanes.find((l) => l.id === me?.id)
  const shaker = !!me && g.shakers.includes(me.id)
  const keys = useRef<HTMLDivElement>(null)
  const last = useRef(-1000)
  const jam = me && g.clanks[me.id]?.jamUntil
  const jammed = jam !== undefined && time < jam
  useBurst((e) => {
    if (e.type !== 'ring' || e.ring.id !== me?.id) return
    const button = keys.current?.children[e.ring.bell]
    if (e.ring.grade === 'CLANK!')
      button?.animate(
        [0, -7, 7, -5, 5, 0].map((n) => ({
          transform: 'translateX(' + n + 'px)',
          filter: n ? 'saturate(2)' : 'none',
        })),
        { duration: 310 },
      )
    else
      button?.querySelector('.handbell')?.animate(
        [0, 24, -22, 0].map((angle) => ({ transform: 'rotate(' + angle + 'deg)' })),
        { duration: 235 },
      )
  })
  function tap(bell: number) {
    const at = now()
    const elapsed = at - state.phaseStartedAt
    if (elapsed - last.current < tapInterval(shaker) || (jam !== undefined && elapsed < jam)) return
    last.current = elapsed
    send({ type: 'ring', bell, at })
  }
  const meter = (
    <div className={`harmony-meter ${result.percent < 55 ? 'sour' : ''}`}>
      <span>
        Harmony <b>{result.percent}%</b>
      </span>
      <div>
        <i style={{ width: result.percent + '%' }} />
      </div>
    </div>
  )
  const stage = <Highway game={g} notes={notes} time={time} />
  const beat = Math.floor((time - 8000) / 6000)
  const clanker = Object.entries(g.clanks).sort(([, a], [, b]) => b.count - a.count)[0]
  const comment =
    clanker && beat % 2 === 1
      ? pick(trainwrecks, beat + state.turn, playerById(state, clanker[0])?.name)
      : pick(crowd[crowdTier(result.percent)], beat + state.turn)
  if (tv)
    return (
      <main className="concert">
        <header>
          <div>
            <p className="kicker">Choir stage · {state.round === 1 ? 'Classic' : 'Chaos encore'}</p>
            <h2>{songs[g.song].title}</h2>
          </div>
          {meter}
          <div className="music-stats">
            <InstrumentName name={g.instrument} />
            <span>
              Streak <b>{result.streak}</b>
            </span>
          </div>
        </header>
        {stage}
        <div className={`music-legend ${result.percent < 55 ? 'cover-ears' : ''}`}>
          {time >= 8000 ? (
            <>
              <Prop
                symbol={
                  state.settings.theme === 'christmas' ? '🎅' : getTheme(state.settings.theme).icon
                }
              />{' '}
              {comment}
            </>
          ) : (
            <>
              Match the shape <span>● ▲ ★</span> Ring on the gold line!
            </>
          )}
        </div>
      </main>
    )
  if (!lane && !shaker)
    return (
      <Wait title="Join at the next setup!" symbol="🔔">
        Cheer the choir on.
      </Wait>
    )
  return (
    <main className={shaker ? 'my-bell' : 'bell-controller'}>
      <header>
        <p className="kicker">{songs[g.song].title}</p>
        {meter}
        <span>{shaker ? 'Easy Shaker' : 'Streak ' + mine.streak}</span>
      </header>
      {lane && stage}
      <div className={shaker ? 'single-shaker' : 'three-bells'} ref={keys}>
        {(shaker ? ['#ffce5a'] : bellColors).map((color, bell) => {
          const pitch = lane && noteName(nextPitch(lane, bell, notes, g.hits, time))
          const active = notes.some(
            (n) =>
              (!lane || (n.owner === me!.id && !g.hits.includes(n.index))) &&
              (shaker || n.bell === bell) &&
              Math.abs(n.at - time) <= hitWindow,
          )
          return (
            <button
              key={bell}
              className={`ring-btn ${active ? 'on-beat' : ''}`}
              style={{ '--bell': color } as CSSProperties}
              disabled={jammed}
              aria-label={shaker ? 'Jingle' : 'Bell ' + (bell + 1) + ' ' + pitch}
              onPointerDown={(e) => {
                e.preventDefault()
                tap(bell)
              }}
              onClick={(e) => {
                if (e.detail === 0) tap(bell)
              }}
            >
              {!shaker && (
                <span>
                  {bellShapes[bell]} Bell {bell + 1}
                </span>
              )}
              <Handbell color={color} shaker={shaker} />
              <b>{jammed ? 'JAM!' : shaker ? 'SHAKE!' : pitch}</b>
            </button>
          )
        })}
      </div>
      <p className="beat-help">
        {jammed
          ? 'CLANK! Bells jammed for a moment.'
          : shaker
            ? lane
              ? 'Shake on the gold line!'
              : 'Tap when it lights up! One jingle per beat.'
            : 'Match the shape on the gold line!'}
      </p>
    </main>
  )
}

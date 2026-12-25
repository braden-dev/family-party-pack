import { useMemo, useRef, useState } from 'react'
import {
  countsForFamily,
  encore,
  harmony,
  highway,
  noteName,
  rating,
  songs,
  type ChoirView,
} from '../../../shared/games/choir'
import { useBurst, useClock, useRoom } from '../../room'
import { PlayerTag, Prop, ScoreStrip } from '../../ui'
import { Handbell, InstrumentName } from './Instruments'
import { Highway } from './Highway'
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
          {chaos ? 'Vote for a sound on your phone' : 'Pick your instrument on your phone'}
        </p>
        <h1>{chaos ? 'Chaos encore' : 'Classic warmup'}</h1>
        <h3>{title}</h3>
        {chaos ? (
          <div className="packs">
            {encore.map((e) => (
              <InstrumentName key={e} name={e} />
            ))}
          </div>
        ) : (
          <p>Ring on the gold line. Little hands can shake anytime!</p>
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
      <p className="kicker">{chaos ? 'Chaos encore' : 'Classic warmup'}</p>
      <h2>{title}</h2>
      <div className="instrument-choices">
        <button aria-pressed={!shaker} onClick={() => send({ type: 'shaker', on: false })}>
          <Handbell />
          <strong>Melody Bell</strong>
          <small>Tap on the beat</small>
        </button>
        <button aria-pressed={shaker} onClick={() => send({ type: 'shaker', on: true })}>
          <Handbell shaker />
          <strong>Jingle Shaker</strong>
          <small>Kid Mode · Tap anytime</small>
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
        <p>{shaker ? 'Add sparkles with every tap!' : 'Watch your lane on the TV.'}</p>
      )}
    </main>
  )
}
function Concert({ game: g }: { game: ChoirView }) {
  const { state } = useRoom()
  const now = useClock()
  const elapsed = now - state.phaseStartedAt
  const notes = useMemo(() => highway(g), [g.song, g.instrument, g.lanes])
  const hits = new Set(g.hits)
  const played = notes.filter((n) => n.at < elapsed - 240 && countsForFamily(g, notes, n, hits)).length
  const percent = harmony(g.hits.length, played)
  return (
    <main className="concert">
      <header>
        <h2>{songs[g.song].title}</h2>
        <InstrumentName name={g.instrument} />
        <div className="music-stats">
          <span>
            Harmony <b>{percent}%</b>
          </span>
          <span>
            Streak <b>{g.streak}</b>
          </span>
        </div>
      </header>
      <Highway game={g} />
      <div className="music-legend">
        Tap when your notes hit the gold line <span>✦</span> Shakers play anytime
      </div>
    </main>
  )
}
function Controller({ game: g }: { game: ChoirView }) {
  const { state, send, me, now } = useRoom()
  const lane = g.lanes.find((l) => l.id === me!.id)
  const shaker = g.shakers.includes(me!.id)
  const time = useClock(55) - state.phaseStartedAt
  const notes = useMemo(
    () => highway(g).filter((n) => n.owner === me!.id),
    [g.song, g.lanes, g.instrument, me!.id],
  )
  const next = notes.find((n) => n.at >= time - 170 && !g.hits.includes(n.index))
  const button = useRef<HTMLButtonElement>(null)
  const [grade, feedback] = useState('')
  const last = useRef(0)
  useBurst((e) => {
    if (e.type === 'ring' && e.ring.id === me!.id) feedback(e.ring.grade)
  })
  const tap = () => {
    const at = now()
    if (at - last.current < (shaker ? 240 : 110)) return
    last.current = at
    button.current
      ?.querySelector('.handbell')
      ?.animate(
        [
          { transform: 'rotate(0)' },
          { transform: 'rotate(22deg)' },
          { transform: 'rotate(-19deg)' },
          { transform: 'rotate(0)' },
        ],
        { duration: 265 },
      )
    send({ type: 'ring', at })
  }
  return (
    <main className="my-bell rise">
      <p className="kicker">{songs[g.song].title}</p>
      <h2>{shaker ? 'Jingle Shaker' : lane?.pitches.map(noteName).join('  ·  ')}</h2>
      <button
        className={`ring-btn ${next && next.at - time < 220 ? 'on-beat' : ''}`}
        aria-label={shaker ? 'Jingle' : 'Ring'}
        onPointerDown={tap}
        onClick={(e) => {
          if (e.detail === 0) tap()
        }}
        ref={button}
      >
        <Handbell shaker={shaker} />
        <b>{shaker ? 'SHAKE!' : 'RING!'}</b>
      </button>
      <div className="beat-help">
        {!shaker && next && (
          <div className="beat-count">
            <span style={{ width: Math.min(100, Math.max(0, 100 - (next.at - time) / 20)) + '%' }} />
          </div>
        )}
        <h3>{shaker ? 'Tap any time!' : next && next.at - time <= 200 ? 'Now!' : 'Watch your lane'}</h3>
        <p>{grade || 'Tap your instrument to play'}</p>
      </div>
    </main>
  )
}
export function Choir({ game: g }: { game: ChoirView }) {
  const { state, tv } = useRoom()
  if (state.phase === 'setup') return <Setup game={g} />
  if (state.phase === 'song') return tv ? <Concert game={g} /> : <Controller game={g} />
  const percent = harmony(g.performed, g.possible)
  return (
    <main className="choir-rating rise">
      <Prop symbol={percent > 60 ? '🏆' : '💫'} />
      <p className="kicker">Choir rating</p>
      <h1>{rating(percent)}</h1>
      <h3>
        {percent}% harmony · Best streak {g.best}
      </h3>
      {state.round === 1 && <p>Next up · Chaos encore!</p>}
      {tv && <ScoreStrip />}
    </main>
  )
}

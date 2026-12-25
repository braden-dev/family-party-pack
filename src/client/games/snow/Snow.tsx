import { useState } from 'react'
import { Check, Paintbrush, Sticker } from 'lucide-react'
import {
  paradeDuration,
  parts,
  stickers,
  tints,
  type Part,
  type SnowView,
  type Snowman,
} from '../../../shared/games/snow'
import { useClock, useRoom, useBeforeDeadline } from '../../room'
import { Confetti, PlayerTag, Prop, StatusCount, Wait } from '../../ui'
import { SketchPad } from '../SketchPad'
import { Piece, SnowFigure } from './Stickers'
import './snow.css'

function Workshop({ part, game }: { part: Part; game: SnowView }) {
  const { send, images } = useRoom()
  const draft = game.drafts[part]
  const [draw, toggle] = useState(!!draft?.art)
  const [sticker, choose] = useState(draft?.sticker ?? 0)
  const [tint, dye] = useState(draft?.tint ?? 0)
  const save = (png?: string) => send({ type: 'make', part, sticker, tint, png })
  const update = (sticker: number, tint: number, png?: string) =>
    send({ type: 'make', draft: true, part, sticker, tint, png })
  useBeforeDeadline(() => save(), !draw)
  const theme = game.theme
  const index = game.assigned.indexOf(part)
  return (
    <main className="workshop rise">
      <p className="kicker">{theme}</p>
      <h2>
        Make the <span>{part}</span>{' '}
        <small>
          {index + 1}/{game.assigned.length}
        </small>
      </h2>
      <div className="segmented">
        <button
          aria-pressed={!draw}
          onClick={() => {
            toggle(false)
            update(sticker, tint)
          }}
        >
          <Sticker /> Stickers
        </button>
        <button aria-pressed={draw} onClick={() => toggle(true)}>
          <Paintbrush /> Freehand
        </button>
      </div>
      {draw ? (
        <SketchPad
          part={part}
          onSave={save}
          initial={draft?.art ? images.get(draft.art) : undefined}
          onDraft={(png) => update(sticker, tint, png)}
        />
      ) : (
        <>
          <div className="sticker-picker">
            {stickers[part].map((label, i) => (
              <button
                key={i}
                aria-label={label}
                aria-pressed={i === sticker}
                onClick={() => {
                  choose(i)
                  update(i, tint)
                }}
              >
                <Piece part={part} art={{ sticker: i, tint }} />
              </button>
            ))}
          </div>
          <h3>{stickers[part][sticker]}</h3>
          <div className="paint-colors">
            {tints.map((c, i) => (
              <button
                key={i}
                aria-label={['Red', 'Mint', 'Purple', 'Gold', 'Blue', 'Pink'][i]}
                aria-pressed={i === tint}
                onClick={() => {
                  dye(i)
                  update(sticker, i)
                }}
              >
                <span style={{ background: c }}>{i === tint && <Check strokeWidth={3} />}</span>
              </button>
            ))}
          </div>
          <button className="gold-btn full" onClick={() => save()}>
            <Check /> Lock it in
          </button>
        </>
      )}
    </main>
  )
}
function runwayIndex(g: SnowView, now: number, start: number) {
  return Math.max(
    0,
    Math.min(
      (g.parade?.length ?? 1) - 1,
      Math.floor((now - start) / (paradeDuration(g.parade!.length) / g.parade!.length)),
    ),
  )
}
function Spotlight({ g }: { g: SnowView }) {
  const { state } = useRoom()
  const time = useClock(150)
  const crown = state.phase === 'crown'
  const index = g.winner ?? runwayIndex(g, time, state.phaseStartedAt)
  const man = g.parade![index]
  return (
    <main className="runway">
      {crown && <Confetti />}
      <div className="stage-drapes" />
      <div className="stage-carpet" />
      <div className="spot-beam" />
      <div className="runway-heading">
        <p className="kicker">{g.theme}</p>
        <h1>{crown ? 'Funniest snowman!' : 'The snow parade'}</h1>
      </div>
      <div className="runway-entrance" key={index}>
        <div className="model">
          {crown && <Prop symbol="👑" />}
          <SnowFigure man={man} dancing />
        </div>
        <div className="maker-list">
          <h2>No. {index + 1}</h2>
          {parts.map((part) => (
            <div key={part}>
              <span>{part}</span>
              <PlayerTag id={man[part].maker ?? ''} />
            </div>
          ))}
          {crown && (
            <p>
              {g.counts?.[index]} {g.counts?.[index] === 1 ? 'vote' : 'votes'}
            </p>
          )}
        </div>
      </div>
      <span className="runway-caption">
        {crown
          ? 'Give them a cheer!'
          : `${index + 1} of ${g.parade!.length} · Send a cheer from your phone`}
      </span>
    </main>
  )
}
function Contest({ g }: { g: SnowView }) {
  const { tv, send } = useRoom()
  const parade = g.parade!
  const voted = g.myVote !== undefined
  const columns = parade.length > 6 ? Math.ceil(parade.length / 2) : parade.length
  return (
    <main className={`contest ${tv ? 'tv-contest' : 'phone-contest'} rise`}>
      <h2>{tv ? 'Who’s the funniest?' : voted ? 'Vote is in!' : 'Pick the funniest!'}</h2>
      <div
        className={`contestants ${parade.length > 6 ? 'many' : ''}`}
        style={tv ? { gridTemplateColumns: `repeat(${columns},minmax(0,1fr))` } : undefined}
      >
        {parade.map((man, i) => {
          const model = (
            <>
              <SnowFigure man={man} dancing={tv} />
              <span>No. {i + 1}</span>
            </>
          )
          return tv ? (
            <div className="entrant" key={i}>
              {model}
            </div>
          ) : (
            <button
              className="entrant"
              key={i}
              aria-label={'Snowman ' + (i + 1)}
              aria-pressed={g.myVote === i}
              disabled={voted && i !== g.myVote}
              onClick={() => {
                if (!voted) send({ type: 'snowVote', index: i })
              }}
            >
              {model}
            </button>
          )
        })}
      </div>
      {tv ? <StatusCount {...g} verb="votes" /> : voted && <p>Watch the TV for the winner.</p>}
    </main>
  )
}
const sample = (i: number): Snowman => ({
  head: { sticker: i, tint: i % 6 },
  middle: { sticker: i, tint: (i + 2) % 6 },
  feet: { sticker: i, tint: i % 6 },
})
function BuildTV({ g }: { g: SnowView }) {
  return (
    <main className="snow-brief rise">
      <div className="pattern-sheet">
        <SnowFigure man={sample(2)} dancing />
      </div>
      <article>
        <p className="kicker">The snowman theme is…</p>
        <h1>{g.theme}</h1>
        <p>Secretly make your part. We’ll mix them up for the parade!</p>
        <StatusCount {...g} verb="finished" />
      </article>
      <div className="pattern-sheet">
        <SnowFigure man={sample(5)} dancing />
      </div>
    </main>
  )
}
function PhonePreview({ game: g }: { game: SnowView }) {
  const { state } = useRoom()
  const time = useClock()
  const index = g.winner ?? runwayIndex(g, time, state.phaseStartedAt)
  return (
    <main className="parade-preview" key={index}>
      <p className="kicker">{g.theme}</p>
      <h2>{g.winner === undefined ? `Snowman no. ${index + 1}` : `No. ${index + 1} wins!`}</h2>
      <SnowFigure man={g.parade![index]} dancing />
      <p>Give them a cheer!</p>
    </main>
  )
}
export function Snow({ game: g }: { game: SnowView }) {
  const { state, tv } = useRoom()
  if (state.phase === 'build') {
    if (tv) return <BuildTV g={g} />
    const part = g.assigned.find((p) => !g.made[p])
    return part ? (
      <Workshop part={part} key={part} game={g} />
    ) : (
      <Wait title="All bundled up!" symbol="⛄">
        Your part is a secret until the parade.
      </Wait>
    )
  }
  if (state.phase === 'voting') return <Contest g={g} />
  return tv ? <Spotlight g={g} /> : <PhonePreview game={g} />
}

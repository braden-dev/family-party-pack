import { useRef, useState, type PointerEvent } from 'react'
import { ArrowBigUp, Brush, ChevronsUp } from 'lucide-react'
import { clamp } from '../../../shared/catalog'
import { waves, type DoodleView } from '../../../shared/games/doodle'
import { Character, GameArt } from '../../art/Characters'
import { useBurst, useClock, useRoom } from '../../room'
import { Confetti, Prop, ScoreStrip, StatusCount, Wait } from '../../ui'
import { SketchPad } from '../SketchPad'
import { World } from './World'
import './doodle.css'

function Stage({ game: g }: { game: DoodleView }) {
  const { state, images } = useRoom()
  const { round, phase } = state
  const wave = waves[round - 1]
  const time = useClock(1000)
  const players = state.players.filter((p) => !p.isSpectator)
  const page =
    Math.max(0, Math.floor((time - state.phaseStartedAt) / 3000)) %
    Math.max(1, Math.ceil(players.length / 8))
  if (phase === 'sketch')
    return (
      <main className="drawing-time rise">
        <div className="doodle-sign">
          <GameArt game="doodle" />
          <div>
            <p className="kicker">Grab your phones</p>
            <h1>Draw your doodle!</h1>
          </div>
        </div>
        <p>Draw anything or pick a stamp. You’ll toss it at the TV.</p>
        <div className="doodle-pins">
          {players.slice(page * 8, page * 8 + 8).map((p, i) => (
            <div
              className={`doodle-pin ${!p.connected ? 'absent' : ''}`}
              key={p.id}
              style={{ rotate: (i % 2 ? 5 : -5) + 'deg' }}
            >
              {g.drawings?.[p.id] ? (
                <img src={images.get(g.drawings[p.id])} alt="Doodle" />
              ) : (
                <Character index={p.avatar} />
              )}
              <h3>{p.name}</h3>
            </div>
          ))}
        </div>
        <StatusCount {...g} verb="drawn" />
      </main>
    )
  if (phase === 'interlude')
    return (
      <main className="intro rise">
        <Prop className="wave-prop" symbol={round === 2 ? '🍪' : '🛷'} />
        <p className="kicker">Up next · {g.modifier}</p>
        <h1>{wave.title}</h1>
        <h3>{wave.tip}</h3>
      </main>
    )
  return (
    <main className="toss-tv">
      <div className="wave-bar">
        <h2>{wave.title}</h2>
        <div className="festive">
          <span>
            {g.hits >= g.goal
              ? `Festive level ${1 + Math.floor(g.hits / g.goal)}`
              : 'Family festive meter'}
          </span>
          <div>
            <i style={{ width: ((g.hits % g.goal) / g.goal) * 100 + '%' }} />
          </div>
          <span>
            {g.hits % g.goal} / {g.goal}
          </span>
        </div>
        <span className="mutator">
          <span>✦</span> {g.modifier}
        </span>
      </div>
      {g.hits >= g.goal && <Confetti key={Math.floor(g.hits / g.goal)} />}
      <div className="canvas-wrap">
        <World game={g} />
      </div>
      <ScoreStrip />
    </main>
  )
}
function TossPad({ game: g, edit }: { game: DoodleView; edit: () => void }) {
  const { state, images, send, me, now } = useRoom()
  const start = useRef<{ x: number; y: number; at: number; id: number } | undefined>(undefined)
  const [offset, tilt] = useState({ x: 0, y: 0 })
  const [flying, fly] = useState(false)
  const pad = useRef<HTMLDivElement>(null)
  const last = useRef(-1000)
  const [recharging, charge] = useState(false)
  const [points, setPoints] = useState('')
  useBurst((e) => {
    if (e.type === 'toss' && e.path.id === me?.id) {
      const p = e.path
      window.setTimeout(
        () => {
          setPoints(p.hit ? `+${p.points}!` : 'Try again!')
          window.setTimeout(() => setPoints(''), 590)
        },
        Math.max(0, p.at + p.duration - now()),
      )
    }
  })
  function toss(tap: boolean, aim = 0, power = 0.65) {
    const at = performance.now()
    if (at - last.current < (tap ? 700 : 250)) return
    last.current = at
    charge(true)
    window.setTimeout(() => charge(false), 700)
    send({ type: 'throw', tap, aim, power })
    fly(true)
    setTimeout(() => fly(false), 260)
  }
  function begin(e: PointerEvent<HTMLDivElement>) {
    if (start.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = { x: e.clientX, y: e.clientY, at: performance.now(), id: e.pointerId }
  }
  function drag(e: PointerEvent<HTMLDivElement>) {
    const a = start.current
    if (a?.id === e.pointerId)
      tilt({ x: clamp(e.clientX - a.x, -95, 95), y: clamp(e.clientY - a.y, -136, 20) })
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    const a = start.current
    if (a?.id !== e.pointerId) return
    const dx = e.clientX - a.x,
      dy = a.y - e.clientY
    const elapsed = Math.max(40, performance.now() - a.at)
    if (e.type === 'pointerup' && dy >= 24) {
      const distance = dy / (pad.current?.clientHeight ?? 320)
      toss(
        false,
        clamp(dx / Math.max(dy * 0.95, 66), -1, 1),
        clamp(distance * 1.15 + (dy / elapsed) * 0.15, 0.08, 0.99),
      )
    }
    if (e.type === 'pointerup' && Math.hypot(dx, dy) < 24) toss(true)
    start.current = undefined
    tilt({ x: 0, y: 0 })
  }
  return (
    <main className="toss-phone rise">
      <div className="toss-title">
        <h2>{waves[state.round - 1].title}</h2>
        <button className="soft-btn redraw" onClick={edit}>
          <Brush size={21} />
          Redraw
        </button>
      </div>
      <p>{state.phase === 'interlude' ? 'Get ready to toss!' : 'Swipe up to aim or tap Toss'}</p>
      {state.phase === 'interlude' ? (
        <Wait title="Next wave" symbol={state.round === 2 ? '🍪' : '🛷'} />
      ) : (
        <>
          <div
            className="flick-pad"
            ref={pad}
            aria-label="Swipe up to toss"
            onPointerDown={begin}
            onPointerMove={drag}
            onPointerUp={end}
            onPointerCancel={end}
            onLostPointerCapture={end}
          >
            <ChevronsUp className="flick-arrow" strokeWidth={3} />
            <div
              className={`my-doodle ${flying ? 'sent' : ''}`}
              style={{ transform: `translate(${offset.x}px,${offset.y}px)` }}
            >
              {g.mine ? <img alt="Your doodle" src={images.get(g.mine)} /> : <GameArt game="doodle" />}
            </div>
            <span>{points || 'FLICK UP'}</span>
          </div>
          <button
            className={`primary toss-now full ${recharging ? 'recharging' : ''}`}
            onPointerDown={() => toss(true)}
            onClick={(e) => {
              if (e.detail === 0) toss(true)
            }}
          >
            <ArrowBigUp fill="currentColor" /> TOSS!
          </button>
        </>
      )}
    </main>
  )
}
export function Doodle({ game }: { game: DoodleView }) {
  const { state, send, tv, images } = useRoom()
  const [editing, edit] = useState(false)
  if (tv) return <Stage game={game} />
  if (editing || (state.phase === 'sketch' && !game.mine))
    return (
      <main className="draw-controller rise">
        <h2>Make a doodle</h2>
        <p>Draw or choose a stamp</p>
        <SketchPad
          initial={game.draft ? images.get(game.draft) : undefined}
          onDraft={
            editing
              ? undefined
              : (png) => send(png ? { type: 'drawing', png, draft: true } : { type: 'eraseDraft' })
          }
          onSave={(png) => {
            send({ type: 'drawing', png })
            edit(false)
          }}
          onCancel={editing ? () => edit(false) : undefined}
        />
      </main>
    )
  if (state.phase === 'sketch')
    return (
      <main className="draw-controller">
        <Wait title="All set!" symbol="💫">
          Get ready to flick your doodle at the TV.
        </Wait>
        <button className="soft-btn redraw" onClick={() => edit(true)}>
          <Brush /> Redraw
        </button>
      </main>
    )
  return <TossPad game={game} edit={() => edit(true)} />
}

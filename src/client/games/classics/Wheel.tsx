import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Gift, Lightbulb } from 'lucide-react'
import type { WheelView } from '../../../shared/games/classics'
import {
  boardRows,
  hasWheelTeams,
  isVowel,
  letters,
  restAngle,
  wedges,
} from '../../../shared/games/wheel'
import { clamp } from '../../../shared/catalog'
import { synth } from '../../audio/synth'
import { Character, GameArt, Star } from '../../art/Characters'
import { usePhaseDelay, useRoom } from '../../room'
import { Confetti, playerById } from '../../ui'
import { Buzzer, dollars, Handheld, Lights, StarPlayer } from './Stage'
import './wheel.css'

function WheelFace({ game: g }: { game: WheelView }) {
  const { state, now } = useRoom()
  const ref = useRef<SVGSVGElement>(null)
  const pointer = useRef<SVGSVGElement>(null)
  const angle = useRef(0)
  const { phase, phaseStartedAt, phaseEndsAt } = state
  const landing = g.spin ? restAngle(g.spin.wedge, g.spin.spins, g.spin.drift) : 0
  // Animate from the last stop, even across snapshots. The TV's pointer and
  // the ticking sound both use the same 22.5-degree peg crossings.
  useEffect(() => {
    const wheel = ref.current!
    const start = angle.current % 360
    let frame = 0,
      peg = Math.floor((start + 11.25) / 22.5)
    const roll = () => {
      const t =
        phase === 'spinning' && phaseEndsAt
          ? clamp((now() - phaseStartedAt) / (phaseEndsAt - phaseStartedAt), 0, 1)
          : 1
      angle.current = landing - (landing - start) * (1 - t) ** 3
      wheel.style.transform = 'rotate(' + angle.current + 'deg)'
      const next = Math.floor((angle.current + 11.25) / 22.5)
      if (t < 1 && next !== peg) {
        peg = next
        synth.wheelTick(1 - t)
        pointer.current?.animate([{ transform: 'rotate(-17deg)' }, { transform: 'rotate(0deg)' }], {
          duration: 68,
        })
      }
      if (t < 1) frame = requestAnimationFrame(roll)
    }
    roll()
    return () => cancelAnimationFrame(frame)
  }, [landing, phase, phaseStartedAt, phaseEndsAt, now])
  return (
    <div className="noel-wheel" role="img" aria-label="Prize wheel with sixteen wedges">
      <svg viewBox="-245 -245 490 490" ref={ref}>
        <circle r="242" fill="#ffc64e" stroke="#783721" strokeWidth="6" />
        <circle r="233" fill="none" stroke="#fff2a8" strokeWidth="5" />
        {wedges.map((w, i) => {
          const label = w.label.replace(/^[^A-Z$]+/u, '')
          return (
            <g key={w.label} transform={'rotate(' + i * 22.5 + ')'}>
              <path
                d="M0 0L-43.5 -218.7A223 223 0 0 1 43.5 -218.7Z"
                fill={w.color}
                stroke="#672f27"
                strokeWidth="2.4"
              />
              <path d="M-40 -213Q0 -224 40 -213L26 -127Z" opacity=".19" fill="#fff" />
              <circle cy="-230" r="5.5" fill="#fff9c7" />
              <circle cx="-43.6" cy="-219" r="6.2" fill="#fff4ce" stroke="#833e1f" strokeWidth="2.4" />
              <text
                x="138"
                y="1"
                transform="rotate(-90)"
                textAnchor="middle"
                dominantBaseline="central"
                fill={w.ink}
                fontSize={label.length > 9 ? 20 : label.length > 6 ? 23 : 32}
                fontFamily="var(--display)"
                fontWeight="670"
              >
                {label}
              </text>
              {w.kind === 'free' && <Star x={0} y={-57} size={10} color="#763619" />}
              {w.kind !== 'free' && w.kind !== 'cash' && (
                <image
                  x="-11"
                  y="-69"
                  width="22"
                  height="22"
                  href={
                    '/props/' + { lose: '2744', bankrupt: '1f480', mystery: '1f381' }[w.kind] + '.svg'
                  }
                />
              )}
            </g>
          )
        })}
        <circle r="45" fill="#a13a30" stroke="#77351e" strokeWidth="5" />
        <circle r="40" fill="#ffc651" stroke="#fff0af" strokeWidth="4" />
        <circle r="33" fill="#145a4a" />
        <Star x={0} y={0} size={24} color="#ffde7b" />
      </svg>
      <svg ref={pointer} className="wheel-flipper" viewBox="0 0 50 60">
        <path d="M4 16Q5 3 25 3T46 16L25 56Z" stroke="#68301f" strokeWidth="4" fill="#f93e49" />
        <circle cx="25" cy="19" r="8" fill="#ffdf64" stroke="#fff3bd" strokeWidth="3" />
      </svg>
    </div>
  )
}

function PuzzleBoard({ game: g, fill = '' }: { game: WheelView; fill?: string }) {
  let k = 0
  return (
    <div className="noel-board" aria-label="Puzzle board">
      <Lights n={18} />
      <div className="letter-board">
        {boardRows.map((size, i) => {
          const line = g.rows.find((row) => row.row === i)
          return (
            <div key={i}>
              {Array.from({ length: size }, (_, j) => {
                const ch = line?.text[j - line.col]
                const typed = ch === '_' ? fill[k++] : undefined
                const lit = !!ch && ch !== ' '
                return (
                  <span key={j} className={lit ? 'in-puzzle' : ''}>
                    {lit && ch !== '_' && <b key={ch}>{ch}</b>}
                    {typed && <b className="typed">{typed}</b>}
                  </span>
                )
              })}
            </div>
          )
        })}
      </div>
      <Lights n={18} />
    </div>
  )
}

function useWheelCall(g: WheelView) {
  const { state } = useRoom()
  const by = playerById(state, g.winner ?? g.active)?.name
  switch (state.phase) {
    case 'tossup':
      return g.active ? by + ' is solving…' : 'Buzz in for $1,000!'
    case 'spinning':
      return 'Round and round…'
    case 'letter':
      return g.speedUp ? by + ', call any letter!' : by + ', call a consonant!'
    case 'mystery':
      return by + ', keep it or open it?'
    case 'solve':
      return by + ' is solving…'
    case 'solved':
      return by ? by + ' wins ' + dollars(g.payout!) + '!' : 'The answer!'
    default:
      return by + ', your turn!'
  }
}
function lastResult(last: WheelView['last']) {
  switch (last?.result) {
    case 'hit':
      return last.hits + ' × ' + last.letter
    case 'miss':
      return 'No ' + last.letter + '!'
    case 'free':
      return 'Free spin!'
    case 'gift':
      return '+$2,000!'
    case 'lose':
      return 'Lose a turn!'
    case 'bankrupt':
      return 'Bankrupt!'
    case 'wrong':
      return 'No luck!'
  }
}
function Outcome({ game: g }: { game: WheelView }) {
  const { state } = useRoom()
  const wedge = g.spin && wedges[g.spin.wedge]
  const last = g.last
  const label = state.phase === 'letter' && !g.speedUp && wedge ? wedge.label : lastResult(last)
  if (!label || state.phase === 'solved') return null
  return (
    <span className={'wheel-result rise result-' + last?.result} key={state.turn}>
      {label}
    </span>
  )
}

function WheelTV({ game: g }: { game: WheelView }) {
  const { state } = useRoom()
  const call = useWheelCall(g)
  return (
    <main className={'classic-tv noel-tv ' + state.phase}>
      {state.phase === 'solved' && g.winner && <Confetti />}
      <section className="noel-spin">
        <WheelFace game={g} />
        <div className="wheel-ribbon">
          {g.toss
            ? 'Speed Toss-Up'
            : g.speedUp
              ? 'Speed round!'
              : g.double
                ? 'Double cash!'
                : 'Wheel of Noel'}
        </div>
      </section>
      <section className="noel-puzzle">
        <div className="wheel-category">{g.category}</div>
        <PuzzleBoard game={g} />
        <div className="wheel-caller">
          <StarPlayer id={g.active ?? g.winner}>{call}</StarPlayer>
          <Outcome game={g} />
        </div>
        <div className="wheel-seats">
          {g.seats.map((s, i) => {
            const playing = g.turn === i && !!(g.active || g.winner)
            return (
              <div
                key={s.id}
                className={
                  (playing ? 'playing ' : '') + (g.lockedOut?.includes(s.id) ? 'locked-out' : '')
                }
              >
                <div className="wheel-members">
                  {s.members.map((id) => (
                    <Character key={id} index={playerById(state, id)?.avatar ?? 0} />
                  ))}
                </div>
                <b>{s.name}</b>
                <strong>{dollars(g.toss || state.phase === 'solved' ? s.total : s.cash)}</strong>
                {!g.toss && state.phase !== 'solved' && <span>Bank {dollars(s.total)}</span>}
              </div>
            )
          })}
        </div>
      </section>
    </main>
  )
}
function Solve({ game: g }: { game: WheelView }) {
  const { send } = useRoom()
  const [value, set] = useState('')
  const mask = g.rows.map((r) => r.text).join(' ')
  const answer = letters(value)
  const blanks = mask.split('_').length - 1
  // Accept either the missing letters in order, or the entire phrase.
  const whole = answer.length > blanks
  let i = 0
  const filled = mask.replaceAll('_', () => answer[i++] ?? '_')
  const ready = usePhaseDelay(700)
  return (
    <>
      <PuzzleBoard game={g} fill={whole ? '' : answer} />
      <form
        className="wheel-solve"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready && answer.length >= blanks) send({ type: 'solve', text: whole ? answer : filled })
        }}
      >
        <label htmlFor="solve">Type the missing letters or the whole puzzle.</label>
        <input
          id="solve"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={60}
          enterKeyHint="send"
          value={value}
          placeholder="Your solution…"
          onChange={(e) => set(e.target.value)}
        />
        <button className="gold-btn" disabled={!ready || answer.length < blanks}>
          <Check />
          Lock it in
        </button>
      </form>
    </>
  )
}
function CallLetter({
  game: g,
  vowel = false,
  back,
}: {
  game: WheelView
  vowel?: boolean
  back?: () => void
}) {
  const { send } = useRoom()
  const ready = usePhaseDelay(700)
  const choices = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter((l) => g.speedUp || isVowel(l) === vowel)
  return (
    <>
      <h3>
        {vowel
          ? 'Buy a vowel · $250'
          : g.speedUp
            ? 'Call any letter'
            : wedges[g.spin!.wedge].label + ' · Pick a consonant'}
      </h3>
      <div className={'wheel-keyboard' + (vowel ? ' vowels' : '')}>
        {choices.map((l) => (
          <button
            key={l}
            disabled={!ready || g.called.includes(l)}
            onClick={() => send({ type: 'letter', letter: l })}
          >
            {l}
          </button>
        ))}
      </div>
      {vowel && (
        <button className="soft-btn" onClick={back}>
          <ArrowLeft size={19} />
          Back
        </button>
      )}
    </>
  )
}
function WheelPhone({ game: g }: { game: WheelView }) {
  const { me, state, send } = useRoom()
  const [vowel, setVowel] = useState(false)
  const ready = usePhaseDelay(700)
  const seat = g.seats.find((s) => s.members.includes(me!.id))
  const myTurn = g.active === me!.id
  const solving = myTurn && (state.phase === 'solve' || state.phase === 'tossup')
  const locked = !seat || g.lockedOut?.includes(seat.id)
  const buzzing = !!seat && !locked && !g.active && state.phase === 'tossup'
  const call = useWheelCall(g)
  const phase = state.phase
  return (
    <Handheld active={buzzing || (myTurn && phase !== 'spinning')} className={'wheel-phone ' + phase}>
      <p className="kicker">
        {buzzing
          ? 'Know it? Buzz in!'
          : g.toss
            ? 'Toss-up'
            : g.double
              ? 'Double cash'
              : g.speedUp
                ? 'Speed round'
                : 'Puzzle ' + state.round}{' '}
        · {g.category}
      </p>
      {seat && hasWheelTeams(g.seats) && <b className="mint">{seat.name}</b>}
      {solving ? (
        <Solve game={g} />
      ) : (
        <>
          <PuzzleBoard game={g} />
          {buzzing ? (
            <Buzzer onBuzz={() => send({ type: 'buzz' })} />
          ) : myTurn && phase === 'spin' && !vowel ? (
            <>
              <div className="wheel-balance">
                Your turn · {dollars(seat!.cash)} <Outcome game={g} />
              </div>
              {g.options?.spin && (
                <button
                  className="gold-btn wheel-spin-btn"
                  disabled={!ready}
                  onClick={() => send({ type: 'spin' })}
                >
                  <GameArt game="wheel" />
                  SPIN THE WHEEL!
                </button>
              )}
              {g.options?.vowel && (
                <button className="white-btn" disabled={!ready} onClick={() => setVowel(true)}>
                  Buy a vowel · $250
                </button>
              )}
              <button className="pine-btn" disabled={!ready} onClick={() => send({ type: 'solving' })}>
                <Lightbulb />
                SOLVE!
              </button>
            </>
          ) : myTurn && (phase === 'letter' || vowel) ? (
            <CallLetter game={g} vowel={vowel} back={() => setVowel(false)} />
          ) : myTurn && phase === 'mystery' ? (
            <>
              <h3>Risk it for $2,000?</h3>
              <p>Open the gift. It’s cash or Bankrupt.</p>
              <button
                className="gold-btn"
                disabled={!ready}
                onClick={() => send({ type: 'mystery', open: true })}
              >
                <Gift />
                OPEN IT
              </button>
              <button
                className="white-btn"
                disabled={!ready}
                onClick={() => send({ type: 'mystery', open: false })}
              >
                KEEP {dollars(seat!.cash)}
              </button>
            </>
          ) : (
            <>
              {phase === 'spinning' && <GameArt game="wheel" className="watch-wheel" />}
              <h2>
                {locked && phase === 'tossup'
                  ? 'Locked out this toss-up'
                  : phase === 'spinning'
                    ? 'Watch the wheel!'
                    : call}
              </h2>
              <Outcome game={g} />
              {seat && !g.toss && <p className="mint">{dollars(seat.total)} banked</p>}
            </>
          )}
        </>
      )}
    </Handheld>
  )
}
export function Wheel({ game }: { game: WheelView }) {
  const { tv, state } = useRoom()
  return tv ? <WheelTV game={game} /> : <WheelPhone key={state.turn} game={game} />
}

import type { CSSProperties } from 'react'
import { Check } from 'lucide-react'
import { dilemmas, type SleighView } from '../../../shared/games/sleigh'
import { dilemmaEveryone, dilemmaNobody, dilemmaSome, pick } from '../../../shared/quips'
import { Character, Star } from '../../art/Characters'
import { usePhaseDelay, useRoom } from '../../room'
import { playerById, Prop, ScoreStrip, StatusCount } from '../../ui'
import './sleigh.css'

const letters = ['A', 'B', 'C', 'D']
function HotSeat({ id }: { id: string }) {
  const { state } = useRoom()
  const p = playerById(state, id)
  return (
    <div className="throne">
      <svg viewBox="0 0 176 156" stroke="#502325" strokeWidth="4.5" strokeLinejoin="round">
        <path d="M20 113V45Q20 23 42 22Q84-16 133 22Q155 22 155 45V121Z" fill="#ffc965" />
        <path d="M32 122V48Q30 34 53 34Q88 4 124 34Q143 34 143 46V126Z" fill="#bd3042" />
        <circle cx="24" cy="28" r="10" fill="#ffde7d" />
        <circle cx="152" cy="28" r="10" fill="#ffde7d" />
        <path d="M13 108H163V139H13Z" fill="#b9233a" />
        <rect x="6" y="88" width="32" height="60" rx="15" fill="#f15f4e" />
        <rect x="138" y="88" width="32" height="60" rx="15" fill="#f15f4e" />
        <Star x={88} y={16} size={14} color="#ffdf82" />
      </svg>
      <Character index={p?.avatar ?? 1} />
    </div>
  )
}
function Card({ g, index: i, canPick }: { g: SleighView; index: number; canPick: boolean }) {
  const { tv, state, send } = useRoom()
  const choice = dilemmas[g.question].choices[i]
  const pick = g.mine === i
  const correct = g.answer === i
  const flipped = g.answer !== undefined
  const voters = Object.entries(g.guesses ?? {})
    .filter(([, n]) => n === i)
    .map(([id]) => playerById(state, id)!)
  const shown = flipped ? correct : pick
  const appearance = `choice choice-${i} ${shown ? 'chosen' : ''} ${flipped && !correct ? 'not-picked' : ''}`
  const style = { '--i': i } as CSSProperties
  const face = (
    <>
      <span className="choice-letter">{letters[i]}</span>
      <div className="choice-art">
        <Prop symbol={choice.icon} />
        <i>✦</i>
        <i>✦</i>
      </div>
      <div className="choice-label">{choice.label}</div>
      {g.guesses && (
        <div className="predictors">
          {voters.slice(0, voters.length > 12 ? 11 : 12).map((p) => (
            <div key={p.id}>
              <Character index={p.avatar} />
              <b>{p.name}</b>
            </div>
          ))}
          {voters.length > 12 && (
            <div>
              <b>+{voters.length - 11}</b>
            </div>
          )}
          {voters.length === 0 && <span>—</span>}
        </div>
      )}
      {shown && (
        <div className="choice-ribbon">
          <Check strokeWidth={3.5} />
          {flipped
            ? g.santa
              ? state.settings.theme === 'christmas'
                ? 'Santa’s guess'
                : 'Auto pick'
              : 'The pick!'
            : 'Your pick'}
        </div>
      )}
    </>
  )
  return tv ? (
    <div className={appearance} style={style}>
      {face}
    </div>
  ) : (
    <button
      type="button"
      className={appearance}
      style={style}
      aria-label={letters[i] + ' ' + choice.label}
      aria-pressed={pick}
      disabled={!canPick}
      onClick={() => send({ type: 'choose', index: i })}
    >
      {face}
    </button>
  )
}
export function Sleigh({ game: g }: { game: SleighView }) {
  const { state, tv, me } = useRoom()
  const safeToTap = usePhaseDelay(700)
  const hot = me?.id === g.hotSeat
  const backup = state.settings.theme === 'christmas' ? 'Santa' : 'The house'
  const person = playerById(state, g.hotSeat)?.name ?? backup
  const phase = state.phase
  const guesses = phase === 'guesses'
  const truth = phase === 'truth'
  const prompt = hot ? 'Hot seat · YOUR real answer' : `What would ${person} pick?`
  const correct = Object.keys(g.guesses ?? {}).filter((id) => g.guesses![id] === g.answer)
  const outcome = g.santa
    ? `${backup} filled in. Anyone want a recount?`
    : !correct.length
      ? pick(dilemmaNobody, state.turn, person)
      : correct.length === 1
        ? `Only ${playerById(state, correct[0])?.name} knew!`
        : correct.length === g.roster.length - 1
          ? pick(dilemmaEveryone, state.turn, person)
          : pick(dilemmaSome, state.turn, person)
  const points = g.santa
    ? 'Correct guesses +100'
    : correct.length
      ? `${person} +${g.bonus} · Correct guesses +100`
      : g.bonus
        ? `Plot Twist! ${person} +${g.bonus}`
        : 'No points this time.'
  const watcher = !tv && !g.roster.includes(me!.id)
  return (
    <main className={`dilemmas ${tv ? 'stage-cards' : 'phone-cards'} reveal-${phase}`}>
      <div className="question-heading">
        <HotSeat id={g.hotSeat} />
        <div>
          <p className={'kicker' + (hot && phase === 'pick' ? ' hot-banner' : '')}>
            {guesses
              ? 'The family guessed…'
              : truth
                ? g.santa
                  ? `${backup} filled in`
                  : `${person} picked…`
                : prompt}
          </p>
          <h2>{dilemmas[g.question].question}</h2>
        </div>
      </div>
      <section className="choice-deck" key={g.question}>
        {letters.map((letter, i) => (
          <Card key={letter} index={i} g={g} canPick={!watcher && phase === 'pick' && safeToTap} />
        ))}
      </section>
      <div className="decision-foot">
        {tv || watcher ? (
          <>
            {truth ? (
              <p key="truth" className="result-bonus rise">
                {outcome} <small>{points}</small>
              </p>
            ) : guesses ? (
              <p>{person}, keep your face still.</p>
            ) : (
              <>
                <p>{person} chooses in secret. Everyone else predicts!</p>
                <StatusCount {...g} verb="picked" />
              </>
            )}
            {truth && <ScoreStrip />}
          </>
        ) : (
          <p>
            {truth
              ? hot
                ? g.santa
                  ? `${backup} chose for you.`
                  : `Defend your answer! +${g.bonus}`
                : g.mine === g.answer
                  ? 'You know them too well. +100'
                  : g.santa
                    ? `${backup} chose for them.`
                    : 'Wrong. And you know them!'
              : guesses
                ? 'Here comes the reveal…'
                : g.mine !== undefined
                  ? 'Change your pick until everyone is in.'
                  : hot
                    ? 'Pick your own favorite.'
                    : 'Tap what you think they’ll choose.'}
          </p>
        )}
      </div>
    </main>
  )
}

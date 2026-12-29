import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, LockKeyhole, Sparkles } from 'lucide-react'
import type { TriviaView } from '../../../shared/games/classics'
import { Character, GameArt } from '../../art/Characters'
import { usePhaseDelay, useRoom } from '../../room'
import { playerById, Prop, ScoreStrip, StatusCount } from '../../ui'
import { Handheld, signed } from './Stage'
import './trivia.css'

const categoryIcons: Record<NonNullable<TriviaView['category']>, string> = {
  'Movies & TV': '📽️',
  'Music Across the Decades': '🎺',
  'History & Iconic Moments': '👑',
  'Science, Space & Tech': '🚀',
  'World Geography & Wonders': '🏔️',
  'Food, Drink & Everyday Oddities': '🧁',
  'Sports & Games': '🏆',
  'Holiday & Winter Lore': '🎄',
  'Pop Culture & Wild Card': '👾',
  "New Year's & Midnight": '🎉',
  'Spooky Movies & Lore': '👻',
  'Thanksgiving & Harvest': '🍰',
  'Spring & Easter Lore': '🍫',
  'Summer & 4th of July': '🕶️',
}
const shapes = ['A ▲', 'B ◆', 'C ●', 'D ■']
function CategoryVote({ game: g }: { game: TriviaView }) {
  const { tv, send } = useRoom()
  const safe = usePhaseDelay(700)
  return (
    <>
      <h1>{!tv && g.mine !== undefined ? 'Vote locked!' : 'Pick a category'}</h1>
      <div className="category-vote">
        {g.options!.map((option, i) => {
          const picked = g.mine === i
          const n = g.counts![i]
          const face = (
            <>
              <Prop symbol={categoryIcons[option]} />
              <b>{option}</b>
              {tv && (
                <strong>
                  {n} {n === 1 ? 'vote' : 'votes'}
                </strong>
              )}
              {picked && <Check />}
            </>
          )
          return tv ? (
            <div key={option}>{face}</div>
          ) : (
            <button
              key={option}
              aria-pressed={picked}
              disabled={!g.eligible || !safe || g.mine !== undefined}
              onClick={() => send({ type: 'triviaVote', index: i })}
            >
              {face}
            </button>
          )
        })}
      </div>
      {tv && <StatusCount ready={g.ready} needed={g.needed} verb="voted" />}
    </>
  )
}
function Wager({ game: g }: { game: TriviaView }) {
  const { tv, send } = useRoom()
  const [percent, bet] = useState(50)
  const lock = () => send({ type: 'triviaWager', percent })
  const ready = usePhaseDelay(700)
  const amount = g.myWager ?? Math.round(((g.maxWager ?? 0) * percent) / 100)
  return (
    <>
      {tv && (
        <div className="wager-art">
          <i>✦</i>
          <GameArt game="trivia" />
          <i>✦</i>
        </div>
      )}
      <h1 className="final-title">
        <Prop symbol="⚡" /> Final Wager
      </h1>
      <h2>{g.category}</h2>
      {tv || !g.eligible ? (
        <>
          <p>Get it right to double your bet. Miss and you lose it.</p>
          <StatusCount ready={g.ready} needed={g.needed} verb="locked in" />
          <ScoreStrip />
        </>
      ) : g.myWager !== undefined ? (
        <div className="bet-card">
          <strong>{amount.toLocaleString('en-US')}</strong>
          <b>points locked in</b>
        </div>
      ) : (
        <>
          <div className="bet-card">
            <strong>{amount.toLocaleString('en-US')}</strong> points
            <input
              aria-label="Wager percentage"
              type="range"
              min="0"
              max="100"
              value={percent}
              onChange={(e) => bet(Number(e.target.value))}
            />
            <div>
              {[0, 25, 50, 100].map((n) => (
                <button key={n} aria-pressed={percent === n} onClick={() => bet(n)}>
                  {n === 100 ? 'All in' : n + '%'}
                </button>
              ))}
            </div>
          </div>
          <button className="gold-btn" disabled={!ready} onClick={lock}>
            <LockKeyhole /> LOCK IT IN
          </button>
        </>
      )}
    </>
  )
}
function Choices({ game: g }: { game: TriviaView }) {
  const { state, tv, send } = useRoom()
  const safe = usePhaseDelay(700)
  const revealed = state.phase === 'answer'
  const total = Object.keys(g.picks ?? {}).length
  return (
    <div className={'trivia-options' + (revealed ? ' revealed' : '')}>
      {g.choices!.map((choice, i) => {
        const picked = g.mine === i
        const correct = g.answer === i
        const ids = Object.keys(g.picks ?? {}).filter((id) => g.picks![id] === i)
        const className =
          'trivia-option option-' + i + (picked ? ' chosen' : '') + (correct ? ' correct' : '')
        const face = (
          <>
            <span className="trivia-shape">{shapes[i]}</span>
            <b>{choice}</b>
            {(correct || (!revealed && picked)) && <Check className="trivia-mark" />}
            {revealed && (
              <div className="answer-stats">
                <span className="answer-meter">
                  <i style={{ width: (100 * ids.length) / Math.max(1, total) + '%' }} />
                </span>
                <strong>{ids.length}</strong>
                <span className="trivia-picks">
                  {ids.slice(0, 8).map((id) => (
                    <span key={id} title={playerById(state, id)?.name}>
                      <Character index={playerById(state, id)?.avatar ?? 0} />
                    </span>
                  ))}
                </span>
              </div>
            )}
          </>
        )
        return tv ? (
          <div key={i} className={className}>
            {face}
          </div>
        ) : (
          <button
            key={i}
            className={className}
            disabled={!g.eligible || revealed || !safe || g.mine !== undefined}
            aria-pressed={picked}
            onClick={() => send({ type: 'triviaAnswer', index: i })}
          >
            {face}
          </button>
        )
      })}
    </div>
  )
}
function BetReveal({ game: g }: { game: TriviaView }) {
  const { state, now } = useRoom()
  const strip = useRef<HTMLDivElement>(null)
  const before = (id: string) => playerById(state, id)!.score - g.gained![id]
  const ids = Object.keys(g.gained!).sort((a, b) => before(a) - before(b))
  const step = Math.min(650, 6500 / Math.max(1, ids.length))
  // At a big table, follow each flip across the strip so the leader's
  // wager still gets its moment even when it starts off screen.
  useEffect(() => {
    const row = strip.current!
    if (row.scrollWidth <= row.clientWidth) return
    const timers = Array.from(row.children, (card, i) =>
      window.setTimeout(
        () => {
          card.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
        },
        Math.max(0, state.phaseStartedAt + 800 + i * step - now()),
      ),
    )
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [state.phaseStartedAt, now, step])
  return (
    <div className="bet-reveal" ref={strip}>
      {ids.map((id, i) => {
        const p = playerById(state, id)!
        const gain = g.gained![id]
        const wager = g.wagers?.[id] ?? 0
        const lost = g.picks?.[id] !== g.answer && wager > 0
        return (
          <div
            key={id}
            className={lost ? 'loss' : ''}
            style={{ '--delay': step * i + 800 + 'ms' } as CSSProperties}
          >
            <Character index={p.avatar} />
            <span>
              {p.name}
              <small>Bet {wager.toLocaleString('en-US')}</small>
            </span>
            <strong>{signed(gain)}</strong>
            <b>→ {p.score.toLocaleString('en-US')}</b>
          </div>
        )
      })}
    </div>
  )
}
function Question({ game: g }: { game: TriviaView }) {
  const { tv, state, me } = useRoom()
  const final = state.round === state.rounds
  const reveal = state.phase === 'answer'
  const score = me && g.gained?.[me.id]
  const correct = g.mine !== undefined && g.mine === g.answer
  const streak = me ? (g.streaks[me.id] ?? 0) : 0
  return (
    <>
      <div className="quiz-category">
        <Prop symbol={categoryIcons[g.category!]} />
        {final && <span>Final · </span>}
        {g.category}
      </div>
      <h1 className={g.prompt!.length > 91 ? 'long-question' : ''}>{g.prompt}</h1>
      <Choices game={g} />
      {tv ? (
        reveal ? (
          <>
            <div className="trivia-fact rise">
              <Sparkles />
              {g.funFact}
            </div>
            {final ? <BetReveal game={g} /> : <ScoreStrip />}
          </>
        ) : (
          <>
            <StatusCount ready={g.ready} needed={g.needed} verb="locked in" />
            <ScoreStrip />
          </>
        )
      ) : (
        <div className="quiz-feedback">
          {reveal && (
            <div className="trivia-fact rise">
              <Sparkles />
              {g.funFact}
            </div>
          )}
          {reveal ? (
            <>
              <strong>{correct ? 'Correct!' : 'It was ' + g.choices![g.answer!]}</strong>
              <span>
                {signed(score ?? 0)} pts{' '}
                {correct && !final && streak >= 2 && (
                  <>
                    {' '}
                    · <Prop symbol="🔥" /> {streak} in a row!
                  </>
                )}
              </span>
            </>
          ) : g.mine !== undefined ? (
            <b>Answer locked!</b>
          ) : final ? (
            <b>{g.myWager ?? 0} points on the line</b>
          ) : streak > 0 ? (
            <b>
              <Prop symbol="🔥" /> Keep your streak going!
            </b>
          ) : (
            <span>
              Question {state.round} / {state.rounds}
            </span>
          )}
        </div>
      )}
    </>
  )
}
export function Trivia({ game: g }: { game: TriviaView }) {
  const { tv, state } = useRoom()
  const phase = state.phase
  const contents =
    phase === 'category' ? (
      <CategoryVote game={g} />
    ) : phase === 'wager' ? (
      <Wager game={g} />
    ) : (
      <Question game={g} />
    )
  if (tv) return <main className={'classic-tv trivia-tv ' + phase}>{contents}</main>
  const active =
    g.eligible &&
    phase !== 'answer' &&
    g.mine === undefined &&
    (phase !== 'wager' || g.myWager === undefined)
  return (
    <Handheld active={active} className={'trivia-phone ' + phase}>
      {contents}
      {!g.eligible && <p>Watching this question</p>}
    </Handheld>
  )
}

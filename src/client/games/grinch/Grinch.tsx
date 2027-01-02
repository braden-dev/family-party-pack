import { getTheme } from '../../../shared/themes'
import { useEffect, useState } from 'react'
import { Check, Eye, EyeOff, Mic, Send, ShieldQuestion, ZoomIn, Grid2x2 } from 'lucide-react'
import { boards, type GrinchView } from '../../../shared/games/grinch'
import { grinchCaught, innocent, pick } from '../../../shared/quips'
import { Character, GameArt } from '../../art/Characters'
import { usePhaseDelay, useRoom } from '../../room'
import { Confetti, Dialog, playerById, PlayerTag, Prop, ScoreStrip, StatusCount, Wait } from '../../ui'
import './grinch.css'

const props = ['📽️', '🧁', '🎁', '🗣️', '🔔', '🎁']
function Board({ g, choose }: { g: GrinchView; choose?: (index: number) => void }) {
  const [pending, pick] = useState<number>()
  const [large, enlarge] = useState(false)
  const { tv } = useRoom()
  const { cards } = boards[g.board]
  function confirm() {
    if (pending === undefined || !choose) return
    choose(pending)
    pick(undefined)
  }
  return (
    <>
      <section className={`word-board ${large ? 'enlarged' : ''}`} aria-label="16-card word board">
        <i />
        <i />
        <i />
        <i />
        <div className="word-tiles">
          {cards.map((word, i) => {
            const tile = (
              <>
                <small>{String(i + 1).padStart(2, '0')}</small>
                <span>{word}</span>
                <b>✦</b>
              </>
            )
            return choose ? (
              <button className="enamel-tile" key={word} aria-label={word} onClick={() => pick(i)}>
                {tile}
              </button>
            ) : (
              <div className="enamel-tile" key={word}>
                {tile}
              </div>
            )
          })}
        </div>
        {pending !== undefined && choose && (
          <Dialog title="One chance!" onClose={() => pick(undefined)}>
            <h2 className="gold">{cards[pending]}</h2>
            <p>Confirm your guess when you’re ready.</p>
            <button className="gold-btn" onClick={confirm}>
              Steal this card
            </button>
            <button className="soft-btn" onClick={() => pick(undefined)}>
              Choose another
            </button>
          </Dialog>
        )}
      </section>
      {!tv && (
        <button type="button" className="soft-btn label-size" onClick={() => enlarge(!large)}>
          {large ? (
            <>
              <Grid2x2 /> 4 × 4 board
            </>
          ) : (
            <>
              <ZoomIn /> Bigger labels
            </>
          )}
        </button>
      )}
    </>
  )
}
function Secret({ g, compact = false }: { g: GrinchView; compact?: boolean }) {
  const [open, peek] = useState(false)
  const safeToTap = usePhaseDelay(700)
  const { state } = useRoom()
  const { spyName } = getTheme(state.settings.theme)
  const bad = g.card?.role === 'grinch'
  const partner = g.card?.role === 'grinch' ? playerById(state, g.card.partner) : undefined
  useEffect(() => {
    if (!open) return
    const hide = () => peek(false)
    const id = window.setTimeout(hide, 6000)
    window.addEventListener('blur', hide)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.clearTimeout(id)
      window.removeEventListener('blur', hide)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [open])
  return (
    <button
      className={`privacy-card ${compact ? 'peek-small' : ''} ${open ? 'flipped' : ''}`}
      aria-label={open ? 'Hide role' : 'Peek at role'}
      aria-pressed={open}
      disabled={!safeToTap}
      onClick={() => peek(!open)}
    >
      {open ? (
        <div className={`role-face ${bad ? 'bluffer' : 'nice'} rise`}>
          {!compact && <Prop symbol="🎁" />}
          <h3>
            {bad
              ? `You’re the ${spyName}!`
              : state.settings.theme === 'christmas'
                ? 'You’re on the Nice List!'
                : 'You’re a detective!'}
          </h3>
          <span>{partner ? 'Your partner' : bad ? 'Blend in' : 'Secret word'}</span>
          <b>{g.card?.role === 'nice' ? g.card.word : (partner?.name ?? 'Find the word')}</b>
          <small>
            <EyeOff size={18} /> Tap to hide
          </small>
        </div>
      ) : (
        <div className="role-back">
          {!compact && (
            <div className="seal">
              <ShieldQuestion size={70} />
            </div>
          )}
          <b>
            <Eye /> Tap to peek
          </b>
          {!compact && <small>Only you should see this.</small>}
        </div>
      )}
    </button>
  )
}
function Notes({ g, ballots = false }: { g: GrinchView; ballots?: boolean }) {
  const { state } = useRoom()
  return (
    <div className="case-notes">
      {g.roster.map((id) => {
        const p = playerById(state, id)!
        const suspected = g.votes?.[id]
        return (
          <div className={`case-line ${!p.connected ? 'absent' : ''}`} key={id}>
            <Character index={p.avatar} />
            <div>
              <b>{p.name}</b>
              {g.votes && (ballots || state.phase !== 'steal') ? (
                <p>{suspected ? `→ ${playerById(state, suspected)?.name}` : 'No vote'}</p>
              ) : g.clues ? (
                <p>{g.clues[id] || 'No clue'}</p>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}
export function Verdict({ g }: { g: GrinchView }) {
  const { tv, state } = useRoom()
  const { spyName, spyPlural } = getTheme(state.settings.theme)
  const reveal = usePhaseDelay(1900)
  if (g.guess && !reveal && state.phase === 'verdict')
    return (
      <main className="verdict steal-guess rise">
        <GameArt game="grinch" />
        <p className="kicker">{playerById(state, g.accused)?.name} guessed…</p>
        <h1>{g.guess}</h1>
      </main>
    )
  const nice = g.result === 'caught'
  const thief = playerById(state, g.accused)?.name
  const names = g.culprits?.map((id) => playerById(state, id)?.name).join(' & ') ?? 'Someone'
  const headline =
    g.culprits?.length === 2
      ? names + ' were in on it!'
      : g.result === 'stolen'
        ? names + (state.settings.theme === 'christmas' ? ' stole Christmas!' : ' stole the word!')
        : names + ` was the ${spyName}!`
  const kicker = nice
    ? state.settings.theme === 'christmas'
      ? pick(grinchCaught, state.turn, thief)
      : `The ${spyName} was caught!`
    : g.result === 'stolen'
      ? 'Caught… and still robbed you!'
      : g.accused
        ? 'You blamed the wrong person. It was…'
        : 'Nobody voted. The trail went cold!'
  return (
    <main className="verdict rise">
      <Confetti />
      {nice ? <Prop symbol="🏆" /> : <GameArt game="grinch" />}
      <p className="kicker">{kicker}</p>
      <h1>{headline.toUpperCase()}</h1>
      <div className="secret-reveal">
        <span>The secret word was</span>
        <b>{g.secret}</b>
        {g.guess && nice && (
          <small>
            {thief} guessed “{g.guess}”. Ouch.
          </small>
        )}
      </div>
      <div className="culprits">
        <span>{g.culprits?.length === 2 ? spyPlural : spyName}</span>
        {g.culprits?.map((id) => (
          <PlayerTag key={id} id={id} />
        ))}
      </div>
      <h3>
        {nice
          ? (state.settings.theme === 'christmas' ? 'Nice List' : 'Detectives') +
            ' +100 each · Correct accusation +50'
          : g.result === 'stolen'
            ? 'Successful steal +150'
            : 'Great bluff +200'}
      </h3>
      {tv && <ScoreStrip />}
    </main>
  )
}
function OnTV({ g }: { g: GrinchView }) {
  const { state } = useRoom()
  const phase = state.phase
  const accused = playerById(state, g.accused)
  const { spyName, spyPlural } = getTheme(state.settings.theme)
  const reveal = usePhaseDelay(2000)
  const speaking = playerById(state, g.speaker)
  const two = g.roster.length >= 7
  return (
    <main className={`mystery phase-${phase}`}>
      <section className="board-side">
        <div className="case-heading">
          <Prop symbol={props[g.board] ?? getTheme(boards[g.board].pack).icon} />
          <h2>{boards[g.board].theme}</h2>
          <span>{two ? `2 ${spyPlural}!` : `1 ${spyName}`}</span>
        </div>
        <Board g={g} />
      </section>
      <aside className="detective-note rise" key={state.turn}>
        {phase === 'deal' && (
          <>
            <GameArt game="grinch" />
            <p className="kicker">Private delivery</p>
            <h2>Peek at your phone</h2>
            <p>
              {two ? 'Two players are bluffing.' : 'One player is bluffing.'} Everyone else sees the same
              secret word.
            </p>
          </>
        )}
        {phase === 'clue' &&
          (g.spoken ? (
            <>
              <Mic className="mic" />
              <h2>One word, out loud!</h2>
              {speaking && (
                <>
                  <Character index={speaking.avatar} />
                  <h3>{speaking.name}’s turn</h3>
                </>
              )}
              <p>Say your clue, then tap Done.</p>
            </>
          ) : (
            <>
              <Prop symbol="✏️" />
              <h2>Give a subtle clue</h2>
              <p>Type 1–3 words. No words from any card.</p>
              <StatusCount {...g} verb="clues in" />
              <p className="quiet">All clues appear together.</p>
            </>
          ))}
        {phase === 'debate' && (
          <>
            <p className="kicker">{g.locking ? 'Votes locking in!' : 'Discuss & vote'}</p>
            <h2>Who’s bluffing?</h2>
            <Notes g={g} />
            <StatusCount {...g} verb="votes in" />
          </>
        )}
        {phase === 'unmask' && (
          <>
            <p className="kicker">{g.tied ? 'TIE! Flipping a coin…' : 'The family accused'}</p>
            <h2>{accused?.name ?? 'Nobody'}</h2>
            <h3 className={reveal ? 'rise' : 'roll-beat'} key={String(reveal)}>
              {!reveal
                ? 'Drumroll, please…'
                : g.caught
                  ? `Caught a ${spyName}!`
                  : accused
                    ? pick(innocent, state.turn, accused.name)
                    : 'The trail went cold!'}
            </h3>
            <Notes g={g} />
          </>
        )}
        {phase === 'steal' && (
          <>
            {accused && !g.clues && <Character index={accused.avatar} />}
            <p className="kicker">Last-chance steal</p>
            <h2>{accused?.name}, you get one try.</h2>
            <p>Tap the secret card on your phone to steal the win.</p>
            {g.clues && <Notes g={g} />}
          </>
        )}
      </aside>
    </main>
  )
}
function Clue({ g }: { g: GrinchView }) {
  const { send, me, state } = useRoom()
  const [text, write] = useState('')
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const valid = words > 0 && words <= 3
  const submit = () => {
    if (!valid) return
    send({ type: 'clue', text: text.trim() })
  }
  if (g.spoken) {
    if (g.speaker !== me?.id)
      return (
        <Wait title={`${playerById(state, g.speaker)?.name} is up`} symbol="📣">
          Listen for the clue.
        </Wait>
      )
    return (
      <div className="spoken-turn">
        <Mic />
        <h2>Your turn!</h2>
        <p>Say one clue out loud.</p>
        <button className="gold-btn full" onClick={() => send({ type: 'said' })}>
          <Check /> Done
        </button>
      </div>
    )
  }
  if (g.myClue)
    return (
      <div className="saved-clue">
        <Check />
        <h3>Clue saved!</h3>
        <p>“{g.myClue}”</p>
      </div>
    )
  return (
    <form
      className="clue-form"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <label htmlFor="clue">Give a subtle clue</label>
      <p>1–3 words. Avoid words on all 16 cards!</p>
      <input
        id="clue"
        placeholder="Type your clue…"
        value={text}
        onChange={(e) => write(e.target.value)}
        maxLength={42}
        autoCorrect="off"
        autoComplete="off"
      />
      <button className="gold-btn full" disabled={!words || words > 3}>
        <Send />
        {words > 3 ? 'Use 3 words or fewer' : 'Submit clue'}
      </button>
    </form>
  )
}
function Debate({ g }: { g: GrinchView }) {
  const { state, me, send } = useRoom()
  return (
    <div className="accusations">
      <h2>{g.locking ? 'Locking in…' : 'Who’s bluffing?'}</h2>
      <p>{g.myVote ? 'Tap another name to change your vote.' : 'Tap the person you suspect.'}</p>
      <div className="suspects">
        {g.roster
          .filter((id) => id !== me?.id)
          .map((id) => {
            const p = playerById(state, id)!
            return (
              <button
                key={id}
                aria-label={'Accuse ' + p.name}
                aria-pressed={id === g.myVote}
                onClick={() => send({ type: 'accuse', id })}
              >
                <Character index={p.avatar} />
                <span>
                  <b>
                    {p.name}
                    {!p.connected ? ' · away' : ''}
                  </b>
                  {g.clues && <small>{g.clues[id] || 'No clue'}</small>}
                </span>
                {id === g.myVote && <Check />}
              </button>
            )
          })}
      </div>
    </div>
  )
}
function OnPhone({ g }: { g: GrinchView }) {
  const { state, send, me } = useRoom()
  const { spyName, spyPlural } = getTheme(state.settings.theme)
  const reveal = usePhaseDelay(2000)
  if (!g.card && !['steal', 'unmask'].includes(state.phase))
    return (
      <main className="mystery-phone">
        <h2>Look for the bluffer!</h2>
        <Board g={g} />
        {g.clues && <Notes g={g} />}
      </main>
    )
  const phase = state.phase,
    accused = playerById(state, g.accused)
  if (phase === 'unmask' && !reveal)
    return (
      <Wait title={accused?.name ?? 'No accusation'} symbol="🔍">
        {g.tied ? 'TIE! Flipping a coin…' : 'Drumroll, please…'}
      </Wait>
    )
  if (phase === 'unmask')
    return (
      <Wait title={accused?.name ?? 'No accusation'} symbol={g.caught ? '🔍' : '🎁'}>
        {g.caught
          ? `Caught a ${spyName}! One last chance to steal.`
          : accused
            ? pick(innocent, state.turn, accused.name)
            : 'The trail went cold!'}
      </Wait>
    )
  if (phase === 'steal')
    return g.accused === me?.id ? (
      <main className="steal-phone">
        <p className="kicker">Last-chance steal</p>
        <h2>Pick the secret word</h2>
        {g.clues ? <Notes g={g} /> : <p>One guess to win it all!</p>}
        <Board g={g} choose={(index) => send({ type: 'steal', index })} />
      </main>
    ) : (
      <main className="steal-phone">
        <p className="kicker">Last-chance steal</p>
        <h2>{accused?.name} gets one guess.</h2>
        <p>Keep quiet!</p>
        <Board g={g} />
        {g.clues && <Notes g={g} />}
      </main>
    )
  return (
    <main className="mystery-phone">
      <p className="kicker">
        {boards[g.board].theme}
        {g.roster.length >= 7 ? ` · 2 ${spyPlural}!` : ''}
      </p>
      {phase === 'deal' && <h2>Your secret role</h2>}
      <Secret g={g} key={state.turn} compact={phase !== 'deal'} />
      {phase === 'deal' && (
        <button
          className="gold-btn full"
          disabled={g.acknowledged}
          onClick={() => send({ type: 'gotIt' })}
        >
          {g.acknowledged ? 'Ready!' : 'Got it!'}
        </button>
      )}
      <Board g={g} />
      {phase === 'clue' && <Clue g={g} />}
      {phase === 'debate' && <Debate g={g} />}
      {phase === 'debate' && g.myClue && <p>Your clue · {g.myClue}</p>}
    </main>
  )
}
export function Grinch({ game: g }: { game: GrinchView }) {
  const { state, tv } = useRoom()
  const verdict = state.phase === 'verdict'
  if (tv) return verdict ? <Verdict g={g} /> : <OnTV g={g} />
  return (
    <>
      {verdict ? <Verdict g={g} /> : <OnPhone key={state.turn} g={g} />}
      {g.votes && (
        <section className="phone-ballots">
          <h3>Who voted for whom</h3>
          <Notes g={g} ballots />
          <p>
            {g.roster
              .map((id) => ({ id, votes: Object.values(g.votes!).filter((pick) => pick === id).length }))
              .filter((row) => row.votes)
              .map((row) => playerById(state, row.id)?.name + ' · ' + row.votes)
              .join('   ')}
          </p>
        </section>
      )}
      {(verdict || state.phase === 'unmask') && <Board g={g} />}
    </>
  )
}

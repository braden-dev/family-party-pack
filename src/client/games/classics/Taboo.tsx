import { getTheme } from '../../../shared/themes'
import { Check, FastForward, Siren, X } from 'lucide-react'
import type { TabooView } from '../../../shared/games/classics'
import { otherTeam } from '../../../shared/teams'
import { Character, GameArt } from '../../art/Characters'
import { useClock, usePhaseDelay, useRoom } from '../../room'
import { playerById, Prop, ScoreStrip } from '../../ui'
import { Handheld, signed, StarPlayer, TeamScore } from './Stage'
import './taboo.css'

const resultNames = { got: 'Got it!', buzz: 'Taboo!', skip: 'Skipped' }
const resultValues = { got: 1, buzz: -1, skip: 0 }

function Countdown() {
  const { state } = useRoom()
  const now = useClock(65)
  const left = Math.max(0, (state.phaseEndsAt! - now) / 1000)
  const seconds = Math.ceil(left)
  return (
    <div
      className={'taboo-clock' + (left <= 5 ? ' last-call' : '')}
      aria-label={seconds + ' seconds left'}
    >
      <svg
        viewBox="-120 -128 240 258"
        fill="none"
        strokeWidth="5"
        stroke="#4c2b28"
        strokeLinecap="round"
      >
        <path d="M-52 74L-75 117L-55 118L-40 89M53 74L75 117L55 118L40 89" fill="#ffd759" />
        <path d="M-46-56L-75-88M46-56L75-88" strokeWidth="9" />
        {[-1, 1].map((sign) => (
          <g key={sign} transform={'scale(' + sign + ' 1)'}>
            <path d="M44-105L104-57Q126-96 92-111Q67-125 44-105Z" fill="#f44f45" />
            <path d="M71-107Q94-110 103-89" stroke="#ffbe87" />
            <path d="M41-103L106-53" stroke="#ffd461" strokeWidth="8" />
          </g>
        ))}
        <circle r="102" cy="7" fill="#c93236" />
        <circle r="102" fill="#f75d4b" />
        <circle r="94" stroke="#ffda72" strokeWidth="7" />
        <circle r="87" fill="#fff5dd" />
        <circle r="76" stroke="#ecd7b1" strokeWidth="9" />
        <circle
          r="76"
          stroke={left <= 5 ? '#ed2f48' : '#0ba883'}
          strokeWidth="9"
          pathLength="60"
          strokeDasharray={left + ' 60'}
          transform="rotate(-90)"
        />
        {Array.from({ length: 60 }, (_, i) => (
          <path
            key={i}
            d={i % 5 === 0 ? 'M0-66v7' : 'M0-66v3'}
            transform={'rotate(' + i * 6 + ')'}
            stroke={i % 5 === 0 ? '#602e2b' : '#c79660'}
            strokeWidth={i % 5 === 0 ? 3 : 1.3}
          />
        ))}
        <circle r="5" cy="-76" strokeWidth="2" fill="#ffd568" transform={'rotate(' + left * 6 + ')'} />
        <path d="M-13-112H13" strokeWidth="10" />
        <path d="M-12-114H12" stroke="#ffd764" strokeWidth="6" />
      </svg>
      <span>
        <b key={seconds}>{seconds}</b>seconds
      </span>
    </div>
  )
}
function History({ game: g }: { game: TabooView }) {
  const { state } = useRoom()
  const recap = state.phase === 'tabooRecap'
  const recent = [...g.history].reverse()
  const by = playerById(state, g.last?.by)
  return (
    <section className={'taboo-history' + (recap ? ' summary' : '')}>
      <h2>
        {recap
          ? 'The horn is always right.'
          : !g.last
            ? 'Listen closely…'
            : g.last.result === 'buzz'
              ? 'Busted by ' + by?.name + '!'
              : resultNames[g.last.result]}
      </h2>
      {recent.length ? (
        <div className="taboo-log">
          {recent.map((h) => (
            <div key={h.seq} className={'call-' + h.result}>
              {h.result === 'got' ? <Check /> : h.result === 'buzz' ? <X /> : <FastForward />}
              <b>{h.word}</b>
              <span>{signed(resultValues[h.result])}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="taboo-empty">
          <GameArt game="taboo" />
          <p>{g.cooperative ? '15 words to win together!' : 'Hear a forbidden word? Hit the buzzer!'}</p>
        </div>
      )}
    </section>
  )
}
function TeamScores({ game: g }: { game: TabooView }) {
  const { state } = useRoom()
  const who = playerById(state, g.giver)
  return (
    <div className="taboo-scores">
      {g.teams ? (
        (['red', 'green'] as const).map((team) => (
          <TeamScore
            key={team}
            team={team}
            teams={g.teams!}
            scores={g.scores}
            active={team === g.team}
          />
        ))
      ) : g.cooperative ? (
        <h2 className="gold">{who?.score} / 15 words</h2>
      ) : (
        <ScoreStrip />
      )}
    </div>
  )
}
function TabooTV({ game: g }: { game: TabooView }) {
  const { state } = useRoom()
  const ready = state.phase === 'tabooReady',
    recap = state.phase === 'tabooRecap'
  const who = playerById(state, g.giver)
  const turnScore = g.history.reduce((n, h) => n + resultValues[h.result], 0)
  return (
    <main className={'classic-tv taboo-tv ' + state.phase}>
      <TeamScores game={g} />
      {ready ? (
        <div className="taboo-roll rise">
          <Character index={who?.avatar ?? 0} />
          <h1>{who ? who.name + ', give the clues!' : 'Waiting for a clue-giver…'}</h1>
          {(g.team || g.guesser) && (
            <p>
              {g.team
                ? getTheme(state.settings.theme).teams[g.team].name
                : playerById(state, g.guesser)?.name}
              , guess out loud!
            </p>
          )}
          {(g.team || g.buzzer) && (
            <p className="gold">
              {g.team
                ? getTheme(state.settings.theme).teams[otherTeam(g.team)].name
                : playerById(state, g.buzzer)?.name}
              , take the buzzer!
            </p>
          )}
        </div>
      ) : (
        <>
          <StarPlayer id={g.giver}>
            {recap
              ? who
                ? who.name + ' scored ' + signed(turnScore)
                : 'Turn skipped'
              : who?.name + ' is giving clues'}
          </StarPlayer>
          <div className="taboo-play">
            {recap ? (
              <div className="taboo-results">
                {(['got', 'skip', 'buzz'] as const).map((result) => (
                  <div key={result} className={'call-' + result}>
                    <b>{g.history.filter((h) => h.result === result).length}</b> {resultNames[result]}
                  </div>
                ))}
              </div>
            ) : (
              <Countdown />
            )}
            <History game={g} />
          </div>
          {!recap && g.last?.result === 'buzz' && <div className="horn-flash" key={g.seq} />}
        </>
      )}
    </main>
  )
}
function TabooPhone({ game: g }: { game: TabooView }) {
  const { state, me, send } = useRoom()
  const time = useClock(85)
  const safe = usePhaseDelay(700)
  const giver = g.role === 'giver',
    buzzer = g.role === 'buzzer'
  const ready = state.phase === 'tabooReady'
  const recap = state.phase === 'tabooRecap'
  const person = playerById(state, g.giver)
  const team = g.teams?.[me!.id]
  const card = g.card
  const canJudge = safe && time - (g.shownAt ?? 0) >= 700
  const judge = (result: 'got' | 'buzz' | 'skip') => send({ type: 'tabooJudge', result, seq: g.seq })
  return (
    <Handheld
      active={!recap && (giver || buzzer)}
      team={team}
      className={'taboo-phone ' + (g.role ?? 'looking')}
    >
      <TeamScores game={g} />
      {!ready && (
        <div className="phone-tally">
          ✓ {g.tally.got} correct · {g.tally.skip} skipped · {g.tally.buzz} buzzed
        </div>
      )}
      {recap ? (
        <>
          <p className="kicker">Time’s up!</p>
          <h2>{signed(g.history.reduce((total, h) => total + resultValues[h.result], 0))} this turn</h2>
          <div className="taboo-mini-log">
            {[...g.history].reverse().map((h) => (
              <span key={h.seq} className={'call-' + h.result}>
                {h.word} {signed(resultValues[h.result])}
              </span>
            ))}
          </div>
        </>
      ) : card ? (
        <>
          <p className="kicker">{giver ? 'Give the clues' : 'Listen for a slip'}</p>
          <div className="taboo-card" key={g.seq}>
            <h1>{card.word}</h1>
            <div className="off-limits">
              <span />
              Don’t say
              <span />
            </div>
            <ul>
              {card.forbidden.map((word) => (
                <li key={word}>{word}</li>
              ))}
            </ul>
          </div>
          {giver ? (
            <div className="judge-card">
              <button className="white-btn" disabled={!canJudge} onClick={() => judge('skip')}>
                <FastForward />
                SKIP <small>0</small>
              </button>
              <button className="gold-btn" disabled={!canJudge} onClick={() => judge('got')}>
                <Check />
                GOT IT! <small>+1</small>
              </button>
            </div>
          ) : (
            <button
              className="primary taboo-horn"
              disabled={!canJudge}
              onPointerDown={(e) => {
                e.preventDefault()
                if (canJudge) judge('buzz')
              }}
              onClick={(e) => {
                if (e.detail === 0 && canJudge) judge('buzz')
              }}
            >
              <Siren /> BUZZ! TABOO!
            </button>
          )}
        </>
      ) : giver && ready ? (
        <>
          <GameArt game="taboo" />
          <h1>You’re giving clues!</h1>
          <p>No spelling, rhymes or gestures.</p>
          <button className="gold-btn" disabled={!safe} onClick={() => send({ type: 'tabooGo' })}>
            START · 60s
          </button>
        </>
      ) : (
        <>
          {!ready && <Countdown />}
          <StarPlayer id={g.giver} />
          <h1>
            {buzzer
              ? 'You’ve got the buzzer!'
              : g.role === 'guesser'
                ? 'Shout your guesses!'
                : 'Listen for the guesses'}
          </h1>
          {buzzer ? (
            <p>Buzz if {person?.name} says the target or any forbidden word.</p>
          ) : (
            g.role === 'guesser' && <p>{person?.name} gives the clues.</p>
          )}
          {g.last && (
            <p className="gold rise" key={g.seq}>
              <Prop symbol={g.last.result === 'buzz' ? '🚨' : g.last.result === 'got' ? '✅' : '⏭️'} />{' '}
              {g.last.word} · {signed(resultValues[g.last.result])}
            </p>
          )}
        </>
      )}
    </Handheld>
  )
}
export function Taboo({ game }: { game: TabooView }) {
  return useRoom().tv ? <TabooTV game={game} /> : <TabooPhone game={game} />
}

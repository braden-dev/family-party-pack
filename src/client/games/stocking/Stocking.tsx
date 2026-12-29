import { getTheme } from '../../../shared/themes'
import { useEffect } from 'react'
import { LockKeyhole } from 'lucide-react'
import {
  gifts,
  popDelay,
  bustDelay,
  giftPot,
  loneBonus,
  cardName,
  isTrap,
  stillIn,
  traps,
  type StockingCard,
  type StockingView,
} from '../../../shared/games/stocking'
import { busts, groupExits, loneExits, pick } from '../../../shared/quips'
import { Character, GameArt } from '../../art/Characters'
import { synth } from '../../audio/synth'
import { usePhaseDelay, useRoom } from '../../room'
import { CheerBar, playerById, Prop, StatusCount, Wait } from '../../ui'
import './stocking.css'

function CardArt({ card }: { card: StockingCard }) {
  const { state } = useRoom()
  if (state.settings.theme !== 'christmas' && isTrap(card))
    return <Prop className="trap-art" symbol={getTheme(state.settings.theme).trapIcons[card]} />
  if (card === 'grinch')
    return (
      <span className="jack-box">
        <GameArt game="grinch" />
        <i />
        <Prop symbol="🎁" />
      </span>
    )
  if (card === 'coal' || card === 'fruitcake' || card === 'candy')
    return (
      <svg
        className={'trap-art ' + card}
        viewBox="0 0 120 120"
        aria-hidden="true"
        stroke="#3e202a"
        strokeWidth="4"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      >
        {card === 'coal' ? (
          <>
            <path
              d="M44 38Q25 22 41 12M65 37Q82 27 64 8M88 51Q102 38 90 26"
              stroke="#9593a1"
              strokeWidth="9"
            />
            <path d="M10 79L28 49 72 36 102 57 111 88 78 110 27 105Z" fill="#35344a" />
            <path d="M28 49L56 66 102 57 73 36Z" fill="#6d6e80" />
            <path d="M10 79L56 66 78 110 27 105Z" fill="#1b192b" />
            <path d="M43 50L67 44M95 69l5 16" stroke="#b2aaba" />
            <path d="M29 77l14 5-11 4M83 78l-11 7 14 2" stroke="#ff924d" />
          </>
        ) : card === 'fruitcake' ? (
          <>
            <path d="M12 48L44 29 108 40 108 87 77 105 12 92Z" fill="#ad542f" />
            <path d="M77 62L108 43V87L77 105Z" fill="#733225" />
            <path
              d="M10 46L42 24 111 37 109 52 78 73Q65 82 59 66Q46 61 41 70Q34 78 30 63L10 58Z"
              fill="#fff4b0"
            />
            <circle cx="60" cy="37" r="11" fill="#ee463f" />
            <path d="M58 26q-6-21-25-10 3 15 25 10 18 1 26-13-13-9-26 13Z" fill="#55b578" />
            <path d="M25 74l9 8M50 85l8 2M92 78l6-5" stroke="#ffc64d" strokeWidth="7" />
          </>
        ) : (
          <>
            <path d="M29 103L62 28C74 1 114 26 94 54" strokeWidth="28" />
            <path d="M29 103L62 28C74 1 114 26 94 54" strokeWidth="20" stroke="#fff9e1" />
            <path
              d="M29 103L62 28C74 1 114 26 94 54"
              strokeWidth="20"
              stroke="#e4364d"
              strokeDasharray="13"
              strokeLinecap="butt"
            />
          </>
        )}
      </svg>
    )
  return <Prop symbol={card === 'ribbon' ? '🎀' : gifts[card].icon} />
}
function Danger({ game: g, pending }: { game: StockingView; pending: boolean }) {
  const trapNames = getTheme(useRoom().state.settings.theme).traps
  return (
    <section className="danger-tracker">
      <h3>Danger tracker</h3>
      <div>
        {traps.map((t) => {
          const lit = g.warnings.includes(t) && (!pending || g.card !== t || g.bust === t)
          return (
            <div key={t} className={lit ? 'lit' : ''}>
              <CardArt card={t} />
              <span>
                {trapNames[t]}
                <b>{g.bust === t && !pending ? '⚠ 2 out' : lit ? '⚠ 1 out' : '0 out'}</b>
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}
function Board({ game: g, pending }: { game: StockingView; pending: boolean }) {
  const { state } = useRoom()
  const players = state.players.filter((p) => g.runners[p.id])
  return (
    <aside className={`vault-board ${players.length > 6 ? 'crowded' : ''}`}>
      <h3>
        <span>Raider</span>
        <span>Round</span>
        <span>
          <LockKeyhole /> Vault
        </span>
      </h3>
      <div>
        {players.map((p) => {
          const runner = g.runners[p.id]
          const lost = !pending && runner.lost !== undefined
          return (
            <div key={p.id} className={lost ? 'wiped' : runner.banked !== undefined ? 'safe' : ''}>
              <span>
                <Character index={p.avatar} />
                <b>{p.name}</b>
              </span>
              <span>
                {runner.banked !== undefined
                  ? '+' + runner.banked
                  : pending
                    ? '…'
                    : lost
                      ? '−' + runner.lost
                      : '+' + runner.roundStash}
                <small>{lost ? 'BUSTED' : runner.banked !== undefined ? 'BANKED' : 'IN HAND'}</small>
              </span>
              <strong>{p.score}</strong>
            </div>
          )
        })}
      </div>
    </aside>
  )
}
function Exit({ game: g }: { game: StockingView }) {
  const { state } = useRoom()
  const first = g.exits[0]
  const bonus = g.runners[first]?.bonus
  const name = playerById(state, first)?.name
  return g.exits.length ? (
    <div className="exit-sign">
      {g.exits.length === 1 ? (
        bonus ? (
          <>
            {pick(loneExits, state.round * 20 + g.pull, name)} +{bonus}
          </>
        ) : (
          <>{name} safely banked!</>
        )
      ) : (
        pick(groupExits, state.round * 20 + g.pull, String(g.exits.length))
      )}
      {g.loot > 0 && (
        <>
          {' '}
          · +{g.loot} loot{g.exits.length > 1 ? ' each' : ''}
        </>
      )}
    </div>
  ) : null
}
function StockingStage({ game: g }: { game: StockingView }) {
  const { state, now, tv } = useRoom()
  const trapNames = getTheme(state.settings.theme).traps
  const { card, bust } = g
  const wrap = state.phase === 'wrap'
  const pulling = state.phase === 'pull'
  const popped = usePhaseDelay(popDelay) || !pulling
  const showBust = usePhaseDelay(bustDelay) || !pulling
  const trap = isTrap(card)
  const title = trap && state.settings.theme !== 'christmas' ? trapNames[card] : cardName(card)
  const inside = Object.keys(g.runners).filter((id) => stillIn(g.runners[id]))
  const loss = Object.entries(g.runners).sort(([, a], [, b]) => (b.lost ?? 0) - (a.lost ?? 0))[0]
  const victim = playerById(state, loss?.[0])?.name
  const alone = playerById(state, inside[0])?.name
  const exiting = !!g.exits.length
  useEffect(() => {
    if (!pulling && !(wrap && !bust)) return
    const elapsed = now() - state.phaseStartedAt
    if (exiting && elapsed < 450) synth.effect('bank')
    if (wrap && !bust && exiting && elapsed < 450) synth.effect('sparkle')
    if (!pulling || elapsed > 850) return
    const timer = window.setTimeout(
      () => {
        synth.effect('card')
        if (trap) synth.effect('warning')
      },
      Math.max(0, popDelay - elapsed),
    )
    return () => window.clearTimeout(timer)
  }, [pulling, wrap, exiting, trap, bust, now, state.phaseStartedAt])
  if (!tv)
    return (
      <main className="stock-pocket">
        <Danger game={g} pending={!popped} />
        {popped && (
          <div className="phone-pull rise" key={g.pull}>
            <CardArt card={card} />
            <h2>{title}</h2>
            <b>
              {trap ? (bust ? '2nd!' : '1st') : card === 'ribbon' ? 'Double!' : '+' + g.share + ' each'}
            </b>
          </div>
        )}
        <StockingPhone game={g} />
        <Exit game={g} />
        <Board game={g} pending={!popped || (!!bust && !showBust)} />
      </main>
    )
  const outcome = wrap || (!!bust && showBust)
  return (
    <main className={`stock-stage ${bust && outcome ? 'busted' : ''}`}>
      <section className="stock-show">
        {outcome ? (
          <div className="round-outcome rise">
            <p className="kicker">
              Round {state.round} · {bust ? 'Second ' + trapNames[bust] : 'Everyone made it out'}
            </p>
            <h1>{bust ? '💥 BUSTED!!' : 'Cowards! Rich, rich cowards.'}</h1>
            <div className="burst-prop">{bust ? <CardArt card={bust} /> : <Prop symbol="🏆" />}</div>
            <h2>
              {bust
                ? state.settings.theme === 'christmas'
                  ? pick(busts[bust], state.round * 20 + g.pull, victim)
                  : `${trapNames[bust]} strikes again!`
                : 'Every gift is in the vault!'}
            </h2>
            <p>
              {bust
                ? `${victim} dropped ${loss[1].lost} points. The bankers are being very normal about it.`
                : 'No one busted this round.'}
            </p>
          </div>
        ) : (
          <>
            <Danger game={g} pending={!popped} />
            <div key={g.pull} className={`stock-pull ${pulling ? 'shaking' : ''}`}>
              <GameArt game="stocking" />
              {popped && (
                <div className={`loot-ticket ${trap ? 'danger' : ''}`}>
                  <CardArt card={card} />
                  <h2>{title}</h2>
                  <b>
                    {trap
                      ? (bust ? '⚠ 2nd ' : '⚠ 1st ') + trapNames[card] + '!'
                      : card === 'ribbon'
                        ? 'Double your stash!'
                        : '+' + giftPot(gifts[card].value, g.activeCount) + ' · +' + g.share + ' each'}
                  </b>
                </div>
              )}
            </div>
            <h2 className="pull-question">
              {!popped
                ? 'Pull ' + g.pull + '…'
                : bust
                  ? 'Wait. Haven’t we seen that before?'
                  : inside.length === 1 && g.activeCount > 1
                    ? `${alone} is the last one in. ${alone} is fine.`
                    : g.warnings.length >= 2
                      ? 'This is how every bust starts.'
                      : trap
                        ? 'Another ' + trapNames[card] + ' = BUST!'
                        : 'Stay greedy or bank & run?'}
            </h2>
            {state.phase === 'decision' && <StatusCount {...g} verb="have decided" />}
          </>
        )}
        <Exit game={g} />
      </section>
      <div className="stock-scores">
        <Board game={g} pending={!popped || (!!bust && !outcome)} />
        <div className="floor-loot">
          <Prop symbol="🪙" />
          <div>
            Bonus Floor Loot<strong>{popped ? '+' + g.floor + ' pts' : '…'}</strong>
          </div>
          <p>
            {g.activeCount >= 2
              ? 'Bank alone for +25% of your stash (at least 10)!'
              : 'Bank your stash before a matching trap!'}
          </p>
        </div>
      </div>
    </main>
  )
}

function StockingPhone({ game: g }: { game: StockingView }) {
  const { state, me, send } = useRoom()
  const trapNames = getTheme(state.settings.theme).traps
  const armed = usePhaseDelay(700)
  const popped = usePhaseDelay(popDelay)
  const showBust = usePhaseDelay(bustDelay) || state.phase !== 'pull'
  const runner = g.runners[me!.id]
  if (g.idle)
    return (
      <section className="stock-phone">
        <h2>Your stash is safe!</h2>
        <p>Missed two picks? Tap back in for the next round.</p>
        <button className="gold-btn" onClick={() => send({ type: 'stockingReady' })}>
          I’m back!
        </button>
        <CheerBar />
      </section>
    )
  if (!runner)
    return (
      <Wait title="You’re in next round!" symbol={state.settings.theme === 'christmas' ? '🧦' : '💰'}>
        Watch out for matching traps.
      </Wait>
    )
  // Keep the phones from announcing a bust before the TV stocking opens.
  if (state.phase === 'pull' && !popped && runner.banked === undefined)
    return (
      <section className="stock-phone shaking">
        <GameArt game="stocking" />
        <h2>Pull {g.pull}…</h2>
      </section>
    )
  if (g.bust && !showBust && runner.lost !== undefined) return <h2>Is that a match?</h2>
  const out = !stillIn(runner)
  return (
    <section className="stock-phone">
      <div className="vault-label">
        <LockKeyhole size={18} />
        Vault {me!.score} pts · Round {state.round}/{state.rounds}
      </div>
      {out ? (
        <>
          <Prop className="bank-prop" symbol={runner.lost !== undefined ? '💥' : '🪙'} />
          <h1>
            {runner.lost !== undefined
              ? 'BUSTED!!'
              : runner.automatic
                ? 'Auto-banked!'
                : 'Safely banked!'}
          </h1>
          <h2>
            {runner.lost !== undefined ? 'Lost ' + runner.lost + ' pts' : '+' + runner.banked + ' pts'}
          </h2>
          {runner.bonus && <p>Sneaky Exit! +{runner.bonus}</p>}
          <p>
            {g.bust && showBust ? 'Check the vault below.' : 'Safe! Now encourage terrible decisions.'}
          </p>
          <CheerBar />
        </>
      ) : (
        <>
          <div className="in-hand">
            <p>In your hands</p>
            <h1>+{runner.roundStash} pts</h1>
          </div>
          <div className={`risk-sign ${g.warnings.length ? 'warn' : ''}`}>
            <b>
              {g.warnings.length
                ? '⚠️ ' + g.warnings.map((t) => '1 ' + trapNames[t]).join(', ') + ' out!'
                : 'No traps out yet'}
            </b>
            <span>Two of a kind = BUST!</span>
          </div>
          {state.phase === 'decision' ? (
            <div className="run-choices">
              {(['stay', 'bank'] as const).map((choice) => (
                <button
                  className={choice}
                  key={choice}
                  disabled={!armed || !!g.mine}
                  aria-pressed={choice === g.mine}
                  onClick={() => send({ type: 'decision', choice })}
                >
                  <Prop symbol={choice === 'stay' ? '🔥' : '🏃'} />
                  <span>
                    {choice === 'stay' ? 'STAY GREEDY!' : 'BANK & RUN!'}
                    <small>
                      {g.mine === choice
                        ? 'Locked in!'
                        : choice === 'stay'
                          ? 'Risk it for another gift'
                          : 'Save your stash + share loot'}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          <div className="phone-floor">
            <Prop symbol="🪙" /> {g.floor} on the floor
            {g.activeCount >= 2 && <> · Bank alone for +{loneBonus(runner.roundStash, g.activeCount)}</>}
          </div>
        </>
      )}
    </section>
  )
}
export function Stocking({ game }: { game: StockingView }) {
  return <StockingStage game={game} />
}

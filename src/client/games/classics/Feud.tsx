import { useEffect, useState } from 'react'
import { Check, CornerDownLeft } from 'lucide-react'
import type { FeudView } from '../../../shared/games/classics'
import { otherTeam, teamNames } from '../../../shared/teams'
import { synth } from '../../audio/synth'
import { useClock, usePhaseDelay, useRoom } from '../../room'
import { playerById, ScoreStrip } from '../../ui'
import { Buzzer, Handheld, Lights, StarPlayer, TeamScore } from './Stage'
import './feud.css'

function useCall(g: FeudView) {
  const { state } = useRoom()
  const phase = state.phase
  const who = playerById(state, g.active)?.name
  if (phase === 'feudBoard')
    return g.winner ? teamNames[g.winner] + ' take ' + g.bank + '!' : 'The full board'
  if (phase === 'control') return who + ', play or pass?'
  if (phase === 'feudSteal') return who + ', steal ' + g.bank + ' points!'
  if (phase === 'faceoff') {
    if (!g.active) return 'Face-off'
    const rank = g.slots.findIndex(Boolean) + 1
    if (rank) return who + ', can you beat #' + rank + '?'
  }
  return who + ', your answer!'
}
function FaceOff({ game: g }: { game: FeudView }) {
  const left = Math.max(0, Math.ceil((g.buzzOpensAt! - useClock(80)) / 1000))
  return (
    <div className="feud-duel">
      <StarPlayer id={g.duel![0]} />
      <b key={left} className="rise">
        {left || 'BUZZ!'}
      </b>
      <StarPlayer id={g.duel![1]} />
    </div>
  )
}
function FeudBoard({ game: g }: { game: FeudView }) {
  const { state, now } = useRoom()
  const call = useCall(g)
  const { last } = g
  const miss = last?.result === 'miss'
  const sequence = g.flips ?? []
  const flips = sequence.length
  useEffect(() => {
    if (state.phase !== 'feudBoard') return
    const timers = Array.from({ length: flips }, (_, i) => {
      const wait = state.phaseStartedAt + 1050 + i * 760 - now()
      if (wait > 0) return window.setTimeout(() => synth.effect('ding'), wait)
    })
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [state.phase, state.phaseStartedAt, flips, now])
  const strikes = g.teams ? g.strikes : (g.misses?.[last?.by ?? ''] ?? 0)
  const highlight =
    state.phase === 'feudSteal' && g.control ? otherTeam(g.control) : (g.winner ?? g.control)
  return (
    <main className="classic-tv feud-tv">
      <div className="feud-tally">
        {g.teams && (
          <TeamScore team="red" teams={g.teams} scores={g.scores} active={highlight === 'red'} />
        )}
        <div className="feud-bank">
          <span>{g.double ? 'Double bank' : 'Bank'}</span>
          <b>{g.bank}</b>
        </div>
        {g.teams ? (
          <TeamScore team="green" teams={g.teams} scores={g.scores} active={highlight === 'green'} />
        ) : (
          <ScoreStrip />
        )}
      </div>
      <h1>{g.prompt}</h1>
      <div className="feud-cabinet">
        <Lights />
        <div className="feud-slots">
          {g.slots.map((slot, i) => (
            <div key={g.prompt + i} className="feud-slot">
              <span className="slot-number">{i + 1}</span>
              {slot && (
                <div
                  className={'feud-tile' + (sequence.includes(i) ? ' late-flip' : '')}
                  style={{
                    animationDelay: sequence.includes(i)
                      ? 1050 + sequence.indexOf(i) * 760 + 'ms'
                      : '0ms',
                  }}
                >
                  <span>{slot.label}</span>
                  <strong>{slot.points}</strong>
                </div>
              )}
            </div>
          ))}
        </div>
        <Lights />
        {miss && (
          <div className="strike-burst" key={last.seq} role="status">
            <span>{'✕'.repeat(Math.max(1, strikes))}</span>
            <b>{last.text.trim() ? '“' + last.text + '”' : "Time's up!"}</b>
          </div>
        )}
      </div>
      {g.buzzOpensAt ? (
        <FaceOff game={g} />
      ) : (
        <div className="feud-call">
          <StarPlayer id={g.active}>{call}</StarPlayer>
          {g.teams && g.control && (
            <div className="strike-lights" aria-label={g.strikes + ' strikes'}>
              {[1, 2, 3].map((i) => (
                <i key={i} className={g.strikes >= i ? 'lit' : ''}>
                  ✕
                </i>
              ))}
            </div>
          )}
          {!g.teams && state.phase === 'survey' && g.active && (
            <div className="strike-lights" aria-label={(g.misses?.[g.active] ?? 0) + ' of 2 misses'}>
              {[1, 2].map((i) => (
                <i key={i} className={(g.misses?.[g.active!] ?? 0) >= i ? 'lit' : ''}>
                  ✕
                </i>
              ))}
            </div>
          )}
          {g.firstStrike && g.control && (
            <span className="mint">Two more and {teamNames[otherTeam(g.control)]} can steal.</span>
          )}
          {last?.result === 'hit' && (
            <span className="feud-ding" key={last.seq}>
              <Check strokeWidth={4} /> DING!
            </span>
          )}
        </div>
      )}
    </main>
  )
}
function Answer({ game: g, suggest }: { game: FeudView; suggest: boolean }) {
  const { send, me } = useRoom()
  const [text, setText] = useState('')
  const safe = usePhaseDelay(700)
  const last = g.last?.by === me?.id && g.last?.result
  const hint =
    last === 'duplicate' ? 'Already up there!' : last === 'unclear' ? 'One answer at a time!' : undefined
  const sent = suggest && g.huddle?.find((s) => s.by === me?.id)
  useEffect(() => {
    if (hint) setText('')
  }, [hint, g.last?.seq])
  return (
    <form
      className="feud-answer"
      onSubmit={(e) => {
        e.preventDefault()
        if (safe && text.trim()) send({ type: suggest ? 'feudHuddle' : 'feudGuess', text })
      }}
    >
      {!suggest && !!g.huddle?.length && (
        <div className="feud-ideas">
          {g.huddle.map((s) => (
            <button key={s.by} type="button" onClick={() => setText(s.text)}>
              {s.text}
            </button>
          ))}
        </div>
      )}
      {hint && (
        <b className="gold rise" key={g.last?.seq}>
          {hint}
        </b>
      )}
      <input
        aria-label={suggest ? 'Suggestion' : 'Survey answer'}
        maxLength={42}
        autoComplete="off"
        enterKeyHint="send"
        placeholder={suggest ? 'Share an idea…' : 'Your answer…'}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button className="gold-btn" disabled={!safe || !text.trim() || (!!sent && sent.text === text)}>
        {suggest ? (sent && sent.text === text ? 'Sent!' : 'Suggest') : 'Lock it in'} <CornerDownLeft />
      </button>
    </form>
  )
}
function FeudPhone({ game: g }: { game: FeudView }) {
  const { me, state, send } = useRoom()
  const id = me!.id
  const safe = usePhaseDelay(700)
  const call = useCall(g)
  const time = useClock(80)
  const active = g.active === id
  const buzzing = !!g.buzzOpensAt && g.duel!.includes(id)
  const team = g.teams?.[id]
  const teammate = team && g.active && g.teams![g.active] === team
  const suggest = !active && !!g.huddle
  const decision = active && state.phase === 'control'
  const found = g.slots.filter((slot) => !!slot)
  function instruction() {
    if (buzzing) return 'Face-off'
    if (state.phase === 'feudBoard') return call
    if (decision) return 'Your call!'
    if (active) {
      if (state.phase === 'feudSteal') return 'Steal the bank!'
      if (state.phase === 'faceoff' && found.length) return call
      return g.misses?.[id] === 1 ? 'Your turn · One miss left!' : 'Your turn!'
    }
    const name = playerById(state, g.active)?.name
    if (suggest) return 'Help ' + name + ' steal!'
    if (g.out?.includes(id)) return 'Out this round'
    if (teammate) return 'Help ' + name + '!'
    return g.duel && !g.active ? 'Watch the face-off' : call
  }
  return (
    <Handheld className="feud-phone" active={active || buzzing || suggest} team={team}>
      <p className="kicker">{instruction()}</p>
      <h2>{g.prompt}</h2>
      {buzzing ? (
        <Buzzer
          opens={Math.max(0, Math.ceil((g.buzzOpensAt! - time) / 1000))}
          onBuzz={() => send({ type: 'buzz' })}
        />
      ) : decision ? (
        <>
          <button
            className="gold-btn"
            disabled={!safe}
            onClick={() => send({ type: 'feudControl', play: true })}
          >
            PLAY — Our team answers
          </button>
          <button
            className="white-btn"
            disabled={!safe}
            onClick={() => send({ type: 'feudControl', play: false })}
          >
            PASS — Make them risk it
          </button>
        </>
      ) : active || suggest ? (
        <Answer key={state.turn} game={g} suggest={suggest} />
      ) : (
        <div className="feud-pocket">
          <b>{g.bank}</b> {g.double ? 'double points' : 'in the bank'}
          {!!g.strikes && <strong>{'✕'.repeat(g.strikes)}</strong>}
        </div>
      )}
      {!buzzing && !decision && !g.huddle && found.length > 0 && (
        <div className="feud-found">
          {found.map((a) => (
            <span key={a.label}>{a.label}</span>
          ))}
        </div>
      )}
    </Handheld>
  )
}
export function Feud({ game }: { game: FeudView }) {
  return useRoom().tv ? <FeudBoard game={game} /> : <FeudPhone game={game} />
}

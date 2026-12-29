import { getTheme } from '../../../shared/themes'
import { useEffect, type ReactNode } from 'react'
import type { Team } from '../../../shared/teams'
import { Character } from '../../art/Characters'
import { useRoom } from '../../room'
import { playerById, Prop } from '../../ui'
import './stage.css'

export const dollars = (amount: number) => '$' + amount.toLocaleString('en-US')
export const signed = (points: number) => (points > 0 ? '+' : '') + points.toLocaleString('en-US')

export function TeamBadge({ team }: { team: Team }) {
  const badge = getTheme(useRoom().state.settings.theme).teams[team]
  return (
    <span
      role="img"
      className={'team-badge team-' + team}
      aria-label={'Team ' + team + ' · ' + badge.name}
    >
      <Prop symbol={badge.icon} />
      {badge.name}
    </span>
  )
}

export function TeamScore({
  team,
  teams,
  scores,
  active,
}: {
  team: Team
  teams: Record<string, Team>
  scores: Record<string, number>
  active?: boolean
}) {
  const { state } = useRoom()
  const badge = getTheme(state.settings.theme).teams[team]
  const members = state.players.filter((p) => teams[p.id] === team)
  return (
    <div
      role="group"
      className={'team-score team-' + team + (active ? ' in-play' : '')}
      aria-label={'Team ' + team + ' · ' + badge.name}
    >
      <span>
        <Prop symbol={badge.icon} />
        {badge.name}
      </span>
      <div className="team-roster">
        {members.slice(0, 6).map((p) => (
          <span key={p.id} title={p.name} className={p.connected ? '' : 'absent'}>
            <Character index={p.avatar} />
          </span>
        ))}
        {members.length > 6 && <b>+{members.length - 6}</b>}
      </div>
      <strong>{scores[team]}</strong>
    </div>
  )
}
export function StarPlayer({ id, children }: { id?: string; children?: ReactNode }) {
  const { state } = useRoom()
  const p = playerById(state, id)
  return (
    <span className="star-player">
      {p && <Character index={p.avatar} />}
      <span>{children ?? p?.name}</span>
    </span>
  )
}

export function Lights({ n = 22 }: { n?: number }) {
  return (
    <span className="marquee-lights" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  )
}

// Re-key the flash only on a new turn, not on every score update.
export function Handheld({
  active = false,
  team,
  children,
  className = '',
}: {
  active?: boolean
  team?: Team
  children: ReactNode
  className?: string
}) {
  const { state } = useRoom()
  useEffect(() => {
    if (active && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(34)
  }, [active, state.turn])
  return (
    <main className={'classic-phone ' + className + (active ? ' my-go' : ' watching')}>
      {active && <i className="turn-flash" aria-hidden="true" key={state.turn} />}
      {team && <TeamBadge team={team} />}
      {children}
    </main>
  )
}

export function Buzzer({ opens = 0, onBuzz }: { opens?: number; onBuzz: () => void }) {
  const canBuzz = !opens
  return (
    <button
      className="classic-buzzer"
      aria-label="Buzz!"
      disabled={!canBuzz}
      onPointerDown={(e) => {
        e.preventDefault()
        if (canBuzz) onBuzz()
      }}
      onClick={(e) => {
        if (e.detail === 0 && canBuzz) onBuzz()
      }}
    >
      <span>
        <Prop symbol="🔔" />
        {opens > 0 ? opens : 'BUZZ!'}
      </span>
    </button>
  )
}

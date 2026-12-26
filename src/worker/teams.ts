import { assignTeams, type Team } from '../shared/teams'
import { present, shuffle, type Room } from './state'

// Refill a vacant side without moving the person who is answering. Taboo
// calls this only between turns, before the next secret is dealt.
export function seatTeams(r: Room, current?: Record<string, Team>, answering?: string) {
  const ids = present(r)
  const teams = assignTeams(shuffle(ids), current)
  if (ids.length >= 2) {
    for (const team of ['red', 'green'] as const)
      if (!ids.some((id) => teams[id] === team))
        teams[ids.filter((id) => id !== answering).at(-1)!] = team
  }
  return teams
}

export function syncTeams(r: Room, teams: Record<string, Team>, scores: Record<Team, number>) {
  for (const p of r.players) if (teams[p.id]) p.score = scores[teams[p.id]]
}

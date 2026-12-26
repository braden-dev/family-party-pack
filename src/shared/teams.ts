export type Team = 'red' | 'green'
export const otherTeam = (team: Team): Team => (team === 'red' ? 'green' : 'red')
// Keep returning players on their original teams. Balance new seats against
// the people still playing, even if some earlier seats are offline.
export function assignTeams(ids: readonly string[], current: Record<string, Team> = {}) {
  const teams: Record<string, Team> = { ...current }
  const size = (team: Team) => ids.filter((id) => teams[id] === team).length
  for (const id of ids) teams[id] ??= size('red') <= size('green') ? 'red' : 'green'
  return teams
}

export const teamNames = { red: 'Candy Canes', green: 'Evergreens' } as const
export const teamSymbols = { red: '🎅', green: '🎄' } as const

import type { TabooView } from '../../shared/games/classics'
import type { Command, Player } from '../../shared/protocol'
import type { Team } from '../../shared/teams'
import { tabooCards } from '../decks/taboo.deck'
import { judgeCard, type TabooTurn } from '../decks/taboo.logic'
import {
  best,
  drawIndex,
  finish,
  online,
  phase,
  player,
  points,
  present,
  shuffle,
  type Change,
  type Room,
} from '../state'
import { seatTeams, syncTeams } from '../teams'

type Stats = { got: number; skipped: number; buzzed: number; buzzes: number; turns: number }
export type TabooState = TabooTurn & {
  id: 'taboo'
  teams?: Record<string, Team>
  roster: string[]
  giver: string
  guesser?: string
  buzzer?: string
  cards: number[]
  drawn: number
  stats: Record<string, Stats>
}

const stats = (g: TabooState, id: string) =>
  (g.stats[id] ??= { got: 0, skipped: 0, buzzed: 0, buzzes: 0, turns: 0 })
const roleFor = (g: TabooState, id?: string): TabooView['role'] => {
  if (!id) return
  if (id === g.giver) return 'giver'
  if (g.teams?.[id]) return g.teams[id] === g.team ? 'guesser' : 'buzzer'
  if (id === g.guesser) return 'guesser'
  if (id === g.buzzer) return 'buzzer'
}

export function begin(r: Room, now: number) {
  const roster = shuffle(present(r))
  const scores = { red: 0, green: 0 }
  const g: TabooState = {
    id: 'taboo',
    roster,
    teams: roster.length >= 4 ? seatTeams(r) : undefined,
    stats: {},
    seq: 0,
    shownAt: now,
    team: 'red',
    scores,
    history: [],
    cards: [],
    drawn: 0,
    giver: '',
  }
  r.game = g
  for (const id of roster) stats(g, id)
  prepare(r, g, now)
}
function prepare(r: Room, g: TabooState, now: number) {
  g.team = r.round % 2 ? 'red' : 'green'
  g.history = []
  g.cards = []
  g.buzzer = g.guesser = undefined
  if (g.teams) {
    g.teams = seatTeams(r, g.teams)
    syncTeams(r, g.teams, g.scores)
    const ids = present(r).filter((id) => g.teams![id] === g.team)
    g.giver = ids.sort((a, b) => stats(g, a).turns - stats(g, b).turns)[0] ?? ''
  } else {
    const ids = online(r, g.roster)
    const i = (r.round - 1) % ids.length
    g.giver = ids[i] ?? ''
    if (ids.length >= 2) g.guesser = ids[(i + 1) % ids.length]
    if (ids.length === 3) g.buzzer = ids[(i + 2) % ids.length]
    g.team = 'red'
  }
  phase(r, 'tabooReady', now)
}
function draw(r: Room, g: TabooState) {
  // When the entire deck has been seen, start a fresh cycle rather than
  // keeping 89 excluded indices and repeating the same two cards forever.
  const keep = Math.max(g.drawn % tabooCards.length, Math.min(g.drawn, 6))
  g.cards.push(drawIndex(r, 'taboo', tabooCards.length, keep))
  g.drawn++
}
function hasPair(r: Room, g: TabooState) {
  const ids = present(r)
  return ids.includes(g.giver) && ids.some((id) => roleFor(g, id) === 'guesser')
}
function start(r: Room, g: TabooState, now: number) {
  if (!hasPair(r, g)) return phase(r, 'tabooRecap', now, 8)
  stats(g, g.giver).turns++
  g.seq++
  g.shownAt = now
  draw(r, g)
  phase(r, 'tabooTurn', now, 60)
}
export function next(r: Room, g: TabooState, now: number) {
  switch (r.phase) {
    case 'tabooReady':
      return start(r, g, now)
    case 'tabooTurn':
      return phase(r, 'tabooRecap', now, 8)
    case 'tabooRecap':
      if (r.round < r.rounds) {
        r.round++
        return prepare(r, g, now)
      }
      finish(r, now, [
        best(g.stats, 'Silver Tongue', (s) => s.got, 'words'),
        best(g.stats, 'Hall Monitor', (s) => s.buzzes, 'buzzes', 'buzz'),
        best(g.stats, 'Potty Mouth', (s) => s.buzzed, 'buzzes', 'buzz'),
        best(g.stats, 'Next, Next, Next', (s) => s.skipped, 'skips'),
      ])
  }
}
export function rosterChanged(r: Room, g: TabooState, now: number) {
  if (r.phase === 'tabooRecap') return
  if (hasPair(r, g)) return
  if (r.phase === 'tabooReady' && present(r).length >= 2) prepare(r, g, now)
  else if (r.phase === 'tabooTurn') next(r, g, now)
}
export function play(r: Room, g: TabooState, p: Player, c: Command, now: number): Change {
  if (r.phaseEndsAt !== null && now >= r.phaseEndsAt) return { ignore: true }
  const role = roleFor(g, p.id)
  if (r.phase === 'tabooReady' && role === 'giver' && c.type === 'tabooGo') {
    start(r, g, now)
    return {}
  }
  if (
    r.phase !== 'tabooTurn' ||
    c.type !== 'tabooJudge' ||
    role !== (c.result === 'buzz' ? 'buzzer' : 'giver')
  )
    return { ignore: true }
  const { seq, result } = c
  if (!judgeCard(g, { seq, result, by: p.id }, now)) return { ignore: true }
  const giver = stats(g, g.giver)
  if (result === 'got') giver.got++
  else if (result === 'skip') giver.skipped++
  else {
    giver.buzzed++
    stats(g, p.id).buzzes++
  }
  if (g.teams) syncTeams(r, g.teams, g.scores)
  else {
    const delta = { got: 1, buzz: -1, skip: 0 }[result]
    points(r, g.giver, delta)
    if (g.guesser) points(r, g.guesser, delta)
  }
  draw(r, g)
  return {}
}
export function view(r: Room, g: TabooState, id?: string): TabooView {
  const { giver, guesser, buzzer, teams, seq, team, shownAt } = g
  const role = roleFor(g, id)
  const history = g.history.map(({ by, seq, result }, i) => ({
    seq,
    by,
    result,
    word: tabooCards[g.cards[i]].word,
  }))
  const live = r.phase === 'tabooTurn'
  const scores = teams ? g.scores : Object.fromEntries(g.roster.map((id) => [id, player(r, id)!.score]))
  return {
    id: 'taboo',
    teams,
    team: teams ? team : undefined,
    giver,
    guesser,
    buzzer,
    role,
    seq,
    scores,
    cooperative: g.roster.length === 2,
    shownAt: live ? shownAt : undefined,
    card: live && (role === 'giver' || role === 'buzzer') ? tabooCards[g.cards.at(-1)!] : undefined,
    history: live ? history.slice(-6) : history,
    tally: {
      got: history.filter((h) => h.result === 'got').length,
      skip: history.filter((h) => h.result === 'skip').length,
      buzz: history.filter((h) => h.result === 'buzz').length,
    },
    last: history.at(-1),
    recap: r.phase === 'tabooRecap' ? history : undefined,
  }
}

import type { FeudView } from '../../shared/games/classics'
import type { Command, Player } from '../../shared/protocol'
import { otherTeam, type Team } from '../../shared/teams'
import { feudBoards } from '../decks/feud.deck'
import { matchFeud } from '../decks/feud.match'
import {
  best,
  drawIndex,
  finish,
  phase,
  player,
  points,
  present,
  shuffle,
  type Change,
  type Room,
} from '../state'
import { seatTeams, syncTeams } from '../teams'

type Stats = { points: number; top: number; steals: number; strikes: number }
export type FeudState = {
  id: 'feud'
  teams?: Record<string, Team>
  scores: Record<Team, number>
  stats: Record<string, Stats>
  holidays: boolean[]
  board: number
  revealed: number[]
  bank: number
  strikes: number
  sawStrike?: boolean
  firstStrike?: boolean
  misses: Record<string, number>
  duel: string[]
  attempt: number
  first?: { by: string; rank: number }
  active?: string
  control?: Team
  winner?: Team
  huddle: Record<string, string>
  last?: FeudView['last']
}

const missedRank = 6 // Valid zero-based ranks are 0–5. Keep the state JSON-safe.
const holiday = feudBoards.map((b, i) => (b.category === 'Holiday' ? i : -1)).filter((i) => i >= 0)
const other = feudBoards.map((_, i) => i).filter((i) => !holiday.includes(i))
const members = (r: Room, g: FeudState, team: Team) => present(r).filter((id) => g.teams?.[id] === team)
const alive = (r: Room, g: FeudState) => present(r).filter((id) => (g.misses[id] ?? 0) < 2)
const stats = (g: FeudState, id: string) =>
  (g.stats[id] ??= { points: 0, top: 0, steals: 0, strikes: 0 })
const multiplier = (r: Room) => (r.round === r.rounds ? 2 : 1)
const buzzOpens = (r: Room) => r.phaseStartedAt + 2500

export function begin(r: Room, now: number) {
  const g: FeudState = {
    id: 'feud',
    teams: present(r).length >= 4 ? seatTeams(r) : undefined,
    scores: { red: 0, green: 0 },
    stats: {},
    holidays: shuffle([true, true, false, false]),
    board: 0,
    revealed: [],
    bank: 0,
    strikes: 0,
    misses: {},
    duel: [],
    attempt: 0,
    huddle: {},
  }
  r.game = g
  board(r, g, now)
}

function board(r: Room, g: FeudState, now: number) {
  const festive = g.holidays[r.round - 1]
  const deck = festive ? holiday : other
  const used = g.holidays.slice(0, r.round - 1).filter((h) => h === festive).length
  g.board = deck[drawIndex(r, festive ? 'feud:holiday' : 'feud', deck.length, used)]
  g.revealed = []
  g.bank = g.strikes = g.attempt = 0
  g.firstStrike = false
  g.last = g.control = g.winner = undefined
  g.huddle = {}
  g.misses = {}
  if (g.teams) {
    g.teams = seatTeams(r, g.teams)
    syncTeams(r, g.teams, g.scores)
  }
  for (const id of present(r)) stats(g, id)
  duel(r, g, now)
}
function duel(r: Room, g: FeudState, now: number) {
  const index = r.round - 1 + g.attempt
  const pair = g.teams
    ? (['red', 'green'] as const).map((team) => {
        const ids = members(r, g, team)
        return ids[index % ids.length]
      })
    : [0, 1].map((i) => {
        const ids = alive(r, g)
        return ids[(i + index) % ids.length]
      })
  g.duel = [...new Set(pair.filter(Boolean))]
  g.active = g.first = undefined
  if (!g.duel.length) return settle(r, g, now)
  if (g.duel.length === 1) return ask(r, g, now, g.duel[0])
  phase(r, 'faceoff', now)
}
function ask(r: Room, g: FeudState, now: number, id: string) {
  g.active = id
  phase(r, 'faceoff', now)
}
function settle(r: Room, g: FeudState, now: number, winner?: Team) {
  g.winner = winner
  if (winner && g.teams) {
    g.scores[winner] += g.bank
    syncTeams(r, g.teams, g.scores)
  }
  g.active = undefined
  phase(r, 'feudBoard', now, 5)
}
function survey(r: Room, g: FeudState, now: number, first?: string) {
  const ids = g.control ? members(r, g, g.control) : alive(r, g)
  if (!ids.length || g.revealed.length === 6) return settle(r, g, now, g.control)
  // Find the next player in seating order even if the previous one just struck out.
  const order = r.players.map((p) => p.id)
  const index = order.indexOf(g.active ?? '') + 1
  g.active =
    first && ids.includes(first)
      ? first
      : [...order.slice(index), ...order.slice(0, index)].find((id) => ids.includes(id))
  phase(r, 'survey', now)
}
function control(r: Room, g: FeudState, now: number, play: boolean) {
  if (!play && g.control) g.control = otherTeam(g.control)
  survey(r, g, now)
}
function faceResult(r: Room, g: FeudState, now: number, by: string, rank: number) {
  const rival = g.duel.find((id) => id !== by && present(r).includes(id))
  if (!g.first && rank !== 0 && rival) {
    g.first = { by, rank }
    return ask(r, g, now, rival)
  }
  let winner = g.first && g.first.rank < rank ? g.first.by : by
  if (rank === missedRank && (!g.first || g.first.rank === missedRank)) {
    if (g.attempt === 0) {
      g.attempt++
      return duel(r, g, now)
    }
    const total = (id: string) => (g.teams ? g.scores[g.teams[id]] : player(r, id)!.score)
    winner = shuffle(g.duel).sort((a, b) => total(a) - total(b))[0]
  }
  if (!g.teams) return survey(r, g, now, winner)
  g.control = g.teams[winner]
  g.active = present(r).includes(winner) ? winner : members(r, g, g.control)[0]
  if (!g.active) return control(r, g, now, false)
  phase(r, 'control', now)
}
function guess(r: Room, g: FeudState, now: number, text?: string) {
  const by = g.active!
  const board = feudBoards[g.board]
  const result = text === undefined ? { kind: 'miss' as const } : matchFeud(board, text, g.revealed)
  const seq = (g.last?.seq ?? 0) + 1
  g.last = { seq, by, text: text ?? '', result: result.kind }
  if (result.kind === 'unclear' || result.kind === 'duplicate') return
  const s = stats(g, by)
  const hit = result.kind === 'hit'
  if (hit) {
    g.revealed.push(result.index)
    const value = board.answers[result.index].points * multiplier(r)
    g.bank += value
    s.points += value
    if (result.index === 0) s.top++
    if (!g.teams) points(r, by, value)
  } else {
    s.strikes++
    if (!g.teams) g.misses[by] = (g.misses[by] ?? 0) + 1
  }
  if (r.phase === 'faceoff') return faceResult(r, g, now, by, hit ? result.index : missedRank)
  if (r.phase === 'feudSteal') {
    if (hit) s.steals++
    return settle(r, g, now, hit ? otherTeam(g.control!) : g.control)
  }
  g.firstStrike = !!g.control && !hit && !g.sawStrike
  if (g.firstStrike) g.sawStrike = true
  if (!hit && g.control && ++g.strikes === 3) {
    const rivals = members(r, g, otherTeam(g.control))
    g.active = g.duel.find((id) => rivals.includes(id)) ?? rivals[0]
    if (!g.active) return settle(r, g, now, g.control)
    phase(r, 'feudSteal', now)
    return
  }
  survey(r, g, now)
}

export function next(r: Room, g: FeudState, now: number) {
  switch (r.phase) {
    case 'faceoff': {
      if (g.active) return guess(r, g, now)
      const first = shuffle(g.duel.filter((id) => present(r).includes(id)))[0]
      if (!first) return settle(r, g, now)
      return ask(r, g, now, first)
    }
    case 'control':
      return control(r, g, now, true)
    case 'feudSteal':
    case 'survey':
      return guess(r, g, now)
    case 'feudBoard':
      if (r.round < r.rounds) {
        r.round++
        return board(r, g, now)
      }
      finish(r, now, [
        best(g.stats, 'Survey Says…', (s) => s.points, 'points'),
        best(g.stats, 'Mind Reader', (s) => s.top, 'top answers'),
        best(g.stats, 'Cat Burglar', (s) => s.steals, 'steals'),
        best(g.stats, 'Bold and Wrong', (s) => s.strikes, 'strikes'),
      ])
  }
}

export function rosterChanged(r: Room, g: FeudState, now: number) {
  if (r.phase === 'feudBoard') return
  const ids = present(r)
  if (!ids.length) return
  if (g.teams && ids.length >= 2 && (!members(r, g, 'red').length || !members(r, g, 'green').length)) {
    g.teams = seatTeams(r, g.teams, g.active)
    syncTeams(r, g.teams, g.scores)
    g.huddle = {}
    if (r.phase === 'faceoff') {
      if (g.first && g.revealed.length) return faceResult(r, g, now, g.active!, missedRank)
      return duel(r, g, now)
    }
  }
  if (r.phase === 'faceoff' && !g.active && g.duel.some((id) => !ids.includes(id)))
    return duel(r, g, now)
  if (!g.active || ids.includes(g.active)) return
  if (r.phase === 'survey') return survey(r, g, now)
  if ((r.phase === 'feudSteal' || r.phase === 'control') && g.control) {
    const team = r.phase === 'control' ? g.control : otherTeam(g.control)
    const next = members(r, g, team)[0]
    if (next) {
      g.active = next
      return
    }
  }
  next(r, g, now)
}

export function play(r: Room, g: FeudState, p: Player, c: Command, now: number): Change {
  if (r.phaseEndsAt !== null && now >= r.phaseEndsAt) return { ignore: true }
  if (
    c.type === 'buzz' &&
    r.phase === 'faceoff' &&
    !g.active &&
    g.duel.includes(p.id) &&
    now >= buzzOpens(r)
  )
    ask(r, g, now, p.id)
  else if (c.type === 'feudControl' && r.phase === 'control' && g.active === p.id)
    control(r, g, now, c.play)
  else if (
    c.type === 'feudGuess' &&
    ['faceoff', 'survey', 'feudSteal'].includes(r.phase) &&
    g.active === p.id
  )
    guess(r, g, now, c.text)
  else if (
    c.type === 'feudHuddle' &&
    r.phase === 'feudSteal' &&
    g.active !== p.id &&
    g.teams?.[p.id] === otherTeam(g.control!) &&
    c.text.trim()
  )
    g.huddle[p.id] = c.text
  else return { ignore: true }
  return {}
}
export function view(r: Room, g: FeudState, id?: string): FeudView {
  const { teams, scores, bank, strikes, control, active, winner, last } = g
  const board = feudBoards[g.board]
  const settled = r.phase === 'feudBoard' || r.phase === 'awards'
  const faceoff = r.phase === 'faceoff'
  const huddle =
    r.phase === 'feudSteal' && id && teams?.[id] === otherTeam(control!)
      ? Object.entries(g.huddle).map(([by, text]) => ({ by, text }))
      : undefined
  return {
    id: 'feud',
    teams,
    scores,
    bank,
    strikes,
    control,
    winner,
    active,
    last,
    huddle,
    firstStrike: g.firstStrike,
    prompt: board.prompt,
    double: multiplier(r) === 2,
    slots: board.answers.map(({ label, points }, i) =>
      settled || g.revealed.includes(i) ? { label, points: points * multiplier(r) } : null,
    ),
    flips: settled ? [5, 4, 3, 2, 1, 0].filter((i) => !g.revealed.includes(i)) : undefined,
    misses: teams ? undefined : g.misses,
    out: teams ? undefined : Object.keys(g.misses).filter((id) => g.misses[id] >= 2),
    duel: faceoff ? g.duel : undefined,
    buzzOpensAt: faceoff && !active ? buzzOpens(r) : undefined,
  }
}

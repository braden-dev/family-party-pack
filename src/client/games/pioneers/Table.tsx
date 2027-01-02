import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import { Layers as CardIcon, Shield, Route } from 'lucide-react'
import {
  devCards,
  hexes,
  total,
  type Entry,
  type PioneersView as Game,
} from '../../../shared/games/pioneers'
import { Character } from '../../art/Characters'
import { usePhaseDelay, useRoom } from '../../room'
import { Island, ResourceMark, seatStyle } from './Island'
import { describe, devInfo, Replies } from './Sheets'
import { flavor } from './flavor'

export function useEffects(game: Game) {
  const { state } = useRoom()
  const ready = usePhaseDelay(900)
  const seq = game.log.at(-1)?.seq ?? 0
  const previous = useRef(seq)
  const previousHand = useRef(game.mine?.dev)
  const [notices, notify] = useState<{ id: number; text: string }[]>([])
  const notice = notices[0]
  // Personal news has its own lifetime, independent of the next bot move.
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => notify((queue) => queue.slice(1)), 2500)
    return () => clearTimeout(timer)
  }, [notice])
  const coveredAt = game.mine?.coveredAt
  useEffect(() => {
    if (!coveredAt) return
    const key = 'pioneers-covered-' + state.code + '-' + state.me
    try {
      if (sessionStorage.getItem(key) === String(coveredAt)) return
      sessionStorage.setItem(key, String(coveredAt))
    } catch {
      /* Storage can be unavailable in private browsing. */
    }
    notify((q) => [...q, { id: coveredAt, text: 'Autopilot played for you while you were away.' }])
  }, [coveredAt, state.code, state.me])
  const rollTurn = useRef<number>(-1)
  const [events, set] = useState<Entry[]>([])
  // A restored snapshot is a baseline, never a reason to replay a theft or roll.
  useEffect(() => {
    if (seq === previous.current) return
    const fresh = game.log.filter((d) => d.seq > previous.current)
    previous.current = seq
    if (fresh.at(-1)?.kind === 'roll') rollTurn.current = state.turn
    set(fresh)
    const me = game.mine
    const before = previousHand.current
    previousHand.current = me?.dev
    if (!me) return
    for (const e of fresh) {
      let text
      if (e.kind === 'robber' && me.swipe?.seq === e.seq)
        text = (me.swipe.gained ? 'You stole ' : 'You lost ') + '1 ' + me.swipe.resource
      if (e.kind === 'trade' && e.with === me.seat)
        text = 'Deal! You got ' + describe(e.give) + ' for ' + describe(e.want)
      if (e.kind === 'monopoly' && e.taken[me.seat])
        text = game.seats[e.seat].name + ' took your ' + e.taken[me.seat] + ' ' + e.resource
      if (e.kind === 'dev' && e.seat === me.seat && before) {
        const card = devCards.find((c) => me.dev[c] > before[c])
        if (card)
          text =
            card === 'victory'
              ? 'Victory Point (+1 VP)!'
              : 'You drew: ' + devInfo[card][0] + ' · play it next turn'
      }
      if (text) {
        const item = { id: e.seq, text }
        notify((q) => [...q, item])
      }
    }
  }, [seq, game, state.turn])
  const roll = events.find((e) => e.kind === 'roll')
  const rolling =
    !!game.dice &&
    !ready &&
    game.log.at(-1)?.kind === 'roll' &&
    (rollTurn.current === state.turn || seq > previous.current) &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  const dice = game.dice
  const sum = dice && !rolling ? dice[0] + dice[1] : undefined
  const bonus = events.find((e) => e.kind === 'longest' || e.kind === 'army')
  const robbery = events.find((e) => e.kind === 'robber')
  const name = game.seats[game.active].name
  const who = game.mine?.seat === game.active ? 'You' : name
  const robber = flavor[state.settings.theme].robber
  const waiting = game.seats
    .filter((_, i) => game.owed[i])
    .map((s) => s.name)
    .join(', ')
  const call = rolling
    ? name + ' rolls…'
    : state.phase === 'settle'
      ? name + ' is settling'
      : state.phase === 'roll'
        ? name + ' to roll'
        : state.phase === 'trade'
          ? name + ' is trading'
          : state.phase === 'discard'
            ? 'Discarding · ' + waiting
            : state.phase === 'robber'
              ? name + ' moves the ' + robber
              : roll?.short.length
                ? 'Bank short on ' +
                  roll.short.join(', ') +
                  '. ' +
                  (roll.short.every((k) => !roll.gains.some((g) => g[k]))
                    ? 'Nobody gets any.'
                    : 'Partial payout.')
                : who +
                  ' rolled ' +
                  sum +
                  ' · ' +
                  (game.mine?.seat === game.active ? 'Your turn to build' : 'Building')
  const overlay = (
    <>
      {dice && (
        <div
          className={'pn-dice' + (rolling ? ' rolling' : '')}
          aria-label={rolling ? 'Rolling dice' : 'Rolled ' + sum}
        >
          {dice.map((v, i) => (
            <svg key={i} viewBox="0 0 30 30">
              {[
                [7, 7],
                [23, 23],
                [23, 7],
                [7, 23],
                [7, 15],
                [23, 15],
                [15, 15],
              ].map(([cx, cy], n) =>
                (n === 6 ? v % 2 : n < v - (v % 2)) ? <circle key={n} cx={cx} cy={cy} r="3" /> : null,
              )}
            </svg>
          ))}
        </div>
      )}
      {bonus && (
        <div key={bonus.seq} className="pn-banner" role="status">
          {bonus.kind === 'longest' ? 'Longest Road' : 'Largest Army'} ·{' '}
          {bonus.seat === null ? 'Unclaimed' : game.seats[bonus.seat].name + ' +2 VP'}
        </div>
      )}
      {notice && (
        <div key={notice.id} className="pn-banner personal" role="status">
          {notice.text}
        </div>
      )}
    </>
  )
  return { sum, rolling, roll, robbery, bonus, call, overlay, robber }
}
// Start the delivery at the producing tile.
function Delivery({
  game,
  seat,
  roll,
}: {
  game: Game
  seat: number
  roll: Extract<Entry, { kind: 'roll' }>
}) {
  const tile = hexes.find((h) => {
    const k = game.board.terrain[h.id]
    return (
      k !== 'desert' &&
      roll.gains[seat][k] > 0 &&
      game.board.tokens[h.id] === roll.dice[0] + roll.dice[1] &&
      h.id !== game.board.robber &&
      h.vertices.some((v) => game.board.towns[v]?.seat === seat)
    )
  })
  const kind = tile && game.board.terrain[tile.id]
  if (!tile || !kind || kind === 'desert') return null
  return (
    <Flight from={'[data-hex="' + tile.id + '"]'}>
      <ResourceMark kind={kind} />
    </Flight>
  )
}

// Viewport coordinates keep transient effects out of each chip's layout.
function Flight({
  from,
  children,
  className = '',
}: {
  from: string
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const mark = ref.current
    if (!mark || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const origin = mark.closest('main')?.querySelector(from)
    const target = mark.closest('.pn-seat')?.querySelector('small svg')
    if (!origin || !target) return
    const frame = (element: Element) => {
      const r = element.getBoundingClientRect()
      return {
        transform:
          'translate(' +
          (r.x + r.width / 2 - mark.offsetWidth / 2) +
          'px,' +
          (r.y + r.height / 2 - mark.offsetHeight / 2) +
          'px)' +
          (element === target ? ' scale(0.45)' : ''),
        opacity: 1,
      }
    }
    const animation = mark.animate([frame(origin), frame(target)], { duration: 600, easing: 'ease-in' })
    return () => animation.cancel()
  }, [from])
  return (
    <span aria-hidden="true" className={'pn-delivery ' + className} ref={ref}>
      {children}
    </span>
  )
}
export function Seats({
  game,
  effects,
  details,
}: {
  game: Game
  effects: ReturnType<typeof useEffects>
  details?: (i: number) => void
}) {
  const { roll, rolling, robbery, bonus } = effects
  return (
    <div className="pn-seats">
      {game.seats.map((s, i) => {
        const mine = game.mine?.seat === i
        const style = seatStyle[i]
        const gain = roll && !rolling && game.dice ? total(roll.gains[i]) : 0
        const Tag = details ? 'button' : 'div'
        const points = mine ? game.mine!.points : s.points
        return (
          <Tag
            key={i}
            data-seat={i}
            className={'pn-seat' + (s.away ? ' away' : '') + (game.active === i ? ' now' : '')}
            style={{ '--seat': style.fill } as CSSProperties}
            aria-label={
              s.name + ', ' + points + ' VP, ' + s.hand + ' cards, ' + s.dev + ' development cards'
            }
            onClick={details ? () => details(i) : undefined}
          >
            {!details && <Character index={s.avatar} />}
            <svg className="pn-badge" viewBox="-11 -11 22 22" aria-hidden="true">
              <path d={style.badge} fill={style.fill} stroke="#2e2029" strokeWidth="1.5" />
            </svg>
            <b>
              {s.name}
              {!details && (s.bot ? ' · Bot' : s.away ? ' · Away' : '')}
            </b>
            {details && (mine || s.away) && <span className="pn-you">{s.away ? 'Away' : 'You'}</span>}
            <small>
              <CardIcon size={13} />
              {s.hand} <span>◆ {s.dev}</span>
            </small>
            <strong>
              {points}
              {!details && ' VP'}
            </strong>
            {!details && (
              <span className="pn-stats">
                {s.knights} knights · Road {s.road}
              </span>
            )}
            <span className="pn-honors">
              {game.longest === i && <Route aria-label="Longest Road" />}
              {game.army === i && <Shield aria-label="Largest Army" />}
            </span>
            {gain > 0 && roll && (
              <Delivery key={'resources' + roll.seq} game={game} seat={i} roll={roll} />
            )}
            {gain > 0 && (
              <span className="pn-gain" key={roll?.seq}>
                +{gain}
              </span>
            )}
            {robbery?.seat === i && robbery.from !== null && (
              <Flight
                key={'steal' + robbery.seq}
                className="pn-stolen"
                from={'[data-seat="' + robbery.from + '"]'}
              >
                ◆
              </Flight>
            )}
            {bonus?.seat === i && (
              <Flight key={'bonus' + bonus.seq} from=".pn-water">
                {bonus.kind === 'longest' ? <Route /> : <Shield />}
              </Flight>
            )}
          </Tag>
        )
      })}
    </div>
  )
}
export function eventText(e: Entry, g: Game, robber: string) {
  const name = e.seat === null ? '' : g.seats[e.seat].name
  switch (e.kind) {
    case 'roll':
      return name + ' rolled ' + (e.dice[0] + e.dice[1])
    case 'found':
      return name + ' founded a settlement'
    case 'discard':
      return name + ' discarded ' + e.count
    case 'robber':
      return name + (e.from === null ? ' moved the ' + robber : ' robbed ' + g.seats[e.from].name)
    case 'town':
      return name + ' built a settlement'
    case 'city':
      return name + ' built a city'
    case 'road':
      return name + ' built a road'
    case 'roads':
      return name + ' played Road Building'
    case 'dev':
      return name + ' bought a card'
    case 'trade':
      return name + ' traded with ' + g.seats[e.with].name
    case 'bank':
      return name + ' traded with the bank'
    case 'monopoly':
      return name + ' claimed all ' + e.resource
    case 'plenty':
      return name + ' played Year of Plenty'
    case 'longest':
      return name ? name + ' took Longest Road' : 'Longest Road unclaimed'
    case 'army':
      return name + ' took Largest Army'
  }
}
export function Table({ game }: { game: Game }) {
  const { state } = useRoom()
  const effects = useEffects(game)
  return (
    <main className="pn-table">
      <div className="pn-water">
        <Island board={game.board} theme={state.settings.theme} rolled={effects.sum} />
        {effects.overlay}
      </div>
      <aside>
        <Seats game={game} effects={effects} />
        <div className="pn-call">{effects.call}</div>
        <section className={'pn-events' + (game.offer ? ' trading' : '')}>
          {game.offer ? (
            <Replies game={game} />
          ) : (
            game.log
              .filter((e) => !(effects.rolling && e.kind === 'roll'))
              .slice(-3)
              .reverse()
              .map((e) => <p key={e.seq}>{eventText(e, game, effects.robber)}</p>)
          )}
        </section>
      </aside>
    </main>
  )
}

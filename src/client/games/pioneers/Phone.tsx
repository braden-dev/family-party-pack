import { useEffect, useState, type ReactNode } from 'react'
import { Hammer, ArrowLeftRight, Layers, BookOpen, ArrowRight } from 'lucide-react'
import {
  costs,
  devBlocked,
  devCards,
  foundingSpots,
  foundingRoads,
  freeRoads,
  hexes,
  left,
  spots,
  vertices,
  victims,
  type PioneersView as Game,
  type Piece,
  type DevCard,
} from '../../../shared/games/pioneers'
import type { Send } from '../../../shared/protocol'
import { useRoom } from '../../room'
import { advanceLabel } from '../../ui'
import { Building, Island, Road, type Pick } from './Island'
import { Cost, Hand, names, need, purchases, Sheets, type Sheet } from './Sheets'
import { eventText, Seats, useEffects } from './Table'

type Mode =
  | { at: 'idle' | 'pieces' | 'buy' }
  | { at: 'found'; vertex: number; edge?: number }
  | { at: 'place'; piece: Piece; spot?: number }
  | { at: 'roads'; edges: number[] }
  | { at: 'robber'; hex?: number; from?: number }
function blocked(game: Game, item: (typeof purchases)[number]) {
  const me = game.mine!
  if (item === 'dev') {
    if (!game.deck) return 'Deck empty'
  } else {
    if (!left(game.board, me.seat, item)) return 'None left'
    if (!spots(game.board, me.seat, item).length) return 'No open spot'
  }
  const missing = need(me.cards, costs[item])
  return missing ? 'Need ' + missing : undefined
}
export function Phone({ game: g }: { game: Game }) {
  const effects = useEffects(g)
  const { state, me, send: command } = useRoom()
  const { board, mine, seats, active } = g
  const phase = state.phase,
    myTurn = mine?.seat === active
  const owed = mine && g.owed[mine.seat]
  const [mode, set] = useState<Mode>({ at: 'idle' })
  const latest = g.log.at(-1)
  const showEvent =
    latest && !myTurn && latest.seat !== mine?.seat && !effects.rolling && latest.kind !== 'roll'
  const autoSheet =
    g.offer &&
    mine &&
    (myTurn || g.offer.to === null || g.offer.to === mine.seat) &&
    g.offer.replies[mine.seat]?.answer !== 'no'
      ? 'offer'
      : owed
        ? 'discard'
        : undefined
  const [sheet, open] = useState<Sheet | undefined>(autoSheet)
  // Reset local previews without remounting the board, which would replay animations.
  const context = [phase, active, g.founding ? g.log.length : 0].join('/')
  const [lastContext, remember] = useState(context)
  useEffect(() => {
    if (myTurn && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(34)
  }, [myTurn])
  if (context !== lastContext) {
    remember(context)
    set({ at: 'idle' })
    if (autoSheet || (sheet !== 'costs' && sheet !== 'cards' && typeof sheet !== 'number'))
      open(autoSheet)
  }
  const reset = () => set({ at: 'idle' })
  const send: Send = (c) => {
    command(c)
    reset()
    open(c.type === 'pioneersReply' && c.answer !== 'no' ? 'offer' : undefined)
  }
  const play = (c: DevCard) => {
    open(undefined)
    if (c === 'knight') set({ at: 'robber' })
    if (c === 'roads') set({ at: 'roads', edges: [] })
    if (c === 'plenty' || c === 'monopoly') open(c)
  }
  const costsButton = (
    <button onClick={() => open('costs')}>
      <BookOpen />
      Costs ?
    </button>
  )
  const undo = (back: () => void = reset) => <button onClick={back}>Undo</button>
  let pick: Pick | undefined, piece: Piece | undefined, ghost: ReactNode
  let call = effects.call,
    actions: ReactNode
  let showCosts = true
  if (effects.rolling) {
    actions = null
  } else if (g.offer) {
    actions = (
      <button className="pn-go" onClick={() => open('offer')}>
        View offer
      </button>
    )
  } else if (owed) {
    actions = (
      <button className="pn-go" onClick={() => open('discard')}>
        Discard {owed}
      </button>
    )
  } else if (myTurn && mine) {
    if (phase === 'settle') {
      if (mode.at !== 'found') {
        call = seats[active].points ? 'Pick your second corner' : 'Pick a corner to settle'
        pick = {
          kind: 'vertex',
          ids: foundingSpots(board),
          onPick: (vertex) => set({ at: 'found', vertex }),
        }
        actions = <span>Tap a white dot</span>
      } else {
        const { vertex, edge } = mode
        const gains = vertices[vertex].hexes.map((h) => board.terrain[h]).filter((k) => k !== 'desert')
        call =
          (edge === undefined ? 'Tap a road' : 'Ready to settle') +
          (seats[active].points ? ' · ' + (gains.join(' + ') || 'No cards') : '')
        pick = {
          kind: 'edge',
          ids: foundingRoads(board, vertex),
          chosen: edge,
          onPick: (edge) => set({ ...mode, edge }),
        }
        piece = 'road'
        ghost = <Building ghost vertex={vertex} city={false} seat={active} />
        actions = (
          <>
            {undo()}
            <button
              className="pn-go"
              disabled={edge === undefined}
              onClick={() => edge !== undefined && send({ type: 'pioneersFound', vertex, edge })}
            >
              Settle here
            </button>
          </>
        )
      }
    } else if (phase === 'robber' || mode.at === 'robber') {
      const knight = phase !== 'robber'
      const { hex, from } = mode.at === 'robber' ? mode : { hex: undefined, from: undefined }
      const rivals =
        hex === undefined
          ? []
          : victims(
              board,
              hex,
              active,
              seats.map((s) => s.hand),
            )
      const victim = rivals.length === 1 ? rivals[0] : from
      call =
        hex === undefined
          ? 'Move the ' + effects.robber + ' to a new tile'
          : rivals.length > 1
            ? 'Choose a rival'
            : victim === undefined
              ? 'No cards to steal here'
              : 'Take one random card'
      pick = {
        kind: 'hex',
        ids: hexes.map((h) => h.id).filter((i) => i !== board.robber),
        chosen: hex,
        onPick: (hex) => set({ at: 'robber', hex }),
      }
      actions = (
        <>
          {(knight || hex !== undefined) && undo()}
          {hex !== undefined && (
            <button
              className="pn-go"
              disabled={rivals.length > 1 && victim === undefined}
              onClick={() => send({ type: knight ? 'pioneersKnight' : 'pioneersRobber', hex, from })}
            >
              {victim === undefined ? 'Move here' : 'Rob ' + seats[victim].name}
            </button>
          )}
        </>
      )
    } else if (mode.at === 'roads') {
      const { edges } = mode
      const { more, ok } = freeRoads(board, active, edges)
      call = ok
        ? 'Confirm your free roads'
        : edges.length
          ? 'Place the second road'
          : 'Place a free road'
      if (more.length)
        pick = { kind: 'edge', ids: more, onPick: (id) => set({ at: 'roads', edges: [...edges, id] }) }
      ghost = edges.map((e) => <Road ghost key={e} edge={e} seat={active} />)
      actions = (
        <>
          {undo(() => (edges.length ? set({ at: 'roads', edges: edges.slice(0, -1) }) : reset()))}
          <button
            className="pn-go"
            disabled={!ok}
            onClick={() => send({ type: 'pioneersRoads', edges })}
          >
            Build here
          </button>
        </>
      )
    } else if (phase === 'roll') {
      call = 'Your turn · First to ' + g.options.target + ' VP'
      actions = (
        <>
          <button className="pn-go" onClick={() => send({ type: 'pioneersRoll' })}>
            Roll the dice
          </button>
          {devCards.some((c) => !devBlocked(g, c)) && (
            <button onClick={() => open('cards')}>Play a card first</button>
          )}
        </>
      )
    } else if (phase === 'build') {
      if (mode.at === 'place') {
        const { piece: kind, spot } = mode
        piece = kind
        call = 'Place your ' + names[kind].toLowerCase()
        pick = {
          kind: kind === 'road' ? 'edge' : 'vertex',
          ids: spots(board, active, kind),
          chosen: spot,
          onPick: (spot) => set({ ...mode, spot }),
        }
        actions = (
          <>
            {undo(() =>
              spot === undefined ? set({ at: 'pieces' }) : set({ at: 'place', piece: kind }),
            )}
            <button
              className="pn-go"
              disabled={spot === undefined}
              onClick={() =>
                spot !== undefined && send({ type: 'pioneersBuild', piece: kind, at: spot })
              }
            >
              Build here
            </button>
          </>
        )
      } else if (mode.at === 'buy') {
        call = 'Development card · ' + g.deck + ' left'
        actions = (
          <>
            {undo()}
            <button className="pn-go" onClick={() => send({ type: 'pioneersDev' })}>
              Buy card
              <Cost price={costs.dev} />
            </button>
          </>
        )
      } else if (mode.at === 'pieces') {
        call = 'Choose what to build'
        actions = (
          <>
            <button onClick={reset}>Back</button>
            {purchases.map((k) => {
              const reason = blocked(g, k)
              return (
                <button
                  key={k}
                  disabled={!!reason}
                  onClick={() => set(k === 'dev' ? { at: 'buy' } : { at: 'place', piece: k })}
                >
                  {names[k]}
                  <Cost price={costs[k]} />
                  {reason && <small>{reason}</small>}
                </button>
              )
            })}
          </>
        )
        showCosts = false
      } else {
        showCosts = false
        const canBuild = purchases.some((k) => !blocked(g, k))
        actions = (
          <>
            <button className={canBuild ? 'pn-go' : ''} onClick={() => set({ at: 'pieces' })}>
              <Hammer />
              Build
            </button>
            <button onClick={() => open('trade')}>
              <ArrowLeftRight />
              Trade
            </button>
            <button onClick={() => open('cards')}>
              <Layers />
              Cards
            </button>
            {costsButton}
            <button className={canBuild ? '' : 'pn-go'} onClick={() => send({ type: 'pioneersEnd' })}>
              <ArrowRight />
              End turn
            </button>
          </>
        )
      }
    }
  }
  const rivals =
    mode.at === 'robber' && mode.hex !== undefined
      ? victims(
          board,
          mode.hex,
          active,
          seats.map((s) => s.hand),
        )
      : []
  return (
    <main className="pn-phone">
      <Seats game={g} effects={effects} details={open} />
      <div className="pn-call">
        <span aria-live="polite">
          {call}
          {showEvent && <small>{eventText(latest, g, effects.robber)}</small>}
        </span>
        {mine && !myTurn && state.host === me?.id && (
          <button title={advanceLabel(state)} onClick={() => send({ type: 'next' })}>
            {advanceLabel(state)}
          </button>
        )}
      </div>
      <div className="pn-water">
        <Island
          board={board}
          theme={state.settings.theme}
          rolled={effects.sum}
          pick={pick}
          seat={active}
          piece={piece}
        >
          {ghost}
        </Island>
        {effects.overlay}
        {mode.at === 'robber' && rivals.length > 1 && (
          <div className="pn-row pn-victims">
            {rivals.map((i) => (
              <button key={i} aria-pressed={i === mode.from} onClick={() => set({ ...mode, from: i })}>
                {seats[i].name} · {seats[i].hand}
              </button>
            ))}
          </div>
        )}
        {mode.at === 'pieces' && <div className="pn-help">{costsButton}</div>}
      </div>
      {mine ? (
        <Hand game={g} onCards={() => open('cards')} />
      ) : (
        <b className="pn-watch">Cheer squad · First to {g.options.target} VP</b>
      )}
      <div className={'pn-actions' + (mode.at === 'pieces' ? ' buying' : '')}>
        {actions}
        {showCosts && costsButton}
      </div>
      {sheet !== undefined && (sheet !== 'discard' || !effects.rolling) && (
        <Sheets key={sheet} sheet={sheet} open={open} play={play} send={send} game={g} />
      )}
    </main>
  )
}

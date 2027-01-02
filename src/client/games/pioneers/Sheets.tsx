import { useState, type CSSProperties, type ReactNode } from 'react'
import {
  bankSize,
  costs,
  devBlocked,
  devCards,
  fairShape,
  left,
  noCards,
  ports,
  rates,
  resources,
  total,
  type Cards,
  type DevCard,
  type PioneersView,
  type Resource,
} from '../../../shared/games/pioneers'
import type { Send } from '../../../shared/protocol'
import { Dialog } from '../../ui'
import { Layers } from 'lucide-react'
import { useRoom } from '../../room'
import { land, ResourceMark } from './Island'

type Game = PioneersView
type Actions = { game: Game; send: Send }
export const purchases = ['road', 'town', 'city', 'dev'] as const
export const names = { road: 'Road', town: 'Settlement', city: 'City', dev: 'Card' }
export const describe = (cards: Partial<Cards>) =>
  resources
    .filter((k) => cards[k])
    .map((k) => cards[k] + ' ' + k)
    .join(', ')
export function need(hand: Cards, price: Partial<Cards>) {
  return (
    resources
      .filter((k) => hand[k] < (price[k] ?? 0))
      .map((k) => price[k]! - hand[k] + ' ' + k)
      .join(', ') || undefined
  )
}
export function Hand({
  game,
  onCards,
  piles = [],
}: {
  game: Game
  onCards?: () => void
  piles?: Cards[]
}) {
  const { mine, offer } = game
  if (!mine) return null
  const Dev = onCards ? 'button' : 'span'
  return (
    <div className="pn-hand" role="group" aria-label="Your hand">
      {resources.map((k) => {
        const involved = offer?.give[k] || offer?.want[k] || piles.some((p) => p[k])
        return (
          <span
            key={k}
            className={'pn-card' + (involved ? ' involved' : mine.cards[k] ? '' : ' none')}
            style={{ '--land': land[k].fill } as CSSProperties}
          >
            <ResourceMark kind={k} />
            {mine.cards[k]}
            <small>{k}</small>
          </span>
        )
      })}
      <Dev
        className="pn-card"
        onClick={onCards}
        aria-label={onCards ? 'View development cards' : undefined}
      >
        <Layers size={17} />
        {game.seats[mine.seat].dev}
        <small>dev</small>
      </Dev>
    </div>
  )
}
export function Cost({ price }: { price: Partial<Cards> }) {
  return (
    <span className="pn-price" aria-label={describe(price)}>
      {resources.map((k) =>
        price[k] ? (
          <span key={k}>
            {price[k]! > 1 && price[k]}
            <ResourceMark kind={k} size={16} />
          </span>
        ) : null,
      )}
    </span>
  )
}
function Rates({ game }: { game: Game }) {
  const rate = rates(game.board, game.mine?.seat ?? -1)
  return (
    <div className="pn-res">
      {resources.map((k) => (
        <span key={k}>
          <ResourceMark kind={k} />
          {k}
          <b>{rate[k]}:1</b>
        </span>
      ))}
    </div>
  )
}
export function Rules({ game }: { game: Game }) {
  return (
    <div className="pn-rules">
      <h3>Build costs & points</h3>
      {purchases.map((key, i) => (
        <div key={key}>
          <b>
            {key === 'dev' ? 'Development card' : names[key]} · {['0 VP', '1 VP', '2 VP', 'varies'][i]}
          </b>
          <Cost price={costs[key]} />
          <p>{describe(costs[key])}</p>
        </div>
      ))}
      <h3>Start your island</h3>
      <p>
        Place a settlement and road twice, in reverse order the second time. Take one card per
        neighboring land tile on your second placement.
      </p>
      <h3>Every turn</h3>
      <p>
        Roll two dice. Everyone collects from matching tiles. More dots mean better odds. Each adjacent
        settlement earns one card, each city two. Trade and build in any order, then end your turn.
      </p>
      <p>
        Connect new roads to your network. Leave at least one empty corner between settlements. Upgrade
        your own settlement to a city. Play one development card per turn, even before rolling, starting
        the turn after you buy it.
      </p>
      <h3>Seven & the robber</h3>
      <p>
        Hands of eight or more lose half, rounded down. Move the robber to another tile and steal one
        random card from a rival there. That tile stops producing.
      </p>
      <h3>Ports</h3>
      <p>
        Build on a dock to improve the bank’s 4:1 rate to 3:1 for any resource or 2:1 for the one shown.
      </p>
      <h3>Two bonus points each</h3>
      <p>
        Longest Road needs five connected roads. Rival buildings interrupt them. Largest Army needs three
        played knights. Beat the holder to take a bonus.
      </p>
      <h3>How to win</h3>
      <p>Reach {game.options.target} victory points on your own turn, including secret victory cards.</p>
      <h3>{game.mine ? 'Your' : 'Base'} bank rates</h3>
      <Rates game={game} />
    </div>
  )
}

function Details({ game, seat }: { game: Game; seat: number }) {
  const s = game.seats[seat]
  const docks = ports.filter((p) => [p.a, p.b].some((v) => game.board.towns[v]?.seat === seat))
  return (
    <>
      <h3>
        {game.mine?.seat === seat ? game.mine.points : s.points} VP · {s.hand} cards · {s.dev}{' '}
        development
      </h3>
      <p>
        {s.knights} knights · Road length {s.road}
      </p>
      <p>
        {game.longest === seat && 'Longest Road ★ '}
        {game.army === seat && 'Largest Army ★'}
      </p>
      <h3>Pieces left</h3>
      <p>
        {left(game.board, seat, 'road')} roads · {left(game.board, seat, 'town')} settlements ·{' '}
        {left(game.board, seat, 'city')} cities
      </p>
      <h3>Ports</h3>
      <p>
        {docks
          .map((p) => (game.board.ports[p.id] === 'any' ? '3:1 any' : '2:1 ' + game.board.ports[p.id]))
          .join(' · ') || 'None yet'}
      </p>
    </>
  )
}

function Steps({
  label,
  cards,
  set,
  hand,
  other,
  full,
}: {
  label: string
  cards: Cards
  set: (c: Cards) => void
  hand?: Cards
  other?: Cards
  full?: boolean
}) {
  return (
    <section className="pn-steps" aria-label={label}>
      <h3>{label}</h3>
      {resources.map((k) => {
        const change = (d: number) => set({ ...cards, [k]: cards[k] + d })
        return (
          <div key={k}>
            {!other && (
              <span>
                <ResourceMark kind={k} size={21} /> {k}
              </span>
            )}
            <button aria-label={label + ' remove ' + k} disabled={!cards[k]} onClick={() => change(-1)}>
              −
            </button>
            <b>
              {cards[k]}
              {!other && hand && ' / ' + hand[k]}
            </b>
            <button
              aria-label={label + ' add ' + k}
              disabled={full || !!other?.[k] || cards[k] >= (hand?.[k] ?? bankSize)}
              onClick={() => change(1)}
            >
              +
            </button>
          </div>
        )
      })}
    </section>
  )
}
function Discard({ game, send }: Actions) {
  const [cards, set] = useState(noCards)
  const count = game.owed[game.mine!.seat]
  return (
    <>
      <Steps
        label="Discard"
        hand={game.mine!.cards}
        cards={cards}
        set={set}
        full={total(cards) >= count}
      />
      <p>
        {total(cards)} of {count} chosen
      </p>
      <button
        className="gold-btn"
        disabled={total(cards) !== count}
        onClick={() => send({ type: 'pioneersDiscard', cards })}
      >
        Discard
      </button>
    </>
  )
}
function Bank({ game, send }: Actions) {
  const [give, setGive] = useState<Resource>(),
    [want, setWant] = useState<Resource>()
  const me = game.mine!,
    rate = rates(game.board, me.seat)
  return (
    <>
      <h3>You give</h3>
      <div className="pn-res">
        {resources.map((k) => (
          <button
            key={k}
            aria-pressed={give === k}
            disabled={me.cards[k] < rate[k]}
            onClick={() => {
              setGive(k)
              if (want === k) setWant(undefined)
            }}
          >
            <ResourceMark kind={k} />
            {k}
            <b>{rate[k]}:1</b>
            <small>Have {me.cards[k]}</small>
          </button>
        ))}
      </div>
      <h3>You get</h3>
      <div className="pn-res">
        {resources.map((k) => (
          <button
            key={k}
            aria-pressed={want === k}
            disabled={give === k || !game.stock[k]}
            onClick={() => setWant(k)}
          >
            <ResourceMark kind={k} />
            {k}
            <small>{game.stock[k] === 5 ? '5+' : game.stock[k]} left</small>
          </button>
        ))}
      </div>
      <button
        className="gold-btn"
        disabled={!give || !want}
        onClick={() => give && want && send({ type: 'pioneersBank', give, want })}
      >
        {give && want ? 'Swap ' + rate[give] + ' ' + give + ' for 1 ' + want : 'Pick two resources'}
      </button>
    </>
  )
}
function Proposal({ game, send }: Actions) {
  const [give, setGive] = useState(noCards),
    [want, setWant] = useState(noCards),
    [to, setTo] = useState<number>()
  const counter = !!game.offer
  return (
    <>
      {counter && <OfferText game={game} />}
      <Hand game={game} piles={[give, want]} />
      <div className="pn-piles">
        <Steps label="You give" hand={game.mine!.cards} cards={give} set={setGive} other={want} />
        <div className="pn-kinds">
          {resources.map((k) => (
            <span key={k}>
              <ResourceMark kind={k} size={20} />
              {k}
            </span>
          ))}
        </div>
        <Steps label="You get" cards={want} set={setWant} other={give} />
      </div>
      {!counter && (
        <div className="pn-row pn-to">
          <button aria-pressed={to === undefined} onClick={() => setTo(undefined)}>
            Everyone
          </button>
          {game.seats.map(
            (s, i) =>
              i !== game.active && (
                <button key={i} aria-pressed={to === i} onClick={() => setTo(i)}>
                  {s.name}
                </button>
              ),
          )}
        </div>
      )}
      <button
        className="gold-btn pn-submit"
        disabled={!fairShape(give, want)}
        onClick={() =>
          send(
            counter
              ? { type: 'pioneersReply', answer: 'counter', give: want, want: give }
              : { type: 'pioneersOffer', give, want, to },
          )
        }
      >
        {counter ? 'Send counter' : 'Send offer'}
      </button>
    </>
  )
}
function Trade({ game, send }: Actions) {
  const [bank, set] = useState(true)
  return (
    <>
      <div className="pn-row">
        <button aria-pressed={bank} onClick={() => set(true)}>
          Bank
        </button>
        <button aria-pressed={!bank} onClick={() => set(false)}>
          Players
        </button>
      </div>
      {bank ? <Bank game={game} send={send} /> : <Proposal game={game} send={send} />}
    </>
  )
}
function OfferText({ game }: { game: Game }) {
  const offer = game.offer!
  return (
    <p className="pn-offer">
      <b>{game.seats[game.active].name}</b> gives <strong>{describe(offer.give)}</strong>, wants{' '}
      <strong>{describe(offer.want)}</strong>
      {offer.to !== null && ' from ' + game.seats[offer.to].name}
    </p>
  )
}
export function Replies({ game, send }: { game: Game; send?: Send }) {
  const { seats, active } = game,
    offer = game.offer!
  const asked = seats
    .map((_, i) => i)
    .filter((i) => i !== active && (offer.to === null || offer.to === i))
  return (
    <>
      <OfferText game={game} />
      <Hand game={game} />
      {asked.map((i) => {
        const reply = offer.replies[i],
          name = seats[i].name
        const counter = reply?.answer === 'counter' ? reply : undefined
        const missing = counter && game.mine && need(game.mine.cards, counter.give)
        return (
          <div key={i} className="pn-reply">
            <p>
              <b>{name}</b>{' '}
              {!reply
                ? 'Thinking…'
                : reply.answer === 'no'
                  ? 'No thanks'
                  : counter
                    ? 'offers ' + describe(counter.want) + ' for ' + describe(counter.give)
                    : 'Accepted'}
            </p>
            {send && reply && reply.answer !== 'no' && (
              <button
                className="gold-btn"
                disabled={!!missing}
                onClick={() => send({ type: 'pioneersDeal', seat: i })}
              >
                {missing ? 'You need ' + missing : counter ? 'Take this deal' : 'Trade with ' + name}
              </button>
            )}
          </div>
        )
      })}
      {asked.every((i) => offer.replies[i]?.answer === 'no') && <b>No takers</b>}
      {send && (
        <button className="soft-btn" onClick={() => send({ type: 'pioneersCancel' })}>
          Close offer
        </button>
      )}
    </>
  )
}
function Incoming({ game, send, counter }: Actions & { counter: () => void }) {
  const offer = game.offer!,
    me = game.mine
  const addressed = me && (offer.to === null || offer.to === me.seat)
  const missing = me && need(me.cards, offer.want)
  const reply = me && offer.replies[me.seat]
  return (
    <>
      <OfferText game={game} />
      <Hand game={game} />
      {addressed && (
        <>
          {reply && (
            <p>
              {reply.answer === 'counter'
                ? 'You offered ' + describe(reply.want) + ' for ' + describe(reply.give)
                : reply.answer === 'yes'
                  ? 'You accepted'
                  : 'You declined'}{' '}
              · You can still change your answer
            </p>
          )}
          {missing && <p>You need {missing}</p>}
          <div className="pn-row pn-response">
            <button disabled={!!missing} onClick={() => send({ type: 'pioneersReply', answer: 'yes' })}>
              Accept
            </button>
            <button onClick={counter}>Counter</button>
            <button onClick={() => send({ type: 'pioneersReply', answer: 'no' })}>No thanks</button>
          </div>
        </>
      )}
    </>
  )
}
export const devInfo: Record<DevCard, [string, string]> = {
  knight: ['Knight', 'Move the robber and steal without discards.'],
  roads: ['Road Building', 'Place two free roads if space allows.'],
  plenty: ['Year of Plenty', 'Take up to two resources from the bank.'],
  monopoly: ['Monopoly', 'Take all of one resource from every rival.'],
  victory: ['Victory point', 'Adds a secret point to your score.'],
}
function CardsList({ game, play }: { game: Game; play: (c: DevCard) => void }) {
  const me = game.mine!
  const { state } = useRoom()
  return (
    <>
      <p>{game.deck} cards left in the deck</p>
      {!game.seats[me.seat].dev && <p>Buy a card from the Build menu.</p>}
      {devCards.map((c) => {
        const reason =
          devBlocked(game, c) ??
          (state.phase !== 'roll' && state.phase !== 'build'
            ? 'Play before rolling or while building'
            : undefined)
        return (
          me.dev[c] > 0 && (
            <section key={c}>
              <h3>
                {devInfo[c][0]} × {me.dev[c]}
              </h3>
              <p>{devInfo[c][1]}</p>
              {reason ? (
                <small>{reason}</small>
              ) : (
                <button className="gold-btn" onClick={() => play(c)}>
                  Play {devInfo[c][0]}
                </button>
              )}
            </section>
          )
        )
      })}
    </>
  )
}
function Take({ game, send, plenty }: Actions & { plenty: boolean }) {
  const [take, set] = useState<Resource[]>([])
  const count = plenty ? Math.min(2, total(game.stock)) : 1
  return (
    <>
      <p>{plenty ? 'Choose ' + count + ' from the bank' : 'Take every rival’s cards of one kind'}</p>
      <div className="pn-res">
        {resources.map((k) => {
          const chosen = take.filter((v) => v === k).length
          return (
            <button
              key={k}
              aria-pressed={chosen > 0}
              disabled={plenty && (take.length === count || chosen >= game.stock[k])}
              onClick={() => set(plenty ? [...take, k] : [k])}
            >
              <ResourceMark kind={k} />
              {k}
              {plenty && <b>× {chosen}</b>}
            </button>
          )
        })}
      </div>
      <div className="pn-row">
        <button disabled={!take.length} onClick={() => set(take.slice(0, -1))}>
          Undo
        </button>
        <button
          disabled={take.length !== count}
          onClick={() =>
            send(
              plenty
                ? { type: 'pioneersPlenty', take }
                : { type: 'pioneersMonopoly', resource: take[0] },
            )
          }
        >
          Play card
        </button>
      </div>
    </>
  )
}
const titles = {
  trade: 'Trade',
  counter: 'Counter offer',
  offer: 'Live offer',
  discard: 'Choose half',
  costs: 'Costs & quick rules',
  cards: 'Development cards',
  plenty: 'Year of Plenty',
  monopoly: 'Monopoly',
}
export type Sheet = keyof typeof titles | number
export function Sheets({
  sheet,
  game,
  send,
  open,
  play,
}: Actions & { sheet: Sheet; open: (s?: Sheet) => void; play: (c: DevCard) => void }) {
  let content: ReactNode
  switch (sheet) {
    case 'costs':
      content = <Rules game={game} />
      break
    case 'trade':
      content = <Trade game={game} send={send} />
      break
    case 'offer':
      content =
        game.active === game.mine?.seat ? (
          <Replies game={game} send={send} />
        ) : (
          <Incoming game={game} send={send} counter={() => open('counter')} />
        )
      break
    case 'counter':
      content = <Proposal game={game} send={send} />
      break
    case 'discard':
      content = <Discard game={game} send={send} />
      break
    case 'cards':
      content = <CardsList game={game} play={play} />
      break
    case 'monopoly':
    case 'plenty':
      content = <Take game={game} send={send} plenty={sheet === 'plenty'} />
      break
    default:
      content = <Details game={game} seat={sheet} />
  }
  return (
    <Dialog
      title={typeof sheet === 'number' ? game.seats[sheet].name : titles[sheet]}
      onClose={() => open()}
    >
      <div className="pn-sheet">{content}</div>
    </Dialog>
  )
}

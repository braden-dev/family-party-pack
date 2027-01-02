import { getTheme } from '../shared/themes'
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import QRCode from 'qrcode'
import { Check, Clock3, Copy, Crown, LayoutGrid, Play, RotateCcw, SkipForward, X } from 'lucide-react'
import { cheers, complexity, games, keys } from '../shared/catalog'
import { propKey } from '../shared/props'
import { songPool, songs } from '../shared/games/choir'
import { KartOptions } from './games/kart/Setup'
import type { Player, Snapshot } from '../shared/protocol'
import { synth } from './audio/synth'
import { Character, GameArt } from './art/Characters'
import { useBurst, useClock, useRoom } from './room'

export function Prop({ symbol, className = '' }: { symbol: string; className?: string }) {
  return (
    <img
      className={`prop ${className}`}
      alt=""
      draggable={false}
      src={`/props/${propKey(symbol)}.svg`}
    />
  )
}
export function playerById(s: Snapshot, id?: string) {
  return s.players.find((p) => p.id === id)
}
export const playing = (s: Snapshot) => s.players.filter((p) => p.connected && !p.isSpectator)
export function PlayerTag({ id, points = false }: { id: string; points?: boolean }) {
  const { state } = useRoom()
  const p = playerById(state, id)
  return (
    <span className={`player-tag ${p && !p.connected ? 'absent' : ''}`}>
      <Character index={p?.avatar ?? 4} />
      <span>{p?.name ?? 'Workshop Elf'}</span>
      {points && <strong>{p?.score ?? 0}</strong>}
    </span>
  )
}
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string
  onClose?: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="party-dialog"
      aria-labelledby={label}
      onCancel={(e) => {
        e.preventDefault()
        onClose?.()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
    >
      <section>
        <div className="dialog-title">
          <h2 id={label}>{title}</h2>
          {onClose && (
            <button className="soft-btn" onClick={onClose} aria-label="Close">
              <X />
            </button>
          )}
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function Timer({ compact = false }: { compact?: boolean }) {
  const { state } = useRoom(),
    time = useClock(100)
  const { phaseEndsAt: end, phaseStartedAt: start } = state
  if (!end) {
    const g = state.game
    if (!g || state.phase === 'awards') return null
    const count = 'ready' in g && 'needed' in g && g.needed > 0 && state.phase !== 'steal'
    return (
      <span className="pace-pill" role="status">
        {count
          ? g.ready + ' / ' + g.needed + (state.phase === 'deal' ? ' ready' : ' locked in')
          : 'No rush'}
      </span>
    )
  }
  if (
    state.settings.pace === 'chill' &&
    !['song', 'tabooTurn', 'racing', 'countdown'].includes(state.phase)
  )
    return null
  const left = Math.max(0, end - time)
  return (
    <div className={`timer ${left < 5100 ? 'last' : ''} ${compact ? 'compact' : ''}`}>
      {!compact && (
        <div className="timer-track">
          <span style={{ width: Math.min(1, left / (end - start)) * 100 + '%' }} />
        </div>
      )}
      <span className="clock">
        <Clock3 size={18} />
        {Math.ceil(left / 1000)}s
      </span>
    </div>
  )
}
export function StatusCount({
  ready,
  needed,
  verb = 'ready',
}: {
  ready: number
  needed: number
  verb?: string
}) {
  return (
    <div className="count">
      <b>
        {ready} / {needed}
      </b>{' '}
      {verb}
    </div>
  )
}
export function Wait({
  title = 'You’re in!',
  children,
  symbol,
}: {
  title?: string
  children?: ReactNode
  symbol?: string
}) {
  const theme = getTheme(useRoom().state.settings.theme)
  return (
    <div className="wait rise">
      <Prop symbol={symbol ?? theme.icon} />
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </div>
  )
}
export function Invite({ small = false }: { small?: boolean }) {
  const {
    state: { code },
  } = useRoom()
  const link = location.origin + '/?room=' + code
  const canvas = useRef<HTMLCanvasElement>(null)
  const [show, setShow] = useState(false)
  const [copied, setCopied] = useState<'yes' | 'manual'>()
  useEffect(() => {
    if (canvas.current)
      void QRCode.toCanvas(canvas.current, link, {
        margin: 2,
        width: 432,
        errorCorrectionLevel: 'M',
        color: { dark: '#102f28', light: '#fffef9' },
      })
  }, [link])
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied('yes')
      setTimeout(() => setCopied(undefined), 2300)
    } catch {
      setCopied('manual')
    }
  }
  const qr = <canvas ref={canvas} aria-label={`Scan to join room ${code}`} className="qr" />
  if (small)
    return (
      <>
        <button className="invite-mini" onClick={() => setShow(true)} title="Enlarge QR code">
          <span>
            <small>JOIN IN</small>
            {code}
          </span>
          {qr}
        </button>
        {show && (
          <Dialog title="Join the party" onClose={() => setShow(false)}>
            <Invite />
          </Dialog>
        )}
      </>
    )
  return (
    <div className="invite-card">
      <span className="invite-label">Room code</span>
      <b className="room-code">{code}</b>
      <button className="qr-button" aria-label="Enlarge QR code" onClick={() => setShow(true)}>
        {qr}
      </button>
      <p className="scan-text">Scan to join</p>
      <span className="invite-host">{location.host}</span>
      <button className="copy-link" onClick={copy}>
        {copied === 'yes' ? (
          <>
            <Check /> Link copied!
          </>
        ) : (
          <>
            <Copy /> Copy invite link
          </>
        )}
      </button>
      {copied === 'manual' && (
        <input readOnly aria-label="Invite link" value={link} onFocus={(e) => e.target.select()} />
      )}
      {show && (
        <Dialog title={`Room ${code}`} onClose={() => setShow(false)}>
          <BigQR link={link} />
        </Dialog>
      )}
    </div>
  )
}
function BigQR({ link }: { link: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    void QRCode.toCanvas(canvas.current!, link, { margin: 3, width: 720 })
  }, [link])
  return <canvas className="large-qr" ref={canvas} />
}
export function Shelf({ remote = false }: { remote?: boolean }) {
  const { state, send } = useRoom()
  const theme = getTheme(state.settings.theme)
  const min = games[state.selected].min
  const enough = playing(state).length >= min
  return (
    <div className={`shelf ${remote ? 'remote-shelf' : ''}`}>
      {!remote && (
        <div className="shelf-heading">
          <h1>{theme.packSubtitle}</h1>
          <span>{playing(state).length} ready to play</span>
        </div>
      )}
      <div className="game-rows">
        {keys.map((id, index) => {
          const game = { ...games[id], ...theme.games[id] }
          return (
            <button
              type="button"
              className={`game-row row-${id}`}
              key={id}
              disabled={state.displayOnly}
              onClick={() => send({ type: 'select', game: id })}
              aria-pressed={state.selected === id}
            >
              <div className="game-badge">
                <GameArt game={id} />
              </div>
              <div className="game-copy">
                <h3>{game.title}</h3>
                {!remote && <p>{game.hook}</p>}
              </div>
              {!remote && (
                <>
                  <div className="game-info">
                    <span className="stars" aria-label={`Complexity ${game.stars} of 4`}>
                      {complexity(id)}
                    </span>
                    <span className="age-time">
                      <b>{game.age}+</b> <span>~{game.minutes} min</span>
                    </span>
                  </div>
                  <span className="card-select">
                    {state.selected === id ? <Check strokeWidth={3.5} /> : index + 1}
                  </span>
                </>
              )}
            </button>
          )
        })}
      </div>
      <div className="shelf-foot">
        {state.selected === 'grinch' ? (
          <div className="mode-choice">
            <button
              disabled={state.displayOnly}
              aria-pressed={!state.spoken}
              onClick={() => send({ type: 'spoken', on: false })}
            >
              Typed clues
            </button>
            <button
              disabled={state.displayOnly}
              aria-pressed={state.spoken}
              onClick={() => send({ type: 'spoken', on: true })}
            >
              Spoken couch
            </button>
            <small>3+ best · 2 for practice</small>
          </div>
        ) : (
          <span className="selected-summary">
            {enough
              ? remote
                ? `${playing(state).length} ready to play`
                : theme.games[state.selected].hook
              : `Needs ${min} player${min === 1 ? '' : 's'}`}
          </span>
        )}
        <button
          className="gold-btn start"
          disabled={!enough || state.displayOnly}
          onClick={() => send({ type: 'start' })}
        >
          <Play fill="currentColor" />{' '}
          {state.displayOnly
            ? 'Host starts on phone'
            : enough
              ? 'Start game'
              : `Waiting for ${min}${min === 1 ? ' player' : ' players'}`}
        </button>
      </div>
    </div>
  )
}
export function advanceLabel(state: Snapshot) {
  const { game, phase } = state
  if (phase === 'debate') return 'Lock Votes'
  if (phase === 'tabooReady') return 'Start turn'
  if (phase === 'setup')
    return game?.id === 'choir' ? 'Start song' : game?.id === 'pioneers' ? 'Start game' : 'Start race'
  if (game?.id === 'pioneers') {
    const seat = game.seats[game.active]
    if (seat?.bot && phase !== 'discard') return 'Hurry ' + seat.name
    if (phase === 'build') return 'End turn'
    if (phase === 'trade') return 'Close offer'
    return (
      { settle: 'Place for them', roll: 'Roll for them', discard: 'Discard for them' }[
        phase as string
      ] ?? 'Move robber'
    )
  }
  if (phase === 'standings') return 'Next Race'
  if (phase === 'clue' && state.spoken) return 'Next speaker'
  if (['truth', 'rating', 'verdict', 'wrap', 'feudBoard', 'tabooRecap', 'answer'].includes(phase))
    return state.round === state.rounds ? 'Awards' : 'Next round'
  return ['deal', 'reveal', 'solved'].includes(phase) ? 'Next' : 'Skip'
}
export function HostControls({ remote = false, onAction }: { remote?: boolean; onAction?: () => void }) {
  const { state, send } = useRoom()
  const [confirm, setConfirm] = useState(false)
  const { phase, game } = state
  if (phase === 'lobby') return null
  const atEnd = phase === 'awards'
  const back = () => {
    send({ type: 'lobby' })
    setConfirm(false)
    onAction?.()
  }
  const label = advanceLabel(state)
  return (
    <div className="host-actions">
      {game?.id === 'kart' && phase === 'setup' && remote && <KartOptions game={game} compact />}
      {game?.id === 'choir' && phase === 'setup' && (
        <select
          aria-label="Choose song"
          value={game.song}
          onChange={(e) => send({ type: 'song', index: Number(e.target.value) })}
        >
          {Array.from(
            new Set([...songPool(state.settings.theme, state.settings.content), game.song]),
          ).map((i) => (
            <option key={i} value={i}>
              {songs[i].title}
            </option>
          ))}
        </select>
      )}
      {atEnd ? (
        <button
          className="gold-btn"
          disabled={playing(state).length < games[state.selected].min}
          onClick={() => {
            send({ type: 'start' })
            onAction?.()
          }}
        >
          <RotateCcw /> Play again
        </button>
      ) : phase === 'intro' ? null : (
        <button
          className="soft-btn"
          onClick={() => {
            send({ type: 'next' })
            onAction?.()
          }}
        >
          <SkipForward size={19} />
          {label}
        </button>
      )}
      <button
        className={atEnd ? 'white-btn' : 'soft-btn'}
        onClick={() => (atEnd ? back() : setConfirm(true))}
      >
        <LayoutGrid size={19} />
        {atEnd ? 'Back to game shelf' : 'Shelf'}
      </button>
      {confirm && (
        <Dialog title="End this game?" onClose={() => setConfirm(false)}>
          <p>Everyone stays in the room. The current game will end.</p>
          <div className="confirm-actions">
            <button className="gold-btn" onClick={() => setConfirm(false)}>
              Keep playing
            </button>
            <button className="white-btn" onClick={back}>
              Back to shelf
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
export function ScoreStrip({ limit = 8 }: { limit?: number }) {
  const { state } = useRoom()
  const sorted = state.players.filter((p) => !p.isSpectator).sort((a, b) => b.score - a.score)
  return (
    <div className="score-strip">
      {sorted.slice(0, limit).map((p) => (
        <PlayerTag key={p.id} id={p.id} points />
      ))}
      {sorted.length > limit && <span>+{sorted.length - limit}</span>}
    </div>
  )
}
export function Crew({ players }: { players: Player[] }) {
  const { state, send } = useRoom()
  const [chosenId, choose] = useState<string>()
  const [removing, setRemoving] = useState(false)
  const chosen = players.find((p) => p.id === chosenId)
  const leading = Math.max(0, ...players.map((p) => p.stars))
  return (
    <div className="crew">
      <div className="crew-label">
        <h3>Party crew</h3>
        {leading > 0 && <span className="night-key">★ Party stars</span>}
        <span>{playing(state).length} playing</span>
      </div>
      <div className="crew-list">
        {players.length === 0 && <span className="empty">Your pals will pop up here!</span>}
        {players.map((p, i) => (
          <button
            key={p.id}
            className={p.connected ? '' : 'absent'}
            disabled={!!state.me || state.displayOnly}
            title={
              state.me || state.displayOnly
                ? p.name
                : p.name + ' · ' + p.stars + ' party stars · Manage player'
            }
            style={{ '--phase': -i * 0.49 + 's' } as CSSProperties}
            onClick={() => {
              setRemoving(false)
              choose(p.id)
            }}
          >
            <Character index={p.avatar} />
            <strong
              className={`night-stars ${leading && p.stars === leading ? 'night-leader' : ''}`}
              aria-label={`${p.stars} party stars`}
            >
              ★ {p.stars}
            </strong>
            <span>
              {state.host === p.id && <Crown size={16} fill="currentColor" />}
              <b>{p.name}</b>
            </span>
            {p.isSpectator && <small>Cheering</small>}
          </button>
        ))}
      </div>
      {chosen && (
        <Dialog title={removing ? 'Remove player?' : chosen.name} onClose={() => choose(undefined)}>
          {removing ? (
            <>
              <p>
                Remove {chosen.name} and their {chosen.stars} party stars from this room?
              </p>
              <div className="confirm-actions">
                <button className="gold-btn" onClick={() => setRemoving(false)}>
                  Keep player
                </button>
                <button
                  className="white-btn"
                  onClick={() => {
                    send({ type: 'remove', id: chosen.id })
                    choose(undefined)
                  }}
                >
                  Remove player
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="gold">
                {chosen.stars === leading && leading > 0 ? 'Night Champion · ' : ''}★ {chosen.stars}{' '}
                party stars
              </p>
              <p>
                Podium places earn 3, 2 and 1 stars. In Feud and Taboo teams, winners earn 2 each and
                rivals earn 1. Each ribbon adds a star.
              </p>
              <p>
                {!chosen.connected
                  ? 'This phone is offline.'
                  : state.host === chosen.id
                    ? 'This player has the host remote.'
                    : `Let ${chosen.name} run the games from their phone?`}
              </p>
              <div className="confirm-actions">
                {chosen.connected && state.host !== chosen.id && (
                  <button
                    className="gold-btn"
                    onClick={() => {
                      send({ type: 'promote', id: chosen.id })
                      choose(undefined)
                    }}
                  >
                    Give remote
                  </button>
                )}
                <button className="soft-btn" onClick={() => setRemoving(true)}>
                  Remove player
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </div>
  )
}
export function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 68 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37.318) % 100) + '%',
            background: ['#ffd166', '#ff5a63', '#84f6d0', '#fffaf0', '#ac98fa'][i % 5],
            animationDuration: 3 + (i % 4) * 0.55 + 's',
            animationDelay: (i % 13) * 0.14 + 's',
          }}
        />
      ))}
    </div>
  )
}
// The first reaction keeps its original wire value across room upgrades.
const cheerIcon = (state: Snapshot, emoji: string) =>
  emoji === '🎄' ? getTheme(state.settings.theme).icon : emoji
export function CheerBar({ large = false }: { large?: boolean }) {
  const { state, send } = useRoom()
  const [current, pick] = useState<string>()
  return (
    <div className={`cheer-bar ${large ? 'big' : ''}`}>
      {cheers.map((emoji) => (
        <button
          key={emoji}
          aria-label={`Cheer ${cheerIcon(state, emoji)}`}
          className={current === emoji ? 'popped' : ''}
          onClick={() => {
            send({ type: 'cheer', emoji })
            pick(emoji)
            setTimeout(() => pick(undefined), 380)
          }}
        >
          <Prop symbol={cheerIcon(state, emoji)} />
        </button>
      ))}
    </div>
  )
}
export function LiveCheers() {
  const { state } = useRoom()
  const ref = useRef<HTMLDivElement>(null)
  const lastPop = useRef(0)
  useBurst((event) => {
    if (event.type !== 'cheer' || !ref.current) return
    const image = new Image()
    image.src = '/props/' + propKey(cheerIcon(state, event.emoji)) + '.svg'
    const bubble = document.createElement('div')
    const name = document.createElement('span')
    name.textContent = playerById(state, event.id)?.name ?? ''
    bubble.className = 'live-cheer'
    bubble.style.left = 6 + Math.random() * 80 + '%'
    bubble.onanimationend = () => bubble.remove()
    bubble.append(image, name)
    ref.current.append(bubble)
    if (state.phase !== 'song' && performance.now() - lastPop.current > 295) {
      lastPop.current = performance.now()
      synth.effect('pop')
    }
  })
  return <div className="live-cheers" aria-hidden="true" ref={ref} />
}

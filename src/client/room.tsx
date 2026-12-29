import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { getTheme, type ThemeId } from '../shared/themes'
import { recordRing } from '../shared/games/choir'
import type { Burst, Command, Player, Send, ServerMessage, Snapshot } from '../shared/protocol'

export type Ticket = {
  roomCode: string
  playerId: string
  name: string
  avatar: number
  isSpectator: boolean
}
const storageKey = (room: string) => 'north-pole-seat-' + room
const ram = new Map<string, Ticket>()
export function saveTicket(t: Ticket) {
  ram.set(t.roomCode, t)
  try {
    localStorage.setItem(storageKey(t.roomCode), JSON.stringify(t))
    localStorage.setItem('north-pole-last', t.roomCode)
  } catch {
    /* Safari private mode can have storage disabled. */
  }
}
export function ticket(code?: string): Ticket | undefined {
  try {
    code ??= localStorage.getItem('north-pole-last') ?? undefined
    if (!code) return
    const t = ram.get(code) ?? JSON.parse(localStorage.getItem(storageKey(code)) ?? 'null')
    if (t?.roomCode === code && typeof t.playerId === 'string' && Number.isInteger(t.avatar)) return t
  } catch {
    if (code) return ram.get(code)
  }
}
export const newSeat = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('')
export function go(url: string) {
  history.pushState(null, '', url)
  dispatchEvent(new PopStateEvent('popstate'))
}
export async function status(code: string) {
  const res = await fetch('/api/rooms/' + code + '/status', {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })
  if (res.status === 404)
    return { exists: false, ownsTV: false, canDisplay: false, canPlay: false, theme: undefined }
  if (!res.ok) throw Error('Couldn’t check this room.')
  return (await res.json()) as {
    exists: boolean
    ownsTV: boolean
    canDisplay?: boolean
    canPlay: boolean
    theme: ThemeId
  }
}
export function usePageTheme(theme?: ThemeId) {
  useLayoutEffect(() => {
    if (!theme) return
    const root = document.documentElement
    root.dataset.theme = theme
    document.title = getTheme(theme).packTitle
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--pine').trim())
  }, [theme])
}
function useWakeLock() {
  useEffect(() => {
    let live = true,
      pending = false,
      lock: WakeLockSentinel | undefined
    async function acquire() {
      if (document.hidden || !navigator.wakeLock || !live || pending || (lock && !lock.released)) return
      pending = true
      try {
        const next = await navigator.wakeLock.request('screen')
        if (live) lock = next
        else void next.release()
      } catch {
        /* Low power mode and insecure LAN test origins may decline. */
      } finally {
        pending = false
      }
    }
    void acquire()
    document.addEventListener('visibilitychange', acquire)
    window.addEventListener('pointerdown', acquire)
    return () => {
      live = false
      window.removeEventListener('pointerdown', acquire)
      document.removeEventListener('visibilitychange', acquire)
      void lock?.release()
    }
  }, [])
}
type RoomContext = {
  state: Snapshot
  me?: Player
  connected: boolean
  canOpenTV: boolean
  send: Send
  images: Map<string, string>
  tv: boolean
  now: () => number
  listen: (listener: (burst: Burst) => void) => () => void
}
const Context = createContext<RoomContext | null>(null)
export function useRoom() {
  const context = useContext(Context)
  if (!context) throw Error('No room')
  return context
}
export function useBurst(callback: (event: Burst) => void) {
  const { listen } = useRoom()
  const latest = useRef(callback)
  latest.current = callback
  useEffect(() => listen((e) => latest.current(e)), [listen])
}
export function useClock(interval = 150) {
  const { now } = useRoom()
  const [, render] = useState(0)
  useEffect(() => {
    const id = setInterval(() => render((value) => value + 1), interval)
    return () => clearInterval(id)
  }, [interval])
  return now()
}
export function applyBurst(state: Snapshot, e: Burst): Snapshot {
  if (e.type !== 'ring' || state.game?.id !== 'choir') return state
  const players = state.players.map((p) => (p.id === e.ring.id ? { ...p, score: e.score } : p))
  const game = { ...state.game, hits: [...state.game.hits], clanks: { ...state.game.clanks } }
  recordRing(game, e.ring)
  return { ...state, players, game }
}
export function Party({ code, seat, children }: { code: string; seat?: Ticket; children: ReactNode }) {
  useWakeLock()
  const [state, setState] = useState<Snapshot>()
  usePageTheme(state?.settings.theme)
  const [connected, setConnected] = useState(false)
  const [canOpenTV, setCanOpenTV] = useState(false)
  const [error, setError] = useState('')
  const [watchInstead, setWatchInstead] = useState(false)
  const [spectating, setSpectating] = useState(false)
  const [fatal, setFatal] = useState('')
  const images = useRef(new Map<string, string>()).current
  const listeners = useRef(new Set<(burst: Burst) => void>()).current
  const socket = useRef<WebSocket | null>(null)
  const offset = useRef(0)
  const pausedAt = state?.pausedAt
  const now = useCallback(() => pausedAt ?? Date.now() + offset.current, [pausedAt])
  const listen = useCallback(
    (fn: (burst: Burst) => void) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    [listeners],
  )
  const send = useCallback(
    (command: Command) => {
      if (pausedAt !== undefined && command.type !== 'phoneOnly') return
      const ws = socket.current
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ ...command, turn: state?.turn }))
      else setError('Reconnecting… try that again in a moment.')
    },
    [state?.turn, pausedAt],
  )
  useEffect(() => {
    if (!error) return
    const timer = setTimeout(() => setError(''), 3600)
    return () => clearTimeout(timer)
  }, [error])
  useEffect(() => {
    let stopped = false,
      tries = 0,
      retry = 0,
      timeout = 0,
      heartbeat = 0,
      heard = Date.now(),
      best = Infinity
    let current: WebSocket | null = null
    const ping = () => {
      if (current?.readyState === WebSocket.OPEN)
        current.send(JSON.stringify({ type: 'ping', sent: Date.now() }))
    }
    function cleanup() {
      clearTimeout(timeout)
      clearTimeout(retry)
      clearInterval(heartbeat)
      const old = current
      socket.current = current = null
      old?.close()
    }
    function reconnect() {
      cleanup()
      if (stopped) return
      setConnected(false)
      retry = window.setTimeout(connect, Math.min(8000, 450 * 2 ** tries++) + Math.random() * 180)
    }
    async function connect() {
      if (stopped || current) return
      clearTimeout(retry)
      if (tries === 0 || tries % 4 === 0) {
        try {
          const room = await status(code)
          if (stopped || current) return
          if (!room.exists) {
            setFatal('This party has ended. Check the room code.')
            return
          }
          setCanOpenTV(!!room.canDisplay || room.ownsTV)
          if (!seat && !room.ownsTV && !room.canDisplay) {
            setFatal('This TV belongs to another device. Join by phone or start a new party.')
            return
          }
        } catch {
          reconnect()
          return
        }
      }
      if (stopped || current) return
      const url = new URL('/api/rooms/' + code + '/ws', location.href)
      url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
      url.searchParams.set('role', seat ? 'player' : 'tv')
      if (seat) url.searchParams.set('playerId', seat.playerId)
      const ws = new WebSocket(url)
      current = socket.current = ws
      best = Infinity
      let joined = false
      timeout = window.setTimeout(() => {
        if (current === ws) reconnect()
      }, 10000)
      ws.onopen = () => {
        if (current !== ws) return
        heard = Date.now()
        if (seat)
          ws.send(
            JSON.stringify({
              type: 'join',
              avatar: seat.avatar,
              name: seat.name,
              isSpectator: spectating || seat.isSpectator,
            }),
          )
        ping()
        heartbeat = window.setInterval(() => {
          if (Date.now() - heard > 14500) {
            reconnect()
            return
          }
          ping()
        }, 5500)
      }
      ws.onmessage = (message) => {
        if (stopped || current !== ws) return
        heard = Date.now()
        const data = JSON.parse(message.data) as ServerMessage
        switch (data.type) {
          case 'state': {
            joined = true
            clearTimeout(timeout)
            tries = 0
            setConnected(true)
            if (!isFinite(best)) offset.current = data.now - heard
            if (data.state.phase === 'lobby' || data.state.phase === 'intro') images.clear()
            const me = data.state.players.find((p) => p.id === data.state.me)
            if (
              seat &&
              me &&
              (seat.name !== me.name || seat.avatar !== me.avatar || seat.isSpectator !== me.isSpectator)
            ) {
              seat.name = me.name
              seat.avatar = me.avatar
              seat.isSpectator = me.isSpectator
              saveTicket(seat)
            }
            setState(data.state)
            break
          }
          case 'pong': {
            const delay = heard - data.sent
            if (delay <= best + 10 || Math.abs(offset.current - (data.now + delay / 2 - heard)) > 500) {
              best = delay
              offset.current = data.now + delay / 2 - heard
            }
            break
          }
          case 'art':
            images.set(data.id, data.png)
            break
          case 'error':
            if (joined) setError(data.message)
            else {
              stopped = true
              cleanup()
              setWatchInstead(!!seat && !seat.isSpectator && !spectating && data.watchOnly === true)
              setFatal(data.message)
            }
            break
          default:
            for (const fn of listeners) fn(data)
            // Racing owns an interpolated frame buffer outside the React room tree.
            if (data.type === 'kartFrame' || data.type === 'kartItem') break
            setState((s) => (s ? applyBurst(s, data) : s))
        }
      }
      ws.onclose = (event) => {
        if (current !== ws) return
        if (event.code === 4003) {
          stopped = true
          cleanup()
          ram.delete(code)
          try {
            localStorage.removeItem(storageKey(code))
            if (localStorage.getItem('north-pole-last') === code)
              localStorage.removeItem('north-pole-last')
          } catch {
            /* private mode */
          }
          setFatal('The TV removed this seat. Join again to take a new seat.')
        } else reconnect()
      }
      ws.onerror = () => ws.close()
    }
    const wake = () => {
      if (document.hidden || stopped) return
      if (!current || Date.now() - heard > 13000) {
        cleanup()
        void connect()
      } else ping()
    }
    void connect()
    window.addEventListener('online', wake)
    window.addEventListener('pagehide', cleanup)
    window.addEventListener('pageshow', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      stopped = true
      cleanup()
      window.removeEventListener('online', wake)
      window.removeEventListener('pagehide', cleanup)
      window.removeEventListener('pageshow', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [code, seat, images, listeners, spectating])
  const value = useMemo(
    () =>
      state && {
        state,
        me: state.players.find((p) => p.id === state.me),
        connected,
        canOpenTV,
        send,
        images,
        tv: !seat,
        now,
        listen,
      },
    [state, connected, canOpenTV, send, images, seat, now, listen],
  )
  if (fatal || !value)
    return (
      <main className="center-page">
        <div className="loading">
          <span className="loading-star">✦</span>
          <h2>{fatal || error || 'Getting the party ready…'}</h2>
          {watchInstead && seat && (
            <button
              className="gold-btn"
              onClick={() => {
                setFatal('')
                setWatchInstead(false)
                setSpectating(true)
              }}
            >
              Watch &amp; cheer
            </button>
          )}
          <button className="soft-btn" onClick={() => go('/')}>
            Back home
          </button>
        </div>
      </main>
    )
  return (
    <Context.Provider value={value}>
      {children}
      {(!connected || error) && (
        <div role="status" className="toast">
          {!connected ? 'Reconnecting to the party…' : error}
        </div>
      )}
    </Context.Provider>
  )
}

// One-shot phase choreography shares the room clock. A reconnect midway
// through a phase should join the reveal in progress, not replay it.
export function usePhaseDelay(delay: number) {
  const {
    state: { phaseStartedAt, turn, pausedAt },
    now,
  } = useRoom()
  const [elapsed, setElapsed] = useState(-1)
  useEffect(() => {
    const remaining = phaseStartedAt + delay - now()
    if (remaining <= 0) {
      setElapsed(turn)
      return
    }
    if (pausedAt !== undefined) return
    const timer = window.setTimeout(() => setElapsed(turn), remaining)
    return () => clearTimeout(timer)
  }, [phaseStartedAt, turn, delay, now, pausedAt])
  return elapsed === turn
}

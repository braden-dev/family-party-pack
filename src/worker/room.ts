import { DurableObject } from 'cloudflare:workers'
import type { Snapshot, ServerMessage } from '../shared/protocol'
import { parseMessage, settingsPatch } from './commands'
import { allowPacket, type Budget } from './rate'
import * as kart from './games/kart'
import {
  act,
  buildSnapshotFor,
  connection,
  createRoom,
  canJoinGame,
  deadline,
  expire,
  restoreRoom,
  validTurn,
} from './engine'
import type { Env } from './index'
import { seat, type Room, type Viewer } from './state'

const emptyLifetime = 12 * 60 * 60 * 1000
const heartbeatLimit = 21000
type Attachment = Viewer & { seen: number }
const metadata = (ws: WebSocket) => ws.deserializeAttachment() as Attachment
function send(ws: WebSocket, message: ServerMessage | string) {
  try {
    ws.send(typeof message === 'string' ? message : JSON.stringify(message))
  } catch {
    try {
      ws.close(1011, 'Reconnect')
    } catch {
      /* close is already in progress */
    }
  }
}
function visibleArt(snapshot: Snapshot): Set<string> {
  const g = snapshot.game,
    ids = new Set<string>()
  if (g?.id === 'sketch') {
    if (g.mine) ids.add(g.mine)
    if (g.draft) ids.add(g.draft)
    if (g.art) ids.add(g.art)
    for (const item of g.gallery ?? []) ids.add(item.art)
  }
  return ids
}

export class GameRoom extends DurableObject<Env> {
  private room?: Room
  private images = new Map<string, string>()
  private readonly sent = new WeakMap<WebSocket, Set<string>>()
  private readonly rates = new WeakMap<WebSocket, Budget>()
  private raceTimer?: ReturnType<typeof setInterval>
  private checkpoint = 0
  private scheduled: number | null = null
  private emptySince?: number

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.blockConcurrencyWhile(async () => {
      const [room, art, alarm, empty] = await Promise.all([
        ctx.storage.get<Room>('room'),
        ctx.storage.list<string>({ prefix: 'art' }),
        ctx.storage.getAlarm(),
        ctx.storage.get<number>('emptySince'),
      ])
      if (room) {
        const now = Date.now()
        restoreRoom(room, now)
        connection(
          room,
          { role: 'tv' },
          this.sockets().some((s) => metadata(s).role === 'tv'),
          now,
        )
      }
      this.room = room
      this.images = art
      this.scheduled = alarm
      this.emptySince = empty
      this.scheduleRace()
    })
  }
  private sockets() {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN)
  }
  private snapshot(ws: WebSocket) {
    if (!this.room) return
    const v = metadata(ws)
    if (v.role === 'player' && !seat(this.room, v)) return
    const state = buildSnapshotFor(this.room, v)
    const known = this.sent.get(ws) ?? new Set<string>()
    for (const id of visibleArt(state)) {
      const png = this.images.get(id)
      if (png && !known.has(id)) {
        send(ws, { type: 'art', id, png })
        known.add(id)
      }
    }
    this.sent.set(ws, known)
    send(ws, { type: 'state', state, now: Date.now() })
  }
  private broadcast() {
    for (const ws of this.sockets()) this.snapshot(ws)
  }
  // Only an active race needs a ticking object. A single compact frame is
  // encoded for the room, independently of how many phones sent poses.
  private scheduleRace() {
    if (this.room?.phase !== 'racing' || this.room.pausedAt !== undefined || !this.sockets().length) {
      if (this.raceTimer !== undefined) clearInterval(this.raceTimer)
      this.raceTimer = undefined
    } else if (this.raceTimer === undefined) {
      this.checkpoint = Date.now()
      this.raceTimer = setInterval(() => void this.raceTick(), 66)
    }
  }
  private async raceTick() {
    const r = this.room
    if (!r || r.pausedAt !== undefined || r.game?.id !== 'kart' || r.phase !== 'racing')
      return this.scheduleRace()
    const now = Date.now(),
      end = r.phaseEndsAt,
      turn = r.turn
    const expired = expire(r, now)
    const events = kart.simulate(r, r.game, now)
    if (expired || end !== r.phaseEndsAt || turn !== r.turn || now - this.checkpoint >= 2000) {
      this.checkpoint = now
      await this.save()
      if (expired || end !== r.phaseEndsAt || turn !== r.turn) this.broadcast()
    }
    if (r.turn !== turn || this.room !== r) return
    const packets = [...events, kart.frame(r, r.game)].map((message) => JSON.stringify(message))
    for (const socket of this.sockets()) {
      const viewer = metadata(socket)
      if (viewer.role === 'tv' || seat(r, viewer)) for (const packet of packets) send(socket, packet)
    }
  }
  private async save(write = true) {
    const r = this.room
    if (!r) return
    this.scheduleRace()
    const { storage } = this.ctx
    const writes: Promise<unknown>[] = []
    if (write) writes.push(storage.put('room', r))
    // Images have separate keys. Bell taps and votes never rewrite
    // the picture book. Clear unused entries after redraws and new games.
    if (this.images.size) {
      // Keep hidden submissions for later showtime without sending them to the TV.
      const keep = new Set(
        r.game?.id === 'sketch'
          ? [...Object.values(r.game.drawings), ...Object.values(r.game.drafts)]
          : [],
      )
      const obsolete = [...this.images.keys()].filter((id) => !keep.has(id))
      if (obsolete.length) {
        for (const id of obsolete) this.images.delete(id)
        writes.push(storage.delete(obsolete))
      }
    }
    const now = Date.now()
    const online = this.sockets().length > 0
    if (online && this.emptySince !== undefined) {
      this.emptySince = undefined
      writes.push(storage.delete('emptySince'))
    } else if (!online && this.emptySince === undefined) {
      this.emptySince = now
      writes.push(storage.put('emptySince', now))
    }
    // Check idle sockets even in a host-paced spoken round. Reuse earlier
    // watchdog alarms instead of reprogramming an alarm on every ring.
    const watchdog = online ? now + heartbeatLimit : this.emptySince! + emptyLifetime
    const alarm = Math.min(deadline(r), watchdog)
    if (this.scheduled === null || this.scheduled <= now || this.scheduled > alarm) {
      this.scheduled = alarm
      writes.push(storage.setAlarm(alarm))
    }
    await Promise.all(writes)
  }
  async fetch(request: Request) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/init/') && request.method === 'POST') {
      if (this.room) return new Response(null, { status: 409 })
      this.room = createRoom(
        url.pathname.slice(6),
        url.searchParams.get('mode') === 'phone' ? '' : crypto.randomUUID(),
      )
      const initial = settingsPatch.safeParse(Object.fromEntries(url.searchParams))
      if (initial.success) Object.assign(this.room.settings, initial.data)
      await this.save()
      return new Response(this.room.tvKey)
    }
    const r = this.room
    if (!r) return Response.json({ exists: false, playerCount: 0 }, { status: 404 })
    if (url.pathname.endsWith('/status')) {
      const ownsTV = this.ownsTV(request, r)
      return Response.json(
        {
          exists: true,
          theme: r.settings.theme,
          canPlay: canJoinGame(r),
          playerCount: r.players.filter((p) => p.connected && !p.isSpectator).length,
          ownsTV,
          ...(!r.tvKey && { canDisplay: true }),
        },
        { headers: { 'Cache-Control': 'no-store' } },
      )
    }
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response('Expected WebSocket', { status: 426 })
    const role = url.searchParams.get('role'),
      playerId = url.searchParams.get('playerId')
    let v: Viewer
    if (role === 'tv' && (!r.tvKey || this.ownsTV(request, r))) v = { role }
    else if (
      role === 'player' &&
      playerId &&
      /^[0-9a-f]{32}$|^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(playerId)
    ) {
      v = { role, playerId }
    } else return new Response('Join using the invite link.', { status: 403 })
    if (this.sockets().length >= 96) return new Response('Room is full.', { status: 429 })
    const [client, server] = Object.values(new WebSocketPair())
    const now = Date.now()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ ...v, seen: now })
    let changed = expire(r, now)
    if (connection(r, v, true, now)) changed = true
    await this.save(changed)
    if (changed) this.broadcast()
    else this.snapshot(server)
    return new Response(null, { status: 101, webSocket: client })
  }
  private ownsTV(request: Request, r: Room) {
    return request.headers.get('Cookie')?.split(/;\s*/).includes(`tv_${r.code}=${r.tvKey}`) ?? false
  }
  async webSocketMessage(ws: WebSocket, input: string | ArrayBuffer) {
    const r = this.room
    if (!r || ws.readyState !== WebSocket.OPEN) return
    const now = Date.now()
    let budget = this.rates.get(ws)
    if (!budget) {
      budget = { since: now, commands: 0, poses: 0 }
      this.rates.set(ws, budget)
    }
    const msg = parseMessage(input)
    const pose = !!msg && 'command' in msg && msg.command.type === 'kartPose'
    if (!allowPacket(budget, pose, now)) return
    const v = metadata(ws)
    if (now - v.seen >= 3000) ws.serializeAttachment({ ...v, seen: now })
    if (!msg) return send(ws, { type: 'error', message: 'Check that entry and try again.' })
    if (expire(r, now)) {
      await this.save()
      this.broadcast()
    }
    if ('sent' in msg) return send(ws, { type: 'pong', sent: msg.sent, now })
    if (!validTurn(r, msg.command, msg.turn)) {
      if (!pose) this.snapshot(ws)
      return
    }
    const change = act(r, v, msg.command, now)
    if (change.error)
      return send(ws, { type: 'error', message: change.error, watchOnly: change.watchOnly })
    if (change.ignore) return
    if (change.removed) {
      for (const socket of this.sockets()) {
        const other = metadata(socket)
        if (other.role === 'player' && other.playerId === change.removed)
          socket.close(4003, 'Removed from crew')
      }
    }
    if (change.privateOnly && msg.command.type === 'join') return this.snapshot(ws)
    if (change.burst) {
      // Queue the sound and animation event immediately. The storage output
      // gate still commits the score before releasing messages to clients.
      const saving = change.burst.type === 'cheer' ? undefined : this.save()
      for (const socket of this.sockets()) {
        const viewer = metadata(socket)
        if (viewer.role === 'tv' || seat(r, viewer)) send(socket, change.burst)
      }
      await saving
      return
    }
    const { art } = change
    if (art) this.images.set(art.id, art.png)
    await Promise.all([art && this.ctx.storage.put(art.id, art.png), this.save()])
    if (change.privateOnly) this.snapshot(ws)
    else this.broadcast()
  }
  private async dropped(ws: WebSocket) {
    const r = this.room
    if (!r) return
    const v = metadata(ws)
    const another = this.sockets().some((s) => {
      const a = metadata(s)
      return (
        s !== ws &&
        (v.role === 'tv' ? a.role === 'tv' : a.role === 'player' && a.playerId === v.playerId)
      )
    })
    const changed = !another && connection(r, v, false, Date.now())
    await this.save(changed)
    if (changed) this.broadcast()
  }
  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    try {
      if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) ws.close(code, reason)
      else ws.close()
    } catch {
      /* peer closed */
    }
    await this.dropped(ws)
  }
  async webSocketError(ws: WebSocket) {
    try {
      ws.close(1011, 'Reconnect')
    } catch {
      /* peer closed */
    }
    await this.dropped(ws)
  }
  async alarm() {
    this.scheduled = null
    const r = this.room
    if (!r) return
    const now = Date.now()
    const online = new Set<string>()
    let tvOnline = false
    for (const socket of this.sockets()) {
      const v = metadata(socket)
      if (now - v.seen >= heartbeatLimit) {
        socket.close(4000, 'Please reconnect')
      } else if (v.role === 'player') online.add(v.playerId)
      else tvOnline = true
    }
    if (
      this.emptySince !== undefined &&
      now - this.emptySince >= emptyLifetime &&
      !this.sockets().length
    ) {
      this.room = undefined
      this.images.clear()
      await this.ctx.storage.deleteAll()
      return
    }
    let changed = connection(r, { role: 'tv' }, tvOnline, now)
    if (expire(r, now)) changed = true
    for (const playerId of Object.keys(r.credentials)) {
      if (connection(r, { role: 'player', playerId }, online.has(playerId), now)) changed = true
    }
    await this.save(changed)
    if (changed) this.broadcast()
  }
}

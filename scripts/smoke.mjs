import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { WebSocket } from 'ws'

const origin = process.env.PARTY_ORIGIN ?? 'http://127.0.0.1:8787'
const result = await fetch(origin + '/api/rooms', { method: 'POST', headers: { Origin: origin } })
assert.equal(result.status, 200)
const cookie = result.headers.get('set-cookie').split(';')[0]
const { code } = await result.json()
assert.match(code, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/)
const base = origin + '/api/rooms/' + code
const status = async () => await (await fetch(base + '/status')).json()
assert.deepEqual(await status(), {
  exists: true,
  playerCount: 0,
  ownsTV: false,
  theme: 'general',
  canPlay: true,
})
console.log('PASS POST /api/rooms and GET status')
for (const path of ['/', '/tv/' + code, '/play/' + code]) {
  const response = await fetch(origin + path, { headers: { accept: 'text/html' } })
  assert.equal(response.status, 200)
  assert.match(await response.text(), /<title>Family Party Pack<\/title>/)
}
console.log('PASS SPA HTML at /, /tv/:code and /play/:code')
const denied = async (headers) =>
  new Promise((resolve, reject) => {
    const socket = new WebSocket(base.replace(/^http/, 'ws') + '/ws?role=tv', {
      headers,
      handshakeTimeout: 5000,
    })
    socket.once('open', () => {
      socket.close()
      reject(Error('Expected the TV upgrade to be refused'))
    })
    socket.once('error', reject)
    socket.once('unexpected-response', (_request, response) => {
      response.destroy()
      resolve(response.statusCode)
    })
  })
assert.equal(await denied({ Origin: origin }), 403)
assert.equal(await denied({ Cookie: cookie, Origin: 'https://example.org' }), 403)
assert.equal(
  (await fetch(origin + '/api/rooms', { method: 'POST', headers: { Origin: 'https://example.org' } }))
    .status,
  403,
)
console.log('PASS TV ownership and same-origin checks')
const sockets = []
const join = (playerId, room = base) => {
  const endpoint =
    room.replace(/^http/, 'ws') + '/ws?role=' + (playerId ? 'player&playerId=' + playerId : 'tv')
  const socket = new WebSocket(endpoint, {
    headers: { Origin: origin, ...(playerId || room !== base ? {} : { Cookie: cookie }) },
  })
  sockets.push(socket)
  let state
  const watch = new Set()
  socket.on('message', (raw) => {
    const data = JSON.parse(raw)
    if (data.type === 'state') state = data.state
    for (const listener of watch) listener(data)
  })
  const wait = (accept, description) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Timed out waiting for ' + description)), 10000)
      const listener = (msg) => {
        if (accept(msg)) {
          watch.delete(listener)
          clearTimeout(timer)
          resolve(msg)
        } else if (msg.type === 'error') {
          clearTimeout(timer)
          watch.delete(listener)
          reject(Error(msg.message))
        }
      }
      watch.add(listener)
    })
  const send = (msg) => socket.send(JSON.stringify({ turn: state?.turn, ...msg }))
  return {
    socket,
    wait,
    send,
    state: () => state,
    until: (phase) => wait((d) => d.type === 'state' && d.state.phase === phase, phase),
  }
}
const closed = (socket) =>
  new Promise((resolve) => {
    socket.once('close', resolve)
    socket.close()
  })
try {
  const tv = join()
  await tv.until('lobby')
  const token = randomUUID(),
    guest = join(token)
  const joined = guest.until('lobby')
  const arrived = tv.wait((d) => d.type === 'state' && d.state.players.length === 1, 'TV roster')
  guest.socket.on('open', () =>
    guest.send({ type: 'join', name: 'Holly', avatar: 2, isSpectator: false }),
  )
  await Promise.all([joined, arrived])
  assert.equal(guest.state().me, guest.state().host)
  assert.equal((await status()).playerCount, 1)
  assert(!JSON.stringify(tv.state()).includes(token))
  const cheer = tv.wait((d) => d.type === 'cheer', 'live cheer')
  guest.send({ type: 'cheer', emoji: '👏' })
  await cheer
  console.log('PASS TV and player WebSockets, private host remote, roster and live cheers')
  const selected = tv.wait((d) => d.type === 'state' && d.state.selected === 'stocking', 'selection')
  guest.send({ type: 'select', game: 'stocking' })
  await selected
  const start = Promise.all([tv.until('intro'), guest.until('intro')])
  tv.send({ type: 'start' })
  await start
  assert.equal(tv.state().phaseEndsAt, null)
  await new Promise((resolve) => setTimeout(resolve, 5300))
  assert.equal(guest.state().phase, 'intro')
  const pulling = Promise.all([tv.until('pull'), guest.until('pull')])
  guest.send({ type: 'next' })
  await pulling
  const { phaseStartedAt, phaseEndsAt } = tv.state()
  assert.equal(phaseEndsAt - phaseStartedAt, 2500)
  // No pings or commands between the pull and the decision. The Durable
  // Object alarm must wake the room and advance the round unassisted.
  await Promise.all([tv.until('decision'), guest.until('decision')])
  assert(tv.state().phaseStartedAt >= phaseEndsAt)
  const stash = guest.state().game.runners[guest.state().me].roundStash
  assert(stash > 0)
  await new Promise((resolve) => setTimeout(resolve, 760))
  const wrap = Promise.all([tv.until('wrap'), guest.until('wrap')])
  guest.send({ type: 'decision', choice: 'bank' })
  await wrap
  assert.equal(tv.state().players[0].score, stash)
  console.log('PASS manual intro, real 2.5-second Durable Object alarm and a lone bank')
  const away = tv.wait((d) => d.type === 'state' && !d.state.players[0].connected, 'departure')
  await closed(guest.socket)
  await away
  const returned = join(token)
  await returned.until('wrap')
  assert.equal(returned.state().players[0].score, stash)
  assert.equal(returned.state().me, guest.state().me)
  assert.equal(returned.state().players.length, 1)
  const back = tv.until('lobby')
  returned.send({ type: 'lobby' })
  await back
  console.log('PASS disconnect, silent seat restoration, score and return to shelf')

  const mobile = await fetch(origin + '/api/rooms?mode=phone', {
    method: 'POST',
    headers: { Origin: origin },
  })
  assert.equal(mobile.status, 200)
  assert.equal(mobile.headers.get('set-cookie'), null)
  const mobileRoom = origin + '/api/rooms/' + (await mobile.json()).code
  const info = await (await fetch(mobileRoom + '/status')).json()
  assert(info.canDisplay && !info.ownsTV)
  const host = join(randomUUID(), mobileRoom)
  const ready = host.until('lobby')
  host.socket.on('open', () => host.send({ type: 'join', name: 'Max', avatar: 1, isSpectator: false }))
  await ready
  assert.equal(host.state().me, host.state().host)
  assert.equal(host.state().hadTv, false)
  const picked = host.wait((d) => d.state?.selected === 'trivia', 'host pick')
  host.send({ type: 'select', game: 'trivia' })
  await picked
  const guide = host.until('intro')
  host.send({ type: 'start' })
  await guide
  const voting = host.until('category')
  host.send({ type: 'next' })
  await voting
  assert.equal(host.state().phaseEndsAt, null)
  assert.equal(host.state().pausedAt, undefined)
  const attached = host.wait((d) => d.state?.tvConnected, 'TV attachment')
  const display = join(undefined, mobileRoom)
  await Promise.all([display.until('category'), attached])
  assert.equal(display.state().displayOnly, true)
  assert.equal(host.state().hadTv, true)
  const paused = host.wait((d) => d.state?.pausedAt, 'TV loss')
  await closed(display.socket)
  await paused
  const resumed = host.wait((d) => d.state && !d.state.hadTv && !d.state.pausedAt, 'phone resume')
  host.send({ type: 'phoneOnly' })
  await resumed
  assert.equal(host.state().tvConnected, false)
  assert.equal(host.state().phase, 'category')
  console.log(
    'PASS phone host, read-only TV attachment without cookie, disconnect and phone-only resume',
  )
} finally {
  await Promise.all(sockets.filter((s) => s.readyState === WebSocket.OPEN).map(closed))
}

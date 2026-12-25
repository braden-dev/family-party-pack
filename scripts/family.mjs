import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { launchBrowser } from './browser.mjs'
import { WebSocket } from 'ws'

const origin = process.env.PARTY_ORIGIN ?? 'http://127.0.0.1:8787'
const out = process.env.PARTY_CAPTURE_DIR ?? '/tmp/north-pole-party-review'
await mkdir(out, { recursive: true })
const browser = await launchBrowser()
const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const phone = await browser.newPage({
  viewport: { width: 360, height: 640 },
  isMobile: true,
  hasTouch: true,
})
const errors = []
const remotes = []
for (const page of [tv, phone]) {
  page.setDefaultTimeout(6500)
  page.on('pageerror', (e) => errors.push(e.message))
}
async function until(check, timeout = 6500) {
  const stop = Date.now() + timeout
  while (!check()) {
    assert(Date.now() < stop, 'Timed out waiting for ' + check.toString())
    await delay(40)
  }
}
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
async function add(code, name, avatar, isSpectator) {
  const url =
    origin.replace(/^http/, 'ws') + '/api/rooms/' + code + '/ws?role=player&playerId=' + randomUUID()
  const ws = new WebSocket(url, { origin })
  const guest = {
    ws,
    flicks: 0,
    hits: 0,
    send: (msg) => ws.send(JSON.stringify({ turn: guest.state?.turn, ...msg })),
  }
  remotes.push(guest)
  ws.on('open', () => guest.send({ type: 'join', name, avatar, isSpectator }))
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw)
    if (msg.type === 'error') errors.push(msg.message)
    if (msg.type === 'state') guest.state = msg.state
    if (msg.type === 'toss') {
      guest.flicks++
      guest.hits = msg.hits
    }
  })
  const timer = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) guest.send({ type: 'ping', sent: Date.now() })
  }, 5500)
  ws.on('close', () => clearInterval(timer))
  await until(() => guest.state?.me)
}
async function shot(name, selectors = []) {
  await delay(570)
  const result = await tv.evaluate(
    (list) =>
      Object.fromEntries(
        list.map((selector) => {
          const el = document.querySelector(selector)
          return [selector, { x: el.scrollWidth - el.clientWidth, y: el.scrollHeight - el.clientHeight }]
        }),
      ),
    ['.tv-screen', ...selectors],
  )
  console.log(name, result)
  await tv.screenshot({ path: out + '/family-' + name + '.png' })
  for (const [selector, { x, y }] of Object.entries(result)) {
    if (['.stage-cards', '.doodle-pins'].includes(selector)) continue // paper corners have a slight tilt
    if (x > 5 || y > 5) errors.push(name + ' ' + selector + ' overflows')
  }
}
const skip = async () => {
  await click(tv, 'Skip')
  await delay(160)
}
async function start(id, phase) {
  await click(phone, 'Host Remote')
  await phone.locator('.row-' + id).click()
  await phone.locator('.row-' + id + '[aria-pressed=true]').waitFor()
  await click(phone, 'Start game')
  await tv.locator('.intro').waitFor()
  await skip()
  await until(() => remotes.every((g) => g.state.phase === phase))
}
async function shelf() {
  await click(tv, 'Shelf')
  await click(tv, 'Back to shelf')
  await tv.locator('.tv-lobby').waitFor()
  await until(() => remotes.every((g) => g.state.phase === 'lobby'))
}
try {
  await tv.goto(origin)
  await click(tv, 'Host on TV')
  const code = await tv.locator('.room-code').textContent()
  await phone.goto(origin + '/?room=' + code)
  await phone.locator('#name').fill('Gingerbread Granny')
  await click(phone, 'Join ' + code)
  await phone.locator('.green-room').waitFor()
  for (const [i, name] of [
    'Uncle Max',
    'Holly',
    'Dad',
    'Merry Mittens',
    'Leo',
    'Cinnamon',
    'Peppermint Paul',
    'Cheer captain',
  ].entries()) {
    await add(code, name, i + 1, i === 7)
  }
  const guest = remotes.at(-1)
  const family = remotes.slice(0, -1)
  assert.equal(guest.state.players.length, 9)
  assert.equal(guest.state.players.filter((p) => !p.isSpectator).length, 8)
  guest.send({ type: 'cheer', emoji: '👏' })
  await tv.locator('.live-cheer').waitFor()
  await shot('lobby', ['.crew-list', '.shelf'])
  await start('grinch', 'deal')
  const bad = family.filter((g) => g.state.game.card.role === 'grinch')
  const nice = family.find((g) => g.state.game.card.role === 'nice')
  const word = nice.state.game.card.word
  assert(word)
  assert.equal(
    bad.length +
      Number(
        await phone
          .getByRole('button', { name: 'Peek at role' })
          .click()
          .then(() => phone.locator('.bluffer').count()),
      ),
    2,
  )
  assert(!guest.state.game.card)
  const concealed = () => {
    for (const g of [...bad, guest]) {
      assert(!('secret' in g.state.game))
      assert(!g.state.game.card?.word)
    }
  }
  concealed()
  await tv.getByText('2 Grinches!').waitFor()
  await skip()
  await until(() => family.every((g) => g.state.phase === 'clue'))
  for (const [i, g] of family.entries())
    g.send({
      type: 'clue',
      text: [
        'Unbelievably sparkly',
        'Silver moon',
        'Really warm',
        'A little bumpy',
        'Silly',
        'Old fashioned',
        'Surprisingly noisy',
      ][i],
    })
  await phone.locator('#clue').fill('Woolly')
  await click(phone, 'Submit clue')
  await tv.locator('.phase-debate').waitFor()
  await shot('debate', ['.case-notes', '.detective-note', '.word-board'])
  concealed()
  const culprit = bad[0].state.me
  for (const g of family) g.send({ type: 'accuse', id: g === bad[0] ? nice.state.me : culprit })
  await click(phone, 'Accuse ' + bad[0].state.players.find((p) => p.id === culprit).name)
  await until(() => guest.state.game.ready === 8)
  assert(!guest.state.game.locking)
  await skip()
  await tv.locator('.phase-unmask').waitFor()
  await shot('unmask', ['.case-notes'])
  concealed()
  await skip()
  await until(() => remotes.every((g) => g.state.phase === 'steal'))
  concealed()
  bad[0].ws.close()
  await until(() => guest.state.players.find((p) => p.id === culprit)?.connected === false)
  assert.equal(guest.state.phase, 'steal')
  await until(() => guest.state.phase === 'verdict', 10500)
  assert.equal(guest.state.game.secret, word)
  assert.equal(guest.state.game.result, 'caught')
  await tv.locator('.secret-reveal').waitFor()
  await shot('verdict')
  remotes.splice(remotes.indexOf(bad[0]), 1)
  await shelf()
  await add(code, 'Noelle', 10, false)
  console.log('PASS 8 players plus spectator, two bluffers, privacy, disconnected steal and couch host')
  await start('choir', 'setup')
  await shot('choir-setup', ['.choir-roster'])
  await skip()
  await tv.locator('.concert').waitFor()
  await delay(2200)
  await shot('choir', ['.concert'])
  await shelf()
  await start('snow', 'build')
  await skip()
  await tv.locator('.runway').waitFor()
  await skip()
  await tv.locator('.tv-contest').waitFor()
  await shot('snow', ['.tv-contest', '.contestants'])
  await shelf()
  await start('sleigh', 'pick')
  assert.equal(guest.state.rounds, 8)
  await shot('sleigh', ['.stage-cards'])
  await shelf()
  await start('doodle', 'sketch')
  await shot('sketch', ['.doodle-pins'])
  await skip()
  await until(() => remotes.every((g) => g.state.phase === 'wave'))
  const players = remotes.filter((g) => g !== guest)
  for (let round = 0; round < 11; round++) {
    for (const [i, g] of players.entries())
      g.send({ type: 'throw', aim: (i - 3) * 0.18, power: 0.33 + 0.14 * (round % 4), tap: false })
    await delay(284)
  }
  await shot('wave', ['.score-strip'])
  console.log('Spectator received', guest.flicks, 'tosses, including', guest.hits, 'hits')
  assert(guest.flicks >= 61)
  assert(guest.hits >= 19)
  await shelf()
  assert.deepEqual(errors, [])
  console.log('PASS 8-player tour, 77 flicks, lobby continuity and TV frame')
} finally {
  for (const g of remotes) g.ws.close()
  await browser.close()
}

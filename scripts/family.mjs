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
    send: (msg) => ws.send(JSON.stringify({ turn: guest.state?.turn, ...msg })),
  }
  remotes.push(guest)
  ws.on('open', () => guest.send({ type: 'join', name, avatar, isSpectator }))
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw)
    if (msg.type === 'error') errors.push(msg.message)
    if (msg.type === 'state') guest.state = msg.state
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
    if (selector === '.stage-cards') continue // paper corners have a slight tilt
    if (x > 5 || y > 5) errors.push(name + ' ' + selector + ' overflows')
  }
}
const skip = async () => {
  await click(tv, 'Skip')
  await delay(160)
}
async function start(id, phase) {
  await click(phone, 'Host Remote')
  await phone.locator('button.row-' + id).click()
  await phone.locator('button.row-' + id + '[aria-pressed=true]').waitFor()
  await click(phone, 'Start game')
  await tv.locator('.intro').waitFor()
  if (id === 'choir' && (await tv.locator('.ready-crew > span').count()) === 10) {
    await shot('intro-10', ['.intro', '.ready-crew'])
    assert.equal(await tv.locator('.timer').count(), 0)
  }
  await click(phone, "Got it — Let's Play! ▶")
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
  await start('stocking', 'pull')
  await until(() => guest.state.phase === 'decision')
  await shot('stocking', ['.stock-stage', '.vault-board'])
  await shelf()
  await start('sleigh', 'pick')
  assert.equal(guest.state.rounds, 8)
  await shot('sleigh', ['.stage-cards'])
  await shelf()
  await start('sketch', 'draw')
  await shot('sketch', ['.art-studio'])
  assert.equal(guest.state.game.prompt, undefined)
  assert.equal(new Set(remotes.filter((g) => g !== guest).map((g) => g.state.game.prompt.title)).size, 7)
  await phone.locator('.canvas-paper canvas').tap()
  await click(phone, 'Done')
  await skip()
  await until(() => guest.state.phase === 'bluff')
  for (const [i, g] of remotes.filter((g) => g !== guest).entries())
    g.send({ type: 'bluff', text: 'Penguin number ' + i + ' loves gingerbread' })
  await until(() => guest.state.phase === 'vote')
  await shot('vote', ['.sketch-choices'])
  assert.equal(guest.state.game.options.length, 8)
  await shelf()
  console.log('PASS 8-player tour, private drawing prompts, seven bluffs and TV frame')
  await add(code, 'Rudolph Junior', 9, false)
  await add(code, 'Aunt Sugarplum', 11, false)
  await start('sketch', 'draw')
  await phone.locator('.canvas-paper canvas').tap()
  await click(phone, 'Done')
  await skip()
  await until(() => guest.state.phase === 'bluff')
  for (const [i, g] of remotes.filter((g) => g !== guest).entries())
    g.send({ type: 'bluff', text: 'Grandma wrestling the Christmas turkey #' + (i + 1) })
  await until(() => guest.state.phase === 'vote')
  await shot('vote-10', ['.sketch-choices'])
  assert.equal(guest.state.game.options.length, 10)
  await shelf()
  await start('stocking', 'pull')
  await until(() => guest.state.phase === 'decision')
  assert.equal(await tv.locator('.vault-board > div > div').count(), 10)
  await shot('stocking-10', ['.stock-stage', '.vault-board > div'])
  await shelf()
  const singers = remotes.filter((g) => g !== guest)
  await phone.setViewportSize({ width: 375, height: 553 })
  for (const count of [10, 2, 1]) {
    for (const g of singers.slice(count - 1)) {
      if (!g.state.players.find((p) => p.id === g.state.me).isSpectator)
        g.send({ type: 'spectate', watch: true })
    }
    await until(() => guest.state.players.filter((p) => p.connected && !p.isSpectator).length === count)
    await start('choir', 'setup')
    await shot('choir-setup-' + count, ['.choir-roster'])
    await skip()
    await tv.locator('.concert').waitFor()
    await delay(2100)
    await shot('choir-' + count, ['.concert', '.music-board'])
    assert.equal(await tv.locator('.bell-track').count(), 3 * count)
    assert.equal(await tv.locator('.music-board.two-rows').count(), Number(count > 5))
    assert.equal(await phone.locator('.bell-track').count(), 3)
    const keys = await phone.locator('.three-bells').boundingBox()
    assert(keys && keys.y + keys.height < 553, 'Bells must fit on compact phone')
    if (count === 1) await phone.screenshot({ path: out + '/choir3-solo-compact.png' })
    await shelf()
  }
  assert.deepEqual(errors, [])
  console.log('PASS 10-player stocking, 1/2/8/10-player TV concerts and 375×553 phone bells')
} finally {
  for (const g of remotes) g.ws.close()
  await browser.close()
}

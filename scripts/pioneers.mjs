import { launchBrowser } from './browser.mjs'
import { runnerImport } from 'vite'
import { mkdir, readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

const origin = process.env.PARTY_ORIGIN ?? 'http://127.0.0.1:8787'
const output = process.env.PARTY_CAPTURE_DIR ?? '/tmp/north-pole-party-review'
await mkdir(output, { recursive: true })
const { resources, vertices, foundingSpots, foundingRoads, roadSpots, edges } = (
  await runnerImport('./src/shared/games/pioneers.ts', { configFile: false })
).module
const forbidden = ['cat' + 'an', 'sett' + 'lers']
for (const file of await readdir('dist', { recursive: true })) {
  const path = join('dist', file)
  if (!(await stat(path)).isFile()) continue
  const data = (await readFile(path, 'latin1')).toLowerCase()
  for (const word of forbidden) assert(!data.includes(word), 'Unexpected name in ' + file)
}
console.log('PASS production bundle names')
const browser = await launchBrowser()
const errors = []
const pages = []
const captures = new Set()
const mobile = [
  [375, 553],
  [375, 667],
  [390, 844],
  [430, 932],
]
const widescreen = [
  [1280, 720],
  [1920, 1080],
]
const size = ([width, height]) => ({ width, height })
const latest = (p) => p.evaluate(() => window.view)
const waitPhase = (p, phase) => p.waitForFunction((phase) => window.view?.phase === phase, phase)
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const click = (p, name) => btn(p, name).click()
const send = (p, c) =>
  p.evaluate((c) => window.wire.send(JSON.stringify({ ...c, turn: window.view.turn })), c)
const changed = (p, turn) => p.waitForFunction((t) => window.view.turn > t, turn)
async function skip(p) {
  const { turn } = await latest(p)
  await send(p, { type: 'next' })
  await changed(p, turn)
}
function privacy(packet, tv) {
  if (packet.type === 'error') throw Error(packet.message)
  const state = packet.state,
    g = state?.game
  if (g?.id !== 'pioneers') return
  const { mine, ...rest } = g
  const seat = g.seats.findIndex((s) => s.id === state.me)
  if (tv || seat < 0) assert.equal(mine, undefined)
  else {
    assert.equal(mine.seat, seat)
    assert.equal(
      g.seats[seat].hand,
      Object.values(mine.cards).reduce((a, b) => a + b, 0),
    )
    assert.equal(
      g.seats[seat].dev,
      Object.values(mine.dev).reduce((a, b) => a + b, 0),
    )
    if (mine.swipe) {
      const e = g.log.find((d) => d.seq === mine.swipe.seq)
      if (e) {
        assert.equal(e.kind, 'robber')
        assert.equal(mine.swipe.gained ? e.seat : e.from, seat)
        assert.equal(mine.swipe.seat, mine.swipe.gained ? e.from : e.seat)
      }
    }
  }
  assert(Number.isInteger(g.deck))
  // Numeric deck and development counts are public. Card objects never are.
  JSON.stringify({ ...state, game: rest }, (k, v) => {
    if (['cards', 'swipe', 'fresh', 'bank'].includes(k)) throw Error('Unexpected private field ' + k)
    if (k === 'dev' || k === 'deck') assert(Number.isInteger(v))
    return v
  })
}
async function client(tv = false) {
  const p = await browser.newPage({
    viewport: size(tv ? widescreen[0] : mobile[0]),
    hasTouch: !tv,
    isMobile: !tv,
    deviceScaleFactor: tv ? 1 : 2,
  })
  pages.push(p)
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().split('?')[0].slice(0, 220))
  })
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      try {
        privacy(JSON.parse(payload), tv)
      } catch (e) {
        errors.push(e.message)
      }
    }),
  )
  await p.addInitScript(() => {
    window.sent = []
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args)
        window.wire = this
        this.addEventListener('message', (e) => {
          const msg = JSON.parse(e.data)
          if (msg.type === 'state') window.view = msg.state
          if (msg.type === 'cheer') window.cheered = true
        })
      }
      send(value) {
        window.sent.push(JSON.parse(value).type)
        super.send(value)
      }
    }
  })
  return p
}
async function fit(p) {
  const data = await p.evaluate(async () => {
    await document.fonts.ready
    await new Promise(requestAnimationFrame)
    const d = document.documentElement
    const clipped = [
      ...document.querySelectorAll(
        '.pn-phone button,.pn-table button,.pn-setup button,.phone-top button,.tv-header button,.pn-table aside,.pn-events',
      ),
    ]
      .filter(
        (el) =>
          !el.closest('.pn-keys') &&
          el.clientWidth > 0 &&
          (el.scrollWidth - el.clientWidth > 1 || el.scrollHeight - el.clientHeight > 1),
      )
      .map((el) => el.innerText)
    return { width: d.scrollWidth - innerWidth, height: d.scrollHeight - innerHeight, clipped }
  })
  assert.deepEqual(data, { width: 0, height: 0, clipped: [] }, JSON.stringify([p.viewportSize(), data]))
}
async function capture(p, label) {
  await fit(p)
  const path = join(output, 'pioneers-' + label + '.png')
  await p.screenshot({ path })
  assert((await stat(path)).size > 10000)
  captures.add(label)
}
async function room(n, screen = false, timed = false) {
  const host = await client(screen)
  await host.goto(origin)
  if (screen) await click(host, 'Host on a TV Screen')
  else await host.locator('.create-phone').tap()
  await waitPhase(host, 'lobby')
  const { code } = await latest(host)
  const phones = screen ? [] : [host]
  if (timed) {
    await send(host, { type: 'settings', pace: 'timed' })
    await host.waitForFunction(() => window.view.settings.pace === 'timed')
  }
  for (let i = phones.length; i < n; i++) {
    const p = await client()
    await p.goto(origin + '/?room=' + code)
    await p.locator('.avatar-grid button').nth(i).click()
    await p.locator('#name').fill(['Mia', 'Olive', 'Theo', 'Leo', 'Rae'][i])
    await click(p, 'Join ' + code)
    await waitPhase(p, 'lobby')
    phones.push(p)
  }
  await host.waitForFunction((n) => window.view.players.length === n, n)
  await host.locator('.row-pioneers').click()
  await host.locator('.row-pioneers[aria-pressed=true]').waitFor()
  await click(host, 'Start game')
  await host.locator('.intro-start').click()
  await host.locator('.pn-setup').waitFor()
  const byId = new Map(await Promise.all(phones.map(async (p) => [(await latest(p)).me, p])))
  const at = async (i) => {
    const { game, turn } = await latest(host)
    const p = byId.get(game.seats[i ?? game.active].id)
    await p.waitForFunction((t) => window.view.turn >= t, turn)
    return p
  }
  const start = async () => {
    await click(host, 'Start game')
    await waitPhase(host, 'settle')
  }
  return { host, phones, at, start }
}
async function timedRoom() {
  const { host, at, start } = await room(2, false, true)
  await click(host, 'Off')
  await start()
  await host.locator('.phone-top .clock').waitFor()
  while ((await latest(host)).phase === 'settle') await skip(host)
  await skip(host)
  if ((await latest(host)).phase === 'robber') await skip(host)
  const active = await at()
  const before = await latest(active)
  assert.equal(before.phase, 'build')
  assert.equal(before.phaseEndsAt - before.phaseStartedAt, 120000)
  const give = Object.keys(before.game.mine.cards).find((k) => before.game.mine.cards[k])
  assert(give)
  await click(active, 'Trade')
  await click(active, 'Players')
  await click(active, 'You give add ' + give)
  await click(active, 'You get add ' + resources.find((k) => k !== give))
  await click(active, 'Send offer')
  await waitPhase(active, 'trade')
  const offer = await latest(active)
  assert.equal(offer.phaseEndsAt - offer.phaseStartedAt, 30000)
  await delay(1100)
  await click(active, 'Close offer')
  await waitPhase(active, 'build')
  const resume = await latest(active)
  assert.equal(resume.phaseEndsAt - resume.phaseStartedAt, before.phaseEndsAt - offer.phaseStartedAt)
  console.log('PASS Classic Timed clock and trade pause. Waiting for the real build deadline.')
  await host.waitForFunction((i) => window.view.game.active !== i, before.game.active, {
    timeout: 132000,
  })
  const after = await latest(host)
  assert.equal(after.phase, 'roll')
  assert(after.phaseStartedAt >= resume.phaseEndsAt)
  console.log('PASS Classic Timed build timeout ends the turn')
}
async function solo() {
  const { host, start } = await room(1)
  assert(await btn(host, 'Needs 2 players').isDisabled())
  await click(host, '8 Quick')
  await fit(host)
  await start()
  assert.equal((await latest(host)).tvConnected, false)
  assert.equal((await latest(host)).game.seats.filter((s) => s.bot).length, 3)
  let auto = 0
  while ((await latest(host)).phase === 'settle') {
    const { game, turn } = await latest(host)
    if (game.active === game.mine.seat) await skip(host)
    else {
      await changed(host, turn)
      auto++
    }
  }
  assert.equal(auto, 6)
  await host.waitForFunction(
    () => window.view.phase === 'roll' && window.view.game.active === window.view.game.mine.seat,
    null,
    { timeout: 30000 },
  )
  await click(host, 'Roll the dice')
  await host.waitForFunction(() => window.view.phase !== 'roll')
  if ((await latest(host)).phase === 'robber') await skip(host)
  await click(host, 'End turn')
  await waitPhase(host, 'roll')
  const bot = (await latest(host)).game.active
  await host.getByRole('button', { name: /^Hurry / }).click()
  await host.waitForFunction((i) => window.view.game.active !== i, bot, { timeout: 2000 })
  assert.equal((await latest(host)).game.options.target, 8)
  console.log('PASS solo Quick, three automatic bots, human turn and Hurry')
}
async function watch() {
  const { host, phones, start } = await room(5)
  const guest = phones[4]
  await guest.getByText('Rae watch this one').waitFor()
  await start()
  await guest.locator('.pn-watch').waitFor()
  assert.equal((await latest(guest)).game.mine, undefined)
  assert.deepEqual(await guest.locator('.pn-actions button').allTextContents(), ['Costs ?'])
  assert.equal(await guest.locator('.pn-call button,.pn-keys button').count(), 0)
  await fit(guest)
  await click(guest, 'Costs ?')
  await guest.getByText('How to win').waitFor()
  await click(guest, 'Close')
  await guest.locator('.cheer-bar button').first().tap()
  await host.waitForFunction(() => window.cheered)
  console.log('PASS fifth phone, public rules and live cheering')
}
const coord = (p, id) =>
  p.locator('.pn-spot[data-spot="' + id + '"]').evaluate((el) => {
    const { x, y } = new DOMPoint(el.cx.baseVal.value, el.cy.baseVal.value).matrixTransform(
      el.getScreenCTM(),
    )
    return { x, y }
  })
async function touch(p, id) {
  const { x, y } = await coord(p, id)
  await p.touchscreen.tap(x, y)
}
async function accuracy(p) {
  await p.emulateMedia({ reducedMotion: 'reduce' })
  const legal = foundingSpots((await latest(p)).game.board)
  const keys = p.locator('.pn-keys button')
  assert.equal(await keys.count(), legal.length)
  await keys.first().focus()
  for (let i = 0; i < legal.length; i++) {
    if (i) await p.keyboard.press('Tab')
    assert(
      await keys
        .nth(i)
        .evaluate((el) => document.activeElement === el && el.innerText.startsWith('Corner:')),
    )
  }
  await p.keyboard.press('Enter')
  await btn(p, 'Undo').waitFor()
  await click(p, 'Undo')
  const css = await p
    .locator('.pn-spot')
    .first()
    .evaluate((el) => getComputedStyle(el).animationName)
  assert.equal(css, 'none')
  const client = await p.context().newCDPSession(p)
  const down = (x, y) =>
    client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  const up = () => client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  // Exercise every legal vertex with actual Chrome touch input, including
  // coast corners. Undo is local, so all 432 taps use the original board.
  for (const id of legal) {
    const { x, y } = await coord(p, id)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      await down(x + 12 * Math.cos(a), y + 12 * Math.sin(a))
      if (!i && !id) await p.locator('.pn-loupe').waitFor()
      await up()
      const selection = await p.evaluate(() => {
        const chosen = [...document.querySelectorAll('.pn-spot')].map((el) => Number(el.dataset.spot))
        document.querySelector('.pn-actions button').click()
        return chosen
      })
      assert.deepEqual(
        selection,
        vertices[id].edges,
        'Incorrect selection for corner ' + id + ' direction ' + i,
      )
    }
  }
  await client.detach()
  assert(!(await p.evaluate(() => window.sent.includes('pioneersFound'))))
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  console.log('PASS 54 keyboard targets, 432 off-center touches, loupe, reduced motion and unsent Undo')
}
async function layouts(tv, phone) {
  for (const theme of [
    'christmas',
    'halloween',
    'spring',
    'summer',
    'newyears',
    'thanksgiving',
    'general',
  ]) {
    await send(tv, { type: 'settings', theme })
    await Promise.all(
      [
        [tv, widescreen],
        [phone, mobile],
      ].map(async ([p, sizes]) => {
        await p.waitForFunction((t) => document.documentElement.dataset.theme === t, theme)
        for (const s of sizes) {
          await p.setViewportSize(size(s))
          await fit(p)
        }
      }),
    )
    if (theme === 'christmas' || theme === 'halloween') await capture(tv, 'theme-' + theme + '-tv')
  }
  await phone.setViewportSize(size(mobile[2]))
  console.log('PASS seven themes at four phone and two TV sizes')
}
async function drop(p, tv, long) {
  const before = await latest(p),
    url = p.url()
  await p.goto('about:blank')
  if (long) {
    const start = Date.now()
    await tv.waitForFunction((i) => window.view.game.seats[i].away, before.game.active)
    await tv.waitForFunction((i) => window.view.game.active !== i, before.game.active, {
      timeout: 55000,
    })
    assert(Date.now() - start >= 44_500, 'Chill autopilot acted too soon')
  } else await delay(350)
  await p.goto(url)
  await p.locator('.pn-phone').waitFor()
  const after = await latest(p)
  const { coveredAt, ...mine } = after.game.mine
  assert.deepEqual(mine, before.game.mine)
  if (long) {
    assert(coveredAt)
    await p.getByText('Autopilot played for you while you were away.').waitFor()
  } else assert.equal(coveredAt, undefined)
  assert.deepEqual(after.game.board, before.game.board)
  if (!long) {
    assert.equal(after.phase, before.phase)
    assert.equal(after.turn, before.turn)
    assert.deepEqual(after.game.log, before.game.log)
  } else assert.equal(after.phase, 'roll')
}
async function robber() {
  const { host, at, start } = await room(2)
  await click(host, 'Off')
  await start()
  // Play until the first seven. Actual rolls reset the idle-turn counter.
  for (let i = 0; i < 120; i++) {
    const { phase, turn } = await latest(host)
    if (phase === 'robber') break
    if (phase === 'roll') {
      await send(await at(), { type: 'pioneersRoll' })
      await changed(host, turn)
    } else await skip(host)
  }
  assert.equal((await latest(host)).phase, 'robber')
  const p = await at()
  await p.locator('.pn-spot.tile').first().waitFor()
  const valid = await p.locator('.pn-spot.tile').evaluateAll(
    (rings) =>
      rings.filter((el) => {
        const token = document.querySelector('[data-hex="' + el.dataset.spot + '"] .pn-token')
        if (!token) return false
        const c = new DOMPoint(0, 0)
          .matrixTransform(token.parentNode.getCTM())
          .matrixTransform(el.getCTM().inverse())
        const style = getComputedStyle(el)
        return (
          Math.hypot(c.x - el.cx.baseVal.value, c.y - el.cy.baseVal.value) < 0.01 &&
          el.r.baseVal.value === 46 &&
          style.fillOpacity === '0' &&
          style.stroke === 'rgb(255, 203, 53)' &&
          parseFloat(style.strokeWidth) === 9
        )
      }).length,
  )
  assert.equal(valid, 18)
  await fit(p)
  await p.setViewportSize(size(mobile[2]))
  await capture(p, 'robber-phone')
  await touch(p, Number(await p.locator('.pn-spot.tile').first().getAttribute('data-spot')))
  await p.locator('.pn-spot.tile.selected').waitFor()
  console.log('PASS all 18 number tokens clear of gold robber rings and touch selection')
}
async function compactProposal(p) {
  const measurements = await p.locator('.pn-piles').evaluate((el) => {
    const dialog = el.closest('dialog')
    return {
      overflow: dialog.scrollHeight - dialog.clientHeight,
      buttons: [...el.querySelectorAll('button')].every(
        (b) => b.offsetHeight >= 44 && b.offsetWidth >= 44,
      ),
      hand: !!dialog.querySelector('.pn-hand'),
      visible: dialog.querySelector('.pn-submit').getBoundingClientRect().bottom <= innerHeight,
    }
  })
  assert.deepEqual(measurements, { overflow: 0, buttons: true, hand: true, visible: true })
}
async function main() {
  const { host: tv, phones, at, start } = await room(4, true)
  const [host, guest] = phones
  await host.locator('.pn-setup').waitFor()
  assert(await btn(guest, '8 Quick').isDisabled())
  await click(host, '8 Quick')
  await guest.waitForFunction(() => window.view.game?.options.target === 8)
  await click(host, '10 Classic')
  await click(host, 'Random')
  await tv.waitForFunction(() => window.view.game.options.board === 'random')
  await click(host, 'Balanced')
  await tv.waitForFunction(() => window.view.game.options.board === 'balanced')
  const prev = JSON.stringify((await latest(tv)).game.board)
  await click(host, 'Balanced')
  await tv.waitForFunction((b) => JSON.stringify(window.view.game.board) !== b, prev)
  // Reserve an inland corner giving the first player materials to build a
  // road, plus a third card to trade. No roll or deal is mocked.
  let reserve
  for (let n = 0; n < 30; n++) {
    const board = (await latest(tv)).game.board
    reserve = vertices.find((v) => {
      const land = v.hexes.map((h) => board.terrain[h])
      return (
        land.length === 3 && land.includes('brick') && land.includes('wood') && !land.includes('desert')
      )
    })
    if (reserve) break
    await click(tv, 'Shuffle island')
    await tv.waitForFunction((b) => JSON.stringify(window.view.game.board) !== b, JSON.stringify(board))
  }
  assert(reserve)
  await fit(host)
  await tv.setViewportSize(size(widescreen[1]))
  await capture(tv, 'setup-tv')
  await start()
  for (let i = 0; i < 8; i++) {
    const p = await at()
    await p.locator('.pn-spot').first().waitFor()
    const { game, turn } = await latest(p)
    if (i === 0) {
      await p.setViewportSize(size(mobile[2]))
      await capture(p, 'found-phone')
      await p.setViewportSize(size(mobile[0]))
      await accuracy(p)
    }
    const options = foundingSpots(game.board).filter(
      (v) => reserve.id !== v && !reserve.near.includes(v),
    )
    const quality = (v) =>
      new Set(vertices[v].hexes.map((h) => game.board.terrain[h]).filter((k) => k !== 'desert')).size
    const vertex = i === 7 ? reserve.id : options.sort((a, b) => quality(b) - quality(a))[0]
    const edge = foundingRoads(game.board, vertex)[0]
    await touch(p, vertex)
    await touch(p, edge)
    if (i === 0) {
      await click(p, 'Undo')
      assert.equal((await latest(tv)).turn, turn)
      assert.equal(await p.locator('.pn-spot').count(), 54)
      await touch(p, vertex)
      await touch(p, edge)
    }
    await click(p, 'Settle here')
    await changed(tv, turn)
    assert.equal((await latest(tv)).game.board.roads[edge], game.active)
  }
  await waitPhase(tv, 'roll')
  const p = await at(),
    rival = await at(1)
  await click(rival, 'View development cards')
  await rival.getByRole('heading', { name: 'Development cards' }).waitFor()
  await p.setViewportSize(size(mobile[2]))
  assert.equal(await p.locator('.pn-call button').count(), 0)
  await click(p, 'Roll the dice')
  await tv.waitForFunction(() => window.view.phase !== 'roll')
  if ((await latest(tv)).phase === 'robber') {
    await p.locator('.pn-spot').first().waitFor()
    const g = (await latest(p)).game
    const id = g.board.terrain.findIndex((_, h) => h !== g.board.robber)
    await touch(p, id)
    if (await p.locator('.pn-victims button').count())
      await p.locator('.pn-victims button').first().click()
    await p.locator('.pn-actions .pn-go').click()
  }
  await waitPhase(tv, 'build')
  await btn(p, 'Build').waitFor()
  await rival.getByRole('heading', { name: 'Development cards' }).waitFor()
  await click(rival, 'Close')
  console.log('PASS off-turn development cards stay open across a roll')
  await layouts(tv, p)
  await capture(tv, 'main-tv')
  await capture(p, 'main-phone')
  await click(p, 'Costs ?')
  await capture(p, 'costs-phone')
  await click(p, 'Close')
  await drop(p, tv, false)
  const before = await latest(p)
  const road = roadSpots(before.game.board, 0)[0]
  assert(edges[road])
  await click(p, 'Build')
  await fit(p)
  await p.locator('.pn-actions button').filter({ hasText: 'Road' }).click()
  await touch(p, road)
  await click(p, 'Build here')
  await Promise.all([changed(p, before.turn), changed(tv, before.turn)])
  assert.equal((await latest(tv)).game.board.roads[road], 0)
  const current = (await latest(p)).game
  const give = resources.find((k) => current.mine.cards[k])
  let other, want
  for (let i = 1; i < 4; i++) {
    other = await at(i)
    const hand = (await latest(other)).game.mine.cards
    want = resources.find((k) => k !== give && hand[k])
    if (want) break
  }
  assert(give && want)
  await p.setViewportSize(size(mobile[0]))
  await click(p, 'Trade')
  await click(p, 'Players')
  await click(p, 'You give add ' + give)
  assert(await btn(p, 'You get add ' + give).isDisabled())
  await click(p, 'You get add ' + want)
  await compactProposal(p)
  await click(p, 'Send offer')
  await waitPhase(tv, 'trade')
  await tv.locator('.pn-events.trading').waitFor()
  await btn(other, 'Counter').waitFor()
  assert.equal(await other.locator('.pn-sheet .pn-card.involved').count(), 2)
  assert.equal(await other.locator('.pn-sheet .pn-card').count(), 6)
  await p.locator('.pn-sheet .pn-hand').waitFor()
  const decliner = phones.find((phone) => phone !== p && phone !== other)
  await click(decliner, 'No thanks')
  await decliner.locator('.pn-sheet').waitFor({ state: 'hidden' })
  await capture(other, 'trade-phone')
  for (const text of ['Accept', 'Counter', 'No thanks'])
    assert((await btn(other, text).boundingBox()).height >= 56)
  await click(other, 'Counter')
  await click(other, 'You give add ' + want)
  await click(other, 'You get add ' + give)
  await compactProposal(other)
  await click(other, 'Send counter')
  await click(p, 'Take this deal')
  await waitPhase(p, 'build')
  const after = (await latest(p)).game
  assert.equal(after.mine.cards[give], current.mine.cards[give] - 1)
  assert.equal(after.mine.cards[want], current.mine.cards[want] + 1)
  assert.equal(after.log.at(-1).kind, 'trade')
  await waitPhase(tv, 'build')
  await other.getByText('Deal! You got 1 ' + give + ' for 1 ' + want).waitFor()
  await other.locator('.pn-call small').filter({ hasText: 'traded with' }).waitFor()
  await drop(p, tv, true)
  console.log('PASS four phones, TV, founding, roll, build, counter, deal and short and long reconnects')
}
try {
  await Promise.all([timedRoom(), solo(), watch(), robber(), main()])
  assert.equal(captures.size, 9)
  assert.deepEqual(errors, [])
  console.log('PASS all socket privacy and browser checks')
} catch (e) {
  console.log(errors.slice(0, 10))
  for (const p of pages) {
    if (!p.isClosed())
      console.log(
        p.url(),
        (
          await p
            .locator('body')
            .innerText({ timeout: 1000 })
            .catch(() => '')
        ).slice(0, 300),
      )
  }
  throw e
} finally {
  await browser.close()
}

import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { launchBrowser } from './browser.mjs'

// Use a fresh port and a disposable local SQLite store. This check never
// touches the running development server or its rooms.
const probe = createServer().listen(0, '127.0.0.1')
await once(probe, 'listening')
const port = probe.address().port
const origin = 'http://127.0.0.1:' + port
probe.close()
await once(probe, 'close')
const store = await mkdtemp(join(tmpdir(), 'party-recovery-'))
let wrangler
async function start() {
  let logs = ''
  const child = spawn(
    process.execPath,
    [
      'node_modules/wrangler/bin/wrangler.js',
      'dev',
      '--local',
      '--ip',
      '127.0.0.1',
      '--port',
      String(port),
      '--inspector-port',
      '0',
      '--persist-to',
      store,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } },
  )
  wrangler = child
  child.stdout.on('data', (chunk) => (logs += chunk))
  child.stderr.on('data', (chunk) => (logs += chunk))
  for (let attempt = 0; attempt < 120 && child.exitCode === null; attempt++) {
    try {
      const r = await fetch(origin, { signal: AbortSignal.timeout(1000) })
      if (r.ok) return
    } catch {
      /* still opening the port */
    }
    await delay(100)
  }
  throw Error('Unable to start the isolated Worker. ' + logs.slice(-1000))
}
async function stop() {
  if (!wrangler || wrangler.exitCode !== null || wrangler.signalCode !== null) return
  const done = once(wrangler, 'exit')
  wrangler.kill('SIGINT')
  await done
}
const browser = await launchBrowser()
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const phones = await Promise.all(
  Array.from({ length: 3 }, () =>
    browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
  ),
)
const [host] = phones
const pages = [tv, ...phones]
async function restart() {
  await stop()
  await Promise.all(pages.map((p) => p.locator('.toast').waitFor({ timeout: 8000 })))
  await start()
  await Promise.all(pages.map((p) => p.locator('.toast').waitFor({ state: 'hidden', timeout: 14000 })))
  // Drop the in-memory image cache and any transient private UI.
  await Promise.all(pages.map((p) => p.reload()))
}
const role = async (p) => {
  await click(p, 'Peek at role')
  const value = await p.locator('.role-face').textContent()
  await click(p, 'Hide role')
  return value
}
try {
  await start()
  for (const page of pages) page.setDefaultTimeout(9000)
  await tv.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', (event) => {
          const packet = JSON.parse(event.data)
          if (packet.type === 'state' && packet.state.phase === 'racing')
            window.raceStart = packet.state.phaseStartedAt
          if (packet.type === 'kartFrame') {
            window.firstKartFrame ??= packet
            window.kartFrame = packet
          }
        })
      }
    }
  })
  await tv.goto(origin)
  await click(tv, 'Host on a TV Screen')
  const code = await tv.locator('.room-code').textContent()
  for (const [i, p] of phones.entries()) {
    await p.goto(origin + '/?room=' + code)
    await p.locator('.avatar-grid button').nth(i).click()
    await click(p, 'Join ' + code)
    await p.locator('.green-room').waitFor()
  }
  await click(tv, 'Start game')
  await click(tv, "Got it — Let's Play! ▶")
  const prompts = await Promise.all(phones.map((p) => p.locator('.secret-prompt h2').textContent()))
  for (const [i, p] of phones.entries()) {
    await p.locator('.paint-colors button').nth(i).tap()
    await p.locator('.canvas-paper canvas').tap()
    await click(p, 'Done')
  }
  const captions = await Promise.all(
    phones.map((p) => p.locator('.art-display figcaption').textContent()),
  )
  const index = captions.indexOf('Your masterpiece!')
  assert(index >= 0)
  await click(tv, 'Skip')
  for (const [i, p] of phones.entries()) if (i !== index) await click(p, prompts[index])
  await tv.locator('.reveal-title').waitFor()
  await click(tv, 'Next')
  await tv.getByText('Write a bluff!').waitFor()
  const stamp = await host.locator('.art-frame').getAttribute('src')
  assert(stamp.startsWith('data:image/png;base64,'))
  const points = Number(await host.locator('.my-score').textContent())
  assert(points > 0)
  await restart()
  await tv.getByText('Write a bluff!').waitFor()
  assert.equal(await host.locator('.art-frame').getAttribute('src'), stamp)
  assert.equal(Number(await host.locator('.my-score').textContent()), points)
  await host.getByRole('button', { name: 'Host Remote' }).waitFor()
  console.log('PASS Worker restart, automatic reconnection, identical PNG, score and host controls')
  await click(tv, 'Shelf')
  await click(tv, 'Back to shelf')
  await tv.locator('.row-grinch').click()
  await tv.locator('.row-grinch[aria-pressed=true]').waitFor()
  await click(tv, 'Start game')
  await click(tv, "Got it — Let's Play! ▶")
  await tv.locator('.phase-deal').waitFor()
  await click(tv, 'Next')
  await host.locator('#clue').fill('Shiny')
  await click(host, 'Submit clue')
  await host.locator('.saved-clue').waitFor()
  const before = await Promise.all(phones.map(role))
  assert.equal(before.filter((text) => text.includes('detective!')).length, 2)
  await restart()
  await tv.locator('.phase-clue').waitFor()
  await host.locator('.saved-clue').waitFor()
  assert.deepEqual(await Promise.all(phones.map(role)), before)
  assert.equal(await tv.getByText('Shiny', { exact: true }).count(), 0)
  assert((await host.locator('.saved-clue').textContent()).includes('Shiny'))
  console.log('PASS second restart, same private roles and secret, private clue and active phase')
  await click(tv, 'Shelf')
  await click(tv, 'Back to shelf')
  await tv.locator('.row-kart').click()
  await tv.locator('.row-kart[aria-pressed=true]').waitFor()
  await click(tv, 'Start game')
  await click(tv, "Got it — Let's Play! ▶")
  await click(tv, 'Start race')
  await tv.waitForFunction(() => window.kartFrame?.poses[0][0] > 0.14, null, { timeout: 20000 })
  const race = await tv.evaluate(() => ({ ...window.kartFrame, start: window.raceStart }))
  await restart()
  await Promise.all(phones.map((p) => p.locator('.k-stick').waitFor()))
  await tv.waitForFunction((travel) => window.kartFrame?.poses[0][0] > travel + 0.02, race.poses[0][0], {
    timeout: 14000,
  })
  const restored = await tv.evaluate(() => ({ ...window.firstKartFrame, start: window.raceStart }))
  assert.equal(restored.turn, race.turn)
  assert(restored.start >= race.start)
  assert.equal(restored.endsAt - race.endsAt, restored.start - race.start)
  assert.equal(restored.endsAt - restored.start, 120000)
  assert.equal(restored.poses.length, 6)
  // The last durable checkpoint can be up to two seconds behind the relay.
  assert(restored.poses[0][0] > race.poses[0][0] - 0.1)
  console.log('PASS third restart, kart checkpoint, paused race clock and live six-racer relay')
} finally {
  await browser.close()
  await stop()
  await rm(store, { recursive: true, force: true })
}

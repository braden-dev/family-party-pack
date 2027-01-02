import { launchBrowser } from './browser.mjs'
import { runnerImport } from 'vite'
import { mkdir, readdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const origin = process.env.PARTY_ORIGIN ?? 'http://127.0.0.1:8787'
const output = process.env.PARTY_CAPTURE_DIR ?? '/tmp/north-pole-party-review'
const games = (process.env.PARTY_CLASSICS ?? 'feud wheel taboo trivia').split(' ')
await mkdir(output, { recursive: true })

// Only the Node test driver reads the answer decks. Nothing below injects
// private data or a test hook into a shipped page or Worker.
const deck = async (name) =>
  (await runnerImport('./src/worker/decks/' + name + '.deck.ts', { configFile: false })).module
const { feudBoards } = await deck('feud')
const { puzzles, tossUps } = await deck('wheel')
const { tabooCards } = await deck('taboo')
const { triviaQuestions } = await deck('trivia')
const js = (
  await Promise.all(
    (await readdir('dist/assets'))
      .filter((f) => f.endsWith('.js'))
      .map((f) => readFile('dist/assets/' + f, 'utf8')),
  )
).join('\n')
for (const specimen of [
  ...feudBoards.map((b) => b.prompt),
  ...[...tossUps, ...puzzles].map((p) => p.text),
  ...tabooCards.map((c) => JSON.stringify(c.forbidden)),
  ...triviaQuestions.flatMap((q) => [q.prompt, q.funFact]),
])
  assert(!js.includes(specimen), 'Private deck data shipped with the client')
console.log('PASS production assets contain no decks')

const browser = await launchBrowser()
const errors = []
const clients = []
const phones = []
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const latest = (page) => page.evaluate(() => window.probe.state)
const phase = (page, name) => page.waitForFunction((name) => window.probe.state?.phase === name, name)
const button = (page, name) => page.getByRole('button', { name, exact: true })
const click = (page, name) => button(page, name).click()
const tap = (page, name) => button(page, name).tap()
const byId = (id) => phones.find((client) => client.id === id).page
const visibleLetters = (game) => game.rows.map((row) => row.text).join(' ')
const possibilities = (deck, game) => {
  const mask = visibleLetters(game)
  return deck.filter(
    ({ category, text }) =>
      category === game.category &&
      text.length === mask.length &&
      [...mask].every((l, i) => l === '_' || l === text[i]),
  )
}

async function client(name, phone = false) {
  const page = await browser.newPage({
    viewport: phone ? { width: 375, height: 553 } : { width: 1280, height: 720 },
    hasTouch: phone,
    isMobile: phone,
    deviceScaleFactor: 1,
  })
  clients.push({ name, page })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(name + ' page ' + e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(name + ' console ' + m.text().slice(0, 300))
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(name + ' HTTP ' + r.status() + ' ' + new URL(r.url()).pathname)
  })
  await page.addInitScript(() => {
    const p = (window.probe = { history: [], audio: [], tones: [], errors: [] })
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', (evt) => {
          const data = JSON.parse(evt.data)
          if (data.type === 'state') {
            p.state = data.state
            p.history.push(data.state)
          }
          if (data.type === 'error') p.errors.push(data.message)
        })
      }
    }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      p.audio.push(new URL(this.src).pathname)
      return play.call(this)
    }
    const oscillator = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () {
      const o = oscillator.call(this)
      const freq = o.frequency.setValueAtTime.bind(o.frequency)
      o.frequency.setValueAtTime = (value, at) => {
        p.tones.push({ value, at })
        return freq(value, at)
      }
      return o
    }
  })
  return page
}
async function fit(page, name) {
  await page.evaluate(() => document.fonts.ready)
  const metrics = await page.evaluate(() => {
    const d = document.documentElement
    const clipped = [
      ...document.querySelectorAll(
        '.classic-phone button,.classic-tv h1,.classic-tv h2,.trivia-option b,.feud-tile span,.game-copy h3',
      ),
    ]
      .filter((e) => e.clientWidth > 0 && e.scrollWidth - e.clientWidth > 1)
      .map((e) => e.innerText)
    return { width: d.scrollWidth - innerWidth, height: d.scrollHeight - innerHeight, clipped }
  })
  // Phones scroll vertically to fit the shared stage and private controller.
  if (metrics.width > 1 || (page === tv && metrics.height > 2) || metrics.clipped.length)
    errors.push(name + ' exceeds viewport ' + JSON.stringify(metrics))
  return metrics
}
async function capture(page, name, wait = 500) {
  await sleep(wait)
  const bounds = await fit(page, name)
  await page.screenshot({ path: output + '/' + name + '.png' })
  console.log(name, bounds)
}
const tv = await client('TV')
const allPhases = (name) => Promise.all(clients.map(({ page }) => phase(page, name)))
async function waitMusic(name) {
  await tv.waitForFunction((name) => window.probe.audio.at(-1) === '/audio/' + name + '.mp3', name)
}
async function changed(from) {
  await tv.waitForFunction((t) => window.probe.state.turn > t, from)
}
async function skip() {
  const turn = (await latest(tv)).turn
  await tv.locator('.tv-controls .host-actions button').first().click()
  await changed(turn)
}
async function shelf() {
  if ((await latest(tv)).phase === 'awards') await click(tv, 'Back to game shelf')
  else {
    await click(tv, 'Shelf')
    await click(tv, 'Back to shelf')
  }
  await allPhases('lobby')
}
async function start(game, first) {
  await tv.locator('.row-' + game).click()
  await tv.locator('.row-' + game + '[aria-pressed=true]').waitFor()
  await click(tv, 'Start game')
  await allPhases('intro')
  assert.equal((await latest(tv)).phaseEndsAt, null)
  assert.equal(await tv.locator('.step-card').count(), 3)
  assert.equal(await tv.locator('.stakes').count(), 0)
  await waitMusic(game === 'taboo' ? 'sneaky' : 'action')
  await capture(tv, game + '-intro-tv', 910)
  for (const { page } of phones) {
    assert.equal(await page.locator('.phone-intro p').count(), 3)
    await fit(page, game + ' intro')
  }
  await tv.locator('.intro-start').click()
  await allPhases(first)
}
async function checkShelf() {
  await tv.locator('.row-feud').click()
  await tv.locator('.row-feud[aria-pressed=true]').waitFor()
  for (const width of [1280, 1440]) {
    await tv.setViewportSize({ width, height: (width * 9) / 16 })
    await capture(tv, width === 1280 ? 'v3-lobby-shelf-720' : 'v3-lobby-shelf')
    const rects = await tv
      .locator('.game-row')
      .evaluateAll((nodes) => nodes.map((x) => x.getBoundingClientRect().toJSON()))
    assert.equal(rects.length, 11)
    assert.equal(new Set(rects.map((r) => Math.round(r.left))).size, 2)
    assert(rects.every((r) => r.top > 0 && r.width > 0 && r.height > 58 && r.right <= width))
    const start = (await tv.locator('.start').boundingBox()).y
    assert(rects.every((r) => r.bottom < start))
    for (let i = 0; i < rects.length - 2; i++) assert(rects[i].bottom < rects[i + 2].top)
  }
  const host = phones[0].page
  await capture(host, 'v3-lobby-phone')
  await host.locator('.remote-shelf').waitFor()
  assert.equal(await host.locator('.remote-shelf .game-row').count(), 11)
  await host.locator('.remote-shelf .row-grinch').tap()
  await host.locator('.mode-choice').waitFor()
  await fit(host, 'Grinch options')
  await host.locator('.remote-shelf .row-feud').tap()
  await tap(host, 'Host Remote')
  // Only the original TV browser can open the display in a TV-hosted room.
  assert.equal(await host.locator('.open-tv').count(), 0)
  await host.getByText(/browser that created this room/).waitFor()
  await capture(host, 'v3-host-remote')
  await tap(host, 'Close')
  await tv.setViewportSize({ width: 1280, height: 720 })
}
async function feud() {
  await start('feud', 'faceoff')
  const { game: g } = await latest(tv)
  const board = feudBoards.find((b) => b.prompt === g.prompt)
  assert(board)
  const answer = (i) => board.answers[i].label
  const [left, right] = g.duel.map(byId)
  await capture(left, 'feud-phone', 2750)
  await tap(left, 'Buzz!')
  await tv.waitForFunction(() => !!window.probe.state.game.active)
  const guess = async (text) => {
    const { turn, game } = await latest(tv)
    const p = byId(game.active)
    await p.getByLabel('Survey answer').fill(text)
    await tap(p, 'Lock it in')
    await changed(turn)
  }
  await guess(answer(3))
  await tv.getByText(/can you beat #4\?/).waitFor()
  await guess(answer(1))
  await allPhases('control')
  await button(right, 'PASS — Make them risk it').waitFor()
  await fit(right, 'play or pass')
  await tap(right, 'PLAY — Our team answers')
  await allPhases('survey')
  await guess(answer(0))
  await guess('zzzx')
  assert.equal(await tv.locator('.strike-burst b').textContent(), '“zzzx”')
  await sleep(1350)
  const after = (await latest(tv)).game
  const next = byId(after.active)
  await Promise.all([capture(tv, 'feud-board-tv', 0), capture(next, 'feud-guess-phone', 0)])
  assert.equal(after.strikes, 1)
  assert.equal(after.slots.filter(Boolean).length, 3)
  assert((await tv.evaluate(() => window.probe.tones)).some((t) => t.value === 1130))
  await guess('zzzx')
  await guess('zzzx')
  await allPhases('feudSteal')
  await capture(tv, 'feud-strikes-tv', 250)
  const steal = (await latest(tv)).game
  const captain = byId(steal.active)
  const helper = byId(
    Object.keys(g.teams).find((id) => id !== steal.active && g.teams[id] === g.teams[steal.active]),
  )
  await helper.getByLabel('Suggestion').fill(answer(2))
  await tap(helper, 'Suggest')
  await tap(captain, answer(2))
  await capture(captain, 'feud-steal-phone', 810)
  await tap(captain, 'Lock it in')
  await allPhases('feudBoard')
  assert.equal((await latest(tv)).game.winner, g.teams[steal.active])
  await capture(tv, 'feud-won-tv', 2590)
  await shelf()
  console.log('PASS phone buzz, ranked face-off, answers, strikes, private huddle and steal')
}
async function wheel() {
  await start('wheel', 'tossup')
  const host = phones[0].page
  await tv.waitForFunction(() => window.probe.state.game.rows.some((row) => /[A-Z]/.test(row.text)))
  await host.getByText(/Know it\? Buzz in!/).waitFor()
  await capture(host, 'wheel-toss-phone', 40)
  let g = (await latest(tv)).game
  while (possibilities(tossUps, g).length > 1) {
    await sleep(280)
    g = (await latest(tv)).game
  }
  const toss = possibilities(tossUps, g)[0]
  await tap(host, 'Buzz!')
  await host.locator('#solve').waitFor()
  const mask = visibleLetters((await latest(host)).game)
  const missing = [...toss.text].filter((_, i) => mask[i] === '_').join('')
  await host.locator('#solve').fill(missing)
  await tap(host, 'Lock it in')
  await allPhases('solved')
  assert.equal((await latest(tv)).players[0].score, 1000)
  await skip()
  await allPhases('spin')
  const spin = async (captureSpin = false) => {
    const active = byId((await latest(tv)).game.active)
    await tap(active, 'SPIN THE WHEEL!')
    await allPhases('spinning')
    if (captureSpin) await capture(tv, 'wheel-spin-tv', 1640)
    await tv.waitForFunction(() => window.probe.state.phase !== 'spinning')
  }
  for (let i = 0; i < 8 && (await latest(tv)).phase === 'spin'; i++) await spin()
  await allPhases('letter')
  g = (await latest(tv)).game
  const spinner = byId(g.active)
  const pool = possibilities(puzzles, g)
  assert.equal(pool.length, 1)
  const puzzle = pool[0]
  const commonLetter = (pattern, called = []) =>
    [...puzzle.text]
      .filter((l) => pattern.test(l) && !called.includes(l))
      .sort((a, b) => puzzle.text.split(b).length - puzzle.text.split(a).length)[0]
  const consonant = /[B-DF-HJ-NP-TV-Z]/
  const letter = commonLetter(consonant)
  const choose = async (l) => {
    await tap(spinner, l)
    await tv.waitForFunction(() => window.probe.state.phase !== 'letter')
    if ((await latest(tv)).phase === 'mystery')
      await spinner.getByRole('button', { name: /^KEEP/ }).tap()
    await allPhases('spin')
    assert((await latest(tv)).game.called.includes(l))
  }
  await choose(letter)
  await capture(spinner, 'wheel-phone', 870)
  await spinner.getByRole('button', { name: /Buy a vowel/ }).tap()
  await capture(spinner, 'wheel-vowels-phone')
  await tap(spinner, commonLetter(/[AEIOU]/))
  await tv.waitForFunction(() => window.probe.state.game.called.length === 2)
  await spin(true)
  if ((await latest(tv)).phase === 'letter') {
    await capture(spinner, 'wheel-letter-phone', 840)
    assert(await button(spinner, letter).isDisabled())
    await choose(commonLetter(consonant, [letter]))
  } else {
    await allPhases('spin')
  }
  const solver = byId((await latest(tv)).game.active)
  await tap(solver, 'SOLVE!')
  await allPhases('solve')
  await solver.locator('#solve').fill(puzzle.text)
  await tap(solver, 'Lock it in')
  await allPhases('solved')
  await capture(tv, 'wheel-solved-tv', 980)
  assert(
    (await tv.evaluate(() => window.probe.tones)).filter((t) => t.value >= 655 && t.value < 1275)
      .length >= 12,
  )
  await shelf()
  console.log('PASS real Toss-Up ticks, partial solve, spinning wheel, peg clicks and letter controls')
}
async function checkGoldSteps(count) {
  const podium = await tv.locator('.podium-step.place-0').evaluateAll((steps) =>
    steps.map((step) => {
      const div = step.querySelector('div')
      return [
        getComputedStyle(div).backgroundColor,
        getComputedStyle(div).height,
        getComputedStyle(step.querySelector('.character')).width,
      ]
    }),
  )
  assert.equal(podium.length, count)
  const gold = await tv.evaluate(() => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--gold)'
    document.body.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  })
  assert(podium.every((step) => step[0] === gold))
  for (const step of podium) assert.deepEqual(step, podium[0])
}
async function taboo() {
  await start('taboo', 'tabooReady')
  const g = (await latest(tv)).game
  const giver = byId(g.giver)
  const rivals = phones.filter(({ id }) => g.teams[id] !== g.team)
  const guesser = phones.find(({ id }) => g.teams[id] === g.team && id !== g.giver).page
  await giver.locator('.taboo-phone .gold-btn').tap()
  await allPhases('tabooTurn')
  await capture(guesser, 'taboo-guesser-phone')
  const judge = async (selector) => {
    const seq = (await latest(tv)).game.seq
    await giver.locator(selector).tap()
    await tv.waitForFunction((seq) => window.probe.state.game.seq > seq, seq)
  }
  await judge('.judge-card .gold-btn')
  await judge('.judge-card .white-btn')
  const seq = (await latest(tv)).game.seq
  await Promise.all(rivals.map(({ page }) => page.locator('.taboo-horn').tap()))
  await tv.waitForFunction((seq) => window.probe.state.game.seq > seq, seq)
  assert.equal((await latest(tv)).game.seq, seq + 1)
  assert.equal((await latest(tv)).game.scores[g.team], 0)
  assert.equal((await tv.evaluate(() => window.probe.tones)).filter((t) => t.value === 217).length, 2)
  await judge('.judge-card .gold-btn')
  await Promise.all([
    capture(tv, 'taboo-tv', 850),
    capture(giver, 'taboo-giver-phone', 850),
    capture(rivals[0].page, 'taboo-buzzer-phone', 850),
  ])
  assert.deepEqual((await latest(giver)).game.card, (await latest(rivals[0].page)).game.card)
  await skip()
  await allPhases('tabooRecap')
  await capture(tv, 'taboo-recap-tv')
  for (let i = 0; i < 20 && (await latest(tv)).phase !== 'awards'; i++) await skip()
  await allPhases('awards')
  await capture(tv, 'taboo-team-podium-tv', 1300)
  await capture(phones[0].page, 'taboo-team-podium-phone', 0)
  await checkGoldSteps(2)
  await click(tv, 'Play again')
  await allPhases('intro')
  await tv.locator('.intro-start').click()
  await allPhases('tabooReady')
  for (let i = 0; i < 20 && (await latest(tv)).phase !== 'awards'; i++) await skip()
  await allPhases('awards')
  await capture(tv, 'taboo-tie-tv', 1350)
  await checkGoldSteps(4)
  for (const { page } of clients) await fit(page, '4-way tie')

  await shelf()
  console.log('PASS roles, live judge, simultaneous buzz, single horn and tied gold steps')
}
async function trivia() {
  await start('trivia', 'category')
  const host = phones[0].page
  for (let i = 1; i <= 8; i++) {
    if (i % 2 === 1) {
      await allPhases('category')
      if (i === 1)
        await Promise.all([capture(tv, 'trivia-vote-tv', 810), capture(host, 'trivia-vote-phone', 810)])
      await Promise.all(phones.map(({ page }) => page.locator('.category-vote button').first().tap()))
    }
    if (i === 8) {
      await allPhases('wager')
      await waitMusic('sneaky')
      await Promise.all([capture(tv, 'trivia-wager-tv', 850), capture(host, 'trivia-wager-phone', 850)])
      await Promise.all(
        phones.map(async ({ page }, i) => {
          if (i !== 2) await tap(page, i ? '25%' : 'All in')
          await tap(page, 'LOCK IT IN')
        }),
      )
      await tv.waitForFunction(() => window.probe.state.phase === 'question', null, { timeout: 22000 })
      for (const i of [2, 3]) {
        const { page } = phones[i]
        await phase(page, 'question')
        const { history, state } = await page.evaluate(() => window.probe)
        const max = history.find((s) => s.phase === 'wager').game.maxWager
        assert.equal(state.game.myWager, Math.round(max * (i === 2 ? 0.5 : 0.25)))
      }
    }
    await allPhases('question')
    const state = await latest(tv)
    assert.equal(state.round, i)
    const q = triviaQuestions.find((q) => q.prompt === state.game.prompt)
    assert(q)
    if (i === 1) await Promise.all([capture(tv, 'trivia-tv', 830), capture(host, 'trivia-phone', 830)])
    for (const { page } of phones) await fit(page, 'question ' + i)
    await Promise.all(
      phones.map(({ page }, j) =>
        page
          .locator('.trivia-option')
          .nth((q.answer + (i === 1 || i === 8 || i <= j * 2 ? j : 0)) % 4)
          .tap(),
      ),
    )
    await allPhases('answer')
    const revealed = (await latest(tv)).game
    assert.equal(revealed.answer, q.answer)
    assert.equal(revealed.funFact, q.funFact)
    assert.equal(Object.keys(revealed.picks).length, 4)
    if (i === 1 || i === 8)
      await Promise.all([
        capture(tv, i === 1 ? 'trivia-reveal-tv' : 'trivia-final-tv', i === 8 ? 4200 : 1150),
        capture(host, 'trivia-reveal-' + i + '-phone'),
      ])
    await skip()
  }
  await allPhases('awards')
  await capture(tv, 'trivia-podium-tv', 1250)
  await capture(host, 'trivia-podium-phone', 0)
  for (const { page } of clients) await fit(page, 'trivia podium')
  // Score exactly 500 twice, using the comeback wager. This exercises the
  // same individual podium that had assigned a tied winner a silver step.
  await click(tv, 'Play again')
  await allPhases('intro')
  await tv.locator('.intro-start').click()
  await allPhases('category')
  for (let i = 0; i < 20 && (await latest(tv)).phase !== 'wager'; i++) await skip()
  await allPhases('wager')
  await Promise.all(
    phones.map(async ({ page }, i) => {
      await tap(page, i < 2 ? 'All in' : '0%')
      await tap(page, 'LOCK IT IN')
    }),
  )
  await allPhases('question')
  const { game: question } = await latest(tv)
  const final = triviaQuestions.find((q) => q.prompt === question.prompt)
  await Promise.all(phones.map(({ page }) => page.locator('.trivia-option').nth(final.answer).tap()))
  await allPhases('answer')
  await skip()
  await allPhases('awards')
  assert.deepEqual(
    (await latest(tv)).players.slice(0, 4).map((p) => p.score),
    [500, 500, 0, 0],
  )
  await capture(tv, 'trivia-tie-tv', 1450)
  await checkGoldSteps(2)
  assert.equal(await tv.locator('.podium-step.place-1').count(), 0)
  assert.equal(await tv.locator('.podium-step.place-2').count(), 2)
  await shelf()
  console.log('PASS all eight questions, category votes, bar chart, fun facts and final wagers')
}
async function privacy() {
  for (const { name, page } of clients) {
    const probe = await page.evaluate(() => window.probe)
    assert.deepEqual(probe.errors, [], name + ' socket errors')
    if (page !== tv) {
      assert.deepEqual(probe.tones, [], name + ' phone effects')
      assert.deepEqual(probe.audio, [], name + ' phone music')
    }
    for (const state of probe.history) {
      const g = state.game
      if (!g) continue
      if (g.id === 'feud') {
        assert(!('board' in g))
        assert(!JSON.stringify(g).includes('"aliases"'))
        if (g.huddle)
          assert(state.me && state.phase === 'feudSteal' && g.teams[state.me] === g.teams[g.active])
        if (g.buzzOpensAt) assert(g.slots.every((v) => v === null))
      }
      if (g.id === 'taboo') {
        const access =
          state.me &&
          !state.players.find((p) => p.id === state.me).isSpectator &&
          (state.me === g.giver || g.teams[state.me] !== g.team)
        if (state.phase === 'tabooTurn' && access) assert.equal(g.card.forbidden.length, 5)
        else {
          assert(!('card' in g))
          assert(!JSON.stringify(state).includes('"forbidden"'))
        }
        assert(!('cards' in g))
      }
      if (g.id === 'wheel') {
        assert(!('puzzle' in g || 'order' in g || 'text' in g))
        if (state.phase !== 'solved' && state.phase !== 'awards') {
          assert(visibleLetters(g).includes('_'))
          if (!g.toss)
            assert([...visibleLetters(g)].every((l) => !/[A-Z]/.test(l) || g.called.includes(l)))
        }
        if (g.options) assert.equal(g.active, state.me)
      }
      if (g.id === 'trivia') {
        if (state.phase !== 'answer' && state.phase !== 'awards') {
          for (const field of ['answer', 'funFact', 'picks', 'wagers', 'gained']) assert(!(field in g))
        }
        if (state.phase === 'wager' || state.phase === 'category')
          assert(!('prompt' in g || 'choices' in g))
        if (!g.eligible) assert(!('mine' in g || 'myWager' in g))
      }
    }
  }
  console.log('PASS every recorded socket snapshot, silent phones, TV and spectator privacy')
}
try {
  await tv.goto(origin)
  await click(tv, 'Host on a TV Screen')
  await tv.locator('.room-code').waitFor()
  const code = await tv.locator('.room-code').textContent()
  for (const [i, name] of ['Holly', 'Leo', 'Maya', 'Grandpa', 'Jasper'].entries()) {
    const page = await client(name, true)
    await page.goto(origin + '/?room=' + code)
    await page.locator('.avatar-grid button').nth([3, 0, 4, 5, 8][i]).tap()
    await page.locator('#name').fill(name)
    if (i === 4) await page.locator('.segmented button').last().tap()
    await tap(page, 'Join ' + code)
    await page.locator('.green-room').waitFor()
    if (i < 4) phones.push({ page, id: (await latest(page)).me })
  }
  await checkShelf()
  for (const game of games) await { feud, wheel, taboo, trivia }[game]()
  await privacy()
  assert.deepEqual(errors, [])
  console.log('PASS 375×553 phones, 720p and 810p shelf, no console, HTTP or page errors')
} catch (e) {
  console.error(errors)
  for (const { name, page } of clients) {
    const state = await latest(page)
    console.error(
      name,
      state?.phase,
      state?.turn,
      await page
        .locator('body')
        .innerText()
        .catch(() => ''),
    )
    await page.screenshot({ path: output + '/classic-debug-' + name + '.png' }).catch(() => {})
  }
  throw e
} finally {
  await browser.close()
}

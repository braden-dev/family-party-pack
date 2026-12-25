import { launchBrowser } from './browser.mjs'
import jsQR from 'jsqr'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const origin = process.env.PARTY_ORIGIN ?? 'http://127.0.0.1:8787'
const folder = process.env.PARTY_CAPTURE_DIR ?? '/tmp/north-pole-party-review'
const browser = await launchBrowser()
const errors = []
const deadlines = process.env.PARTY_DEADLINES === '1'
await mkdir(folder, { recursive: true })
async function newClient(width, height, mobile = false) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: 1,
  })
  page.setDefaultTimeout(7000)
  await page.addInitScript(() => {
    window.notesPlayed = 0
    window.bgm = new Set()
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      window.bgm.add(this)
      return play.call(this)
    }
    const original = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () {
      window.notesPlayed++
      return original.call(this)
    }
  })
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + new URL(response.url()).pathname)
  })
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text().slice(0, 350))
  })
  return page
}
async function capture(page, name) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(620)
  const over = await page.evaluate(() => ({
    w: document.documentElement.scrollWidth - innerWidth,
    h: document.documentElement.scrollHeight - innerHeight,
  }))
  console.log(name, over)
  if (over.w > 1 || (page === tv && over.h > 2)) errors.push(name + ' exceeds viewport')
  await page.screenshot({ path: folder + '/' + name + '.png', fullPage: true })
}
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
const tv = await newClient(1440, 810)
try {
  await tv.goto(origin)
  await capture(tv, '01-home')
  await click(tv, 'Host on TV')
  await tv.waitForURL('**/tv/*')
  await tv.locator('.room-code').waitFor()
  const code = await tv.locator('.room-code').textContent()
  await capture(tv, '02-empty')
  // Decode at its rendered size, not at the high-resolution backing store.
  const scan = await tv.locator('.qr').evaluate((source) => {
    const canvas = document.createElement('canvas')
    const side = Math.round(source.getBoundingClientRect().width)
    canvas.width = canvas.height = side
    const ctx = canvas.getContext('2d')
    ctx.drawImage(source, 0, 0, side, side)
    return { side, pixels: Array.from(ctx.getImageData(0, 0, side, side).data) }
  })
  const invitation = jsQR(new Uint8ClampedArray(scan.pixels), scan.side, scan.side)?.data
  assert.equal(invitation, origin + '/?room=' + code)
  console.log('PASS rendered invitation QR at ' + scan.side + 'px')
  await click(tv, 'Enlarge QR code')
  await tv.locator('.large-qr').waitFor()
  await click(tv, 'Close')
  const phones = []
  for (const [i, name] of ['Holly', 'Leo', 'Grandpa', 'Mom'].entries()) {
    const phone = await newClient(i === 2 ? 360 : 390, i === 2 ? 740 : 844, true)
    phones.push(phone)
    if (i === 3) {
      await phone.goto(origin)
      await phone.locator('#code').fill(code.toLowerCase())
      assert.equal(await phone.locator('#code').inputValue(), code)
      await click(phone, 'Join')
    } else await phone.goto(invitation)
    await phone.locator('.avatar-grid button').nth([3, 0, 5, 8][i]).click()
    await phone.locator('#name').fill(name)
    if (!i) await capture(phone, '03-join')
    await click(phone, 'Join ' + code)
    await phone.locator('.green-room').waitFor()
  }
  const [host, guest] = phones
  await capture(tv, '04-lobby')
  await capture(host, '05-host')
  await click(host, 'Host Remote')
  await capture(host, '06-remote')
  await click(host, 'Close')
  await guest.reload()
  await guest.locator('.green-room').waitFor()
  assert.equal(await tv.locator('.crew-list button').count(), 4)
  await capture(guest, '07-guest')
  const skip = async () => {
    await tv.locator('.tv-controls .host-actions button').first().click()
    await tv.waitForTimeout(260)
  }
  const start = async (id) => {
    await tv.locator('.row-' + id).click()
    await tv.locator('.row-' + id + '[aria-pressed=true]').waitFor()
    await tv.locator('button.start').click()
    await tv.locator('.intro').waitFor()
    await capture(tv, id + '-intro')
    const music = id === 'choir' ? 'lobby' : ['sleigh', 'grinch'].includes(id) ? 'sneaky' : 'action'
    await tv.waitForFunction(
      (name) =>
        Array.from(window.bgm).some(
          (song) => song.src.endsWith('/audio/' + name + '.mp3') && !song.paused && song.currentTime > 0,
        ),
      music,
    )
    await skip()
  }
  const end = async (id) => {
    await tv.locator('.awards').waitFor()
    await capture(tv, id + '-awards')
    if (id === 'doodle') {
      await click(tv, 'Enlarge our family tree')
      await capture(tv, 'doodle-keepsake-tv')
      const saved = tv.waitForEvent('download')
      await click(tv, 'Save our tree')
      const file = await saved
      assert.equal(file.suggestedFilename(), 'our-family-tree-' + code + '.png')
      assert.equal(await file.failure(), null)
      await click(tv, 'Close')
    }
    await click(tv, 'Back to game shelf')
    await tv.locator('.tv-lobby').waitFor()
  }
  if (!process.env.GAME || process.env.GAME === 'doodle') {
    await start('doodle')
    await host.locator('.stamp-button').first().waitFor()
    await capture(host, 'doodle-draw-phone')
    await capture(tv, 'doodle-sketch-tv')
    await Promise.all(
      phones.map(async (p, i) => {
        await p.locator('.stamp-button').nth(i).click()
        if (!i) {
          const rect = await p.locator('.canvas-paper canvas').boundingBox()
          await p.touchscreen.tap(rect.x + rect.width * 0.55, rect.y + rect.height * 0.5)
          await click(p, 'Undo')
        }
        await click(p, 'Done')
      }),
    )
    await host.locator('.toss-now').waitFor()
    await capture(host, 'doodle-wave-phone')
    for (let wave = 1; wave <= 3; wave++) {
      await tv.locator('.toss-world').waitFor()
      for (let i = 0; i < (wave === 1 ? 5 : 1); i++) {
        await Promise.all(phones.map((p) => click(p, 'TOSS!')))
        await tv.waitForTimeout(740)
      }
      await tv.waitForTimeout(510)
      await capture(tv, 'doodle-wave' + wave + '-tv')
      await skip()
      if (wave < 3) await skip()
    }
    await end('doodle')
  }
  if (!process.env.GAME || process.env.GAME === 'snow') {
    await start('snow')
    for (let round = 1; round <= 2; round++) {
      await host.locator('.sticker-picker').waitFor()
      if (round === 1) {
        await capture(tv, 'snow-build-tv')
        await capture(host, 'snow-build-phone')
        await click(phones[3], 'Freehand')
        const pad = phones[3].locator('.canvas-paper canvas')
        const rect = await pad.boundingBox()
        for (const [px, py] of [
          [0.4, 0.45],
          [0.6, 0.45],
          [0.45, 0.6],
          [0.5, 0.63],
          [0.55, 0.6],
        ])
          await phones[3].touchscreen.tap(rect.x + rect.width * px, rect.y + rect.height * py)
        await capture(phones[3], 'snow-draw-phone')
        await click(phones[3], 'Done')
      }
      await Promise.all(
        phones.map(async (p, i) => {
          for (let part = round === 1 && i === 3 ? 1 : 0; part < 3; part++) {
            await p
              .locator('.workshop h2 small')
              .filter({ hasText: part + 1 + '/3' })
              .waitFor()
            await p
              .locator('.sticker-picker button')
              .nth(([1, 2, 4, 6][i] + part) % 8)
              .click()
            await p.locator('.workshop .paint-colors button').nth([1, 5, 3, 2][i]).click()
            await click(p, 'Lock it in')
          }
        }),
      )
      await tv.locator('.runway').waitFor()
      if (round === 1) {
        await host.locator('.cheer-bar button').nth(1).click()
        await tv.waitForTimeout(310)
        await capture(tv, 'snow-parade-tv')
        await capture(guest, 'snow-parade-phone')
      }
      await skip()
      await host.locator('.entrant').first().waitFor()
      if (round === 1) {
        await capture(tv, 'snow-vote-tv')
        await capture(host, 'snow-vote-phone')
      }
      await Promise.all(phones.map((p) => click(p, 'Snowman 1')))
      await tv.getByText('Funniest snowman!').waitFor()
      if (round === 1) await capture(tv, 'snow-crown-tv')
      await skip()
    }
    await end('snow')
  }
  if (!process.env.GAME || process.env.GAME === 'choir') {
    await start('choir')
    await tv.getByLabel('Choose song').selectOption('0')
    await phones[3].getByText('Jingle Shaker').click()
    await capture(tv, 'choir-setup-tv')
    await capture(phones[3], 'choir-setup-phone')
    await skip()
    await host.locator('.ring-btn').waitFor()
    await tv.waitForTimeout(2350)
    await capture(tv, 'choir-song-tv')
    assert(
      await tv.evaluate(() => Array.from(window.bgm).every((song) => song.paused)),
      'BGM during handbells',
    )
    const old = await tv.evaluate(() => window.notesPlayed)
    await Promise.all(phones.map((p) => p.locator('.ring-btn').tap()))
    await tv.waitForTimeout(500)
    assert((await tv.evaluate(() => window.notesPlayed)) > old)
    assert.equal(await host.evaluate(() => window.notesPlayed), 0)
    await capture(host, 'choir-bell-phone')
    await capture(phones[3], 'choir-shaker-phone')
    await skip()
    await tv.locator('.choir-rating').waitFor()
    await skip()
    await click(guest, 'cats')
    await capture(guest, 'choir-encore-phone')
    await capture(tv, 'choir-encore-tv')
    await skip()
    await tv.locator('.concert').getByText('Meowing Cats').waitFor()
    await click(host, 'Ring')
    await tv.waitForTimeout(350)
    await skip()
    await tv.locator('.choir-rating').waitFor()
    await skip()
    await end('choir')
  }
  if (!process.env.GAME || process.env.GAME === 'sleigh') {
    await start('sleigh')
    for (let round = 1; round <= 4; round++) {
      await tv.locator('.reveal-pick').waitFor()
      if (round === 1) {
        assert.equal(await host.locator('.choice:disabled').count(), 4)
        await capture(tv, 'sleigh-pick-tv')
        const hot = await Promise.all(phones.map((p) => p.locator('.hot-banner').count()))
        assert.equal(
          hot.reduce((a, b) => a + b),
          1,
        )
        await capture(phones[hot.indexOf(1)], 'sleigh-hot-seat')
        await host.locator('.choice').nth(2).tap()
        await host.locator('.choice-2[aria-pressed=true]').waitFor()
        await capture(host, 'sleigh-pick-phone')
      }
      await Promise.all(
        phones.map(async (p, i) => {
          await p.locator('.reveal-pick').waitFor()
          await p.locator('.choice').nth([0, 2, 3, 2][i]).click()
        }),
      )
      await tv.locator('.reveal-guesses').waitFor()
      if (round === 1) {
        await capture(tv, 'sleigh-guesses-tv')
        assert.equal(await tv.locator('.choice-ribbon').count(), 0)
        assert.equal(await tv.locator('.predictors div b').count(), 3)
      }
      await skip()
      await tv.locator('.reveal-truth .chosen').waitFor()
      if (round === 1) {
        await tv.waitForTimeout(460)
        await capture(tv, 'sleigh-truth-tv')
        await capture(host, 'sleigh-truth-phone')
      }
      await skip()
    }
    await end('sleigh')
  }
  if (!process.env.GAME || process.env.GAME === 'grinch') {
    await start('grinch')
    for (let round = 1; round <= 2; round++) {
      await tv.locator('.phase-deal').waitFor()
      assert.equal(await tv.locator('.enamel-tile').count(), 16)
      if (round === 1) {
        assert(await guest.locator('.privacy-card').isDisabled())
        await capture(tv, 'grinch-deal-tv')
        await capture(host, 'grinch-deal-phone')
      }
      await Promise.all(phones.map((page) => click(page, 'Peek at role')))
      const bad = (await Promise.all(phones.map((p) => p.locator('.bluffer').count()))).indexOf(1)
      assert(bad >= 0)
      const nice = phones[(bad + 1) % phones.length]
      const word = await nice.locator('.role-face b').textContent()
      const thief = phones[bad]
      if (round === 1) {
        await capture(nice, 'grinch-nice-phone')
        await capture(thief, 'grinch-bluffer-phone')
        const framing = (p) =>
          p
            .locator('.privacy-card')
            .evaluate((card) => [
              getComputedStyle(card).backgroundColor,
              getComputedStyle(card.querySelector('h3')).color,
              card.querySelector('img,svg')?.outerHTML,
            ])
        assert.deepEqual(await framing(thief), await framing(nice))
      }
      await skip()
      await host.locator('.clue-form').waitFor()
      if (round === 1) await capture(host, 'grinch-clue-phone')
      await Promise.all(
        phones.map(async (p, i) => {
          await p.locator('#clue').fill(['A little magic', 'Midnight', 'Frosty morning', 'Fancy'][i])
          if (!deadlines || round !== 1 || i !== 0) await click(p, 'Submit clue')
        }),
      )
      await tv.locator('.phase-debate').waitFor({ timeout: deadlines ? 49000 : 7500 })
      if (round === 1) {
        await tv.locator('.case-notes').getByText('A little magic').waitFor()
        const suspect = guest.locator('.suspects button').first()
        await guest.locator('.privacy-card:enabled').waitFor()
        const before = await suspect.boundingBox()
        await click(guest, 'Peek at role')
        assert.deepEqual(await suspect.boundingBox(), before)
        await click(guest, 'Hide role')
        assert.deepEqual(await suspect.boundingBox(), before)
        await capture(tv, 'grinch-debate-tv')
        await capture(guest, 'grinch-debate-phone')
      }
      const family = ['Holly', 'Leo', 'Grandpa', 'Mom']
      await Promise.all(
        phones.map((p, i) => click(p, 'Accuse ' + family[i === bad ? (i + 1) % 4 : bad])),
      )
      await tv.locator('.detective-note .count').getByText('4 / 4').waitFor()
      await tv.getByRole('button', { name: '+30s' }).waitFor()
      if (!deadlines || round !== 1) await click(tv, 'Skip')
      await tv.locator('.phase-unmask').waitFor({ timeout: 38000 })
      await tv.getByText('Drumroll, please…').waitFor()
      await tv.getByText('Caught a Grinch!').waitFor()
      if (round === 1) await capture(tv, 'grinch-unmask-tv')
      await skip()
      await thief.locator('.steal-phone').waitFor()
      if (round === 1) {
        await capture(tv, 'grinch-steal-tv')
        await capture(thief, 'grinch-steal-phone')
      }
      await click(thief, word)
      for (const p of [tv, ...phones])
        await p.locator('.case-notes').getByText('A little magic').waitFor()
      await thief.getByRole('dialog').locator('.timer').waitFor()
      if (!deadlines || round !== 1) await click(thief, 'Steal this card')
      await tv.locator('.steal-guess').waitFor({ timeout: 18000 })
      assert.equal(await tv.locator('.steal-guess h1').textContent(), word)
      await tv.locator('.secret-reveal').waitFor()
      assert.equal(await tv.locator('.secret-reveal b').textContent(), word)
      if (round === 1) await capture(tv, 'grinch-verdict-tv')
      await skip()
    }
    await end('grinch')
    await tv.locator('.row-grinch').click()
    await click(tv, 'Spoken couch')
    await start('grinch')
    await skip()
    for (const p of phones) await click(p, 'Done')
    await tv.locator('.phase-debate').waitFor()
    await click(tv, 'Shelf')
    await click(tv, 'Back to shelf')
    await tv.locator('.tv-lobby').waitFor()
  }
  for (const p of phones) assert.equal(await p.evaluate(() => window.bgm.size), 0)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}

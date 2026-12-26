import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { drawPhone } from './sketchbook.mjs'

const latest = (page) => page.evaluate(() => window.latest)
const phase = (page, name) => page.waitForFunction((name) => window.latest?.phase === name, name)
const soundtrack = (tv, name) =>
  tv.waitForFunction(
    (name) =>
      [...window.bgm].some(
        (song) => song.src.endsWith('/audio/' + name + '.mp3') && !song.paused && song.currentTime > 0,
      ),
    name,
  )
const play = "Got it — Let's Play! ▶"
const ready = "👍 I'm Ready!"
async function fit(page, selector) {
  const box = await page.locator(selector).last().boundingBox()
  assert(
    box && box.y + box.height <= page.viewportSize().height - 4,
    selector + ' must fit on screen ' + JSON.stringify(box),
  )
}
export async function sketchTour({ tv, phones, code, start, end, capture, click }) {
  const [host, guest] = phones
  await start('sketch', async () => {
    assert.equal((await latest(tv)).sketchMode, 'bluff')
    await Promise.all(phones.slice(1).map((p) => click(p, ready)))
    await tv.waitForFunction(() => window.latest.ready.length === 3)
    await guest.locator('.phone-intro button[aria-pressed=true]').tap()
    await tv.waitForFunction(() => window.latest.ready.length === 2)
    await Promise.all([
      capture(tv, 'v2-intro-tv'),
      capture(host, 'v2-intro-phone'),
      capture(guest, 'v2-intro-guest'),
    ])
    await click(guest, ready)
    await tv.waitForFunction(() => Date.now() - window.latest.phaseStartedAt > 5700)
    assert.equal((await latest(tv)).phase, 'intro')
    assert.equal(await tv.locator('.ready-crew .checked').count(), 3)
    await click(host, play)
    console.log('PASS intro held past five seconds with everyone ready until direct host phone start')
  })
  for (const family of [false, true]) {
    if (family)
      await start('sketch', async () => {
        await tv.getByRole('button', { name: /Family Picture/ }).click()
        await host.waitForFunction(() => window.latest.sketchMode === 'family')
        await host.getByRole('button', { name: /Drawful Bluff/ }).click()
        await tv.waitForFunction(() => window.latest.sketchMode === 'bluff')
        await host.getByRole('button', { name: /Family Picture/ }).click()
        await tv.waitForFunction(() => window.latest.sketchMode === 'family')
        await capture(tv, 'sketch-family-intro-tv', 910)
        await click(tv, play)
      })
    await Promise.all(phones.map((p) => p.locator('.canvas-paper canvas').waitFor()))
    await phones[2].setViewportSize({ width: 375, height: 553 })
    const prompts = await Promise.all(phones.map((p) => p.locator('.secret-prompt h2').textContent()))
    assert.equal(new Set(prompts).size, 4)
    for (const prompt of prompts) assert(!JSON.stringify(await latest(tv)).includes(prompt))
    assert.equal(await host.locator('.secret-prompt .prop').count(), family ? 2 : 0)
    assert.equal(await host.locator('.paint-colors button').count(), 6)
    await Promise.all(phones.map((p, i) => drawPhone(p, prompts[i])))
    await fit(phones[2], '.pad-actions .gold-btn')
    const mode = family ? 'family' : 'bluff'
    await capture(host, family ? 'sketch-family-draw-phone' : 'sketch-draw-phone')
    await capture(phones[2], 'sketch-' + mode + '-compact')
    await Promise.all(phones.map((p) => click(p, 'Done')))
    for (let n = 0; n < 4; n++) {
      await phase(tv, family ? 'vote' : 'bluff')
      const current = await latest(tv)
      const artist = current.players.findIndex((p) => p.id === current.game.artist)
      const voters = phones.filter((_, i) => i !== artist)
      const truth = prompts[artist]
      const subject = truth.split(' ')[0]
      const fakes = [
        subject + ' accidentally adopting a walrus',
        subject + ' after too much eggnog',
        subject + ' on the naughty list',
      ]
      if (!family) {
        await soundtrack(tv, 'sneaky')
        assert.equal(await phones[artist].locator('.bluff-form').count(), 0)
        if (!n) {
          const input = voters[0].locator('.bluff-form input')
          assert.equal(await input.evaluate((el) => getComputedStyle(el).fontSize), '18px')
          assert.equal(await input.getAttribute('maxlength'), '42')
          await input.fill(truth)
          await click(voters[0], 'Send bluff')
          await voters[0]
            .getByText('Too close to another title! Try a different idea.', { exact: true })
            .waitFor()
          for (const p of [tv, ...voters.slice(1)])
            assert(!JSON.stringify(await latest(p)).includes(truth))
          await capture(tv, 'sketch-bluff-write-tv')
        }
        await Promise.all(
          voters.map(async (p, i) => {
            await p.locator('.bluff-form input').fill(fakes[i])
            await click(p, 'Send bluff')
          }),
        )
        await phase(tv, 'vote')
      }
      await Promise.all(voters.map((p) => p.locator('.sketch-choices button:enabled').first().waitFor()))
      const regular = voters.find((p) => p !== phones[2])
      for (const page of [tv, regular]) {
        assert(
          await page
            .locator('figcaption .player-tag > span')
            .evaluate((el) => el.scrollWidth <= el.clientWidth),
          'short artist names should fit',
        )
      }
      const { game } = await latest(tv)
      assert.equal(game.options.length, 4)
      assert.equal(game.options.filter((o) => o.title === truth).length, 1)
      assert(game.options.every((x) => !('author' in x || 'real' in x)))
      assert.equal(await phones[artist].locator('.sketch-choices button').count(), 0)
      if (!family) {
        for (const [i, p] of voters.entries()) {
          assert.equal(await p.getByText(fakes[i], { exact: true }).count(), 0)
          assert.equal(await p.locator('.sketch-choices button').count(), 3)
        }
        if (!n) await capture(tv, 'sketch-bluff-vote-tv')
      } else {
        assert.equal(await voters[0].locator('.picture-choices button .prop').count(), 8)
        assert.equal(await voters[0].locator('.bluff-form').count(), 0)
        if (!n) {
          await capture(regular, 'sketch-family-guess-phone')
          await capture(tv, 'sketch-family-vote-tv')
        }
        if (voters.includes(phones[2])) await fit(phones[2], '.picture-choices button')
      }
      await Promise.all(voters.map((p, i) => click(p, !family && i === 1 ? fakes[0] : truth)))
      await phase(tv, 'reveal')
      const revealed = await latest(tv)
      const last = revealed.game.reveals.at(-1)
      assert(last.real && last.choice.title === truth)
      assert.equal(last.voters.length, family ? 3 : 2)
      assert.equal(revealed.players[artist].score - current.players[artist].score, family ? 150 : 100)
      await Promise.all(voters.map((p) => p.locator('.love-btn').tap()))
      await tv.waitForFunction(() => window.latest.game.hearts === 3)
      if (!n) {
        await soundtrack(tv, 'action')
        if (!family) {
          assert.equal(revealed.game.reveals[0].voters.length, 1)
          await tv.locator('.reveal-title.fake').waitFor()
          await tv.locator('.fake .liar-stamp').waitFor()
          await capture(tv, 'sketch-bluff-fooled-tv', 200)
        }
        await tv.locator('.reveal-title.real').waitFor()
        if (!family) {
          assert.equal(revealed.game.unpicked.length, 2)
          for (const joke of revealed.game.unpicked)
            assert((await tv.locator('.unpicked').textContent()).includes(joke.title))
        }
        await capture(tv, 'sketch-' + mode + '-reveal-tv')
      }
      await click(tv, 'Next')
    }
    await tv.locator('.gallery').waitFor()
    assert.equal(await tv.locator('.gallery-grid img').count(), 4)
    const images = await tv.locator('.gallery-grid img').evaluateAll(async (items) =>
      Promise.all(
        items.map(async (img) => {
          await img.decode()
          return { side: img.naturalWidth, bytes: atob(img.src.split(',')[1]).length }
        }),
      ),
    )
    assert(images.every((img) => img.bytes < 15360 && img.side >= 128))
    console.log('Gallery PNGs', images)
    assert.equal(await tv.locator('.award-ribbons > div').count(), 3)
    if (!family) {
      await capture(tv, 'sketch-awards-tv', 1530)
      const download = tv.waitForEvent('download')
      await click(tv, 'Save gallery')
      const file = await download
      assert.equal(file.suggestedFilename(), 'sketch-gallery-' + code + '.png')
      assert.equal(await file.failure(), null)
      const bytes = await readFile(await file.path())
      assert.equal(bytes.toString('ascii', 1, 4), 'PNG')
      assert(bytes.readUInt32BE(16) > 1000 && bytes.readUInt32BE(20) > 1000)
    }
    await phones[2].setViewportSize({ width: 360, height: 740 })
    await end('sketch-' + mode)
    console.log(
      'PASS ' + mode + ' gallery, four player drawings, private prompts, scores, 375×553 controls',
    )
  }
}

export async function stockingTour({ tv, phones, start, end, capture, click }) {
  await start('stocking')
  const [runner, ...greedy] = phones
  await tv.locator('.loot-ticket').waitFor()
  await phase(tv, 'decision')
  assert.equal(await runner.locator('.run-choices button:disabled').count(), 2)
  const first = await latest(tv)
  assert(first.game.runners.p1.roundStash > 0)
  assert(!('deck' in first.game))
  await runner.locator('button.bank:enabled').tap()
  await Promise.all(greedy.map((p) => p.locator('button.stay:enabled').tap()))
  await phase(tv, 'pull')
  const stash = first.game.runners.p1.roundStash
  const expected = stash + first.game.floor + Math.max(10, Math.round(stash * 0.25))
  assert.equal((await latest(tv)).players[0].score, expected)
  await tv.getByText(/Sneaky Exit!/).waitFor()
  await click(runner, 'Cheer 😱')
  await tv.locator('.live-cheer').waitFor()
  let warning = false
  for (let i = 0; i < 18; i++) {
    await phase(tv, 'decision')
    const before = await latest(tv)
    const warnings = before.game.warnings
    if (warnings.length) {
      if (!warning || warnings.length === 2) {
        await greedy[0].locator('button.stay:enabled').waitFor()
        await capture(tv, 'stocking-play-tv', 360)
        await capture(greedy[0], 'stocking-phone', 140)
        if (warnings.length >= 2) await soundtrack(tv, 'sneaky')
      }
      warning = true
      assert.equal(await tv.locator('.danger-tracker .lit').count(), warnings.length)
    }
    await Promise.all(greedy.map((p) => p.locator('button.stay:enabled').tap()))
    await phase(tv, 'pull')
    const pulled = await latest(tv)
    if (pulled.game.bust) {
      assert(warnings.includes(pulled.game.card), 'the same trap must appear twice')
      assert.equal(pulled.game.bust, pulled.game.card)
      assert.equal(pulled.players[0].score, expected)
      for (const { id, score } of pulled.players.slice(1)) {
        assert.equal(score, 0)
        assert.equal(pulled.game.runners[id].lost, before.game.runners[id].roundStash)
        assert(pulled.game.runners[id].lost > 0)
        assert.equal(pulled.game.runners[id].roundStash, 0)
      }
      await Promise.all([
        tv.locator('.loot-ticket.danger').getByText(/2nd/).waitFor(),
        greedy[0].locator('.phone-pull').getByText(/2nd/).waitFor(),
      ])
      assert.equal(await tv.locator('.stock-stage.busted').count(), 0)
      await tv.locator('.stock-stage.busted').waitFor()
      await greedy[0].locator('.stock-phone').getByText('BUSTED!!').waitFor()
      await capture(tv, 'stocking-bust-tv', 800)
      assert(
        await tv.evaluate(() => window.voices.some((v) => v.frequency === 117 && v.wave === 'sawtooth')),
      )
      await phase(tv, 'wrap')
      break
    }
  }
  assert(warning)
  assert.equal((await latest(tv)).phase, 'wrap')
  console.log(
    'PASS natural trap warning, lone runner bonus, live cheer, second matching trap, unbanked stashes lost, vault retained',
  )
  await click(tv, 'Next round')
  for (let round = 2; round <= 5; round++) {
    await phase(tv, 'pull')
    assert.equal((await latest(tv)).round, round)
    await phase(tv, 'decision')
    await Promise.all(phones.map((p) => p.locator('.bank:enabled').tap()))
    await phase(tv, 'wrap')
    assert((await latest(tv)).players.every((p) => p.score > 0))
    await click(tv, round === 5 ? 'Awards' : 'Next round')
  }
  await tv.locator('.awards').waitFor()
  const awards = (await latest(tv)).awards
  assert(awards.some((a) => a.title === 'Learned Nothing'))
  assert.equal(await tv.locator('.award-ribbons > div').count(), awards.length)
  await capture(tv, 'stocking-awards-tv', 1200)
  await end('stocking')
}

export async function choirTour({ tv, phones, start, end, skip, capture, click }) {
  await start('choir')
  await tv.getByLabel('Choose song').selectOption('0')
  await tv.waitForFunction(() => window.latest.game.song === 0)
  await phones[3].getByRole('button', { name: /Kid Mode/ }).tap()
  await tv.waitForFunction(() => window.latest.game.shakers.length === 1)
  await phones[3].getByRole('button', { name: /Three Bells/ }).tap()
  await tv.waitForFunction(() => !window.latest.game.shakers.length)
  await capture(phones[0], 'choir3-setup-phone')
  await skip()
  await tv.locator('.concert').waitFor()
  const t = (await latest(tv)).phaseStartedAt
  const events = await tv.locator('.music-note').evaluateAll((nodes) =>
    nodes
      .map((el) => ({
        at: Number(el.dataset.at),
        index: Number(el.dataset.index),
        bell: Number(el.parentElement.dataset.bell),
        player: el.closest('.music-lane').dataset.player,
      }))
      .sort((a, b) => a.index - b.index),
  )
  const room = await latest(tv)
  const owner = (event) => phones[room.players.findIndex((p) => p.id === event.player)]
  assert.equal(await tv.locator('.bell-track').count(), 12)
  for (const phone of phones) {
    await phone.locator('.three-bells').waitFor()
    assert.equal(await phone.locator('.ring-btn').count(), 3)
    assert.equal(await phone.locator('.bell-track').count(), 3)
    assert.equal((await latest(phone)).phaseStartedAt, t)
    const shapes = await phone.locator('.ring-btn span').allTextContents()
    assert.deepEqual(shapes, ['● Bell 1', '▲ Bell 2', '★ Bell 3'])
    await fit(phone, '.ring-btn')
  }
  assert.equal(await tv.evaluate(() => [...window.bgm].some((song) => !song.paused)), false)
  const baseline = await tv.evaluate(() => window.notesPlayed)
  const waitAt = async (at, page = tv) => page.waitForFunction((target) => Date.now() >= target, t + at)
  await waitAt(events[0].at - 395)
  await Promise.all([capture(tv, 'choir3-tv', 0), capture(owner(events[0]), 'choir3-phone', 0)])
  await tv.locator('.ring-grade[data-grade="MISS!"]').first().waitFor()
  await owner(events[0]).locator('.ring-grade[data-grade="MISS!"]').waitFor()
  await tv.locator('.cover-ears').waitFor()
  assert.equal(await tv.locator('.harmony-meter b').textContent(), '0%')
  await capture(tv, 'choir3-fail-tv', 170)
  // Leave every lane unattended for several notes. An auto-player must
  // never take over, even after a streak of misses.
  await waitAt(10100)
  assert.equal(
    await tv.evaluate(() => window.notesPlayed),
    baseline,
    'misses must create zero oscillators',
  )
  assert.equal(await tv.evaluate(() => window.rings.length), 0)
  const tap = async (wrong) => {
    const elapsed = await tv.evaluate(() => Date.now() - window.latest.phaseStartedAt)
    const event = events.find((e) => e.at > elapsed + 500)
    const page = owner(event)
    const index = wrong ? (event.bell + 1) % 3 : event.bell
    const button = page.locator('.ring-btn').nth(index)
    const rect = await button.boundingBox()
    await waitAt(event.at - 25, page)
    await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2)
    return { event, page }
  }
  const bad = await tap(true)
  await tv.waitForFunction(() => window.rings.length === 1)
  const wrong = await tv.evaluate(() => window.rings[0])
  assert.equal(wrong.grade, 'CLANK!')
  assert.equal(wrong.points, 0)
  assert.equal(wrong.id, bad.event.player)
  await Promise.all([
    bad.page.locator('.ring-grade[data-grade="CLANK!"]').waitFor(),
    bad.page.locator('.ring-btn:disabled').nth(2).waitFor(),
  ])
  await bad.page.locator('.ring-btn:enabled').first().waitFor()
  const clank = await tv.evaluate((n) => window.voices.slice(n), baseline)
  assert(clank.some((v) => v.wave === 'sawtooth' && v.frequency === 179))
  assert(clank.some((v) => v.wave === 'square' && Math.abs(v.frequency - 179 * Math.SQRT2) < 0.01))
  const good = await tap(false)
  await tv.waitForFunction(() => window.rings.length === 2)
  const hit = await tv.evaluate(() => window.rings[1])
  assert.equal(hit.index, good.event.index)
  assert(['PERFECT!', 'GOOD!'].includes(hit.grade))
  await good.page.waitForFunction(
    (points) => Number(document.querySelector('.my-score')?.textContent) === points,
    hit.points,
  )
  const clean = await tv.evaluate((n) => window.voices.slice(n), baseline + clank.length)
  assert(
    clean.some(
      (v) => v.wave === 'sine' && Math.abs(v.frequency - 440 * 2 ** ((hit.pitch - 69) / 12)) < 0.01,
    ),
  )
  for (const page of phones) assert.equal(await page.evaluate(() => window.notesPlayed), 0)
  await skip()
  await tv.locator('.choir-rating').waitFor()
  await tv.getByText('BANNED FROM THE NORTH POLE!', { exact: true }).waitFor()
  await skip()
  await Promise.all(phones.map((p) => click(p, 'cats')))
  await phones[3].getByRole('button', { name: /Kid Mode/ }).tap()
  await tv.waitForFunction(() => window.latest.game.shakers.length === 1)
  await skip()
  await phase(tv, 'song')
  assert.equal((await latest(tv)).game.instrument, 'cats')
  await click(phones[3], 'Jingle')
  await tv.waitForTimeout(270)
  assert.equal(await tv.evaluate(() => window.rings.length), 2, 'off-beat jingles are silent')
  await phones[3].locator('.single-shaker .on-beat').waitFor()
  await click(phones[3], 'Jingle')
  await tv.waitForFunction(() => window.rings.at(-1)?.grade === 'JINGLE!')
  await capture(phones[3], 'choir3-shaker-phone')
  if (process.env.PARTY_DEADLINES === '1') {
    const count = await tv.evaluate(() => window.notesPlayed)
    await tv.waitForFunction(() => window.latest.phase === 'rating', null, { timeout: 58000 })
    assert.equal(
      await tv.evaluate(() => window.voicesAtSongEnd),
      count,
      'no melody during an idle encore, before the rating sting',
    )
    assert.deepEqual((await latest(tv)).game.hits, [])
    console.log('PASS a complete unattended encore stayed silent after one shaker tap')
  } else await skip()
  await skip()
  await tv.locator('.awards').waitFor()
  await tv.getByText(/BANNED FROM THE NORTH POLE!/).waitFor()
  assert.equal(await tv.locator('.confetti').count(), 0)
  for (const phone of phones) assert.equal(await phone.locator('.confetti').count(), 0)
  assert(
    await tv.evaluate(() => window.voices.some((v) => v.frequency === 267 && v.wave === 'sawtooth')),
  )
  await end('choir')
  console.log(
    'PASS synchronized 3-bell stage, silent misses, Harmony drop, sour tritone, pitched human hit, opt-in shaker and Cats encore',
  )
}

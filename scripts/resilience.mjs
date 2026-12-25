import assert from 'node:assert/strict'
import { launchBrowser } from './browser.mjs'
import { mkdir } from 'node:fs/promises'

const base = process.env.PARTY_ORIGIN ?? 'http://127.0.0.1:8787'
const out = process.env.PARTY_CAPTURE_DIR ?? '/tmp/north-pole-party-review'
await mkdir(out, { recursive: true })
const browser = await launchBrowser()
const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
const sizes = [
  [390, 664],
  [375, 553],
  [360, 640],
  [390, 844],
  [430, 932],
]
const small = await browser.newPage({
  viewport: { width: 375, height: 553 },
  isMobile: true,
  hasTouch: true,
})
const child = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
})
const button = (p, name) => p.getByRole('button', { name, exact: true })
const skip = async () => {
  await tv.locator('.tv-controls .host-actions button').first().click()
  await tv.waitForTimeout(240)
}
async function inspect(label, selector) {
  for (const [width, height] of sizes) {
    await small.setViewportSize({ width, height })
    await small.waitForTimeout(100)
    const r = await small.locator(selector).last().boundingBox()
    const { x, y } = await small.evaluate(() => ({
      x: document.documentElement.scrollWidth - innerWidth,
      y: document.documentElement.scrollHeight - innerHeight,
    }))
    console.log(label, width, height, 'scroll', x, y, 'bottom', Math.round(r.y + r.height))
    if (x > 0 || r.y + r.height > height - 4)
      errors.push([label, width, height, x, y, Math.round(r.y + r.height)])
    if (width === 375)
      await small.screenshot({ path: out + '/compact-' + label + '.png', fullPage: true })
  }
}
try {
  for (const page of [small, child, tv]) {
    page.setDefaultTimeout(9000)
    page.on('pageerror', (e) => errors.push(e.message))
  }
  await tv.goto(base)
  await button(tv, 'Host on TV').click()
  const code = await tv.locator('.room-code').textContent()
  for (const [i, p] of [small, child].entries()) {
    await p.goto(base + '/?room=' + code)
    await p.locator('.avatar-grid button').nth(i).click()
    await p.locator('#name').fill(i ? 'Kid' : '…'.repeat(18))
    await button(p, 'Join ' + code).click()
    await p.locator('.green-room').waitFor()
  }
  await button(small, 'Edit my player').click()
  await small.locator('.edit-player .avatar-grid button').nth(4).click()
  await small.locator('.edit-player input').fill('Cinnamon')
  await button(small, 'Save changes').click()
  await small.getByRole('heading', { name: 'Cinnamon', exact: true }).waitFor()
  await small.reload()
  await small.getByRole('heading', { name: 'Cinnamon', exact: true }).waitFor()
  assert.equal(await tv.locator('.crew-list button').count(), 2)
  console.log('PASS profile edit, normalized name and same-seat restore')
  await tv.locator('button.start').click()
  await tv.locator('.intro').waitFor()
  await button(tv, "Got it — Let's Play! ▶").click()
  const prompts = await Promise.all(
    [small, child].map((p) => p.locator('.secret-prompt h2').textContent()),
  )
  assert.notEqual(prompts[0], prompts[1])
  await small.locator('.canvas-paper canvas').tap()
  await button(small, 'Undo').tap()
  assert(await button(small, 'Done').isDisabled())
  await small.locator('.canvas-paper canvas').tap()
  await button(small, 'Clear').tap()
  assert(await button(small, 'Done').isDisabled())
  await button(small, 'Undo').tap()
  await child.locator('.canvas-paper canvas').tap()
  await button(child, 'Done').tap()
  await inspect('draw', '.pad-actions .gold-btn')
  await small.reload()
  await small.locator('.pad-actions .gold-btn:not(:disabled)').waitFor()
  assert.equal(await small.locator('.secret-prompt h2').textContent(), prompts[0])
  assert.equal(await tv.locator('.art-frame').count(), 0)
  console.log('PASS private drawing restored after reload, Undo and Clear on a compact screen')
  await tv.locator('.sketch-stage').waitFor({ timeout: 47000 })
  const artist = (await small.locator('figcaption').textContent()) === 'Your masterpiece!' ? 0 : 1
  const voter = artist === 0 ? child : small
  const title = 'The elves quit on Friday'
  await voter.locator('.bluff-form input').fill(title)
  await voter.waitForTimeout(680)
  await voter.reload()
  await voter.waitForFunction(
    (text) => document.querySelector('.bluff-form input')?.value === text,
    title,
  )
  assert(!(await tv.locator('body').textContent()).includes(title))
  await tv.locator('.sketch-choices').waitFor({ timeout: 36000 })
  assert(await tv.getByText(title, { exact: true }).isVisible())
  assert.equal(await voter.getByText(title, { exact: true }).count(), 0)
  await button(voter, prompts[artist]).tap()
  await tv.locator('.reveal-title.real').waitFor()
  assert.equal(await voter.locator('.my-score').textContent(), '100')
  console.log('PASS real deadlines for drawing and bluff autosave, private drafts and no self-votes')
  await button(tv, 'Shelf').click()
  await button(tv, 'Back to shelf').click()
  await tv.locator('.row-choir').click()
  await tv.locator('.row-choir[aria-pressed=true]').waitFor()
  await tv.locator('button.start').click()
  await button(tv, "Got it — Let's Play! ▶").click()
  await small.locator('.instrument-choices').waitFor()
  await skip()
  await small.locator('.three-bells').waitFor()
  await inspect('choir', '.three-bells button')
  await button(tv, 'Shelf').click()
  await button(tv, 'Back to shelf').click()
  await tv.locator('.row-sleigh').click()
  await tv.locator('.row-sleigh[aria-pressed=true]').waitFor()
  await tv.locator('button.start').click()
  await tv.locator('.intro').waitFor()
  await button(tv, "Got it — Let's Play! ▶").click()
  await small.locator('.choice:enabled').first().waitFor()
  await inspect('sleigh-pick', '.decision-foot')
  await small.locator('.choice').first().click()
  await child.goto('about:blank')
  await tv.waitForTimeout(3400)
  await child.goto(base + '/play/' + code)
  await child.locator('.reveal-pick').waitFor()
  assert.equal(await child.locator('.choice').count(), 4)
  await child.goto('about:blank')
  await tv.locator('.reveal-guesses').waitFor({ timeout: 8500 })
  await skip()
  await small.locator('.reveal-truth').waitFor()
  await inspect('sleigh-truth', '.cheer-bar button')
  console.log('PASS brief disconnect retained the vote, longer dropout advanced the phase')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}

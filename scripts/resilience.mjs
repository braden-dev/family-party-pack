import assert from 'node:assert/strict'
import { launchBrowser, useWebKit } from './browser.mjs'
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
  await skip()
  await small.locator('.stamp-button').first().waitFor()
  await button(small, 'Star').click()
  await button(child, 'Heart').click()
  await button(child, 'Done').click()
  await inspect('draw', '.pad-actions .gold-btn')
  await small.reload()
  await small.locator('.pad-actions .gold-btn:not(:disabled)').waitFor()
  assert.equal(await tv.locator('.doodle-pin img').count(), 1)
  console.log('PASS private Doodle draft restored after reload')
  await tv.locator('.toss-world').waitFor({ timeout: 23000 })
  assert.equal(await tv.locator('.crew-list').count(), 0)
  await small.locator('.my-doodle img').waitFor()
  console.log('PASS Doodle art auto-submitted without pressing Done')
  await inspect('flick', '.toss-now')
  const doodle = await small.locator('.my-doodle').boundingBox()
  await small.touchscreen.tap(doodle.x + doodle.width / 2, doodle.y + doodle.height / 2)
  await small.locator('.my-doodle.sent').waitFor({ timeout: 1000 })
  const pad = small.locator('.flick-pad')
  const rect = await pad.boundingBox()
  const start = {
    pointerId: 7,
    clientX: rect.x + 100,
    clientY: rect.y + rect.height - 33,
    bubbles: true,
    pointerType: 'touch',
  }
  await small.waitForTimeout(770)
  if (useWebKit) {
    await small.mouse.move(start.clientX, start.clientY)
    await small.mouse.down()
    await small.mouse.move(start.clientX + 35, start.clientY - 160, { steps: 4 })
    await small.mouse.up()
  } else {
    const cdp = await small.context().newCDPSession(small)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: start.clientX, y: start.clientY }],
    })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: start.clientX + 35, y: start.clientY - 160 }],
    })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await small.locator('.my-doodle.sent').waitFor({ timeout: 1000 })
  await small.locator('.redraw').click()
  await inspect('redraw', '.pad-actions .gold-btn')
  await button(small, 'Keep my old one').click()
  await button(tv, 'Shelf').click()
  await button(tv, 'Back to shelf').click()
  await tv.locator('.row-snow').click()
  await tv.locator('.row-snow[aria-pressed=true]').waitFor()
  await tv.locator('button.start').click()
  await tv.locator('.intro').waitFor()
  await skip()
  await small.locator('.workshop').waitFor()
  await inspect('stickers', '.workshop>.gold-btn')
  await small.locator('.sticker-picker button').nth(4).click()
  await small.reload()
  await small.locator('.sticker-picker button[aria-pressed=true]').waitFor()
  assert.equal(await small.locator('.sticker-picker button').nth(4).getAttribute('aria-pressed'), 'true')
  await button(small, 'Freehand').click()
  await inspect('freehand', '.pad-actions .gold-btn')
  await small.locator('.part-pad .canvas-paper canvas').tap()
  await small.waitForTimeout(300)
  await small.reload()
  await small.locator('.part-pad .canvas-paper canvas').waitFor()
  console.log('PASS sticker and freehand drafts restored after separate reloads')
  await button(tv, 'Shelf').click()
  await button(tv, 'Back to shelf').click()
  await tv.locator('.row-sleigh').click()
  await tv.locator('.row-sleigh[aria-pressed=true]').waitFor()
  await tv.locator('button.start').click()
  await tv.locator('.intro').waitFor()
  await skip()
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

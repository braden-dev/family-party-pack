import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'

const origin = process.env.PARTY_ORIGIN ?? 'http://127.0.0.1:8787'
const folder = process.env.PARTY_CAPTURE_DIR ?? '/tmp/north-pole-party-review'
const gpu =
  process.env.KART_GPU === 'vulkan' ||
  (!process.env.KART_GPU && process.platform === 'linux' && existsSync('/dev/nvidia0'))
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  args: gpu
    ? ['--use-angle=vulkan', '--enable-features=Vulkan', '--enable-gpu']
    : ['--enable-unsafe-swiftshader'],
})
const errors = []
const clients = []
const long = process.env.KART_FULL === '1'
const all = process.env.KART_ALL === '1'
const quick = process.env.KART_PREVIEW === '1'
await mkdir(folder, { recursive: true })

async function client(name, width, height, phone = false) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: phone,
    isMobile: phone,
    deviceScaleFactor: 1,
  })
  clients.push(page)
  page.setDefaultTimeout(12000)
  page.on('pageerror', (error) => {
    console.error(name, error)
    errors.push(error.message)
  })
  page.on('response', (res) => {
    if (res.status() >= 400)
      errors.push(name + ' HTTP ' + res.status() + ' ' + new URL(res.url()).pathname)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.error(name, msg.text().slice(0, 540))
      errors.push(name + ' ' + msg.text().slice(0, 180))
    }
    if (msg.type() === 'warning') console.log(name + ' WARN', msg.text().slice(0, 180))
  })
  await page.addInitScript(() => {
    const log = (window.probe = {
      audio: [],
      poses: [],
      frames: [],
      items: [],
      states: [],
      beeps: 0,
      errors: [],
    })
    log.fps = []
    // Count real WebGL frames (one color clear per render), not animation
    // callbacks that can run while a previous scene is still on the GPU.
    const clear = WebGL2RenderingContext.prototype.clear
    WebGL2RenderingContext.prototype.clear = function (mask) {
      if (mask & this.COLOR_BUFFER_BIT && log.state?.phase === 'racing')
        log.fps.push({ now: performance.now(), turn: log.state.turn })
      return clear.call(this, mask)
    }
    const original = window.WebSocket
    window.WebSocket = class extends original {
      constructor(...args) {
        super(...args)
        log.socket = this
        this.addEventListener('message', (event) => {
          const msg = JSON.parse(event.data)
          if (msg.type === 'state') {
            log.state = msg.state
            if (msg.state.game?.grid) {
              log.host = msg.state.game.grid.findIndex((p) => p.id === 'p1')
              log.guest = msg.state.game.grid.findIndex((p) => p.id === 'p2')
            }
            log.states.push({ phase: msg.state.phase, turn: msg.state.turn })
          } else if (msg.type === 'kartFrame') {
            log.frames.push(msg)
            log.frame = msg
          } else if (msg.type === 'kartItem') log.items.push(msg)
          else if (msg.type === 'error') log.errors.push(msg.message)
        })
      }
      send(data) {
        const message = JSON.parse(data)
        if (message.type === 'kartPose') log.poses.push({ ...message, sent: performance.now() })
        super.send(data)
      }
    }
    const start = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () {
      log.beeps++
      return start.call(this)
    }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      log.audio.push(new URL(this.src).pathname)
      return play.call(this)
    }
    const connect = AudioNode.prototype.connect
    window.music = []
    log.ramps = []
    const ramp = AudioParam.prototype.linearRampToValueAtTime
    AudioParam.prototype.linearRampToValueAtTime = function (value, at) {
      const deck = window.music.find((d) => d.gain.gain === this)
      if (deck)
        log.ramps.push({
          path: new URL(deck.audio.src).pathname,
          value,
          at,
          from: deck.gain.context.currentTime,
        })
      return ramp.call(this, value, at)
    }
    AudioNode.prototype.connect = function (...args) {
      if (this instanceof MediaElementAudioSourceNode) {
        window.music.push({ audio: this.mediaElement, gain: args[0] })
      }
      if (this instanceof GainNode && args[0] instanceof DynamicsCompressorNode) window.master = this
      return connect.apply(this, args)
    }
  })
  return page
}
const button = (p, name) => p.getByRole('button', { name, exact: true })
const click = (p, name) => button(p, name).click()
const phase = (p, value, timeout = 13000) =>
  p.waitForFunction((value) => window.probe.state?.phase === value, value, { timeout })
async function capture(p, name, delay = 0) {
  await p.evaluate(() => document.fonts.ready)
  if (delay) await p.waitForTimeout(delay)
  const overflow = await p.evaluate(() => [
    document.documentElement.scrollWidth - innerWidth,
    document.documentElement.scrollHeight - innerHeight,
  ])
  console.log(name, overflow)
  if (overflow[0] > 1 || overflow[1] > 2) errors.push(name + ' overflow ' + overflow)
  await p.screenshot({ path: folder + '/kart-' + name + '.png' })
}
async function audio(page, path) {
  await page.waitForFunction(
    (path) =>
      window.music.some(
        (d) =>
          new URL(d.audio.src).pathname === path &&
          d.audio.currentTime > 0 &&
          !d.audio.paused &&
          Math.abs(d.gain.gain.value - 0.35) < 0.01,
      ),
    path,
  )
}
async function raceView(p) {
  await p.locator('.k-stage[data-ready=true]').waitFor()
  const result = await p.locator('.k-stage').evaluate((canvas) => {
    const gl = canvas.getContext('webgl2')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return [
      gl.getError(),
      gl.isContextLost(),
      canvas.clientWidth - innerWidth,
      canvas.clientHeight - innerHeight,
      ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL',
    ]
  })
  assert.deepEqual(result.slice(0, 4), [0, false, 0, 0])
  return result[4]
}
async function hud(p) {
  const boxes = await p.evaluate(() => {
    const targets = [
      '.k-stick',
      '.k-gas',
      '.k-drift',
      '.k-item',
      '.k-brake',
      '.k-rank',
      '.k-lap',
      '.k-phone-top .k-map',
      '.k-assist',
      '.remote-toggle',
      '.phone-sound',
      '.settings-trigger',
    ]
    return targets
      .map((selector) => {
        const el = document.querySelector(selector)
        if (!el) return null
        const { x, y, right, bottom, width, height } = el.getBoundingClientRect()
        return {
          selector,
          x,
          y,
          right,
          bottom,
          width,
          height,
          transparent: /rgba/.test(getComputedStyle(el).background),
        }
      })
      .filter(Boolean)
  })
  const { width, height } = p.viewportSize()
  assert.ok(boxes.length >= 9, JSON.stringify(boxes))
  for (const [i, b] of boxes.entries()) {
    assert.ok(
      b.width > 0 &&
        b.height > 0 &&
        b.x >= 0 &&
        b.y >= 0 &&
        b.right <= width + 1 &&
        b.bottom <= height + 1,
      JSON.stringify(b),
    )
    const isControl = (box) =>
      ['.k-stick', '.k-gas', '.k-drift', '.k-item', '.k-brake'].includes(box.selector)
    if (isControl(b)) {
      assert.ok(b.transparent, b.selector + ' must be translucent')
      for (const a of boxes.slice(0, i).filter(isControl))
        assert.ok(
          Math.max(a.x - b.right, b.x - a.right, a.y - b.bottom, b.y - a.bottom) >= 16,
          JSON.stringify([a, b]),
        )
    }
    for (const a of boxes.slice(0, i))
      assert.ok(
        a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y,
        JSON.stringify([a, b]),
      )
  }
}
async function orientations(p) {
  for (const [width, height] of [
    [568, 320],
    [667, 375],
    [740, 360],
    [932, 430],
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 844],
    [430, 932],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height])
    await hud(p)
  }
  console.log('PASS ten landscape and portrait HUD sizes')
}

async function simulatedTilt(host, tv) {
  await host.evaluate(() => {
    const sensor = window.DeviceOrientationEvent
    window.motionRequests = []
    Object.defineProperty(sensor, 'requestPermission', {
      configurable: true,
      value: async () => {
        window.motionRequests.push(navigator.userActivation.isActive)
        return window.motionRequests.length === 1 ? 'denied' : 'granted'
      },
    })
  })
  await button(host, 'Tilt Steer').tap()
  await host.waitForFunction(() => window.motionRequests.length === 1)
  assert.equal(await button(host, 'Tilt Steer').getAttribute('aria-pressed'), 'false')
  await button(host, 'Tilt Steer').tap()
  await host.getByText(/Hold steady/).waitFor()
  await host.evaluate(() => {
    const angle = ((screen.orientation?.angle ?? 0) * Math.PI) / 180
    const sample = (beta, gamma) =>
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta, gamma, alpha: 0 }))
    sample(12, 3)
    for (let i = 0; i < 20; i++) sample(12 + 28 * Math.sin(angle), 3 + 28 * Math.cos(angle))
  })
  await host.getByText(/Tilt centered/).waitFor()
  await tv.waitForFunction(() => window.probe.frame.poses[window.probe.host][4] > 0.68)
  assert.deepEqual(await host.evaluate(() => window.motionRequests), [true, true])
  await button(host, 'Tilt Steer').tap()
  await host.evaluate(() => delete DeviceOrientationEvent.requestPermission)
  console.log('PASS simulated iOS denial, permission on tap, calibration and steering')
}

async function touchControls(host) {
  const cdp = await host.context().newCDPSession(host)
  const finger = async (selector, id, axis = 0.5) => {
    const { x, y, width, height } = await host.locator(selector).boundingBox()
    return { x: x + axis * width, y: y + height / 2, id }
  }
  const touch = (points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: points.length ? 'touchStart' : 'touchEnd',
      touchPoints: points,
    })
  return { touch, finger, release: () => cdp.detach() }
}
async function setup(tv, host) {
  await tv.locator('.row-kart').click()
  await tv.locator('.row-kart[aria-pressed=true]').waitFor()
  await tv.locator('.start').click()
  await phase(tv, 'intro')
  await click(tv, "Got it — Let's Play! ▶")
  await phase(host, 'setup')
}
async function freeDrive(tv, host, guest) {
  await click(tv, 'Single Race 1 track')
  await click(tv, 'AI Bot Racers')
  await tv.waitForFunction(() => !window.probe.state.game.bots)
  assert.equal(await button(host, 'Manual Gas').getAttribute('aria-pressed'), 'false')
  await button(guest, 'Manual Gas').tap()
  assert.equal(await guest.evaluate(() => sessionStorage.getItem('kart-manual-gas')), 'on')
  await click(tv, 'Start race')
  await phase(host, 'countdown')
  await host.getByText('Hold DRIFT on 2 for Rocket Start!').waitFor()
  await guest.getByText('Hold GAS on 2 for Rocket Start!').waitFor()
  assert.equal(await host.locator('.k-gas').count(), 0)
  assert.equal(await button(host, 'Kid Assist').getAttribute('aria-pressed'), 'false')
  const right = await touchControls(host)
  const left = await touchControls(guest)
  try {
    await host.locator('.k-lights b').filter({ hasText: /^2$/ }).waitFor()
    const drift = await right.finger('.k-drift', 1)
    await right.touch([drift])
    await phase(host, 'racing')
    await host.getByText('ROCKET START!').waitFor()
    await capture(host, 'rocket-start')
    await tv.waitForFunction(() => window.probe.frame?.poses[window.probe.host][2] > 25)
    await guest.waitForFunction(() => window.probe.poses.length >= 5)
    const idle = await guest.evaluate(() =>
      window.probe.poses.filter((p) => p.turn === window.probe.state.turn),
    )
    assert.ok(
      idle.length > 0 && idle.every((p) => p.speed === 0 && p.x === idle[0].x && p.z === idle[0].z),
    )
    await capture(guest, 'manual-grid')
    await hud(guest)
    await left.touch([
      await left.finger('.k-stick', 1, 0.08),
      await left.finger('.k-drift', 2),
      await left.finger('.k-gas', 3),
    ])
    await host.getByText('ROCKET START!').waitFor({ state: 'hidden' })
    await capture(host, 'v4-landscape-phone')
    await host.setViewportSize({ width: 390, height: 844 })
    await capture(host, 'v4-portrait-phone', 280)
    await hud(host)
    await host.setViewportSize({ width: 844, height: 390 })
    await guest.locator('.k-drift.level-3').waitFor()
    await tv.waitForFunction(() => window.probe.frame.poses[window.probe.guest][3] <= -2.2)
    await capture(guest, 'drift-purple-phone')
    await left.touch([])
    await guest.waitForFunction(
      () => window.probe.frame.poses[window.probe.guest][5] > window.probe.frame.now + 800,
    )
    await capture(guest, 'turbo-phone', 100)
    await host.getByText('Deep snow').waitFor()
    await capture(host, 'deep-snow')
    const straight = await host.evaluate(() =>
      window.probe.poses.filter((p) => p.turn === window.probe.state.turn),
    )
    assert.ok(straight.every((p) => p.angle === straight[0].angle))
    await host.locator('.k-item.ready').waitFor()
    await right.touch([])
    await right.touch([drift, await right.finger('.k-stick', 2, 0.6)])
    await host.locator('.k-drift[aria-pressed=true]').waitFor()
    await right.touch([drift, await right.finger('.k-stick', 2, 0.6), await right.finger('.k-item', 3)])
    await tv.waitForFunction(() =>
      window.probe.items.some((e) => e.turn === window.probe.state.turn && e.actor === 'p1'),
    )
    await right.touch([])
    await right.touch([await right.finger('.k-brake', 1)])
    await tv.waitForFunction(() => window.probe.frame.poses[window.probe.host][2] < -2)
    assert.equal(await host.locator('.k-wrong').count(), 0)
    await capture(host, 'reversing')
    await right.touch([])
    await orientations(host)
    await orientations(guest)
    console.log(
      'PASS manual idle, Drift rocket, no auto-steer, deep snow, purple drift, turbo, simultaneous drift/steer/item and reverse',
    )
  } finally {
    await Promise.all([right.release(), left.release()])
  }
  await tv.locator('.tv-controls .host-actions button').first().click()
  await phase(tv, 'awards')
  // Exercise a tied two-person podium without changing the live room score.
  for (const page of [tv, host]) {
    await phase(page, 'awards')
    await page.evaluate(() => {
      const state = structuredClone(window.probe.state)
      for (const row of state.game.standings) row.points = 42
      state.awards = [
        'Drift Wizard',
        'Snowball Sniper',
        'Boost Junkie',
        'Fruitcake Magnet',
        'Clean Driver',
      ].map((title, i) => ({ id: state.game.standings[i % 2].id, title, value: '1 bonus' }))
      window.probe.socket.dispatchEvent(
        new MessageEvent('message', { data: JSON.stringify({ type: 'state', state, now: Date.now() }) }),
      )
    })
    await page.getByText('2 drivers tie for first!').waitFor()
    const medals = await page.locator('.k-medal').evaluateAll((els) =>
      els.map((el) => {
        const section = el.querySelector('section')
        return [
          el.querySelector('strong').textContent,
          section.offsetHeight,
          getComputedStyle(section).backgroundImage,
          getComputedStyle(el.querySelector('.character')).width,
        ]
      }),
    )
    assert.equal(medals.length, 2)
    assert.equal(medals[0][0], '1st')
    assert.deepEqual(medals[0], medals[1])
    await capture(page, page === tv ? 'tied-podium-tv' : 'tied-podium-phone')
  }
  console.log('PASS tied points show matching rank, podium height, medal color and avatar size')
  await click(tv, 'Back to game shelf')
  await phase(host, 'lobby')
}
// Exercise the actual chase camera under assisted driving. The sharpest
// Frostbite corner is at 41.4%, immediately after the old mountain overlap.
async function frostbiteLap(host, tv) {
  await phase(host, 'racing')
  const view = tv ?? host
  console.log('WebGL', await raceView(view))
  assert.equal(await host.evaluate(() => window.probe.state.game.track), 'frostbite')
  const at = async (progress, name) => {
    await host.waitForFunction(
      (target) => {
        const { poses, state } = window.probe
        const last = poses.at(-1)
        return last?.turn === state.turn && last.lap === 1 && last.progress >= target
      },
      progress,
      { timeout: 30000 },
    )
    await capture(view, 'frostbite-' + name)
    const lap = await host.evaluate(() => window.probe.poses.at(-1).progress)
    console.log('Frostbite lap position', lap)
    assert.ok(lap < progress + 0.025)
  }
  if (tv) {
    await at(0.38, 'fixed-tv')
    return
  }
  await at(0.12, 'north-phone')
  await at(0.26, 'ridge-phone')
  await at(0.38, 'fixed-phone')
  await at(0.411, 'bend-phone')
  await at(0.55, 'east-phone')
  await at(0.69, 'south-phone')
  await at(0.86, 'west-phone')
  await at(0.96, 'home-phone')
  await raceView(host)
}

async function phoneCup() {
  const host = await client('Phone only', 844, 390, true)
  await host.goto(origin)
  await host.locator('.create-phone').tap()
  await phase(host, 'lobby')
  assert.equal(await host.evaluate(() => window.probe.state.tvConnected), false)
  await setup(host, host)
  assert.equal(await host.evaluate(() => window.probe.state.phaseEndsAt), null)
  await click(host, '3 laps')
  await host.waitForFunction(() => window.probe.state.game.laps === 3)
  await click(host, '2 laps')
  await click(host, 'Kid Assist')
  await host.waitForFunction(() => window.probe.state.game.assists.includes('p1'))
  await capture(host, 'phone-only-setup', 500)
  await click(host, 'Start race')
  for (let round = 1; round <= 3; round++) {
    await phase(host, 'racing')
    await raceView(host)
    if (round === 1) {
      await host.locator('.k-rank').tap()
      await host.locator('.k-running li').nth(5).waitFor()
      await capture(host, 'phone-only-live', 1200)
      await host.locator('.k-rank').tap()
      await orientations(host)
    }
    await click(host, 'Host Remote')
    await click(host, 'Skip')
    await phase(host, 'standings')
    if (round === 1) {
      await capture(host, 'phone-only-standings', 850)
      await host.waitForTimeout(10500)
    }
    assert.equal(await host.evaluate(() => window.probe.state.phaseEndsAt), null)
    assert.equal(await host.locator('.k-table li').count(), 6)
    await click(host, 'Next Race')
  }
  await frostbiteLap(host)
  await phase(host, 'awards', 100000)
  assert.equal(await host.evaluate(() => window.probe.state.hadTv), false)
  await host.locator('.k-platform .medal-0').first().waitFor()
  await capture(host, 'phone-only-podium', 900)
  console.log('PASS phone-only cup, host-paced standings, full Frostbite race and podium')
}

async function frostbiteTV() {
  const tv = await client('TV', 1440, 810)
  const host = await client('Driver', 844, 390, true)
  await tv.goto(origin)
  await click(tv, 'Host on a TV Screen')
  const code = await tv.locator('.room-code').textContent()
  await host.goto(origin + '/?room=' + code)
  await host.locator('#name').fill('Holly')
  await click(host, 'Join ' + code)
  await phase(host, 'lobby')
  await setup(tv, host)
  await click(tv, 'Single Race 1 track')
  await click(tv, 'Frostbite Ice Lake')
  await click(host, 'Kid Assist')
  await tv.waitForFunction(() => window.probe.state.game.assists.includes('p1'))
  await click(tv, 'Start race')
  await frostbiteLap(host, tv)
}
const frostbite = process.env.KART_FROSTBITE
if (frostbite) {
  try {
    if (frostbite !== 'tv') await phoneCup()
    if (frostbite !== 'phone') await frostbiteTV()
    for (const p of clients) errors.push(...(await p.evaluate(() => window.probe.errors)))
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
  process.exit(0)
}
const tv = await client('TV', 1440, 810)
try {
  await tv.goto(origin)
  await click(tv, 'Host on a TV Screen')
  const code = await tv.locator('.room-code').textContent()
  const phones = []
  for (const [index, name] of ['Holly', 'Leo'].entries()) {
    const p = await client(name, 844, 390, true)
    await p.goto(origin + '/?room=' + code)
    await p
      .locator('.avatar-grid button')
      .nth(index ? 0 : 3)
      .click()
    await p.locator('#name').fill(name)
    await click(p, 'Join ' + code)
    await phase(p, 'lobby')
    phones.push(p)
  }
  const [host, guest] = phones
  await audio(tv, '/audio/lobby.mp3')
  await click(tv, 'Mute')
  await tv.waitForFunction(() => window.master.gain.value < 0.001)
  await click(tv, 'Unmute')
  await tv.waitForFunction(() => window.master.gain.value > 0.53)
  await tv.getByLabel('TV volume').press('ArrowLeft')
  await tv.waitForFunction(() => Math.abs(window.master.gain.value - 0.52) < 0.001)
  await click(tv, 'Lobby music')
  await tv.waitForFunction(() => window.music.every((d) => d.audio.paused && d.gain.gain.value < 0.001))
  await click(tv, 'Lobby music')
  await audio(tv, '/audio/lobby.mp3')
  console.log('PASS lobby music, master volume and mute')
  await tv.locator('.row-kart').click()
  await tv.locator('.row-kart[aria-pressed=true]').waitFor()
  for (const width of [1280, 1440]) {
    await tv.setViewportSize({ width, height: (width * 9) / 16 })
    await capture(tv, width === 1280 ? 'lobby-shelf-720' : 'lobby-shelf', 470)
    const kart = await tv.locator('.row-kart').boundingBox()
    assert.ok(kart.y + kart.height < (await tv.locator('.start').boundingBox()).y)
  }
  if (!quick) {
    await setup(tv, host)
    await freeDrive(tv, host, guest)
  }
  await setup(tv, host)
  if (!quick) {
    assert.equal(await button(guest, 'Manual Gas').getAttribute('aria-pressed'), 'true')
    await button(guest, 'Manual Gas').tap()
  }
  assert.equal(await tv.evaluate(() => window.probe.state.phaseEndsAt), null)
  await button(host, 'Kid Assist').tap()
  await tv.waitForFunction(() => window.probe.state.game.assists.includes('p1'))
  assert.equal(await button(guest, 'Kid Assist').getAttribute('aria-pressed'), 'false')
  // Leave the second controller on family steering for real-time, multi-lap runs.
  await button(guest, 'Kid Assist').tap()
  await host.evaluate(() => {
    window.permissionTaps = []
    Object.defineProperty(DeviceOrientationEvent, 'requestPermission', {
      configurable: true,
      value: async () => {
        window.permissionTaps.push(navigator.userActivation.isActive)
        return 'granted'
      },
    })
    window.motionSamples = setInterval(() => {
      window.dispatchEvent(
        new DeviceOrientationEvent('deviceorientation', { beta: 12, gamma: 0, alpha: 0 }),
      )
    }, 60)
  })
  await button(host, 'Tilt Steer').tap()
  await host.getByText(/Tilt ready/).waitFor()
  await capture(tv, 'setup-tv', 460)
  await capture(host, 'setup-phone')
  for (const [width, height, size] of [
    [375, 553, 'compact'],
    [667, 375, 'landscape'],
    [320, 568, 'narrow'],
    [390, 844, 'portrait'],
  ]) {
    await host.setViewportSize({ width, height })
    await capture(host, 'setup-' + size, 140)
    const covered = await host.evaluate(() => {
      const hint = document.querySelector('.k-setup .k-hint')?.getBoundingClientRect()
      if (!hint) return []
      return [...document.querySelectorAll('button')]
        .filter((b) => {
          const box = b.getBoundingClientRect()
          return (
            box.left < hint.right &&
            box.right > hint.left &&
            box.top < hint.bottom &&
            box.bottom > hint.top
          )
        })
        .map((b) => b.textContent)
    })
    assert.deepEqual(covered, [], 'Tilt feedback must leave controls visible at ' + width + '×' + height)
  }
  await host.setViewportSize({ width: 844, height: 390 })
  await click(host, 'Host Remote')
  const dialog = host.getByRole('dialog')
  await click(dialog, 'North Star Cup')
  await tv.waitForFunction(() => window.probe.state.game.cup === 1)
  await click(dialog, '3 laps')
  await click(dialog, 'AI Bot Racers')
  await tv.waitForFunction(() => window.probe.state.game.laps === 3 && !window.probe.state.game.bots)
  await click(dialog, 'Close')
  await click(tv, 'Candy Cane Cup')
  await click(tv, '2 laps')
  await click(tv, 'AI Bot Racers')
  await host.waitForFunction(
    () =>
      window.probe.state.game.cup === 0 &&
      window.probe.state.game.laps === 2 &&
      window.probe.state.game.bots,
  )
  await click(host, 'Start race')
  await phase(tv, 'countdown')
  await tv.locator('.k-running [data-driver="Holly"] .k-assisted').waitFor()
  await host.getByText(/Tilt centered/).waitFor()
  assert.equal(await button(host, 'Kid Assist').getAttribute('aria-pressed'), 'true')
  assert.equal(await button(host, 'Tilt Steer').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(await host.evaluate(() => window.permissionTaps), [true])
  await button(host, 'Tilt Steer').tap()
  await host.evaluate(() => {
    clearInterval(window.motionSamples)
    delete DeviceOrientationEvent.requestPermission
  })
  console.log(
    'PASS host-paced setup, independent Kid Assist, TV grid badge and simulated iOS tilt handoff',
  )
  // Check the audio clock directly. Software graphics can spend the entire
  // 600 ms ramp compiling shaders before the next animation frame arrives.
  await tv.waitForFunction(() => window.probe.ramps.at(-1)?.path === '/audio/kart/evergreen.mp3')
  const fades = await tv.evaluate(() => window.probe.ramps.slice(-2))
  assert.deepEqual(
    fades.map((d) => [d.path, d.value]),
    [
      ['/audio/lobby.mp3', 0],
      ['/audio/kart/evergreen.mp3', 0.35],
    ],
  )
  assert.ok(fades.every((d) => Math.abs(d.at - d.from - 0.6) < 0.03))
  assert.ok(Math.abs(fades[0].at - fades[1].at) < 0.05)
  await audio(tv, '/audio/kart/evergreen.mp3')
  await tv.waitForFunction(() => window.music.some((d) => d.gain.gain.value < 0.001 && d.audio.paused))
  console.log('PASS two overlapping 600ms music ramps and deck pause')
  console.log('WebGL', await raceView(tv))
  await Promise.all(phones.map(raceView))
  const skip = () => tv.locator('.tv-controls .host-actions button').first().click()
  let late
  const race = async (id, full = false) => {
    await phase(tv, 'racing')
    assert.equal(await tv.evaluate(() => window.probe.state.game.track), id)
    const start = await tv.evaluate(() => window.probe.state.phaseStartedAt)
    assert.equal(await tv.evaluate(() => window.probe.state.phaseEndsAt), start + 120000)
    if (late) await late.locator('.k-stick').waitFor()
    await audio(tv, '/audio/kart/' + id + '.mp3')
    await Promise.all(phones.map(hud))
    await Promise.all(clients.map(raceView))
    await tv.waitForFunction(() => window.probe.frame?.turn === window.probe.state.turn)
    const rows = await tv.locator('.k-running li').evaluateAll((els) =>
      els.map((el) => {
        const { top, bottom } = el.getBoundingClientRect()
        return { top, bottom, rank: Number(el.dataset.position) }
      }),
    )
    assert.equal(rows.length, 6)
    assert.ok(
      rows.every((row, i) => row.rank === i + 1 && (!i || row.top > rows[i - 1].bottom)),
      JSON.stringify(rows),
    )
    if (['candycane', 'starlight'].includes(id) || all) {
      await tv.waitForTimeout(1660)
      await Promise.all([capture(tv, 'race-' + id + '-tv'), capture(host, 'race-' + id + '-phone')])
    }
    if (full && id === 'evergreen') {
      late = await client('Piper', 740, 360, true)
      await late.goto(origin + '/?room=' + code)
      await late.locator('.avatar-grid button').nth(8).tap()
      await late.locator('#name').fill('Piper')
      await click(late, 'Join ' + code)
      await late.locator('.k-watch').waitFor()
      await raceView(late)
      assert.equal(await late.locator('.k-stick').count(), 0)
      await late.locator('.k-cheers button').first().tap()
      await tv.locator('.live-cheer').first().waitFor()
      await capture(late, 'late-cheers')
      console.log('PASS mid-race spectator and live cheer')
      const before = await tv.evaluate(() => window.probe.frame.poses[window.probe.guest][0])
      await guest.evaluate(() => window.probe.socket.close())
      await tv.waitForFunction(() => !window.probe.state.players[1].connected)
      await tv.waitForFunction(
        (progress) =>
          window.probe.state.players[1].connected &&
          window.probe.frame.poses[window.probe.guest][0] > progress + 0.05,
        before,
      )
      console.log('PASS same-race reconnect, no control interruption on remaining clients')
    }
    if (id === 'candycane' || id === 'starlight') {
      await tv.waitForTimeout(2600)
      await Promise.all([capture(tv, 'detail-' + id + '-tv'), capture(guest, 'detail-' + id + '-phone')])
      if (quick) return
      const item = guest.locator('.k-item.ready') // guest gift
      await item.waitFor()
      await guest.waitForFunction(
        () => window.probe.frame.poses[window.probe.guest][6] <= window.probe.frame.now,
      )
      await item.tap()
      await tv.waitForFunction(() =>
        window.probe.items.some((e) => e.turn === window.probe.state.turn && e.actor === 'p2'),
      )
      const assist = async (on) => {
        if (((await button(host, 'Kid Assist').getAttribute('aria-pressed')) === 'true') !== on)
          await click(host, 'Kid Assist')
      }
      await assist(true)
      await host.keyboard.down('ArrowRight')
      await host.keyboard.down('Shift')
      await tv.waitForFunction(() => Math.abs(window.probe.frame.poses[window.probe.host][3]) >= 0.82)
      await host.keyboard.up('ArrowRight')
      await host.keyboard.up('Shift')
      await tv.waitForFunction(() =>
        window.probe.frames.some(
          (f) => f.turn === window.probe.state.turn && Math.abs(f.poses[window.probe.host][3]) >= 0.7,
        ),
      )
      await tv.waitForFunction(() =>
        window.probe.frames.some(
          (f) => f.turn === window.probe.state.turn && f.poses[window.probe.host][5] > f.now,
        ),
      )
      const stick = await host.locator('.k-stick').boundingBox()
      await host.mouse.move(stick.x + stick.width / 2, stick.y + stick.height / 2)
      await host.mouse.down()
      await host.mouse.move(stick.x + 5, stick.y + stick.height / 2)
      await host.waitForTimeout(580)
      await host.mouse.up()
      if (id === 'candycane') {
        const ready = host.locator('.k-item.ready')
        await ready.waitFor()
        await host.waitForFunction(
          () => window.probe.frame.poses[window.probe.host][6] <= window.probe.frame.now,
        )
        await host.keyboard.press('e')
        await tv.waitForFunction(() =>
          window.probe.items.some((e) => e.turn === window.probe.state.turn && e.actor === 'p1'),
        )
      }
      const samples = await host.evaluate(() =>
        window.probe.poses.filter((p) => p.turn === window.probe.state.turn),
      )
      assert.ok(samples.length > 30 && samples.at(-1).progress > 0.07)
      assert.ok(samples.some((p) => Math.abs(p.drift) >= 0.7))
      const hz = ((samples.length - 1) * 1000) / (samples.at(-1).sent - samples[0].sent)
      assert.ok(hz <= 16.5 && hz > (gpu ? 12 : 6), 'pose Hz ' + hz)
      const timing = await tv.evaluate(() => {
        const log = window.probe,
          current = (s) => s.turn === log.state.turn
        const draws = log.fps.filter(current)
        const frames = log.frames.filter(current)
        const laps = frames.map((f) => f.poses[window.probe.host][0])
        const ranks = new Set(
          frames.map((f) => f.poses.filter((p) => p[0] > f.poses[window.probe.host][0]).length),
        )
        return {
          fps: Math.round(((draws.length - 1) * 1000) / (draws.at(-1).now - draws[0].now)),
          frames: frames.length,
          snapshots: log.states.filter(current).length,
          positions: ranks.size,
          progress: Math.max(...laps),
        }
      })
      assert.ok(
        timing.snapshots < timing.frames / 8 &&
          timing.progress > 0.07 &&
          timing.positions > 1 &&
          timing.fps > 0,
        JSON.stringify(timing),
      )
      console.log('PASS', id, 'poses/s', hz.toFixed(1), timing)
      await click(tv, 'Follow Leader')
      await tv.waitForTimeout(410)
      await capture(tv, 'orbit-' + id + '-tv')
      await click(tv, 'Cinema Orbit')
      await tv.waitForTimeout(360)
      await capture(tv, 'overhead-' + id + '-tv')
      await click(tv, 'Bird’s Eye')
      if (id === 'starlight') {
        await assist(false)
        await host.keyboard.down('w')
        await host.keyboard.down('ArrowRight')
        await host.getByText('Elf Rescue!').waitFor()
        await host.keyboard.up('ArrowRight')
        await host.keyboard.up('w')
        await tv.waitForFunction(
          () => window.probe.frame.poses[window.probe.host][8] > window.probe.frame.now,
        )
        await capture(host, 'elf-rescue', 270)
        await assist(true)
        await host.getByText('Elf Rescue!').waitFor({ state: 'hidden' })
        await tv.waitForFunction(() => !window.probe.frame.poses[window.probe.host][8])
        await host.keyboard.down('ArrowRight')
        await host.waitForTimeout(2400)
        await host.keyboard.up('ArrowRight')
        assert.equal(await tv.evaluate(() => window.probe.frame.poses[window.probe.host][8]), 0)
        console.log('PASS Elf Rescue and Kid Assist')
      }
      await host.setViewportSize({ width: 390, height: 844 })
      await host.waitForFunction(() => innerWidth === 390 && innerHeight === 844)
      await hud(host)
      await capture(host, 'portrait-' + id, 330)
      await host.setViewportSize({ width: 844, height: 390 })
      await click(host, 'Tilt Steer')
      await host.getByText(/Tilt unavailable/).waitFor({ timeout: 4500 })
      if (id === 'candycane') {
        await assist(false)
        await host.keyboard.down('w')
        await simulatedTilt(host, tv)
        await host.keyboard.up('w')
        await assist(true)
        await orientations(host)
      }
      await hud(host)
    }
    if (full) {
      await tv.waitForFunction(() => window.probe.state.phase !== 'racing', null, { timeout: 125000 })
      const summary = await tv.evaluate(() => {
        const { phaseStartedAt: end, game } = window.probe.state
        const finishes = game.frame.poses.map((p) => p[9])
        const humans = finishes.filter((at, index) => at && !game.grid[index].bot)
        return {
          end,
          firstHuman: Math.min(...humans),
          allFinishedAt: finishes.every(Boolean) ? Math.max(...finishes) : null,
          finished: finishes.filter(Boolean).length,
          humans: humans.length,
          laps: game.laps,
          points: game.standings
            .filter((p) => p.place)
            .map((p) => p.gained)
            .sort((a, b) => b - a),
          benched: game.standings.filter((p) => !p.place).map((p) => p.gained),
        }
      })
      assert.ok(summary.finished >= 3 && summary.humans >= 2, JSON.stringify(summary))
      // Three laps can legitimately reach the two-minute cutoff. Check the earliest of
      // all three closing conditions, including the server's 15s window for trailing racers.
      const expectedEnd = Math.min(
        start + 120000,
        summary.firstHuman + 15000,
        summary.allFinishedAt ?? Infinity,
      )
      const lag = summary.end - expectedEnd
      assert.ok(
        summary.end - start > 52000 && lag >= 0 && lag <= 250,
        JSON.stringify({ start, expectedEnd, lag, ...summary }),
      )
      assert.deepEqual(summary.points, [15, 12, 10, 8, 6, 4])
      assert.ok(summary.benched.every((gained) => gained === 0))
      console.log('PASS full race', id, Math.round((summary.end - start) / 1000) + 's', summary)
    }
  }
  for (const [i, id] of ['evergreen', 'candycane', 'gingerbread', 'frostbite'].entries()) {
    await race(id, long)
    if (!long) await skip()
    await phase(tv, i === 3 ? 'awards' : 'standings')
    if (i < 3) {
      if (i === 1) {
        await capture(tv, 'standings-tv', 900)
        await capture(host, 'standings-phone')
        for (const screen of [tv, host]) {
          const clipping = await screen
            .locator('.k-table ol')
            .evaluate((el) => el.scrollHeight - el.clientHeight)
          assert.ok(clipping <= 1, 'Cup standings exceed their panel by ' + clipping + 'px')
        }
      }
      assert.equal(await tv.evaluate(() => window.probe.state.phaseEndsAt), null)
      if (i === 0) await button(host, 'Next Race').tap()
      else await click(tv, 'Next Race')
      await phase(tv, 'countdown')
    }
  }
  await capture(tv, 'awards-tv', 830)
  const topHuman = await tv.evaluate(() => window.probe.state.game.standings.find((p) => !p.bot).name)
  assert.equal(await tv.locator('.medal-0 b').first().textContent(), topHuman)
  const heading = await tv.locator('.k-ceremony h1').textContent()
  assert(heading.includes(topHuman) || heading.includes('tie for first'))
  await capture(host, 'awards-phone')
  await click(tv, 'Back to game shelf')
  await phase(host, 'lobby')
  await setup(tv, host)
  await click(tv, 'North Star Cup')
  if (all) {
    await click(tv, 'Start race')
    for (const id of ['workshop', 'reindeer', 'chimney', 'starlight']) {
      await phase(tv, 'countdown')
      if (id === 'workshop') {
        await host.locator('.k-drift').waitFor()
        await host.keyboard.down('Shift')
        await host.getByText('Over-rev! Too early').waitFor()
        await capture(host, 'over-rev')
      }
      if (id !== 'starlight') await race(id)
      else await phase(tv, 'racing')
      if (id === 'workshop') {
        await tv.waitForFunction(
          () => window.probe.frame.poses[window.probe.host][19] > window.probe.frame.now,
        )
        await host.keyboard.up('Shift')
        await capture(host, 'wall-rebound')
        console.log('PASS early keyboard drift stalls, recovers and hits the Workshop rail')
      }
      await skip()
      if (id === 'starlight') break
      await phase(tv, 'standings')
      await click(tv, 'Next Race')
    }
    await phase(tv, 'awards')
    await click(tv, 'Back to game shelf')
    await phase(host, 'lobby')
    await setup(tv, host)
    await click(tv, 'North Star Cup')
  }
  await click(tv, 'Single Race 1 track')
  await click(tv, 'Starlight Sleighway')
  for (const phone of phones)
    if ((await button(phone, 'Kid Assist').getAttribute('aria-pressed')) !== 'true')
      await button(phone, 'Kid Assist').tap()
  if (long) await click(tv, '3 laps')
  await capture(tv, 'setup-single-tv', 260)
  await click(tv, 'Start race')
  await phase(tv, 'countdown')
  await race('starlight', long)
  if (!long) await skip()
  await phase(tv, 'awards')
  await click(tv, 'Play again')
  await phase(host, 'intro')
  await click(tv, 'Shelf')
  await click(tv, 'Back to shelf')
  await phase(host, 'lobby')
  for (const p of clients) {
    const check = await p.evaluate(() => ({
      audio: window.probe.audio,
      errors: window.probe.errors,
      beeps: window.probe.beeps,
      frames: window.probe.frames.length,
      states: window.probe.states.length,
    }))
    console.log(check)
    if (p !== tv) assert.ok(!check.audio.length && !check.beeps)
    else assert.ok(check.beeps > 30, 'Race countdown beeps should play on the TV')
    if (check.errors.length) errors.push(...check.errors)
  }
  assert.deepEqual(errors, [])
  console.log('PASS kart broadcast and two controllers')
} catch (error) {
  for (const [i, p] of clients.entries())
    if (!p.isClosed()) {
      console.log(
        'State',
        i,
        await p.evaluate(() => [
          window.probe?.state?.phase,
          window.probe?.state?.game?.track,
          window.probe?.errors,
          window.probe?.audio,
          window.probe?.frames?.length,
        ]),
      )
      await p.screenshot({ path: folder + '/kart-failure-' + i + '.png' })
    }
  throw error
} finally {
  await browser.close()
}

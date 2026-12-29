import { clamp } from '../../../shared/catalog'
import {
  angleDelta,
  avoidTraffic,
  course,
  drive,
  launch,
  lerp,
  poseFor,
  projectileSpeed,
  raceOrder,
  unpackDriver,
  type Controls,
  type Driver,
  type KartFrame,
  type KartView,
  type Projectile,
} from '../../../shared/games/kart'
import type { Send } from '../../../shared/protocol'

export const cameras = ['Follow Leader', 'Cinema Orbit', 'Bird’s Eye'] as const
export type CameraMode = (typeof cameras)[number] | 'Chase'

// Local to this phone across setup, cup races and reloads.
let manualGas = false
export function readManualGas() {
  try {
    manualGas = sessionStorage.getItem('kart-manual-gas') === 'on'
  } catch {
    // Keep the in-memory choice if storage is unavailable.
  }
  return manualGas
}
export function setManualGas(on: boolean) {
  manualGas = on
  try {
    sessionStorage.setItem('kart-manual-gas', on ? 'on' : 'off')
  } catch {
    // Private browsing can disable storage.
  }
}

// A session survives the countdown → racing transition and room snapshots.
// Keep only the latest wire frame. Reconcile effects on the local kart without
// feeding network jitter back into its steering or camera.
export class Session {
  drivers: Driver[]
  shots: Projectile[]
  controls: Controls = {
    steer: 0,
    gas: false,
    manualGas: readManualGas(),
    drift: false,
    brake: false,
    assist: false,
  }
  tilt = 0
  keys = new Set<string>()
  mine: number
  frame: KartFrame
  private targets: Driver[]
  private lastSent = 0
  private elapsed = 0
  private running = false
  private active = true
  private lastTime = 0
  private usedAt = 0
  private launchHold = 0
  constructor(
    private game: KartView,
    id?: string,
  ) {
    this.mine = game.grid.findIndex((p) => p.id === id)
    this.frame = game.frame
    this.shots = game.frame.shots.map((shot) => ({ ...shot }))
    this.drivers = this.frame.poses.map(unpackDriver)
    this.targets = this.frame.poses.map(unpackDriver)
    this.controls.assist = !!id && game.assists.includes(id)
  }
  get me() {
    return this.drivers[this.mine]
  }
  get input(): Controls {
    const down = (...codes: string[]) => codes.some((code) => this.keys.has(code))
    const keySteer = Number(down('ArrowRight', 'KeyD')) - Number(down('ArrowLeft', 'KeyA'))
    const drift = this.controls.drift || down('ShiftLeft', 'ShiftRight', 'Space')
    return {
      steer: keySteer || this.controls.steer || this.tilt,
      gas: this.controls.gas || down('ArrowUp', 'KeyW'),
      manualGas: this.controls.manualGas,
      brake: this.controls.brake || down('ArrowDown', 'KeyS'),
      drift,
      assist: this.controls.assist,
    }
  }
  get order() {
    return this.drivers.map((_, i) => i).sort((a, b) => raceOrder(this.drivers[a], this.drivers[b]))
  }
  get humanLeader() {
    const order = this.order
    return order.find((i) => !this.game.grid[i].bot) ?? order[0]
  }
  ready(racing: boolean, connected: boolean) {
    if (!this.active && connected) this.drivers = this.targets.map((d) => ({ ...d }))
    if (!connected) this.clearInput()
    if (racing && !this.running) {
      this.lastTime = this.frame.now
      this.elapsed = 0
    }
    this.active = connected
    this.running = racing
  }
  update(frame: KartFrame, reset = false) {
    if (frame.turn < this.frame.turn || (frame.turn === this.frame.turn && frame.now < this.frame.now))
      return
    this.frame = frame
    this.shots = frame.shots.map((shot) => ({ ...shot }))
    this.targets = frame.poses.map(unpackDriver)
    const d = this.me,
      server = this.targets[this.mine]
    if (!d) return
    if (
      reset ||
      server.finishedAt ||
      Math.abs(d.travel - server.travel) > 0.14 ||
      Math.hypot(d.x - server.x, d.z - server.z) > 40
    ) {
      Object.assign(d, server)
      return
    }
    if (server.spinUntil > d.spinUntil) {
      d.speed *= 0.32
      d.boostUntil = d.drift = 0
    }
    d.spinUntil = server.spinUntil
    d.shieldUntil = server.shieldUntil
    d.boostUntil = Math.max(server.boostUntil, d.boostUntil)
    d.item = server.item
    d.readyAt = server.readyAt
  }
  clearInput() {
    this.launchHold = 0
    this.controls.steer = this.tilt = 0
    this.controls.gas = this.controls.drift = this.controls.brake = false
    this.keys.clear()
  }
  fire(send: Send, now: number) {
    const d = this.me
    if (
      this.running &&
      this.active &&
      d?.item &&
      d.readyAt <= now &&
      !d.finishedAt &&
      d.spinUntil <= now &&
      d.rescueUntil <= now &&
      now - this.usedAt > 350
    ) {
      this.usedAt = now
      send({ type: 'kartFire' })
    }
  }
  step(now: number, send: Send) {
    const dt = clamp((now - (this.lastTime || now)) / 1000, 0, 0.25)
    this.lastTime = now
    const { track, laps } = this.game
    if (!this.active) return
    const input = this.input
    const launching = !input.brake && (input.manualGas ? input.gas : input.drift)
    if (!this.running) {
      // Store time remaining at the start of the *current* uninterrupted hold.
      // A release lets an over-eager driver try again before the lights go green.
      if (!launching) this.launchHold = 0
      else if (!this.launchHold) this.launchHold = Math.max(0, (this.frame.endsAt ?? now) - now)
      return
    }
    const prediction = clamp(now - this.frame.now, 0, 155) * 0.001
    const length = course(track).length
    for (const [i, shot] of this.shots.entries())
      shot.travel =
        this.frame.shots[i].travel + (projectileSpeed(shot.kind, track) * prediction) / length
    for (const [i, d] of this.drivers.entries()) {
      if (i === this.mine) continue
      const target = this.targets[i]
      const mix = 1 - Math.exp(-dt * 18)
      const distance = target.finishedAt || target.rescueUntil ? 0 : target.speed * prediction
      const heading = target.yaw - target.slip
      Object.assign(d, target, {
        x: lerp(d.x, target.x + Math.sin(heading) * distance, mix),
        y: lerp(d.y, target.y, mix),
        z: lerp(d.z, target.z - Math.cos(heading) * distance, mix),
        yaw: d.yaw + angleDelta(target.yaw - d.yaw) * mix,
        slip: lerp(d.slip, target.slip, mix),
        travel: lerp(d.travel, target.travel, mix),
        lane: lerp(d.lane, target.lane, mix),
      })
    }
    const d = this.me
    if (d && !this.targets[this.mine].finishedAt) {
      if (this.launchHold) {
        if (launching) launch(d, track, now, this.launchHold)
        this.launchHold = 0
      }
      this.elapsed += dt
      while (this.elapsed >= 1 / 60) {
        drive(d, input, this.game, now - this.elapsed * 1000, 1 / 60)
        avoidTraffic(d, this.mine, this.drivers, track, 1 / 60)
        this.elapsed -= 1 / 60
      }
      if (now - this.lastSent >= 65) {
        this.lastSent = now
        send(poseFor(track, laps, d))
      }
    }
  }
}

import { clamp } from '../../../shared/catalog'
import {
  avoidTraffic,
  course,
  drive,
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

// A session survives the countdown → racing transition and room snapshots.
// Keep only the latest wire frame. Reconcile effects on the local kart without
// feeding network jitter back into its steering or camera.
export class Session {
  drivers: Driver[]
  shots: Projectile[]
  controls: Controls = { steer: 0, drift: false, brake: false, assist: false }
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
  get order() {
    return this.drivers.map((_, i) => i).sort((a, b) => raceOrder(this.drivers[a], this.drivers[b]))
  }
  get humanLeader() {
    const order = this.order
    return order.find((i) => !this.game.grid[i].bot) ?? order[0]
  }
  ready(racing: boolean, connected: boolean) {
    if (!this.active && connected) this.drivers = this.targets.map((d) => ({ ...d }))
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
    if (reset || server.finishedAt || Math.abs(d.travel - server.travel) > 0.14) {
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
    this.controls.steer = this.tilt = 0
    this.controls.drift = this.controls.brake = false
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
    if (!this.running || !this.active) return
    const prediction = clamp(now - this.frame.now, 0, 155) * 0.001
    const length = course(track).length
    for (const [i, shot] of this.shots.entries())
      shot.travel =
        this.frame.shots[i].travel + (projectileSpeed(shot.kind, track) * prediction) / length
    for (const [i, d] of this.drivers.entries()) {
      if (i === this.mine) continue
      const target = this.targets[i]
      const mix = 1 - Math.exp(-dt * 18)
      const travel = target.finishedAt
        ? target.travel
        : target.travel + (target.speed * prediction) / length
      const lane = lerp(d.lane, target.lane, mix)
      const estimate = lerp(d.travel, travel, mix)
      Object.assign(d, target, { travel: estimate, lane })
    }
    const d = this.me
    if (d && !this.targets[this.mine].finishedAt) {
      const down = (...codes: string[]) => codes.some((code) => this.keys.has(code))
      const keySteer = Number(down('ArrowRight', 'KeyD')) - Number(down('ArrowLeft', 'KeyA'))
      const input = {
        steer: keySteer || this.controls.steer || this.tilt,
        brake: this.controls.brake || down('ArrowDown', 'KeyS'),
        drift: this.controls.drift || down('ShiftLeft', 'ShiftRight', 'Space'),
        assist: this.controls.assist,
      }
      this.elapsed += dt
      while (this.elapsed >= 1 / 60) {
        drive(d, input, this.game, now - this.elapsed * 1000, 1 / 60)
        if (d.rescueUntil < now) avoidTraffic(d, this.mine, this.drivers, track, 1 / 60)
        this.elapsed -= 1 / 60
      }
      if (now - this.lastSent >= 65) {
        this.lastSent = now
        send(poseFor(track, laps, d))
      }
    }
  }
}

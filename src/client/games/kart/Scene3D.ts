import {
  InstancedMesh,
  Material,
  Mesh,
  PerspectiveCamera,
  Scene,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  course,
  lerp,
  sampleTrack,
  type Driver,
  type Projectile,
  type Racer,
  type TrackId,
} from '../../../shared/games/kart'
import { raceEffects } from './Effects'
import { buildRoad } from './Road'
import { scenery } from './Scenery'
import { Palette, Shapes } from './Shapes'
import { buildSky } from './Sky'
import { Sleigh } from './Sleigh'

import type { CameraMode } from './Session'

export class Scene3D {
  private world = new Scene()
  private camera = new PerspectiveCamera(55, 1, 0.14, 290)
  private renderer: WebGLRenderer
  private gl: WebGL2RenderingContext
  private pending: WebGLSync | null = null
  private elapsed = 0
  private aim = new Vector3()
  private lastFocus = new Vector3()
  private shift = new Vector3()
  private eye = new Vector3()
  private look = new Vector3()
  private label = new Vector3()
  private bounds: { w: number; h: number }[] = []
  private cars: Sleigh[]
  private sky: ReturnType<typeof buildSky>
  private scenery: ReturnType<typeof scenery>
  private cull: ReturnType<Shapes['buildScenery']>
  private effects: ReturnType<typeof raceEffects>
  private width = 0
  private height = 0
  private mode?: CameraMode
  private scale = 1
  private slow = 0
  private fast = 0
  private palette = new Palette()
  constructor(
    private canvas: HTMLCanvasElement,
    private track: TrackId,
    grid: Racer[],
    private labels: HTMLElement[],
  ) {
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!context) throw new Error('WebGL 2 unavailable')
    this.gl = context
    this.renderer = new WebGLRenderer({ canvas, context, antialias: true })
    const parts = new Shapes(this.palette)
    this.sky = buildSky(this.world, parts, track)
    buildRoad(this.world, parts, track)
    this.scenery = scenery(this.world, parts, this.palette, track)
    this.cull = parts.buildScenery(this.world)
    this.effects = raceEffects(this.world, this.palette, track)
    this.cars = grid.map((p) => new Sleigh(this.world, this.palette, p))
    this.resize()
  }
  resize() {
    const w = (this.width = Math.max(1, this.canvas.clientWidth))
    const h = (this.height = Math.max(1, this.canvas.clientHeight))
    // Cap the backing store on high-DPI phones. Keep DOM labels at native resolution.
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.8, Math.sqrt(2150000 / (w * h))) * this.scale,
    )
    this.renderer.setSize(w, h, false)
    this.bounds = this.labels.map((tag) => ({ w: tag.offsetWidth + 6, h: tag.offsetHeight + 6 }))
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  private follow(d: Driver, mode: CameraMode, now: number, dt: number) {
    const { track, camera, eye, look } = this
    const p = sampleTrack(track, d.travel, d.lane),
      length = course(track).length
    const portrait = this.width < this.height
    const chase = mode === 'Chase'
    const drift = Math.sign(d.drift) * Math.min(1, Math.abs(d.drift) * 3)
    const turbo = d.boostUntil > now || d.shieldUntil > now
    let fov = chase ? (portrait ? 66 : 54) + (turbo ? 8 : 0) : 54
    if (mode === 'Bird’s Eye') {
      eye.set(p.x + 1, p.y + 54, p.z + 22)
      look.set(p.x, p.y, p.z)
      fov = 64
    } else if (mode === 'Cinema Orbit') {
      const orbit = now * 0.00032
      eye.set(
        p.x + Math.cos(orbit) * 7.27,
        p.y + 4.4 + Math.cos(orbit * 2) * 0.69,
        p.z + Math.sin(orbit) * 7.27,
      )
      look.set(p.x, p.y + 1.25, p.z)
    } else {
      const dist = chase ? (portrait ? 8.25 : 7.76) : 17.56
      const height = chase ? (portrait ? 4.45 : 3.9) : 6.18
      if (chase) {
        const s = Math.sin(p.angle),
          c = Math.cos(p.angle)
        const swing = drift * 1.37
        eye.set(p.x - s * dist - c * swing, p.y + height - p.slope * dist, p.z + c * dist - s * swing)
        look.set(p.x + s * 7, p.y + 0.87 + p.slope * 7, p.z - c * 7)
      } else {
        const behind = sampleTrack(track, d.travel - dist / length, d.lane * 0.44)
        const ahead = sampleTrack(track, d.travel + 6 / length, d.lane * 0.23)
        eye.set(behind.x, behind.y + height, behind.z)
        look.set(ahead.x, ahead.y + 1.24, ahead.z)
      }
    }
    const cut = this.mode !== mode || camera.position.distanceTo(eye) > 44
    this.mode = mode
    if (
      !cut &&
      (chase || this.lastFocus.distanceToSquared(this.shift.set(p.x, p.y, p.z)) < (dt * 67 + 0.4) ** 2)
    ) {
      this.shift.set(p.x, p.y, p.z).sub(this.lastFocus)
      camera.position.add(this.shift)
      this.aim.add(this.shift)
    }
    this.lastFocus.set(p.x, p.y, p.z)
    camera.position.lerp(eye, cut ? 1 : 1 - Math.exp(-dt * (chase ? 15 : 6.7)))
    this.aim.lerp(look, cut ? 1 : 1 - Math.exp(-dt * (chase ? 18 : 7.6)))
    camera.lookAt(this.aim)
    camera.fov = lerp(camera.fov, fov, cut ? 1 : 1 - Math.exp(-dt * 6))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  private badges(focus: number) {
    const { width, height, camera, label } = this
    const occupied: { x: number; y: number; w: number; h: number }[] = []
    const candidates = this.cars.map(({ root }, i) => {
      const { x, y, z } = root.position
      const dist = label.set(x, y + 2.2, z).distanceTo(camera.position)
      const v = label.project(camera)
      if (!root.visible || dist > 46 || v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.05) return
      // Keep all the drivers' heads clear, including the one whose badge
      // sits directly in front of a trailing kart.
      const size = (height * 1.68) / dist
      occupied.push({ x: ((v.x + 1) * width) / 2, y: ((1 - v.y) * height) / 2, w: size, h: size })
      if (i === focus && this.mode === 'Chase') return
      v.set(x, y + 3.43, z).project(camera)
      return { x: ((v.x + 1) * width) / 2, y: ((1 - v.y) * height) / 2 }
    })
    for (const [i, tag] of this.labels.entries()) {
      const anchor = candidates[i]
      let show = false
      if (anchor) {
        const { w, h } = this.bounds[i]
        const outward = anchor.x < width / 2 ? -1 : 1
        const lateral = outward * (w * 0.75 + 10)
        for (const offset of [0, lateral, -lateral]) {
          const x = anchor.x + offset
          let y = anchor.y - h / 2
          if (!offset && y > height * 0.94) continue
          if (x < w / 2 + 2 || x > width - w / 2 - 2 || y > height - h) continue
          if (this.mode !== 'Chase' && x - w / 2 < width * 0.23 && y < height * 0.64) continue
          for (let level = 0; level < 2; level++, y -= h) {
            if (y < Math.min(height * 0.225, 137)) break
            if (
              occupied.some(
                (r) => Math.abs(x - r.x) < (w + r.w) / 2 && Math.abs(y - r.y) < (h + r.h) / 2,
              )
            )
              continue
            occupied.push({ x, y, w, h })
            tag.style.setProperty('--target', -offset + 'px')
            tag.style.transform =
              'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0) translate(-50%,-50%)'
            show = true
            break
          }
          if (show) break
        }
      }
      tag.style.visibility = show ? 'visible' : 'hidden'
    }
  }
  draw(
    drivers: Driver[],
    shots: Projectile[],
    focus: number,
    mode: CameraMode,
    now: number,
    dt: number,
  ) {
    if (!drivers[focus]) return
    // On an overloaded GPU, never enqueue more full scenes while the last
    // one is still being drawn. Leave time for input, physics and networking.
    const gl = this.gl
    this.elapsed = Math.min(0.25, this.elapsed + dt)
    if (this.pending) {
      if (gl.clientWaitSync(this.pending, 0, 0) === gl.TIMEOUT_EXPIRED) return
      gl.deleteSync(this.pending)
      this.pending = null
    }
    dt = this.elapsed
    this.elapsed = 0
    if (dt > 0.024) {
      this.slow += dt > 0.07 ? 12 : dt > 0.04 ? 4 : 1
      this.fast = 0
    } else if (dt < 0.018) {
      this.fast++
      this.slow = Math.max(0, this.slow - 1)
    }
    if ((this.slow > 46 && this.scale > 0.52) || (this.fast > 270 && this.scale < 1)) {
      this.scale =
        this.slow > 46
          ? Math.max(0.52, this.scale - (dt > 0.07 ? 0.24 : 0.12))
          : Math.min(1, this.scale + 0.08)
      this.slow = this.fast = 0
      this.resize()
    }
    this.follow(drivers[focus], mode, now, dt)
    const low = this.scale <= 0.76
    this.palette.setDetail(low)
    this.cull(this.camera, low)
    this.sky(this.camera.position, now * 0.001, dt)
    this.scenery(now * 0.001)
    for (let i = 0; i < drivers.length; i++) {
      const behind = (drivers[focus].travel - drivers[i].travel) * course(this.track).length
      const car = this.cars[i]
      // Keep the driver's view clear of pursuers between the bumper and lens.
      car.root.visible = mode !== 'Chase' || behind < 0.86 || behind > 13
      car.update(this.track, drivers[i], now, dt)
      if (i !== focus && this.camera.position.distanceTo(car.root.position) < 4.45)
        car.root.visible = false
    }
    this.effects(drivers, shots, now)
    this.badges(focus)
    this.renderer.render(this.world, this.camera)
    if (this.scale < 1 || this.slow > 10) this.pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  }
  dispose() {
    if (this.pending) this.gl.deleteSync(this.pending)
    const materials = new Set<Material>(Object.values(this.palette.finish))
    const geometry = this.palette.geometries()
    this.world.traverse((o) => {
      if (o instanceof InstancedMesh) o.dispose()
      if ('geometry' in o) {
        const mesh = o as Mesh
        geometry.add(mesh.geometry)
        for (const mat of [mesh.material].flat()) materials.add(mat)
      }
    })
    for (const mat of materials) {
      if ('map' in mat && mat.map instanceof Texture) mat.map.dispose()
      mat.dispose()
    }
    for (const geo of geometry) geo.dispose()
    this.renderer.dispose()
  }
}

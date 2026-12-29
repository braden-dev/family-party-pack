import {
  Color,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  Material,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  angleDelta,
  lerp,
  rescueTime,
  sampleTrack,
  type Driver,
  type Projectile,
  type Racer,
  type TrackId,
} from '../../../shared/games/kart'
import type { ThemeId } from '../../../shared/themes'
import { midnightStars, raceEffects, seasonalParticles } from './Effects'
import { atmospheres, themes } from './theme'
import { buildRoad } from './Road'
import { scenery } from './Scenery'
import { Palette, Shapes } from './Shapes'
import { buildSky } from './Sky'
import { Sleigh } from './Sleigh'

import type { CameraMode } from './Session'

// Bind just the sky objects, before the course and racers enter the scene.
// Theme changes never recreate the renderer, reset the camera or move scenery.
export function roomAtmosphere(scene: Scene, track: TrackId) {
  const dome = scene.children.find((o) => o instanceof Mesh && o.material instanceof ShaderMaterial)
  const snow = scene.children.find((o) => o instanceof Points)
  const ambient = scene.children.find((o) => o instanceof HemisphereLight)
  const [key, rim] = scene.children.filter((o) => o instanceof DirectionalLight)
  if (!(dome instanceof Mesh) || !snow || !ambient || !key || !rim) return () => {}
  const sky = (dome.material as ShaderMaterial).uniforms
  const original = themes[track]
  const keyColor = key.color.clone()
  const rimColor = rim.color.clone()
  const ambientColor = ambient.color.clone()
  const particles = seasonalParticles(scene, snow)
  const stars = original.night ? undefined : midnightStars()
  if (stars) dome.add(stars)
  let current: ThemeId | undefined
  return (theme: ThemeId, dt: number, height: number) => {
    particles.update(dt, height)
    if (current === theme) return
    current = theme
    particles.change(theme)
    const tint = atmospheres[theme]
    // Retain the cooler night courses and the aurora over Starlight.
    const weight = tint?.night ? 0.985 : original.night ? 0.32 : 0.86
    sky.zenith.value.set(original.zenith)
    sky.horizon.value.set(original.horizon)
    sky.night.value = original.night || tint?.night ? 1 : 0
    if (stars) stars.visible = theme === 'newyears'
    const fog = scene.fog?.color
    fog?.set(original.mist)
    key.color.copy(keyColor)
    rim.color.copy(rimColor)
    ambient.color.copy(ambientColor)
    if (!tint) return
    sky.zenith.value.lerp(new Color(tint.zenith), weight)
    sky.horizon.value.lerp(new Color(tint.horizon), weight)
    fog?.lerp(new Color(tint.mist), weight)
    key.color.set(tint.key)
    rim.color.set(tint.rim)
    ambient.color.lerp(new Color(tint.rim), tint.night ? 0.49 : 0.12)
  }
}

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
  private atmosphere: ReturnType<typeof roomAtmosphere>
  private sky: ReturnType<typeof buildSky>
  private scenery: ReturnType<typeof scenery>
  private cull: ReturnType<Shapes['buildScenery']>
  private effects: ReturnType<typeof raceEffects>
  private width = 0
  private height = 0
  private mode?: CameraMode
  private heading = 0
  private angularSpeed = 0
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
    this.atmosphere = roomAtmosphere(this.world, track)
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
    const road = sampleTrack(track, d.travel, d.lane)
    const portrait = this.width < this.height
    const chase = mode === 'Chase'
    const turbo = d.boostUntil > now || d.shieldUntil > now
    const cut = this.mode !== mode || this.lastFocus.distanceTo(this.shift.set(d.x, d.y, d.z)) > 44
    let fov = chase ? (portrait ? 66 : 54) + (turbo ? 8 : 0) + Math.min(2, Math.abs(d.speed) / 14) : 54
    if (mode === 'Bird’s Eye') {
      eye.set(d.x + 1, d.y + 54, d.z + 22)
      look.set(d.x, d.y, d.z)
      fov = 64
    } else if (mode === 'Cinema Orbit') {
      const orbit = now * 0.00032
      eye.set(
        d.x + Math.cos(orbit) * 7.27,
        d.y + 4.4 + Math.cos(orbit * 2) * 0.69,
        d.z + Math.sin(orbit) * 7.27,
      )
      look.set(d.x, d.y + 1.25, d.z)
    } else {
      const dist = chase ? (portrait ? 10 : 7.76) : 17.56
      const height = chase ? (portrait ? 4.45 : 3.9) : 6.18
      // Critically damp the shortest arc around the chassis. A little weight
      // on the tyre direction reveals the kart's sideways slip in a drift.
      const target = d.yaw - d.slip * 0.54
      const spring = chase ? 22 : 10
      const delta = cut ? 0 : angleDelta(this.heading - target)
      const decay = Math.exp(-spring * dt)
      const velocity = cut ? 0 : this.angularSpeed + spring * delta
      this.heading = target + (delta + velocity * dt) * decay
      this.angularSpeed = (velocity - spring * (delta + velocity * dt)) * decay
      const s = Math.sin(this.heading),
        c = Math.cos(this.heading)
      const angle = this.heading - road.angle
      const slope = road.slope * Math.cos(angle) + road.bank * Math.sin(angle)
      const sight = this.heading + d.slip * 0.5 + d.steer * 0.045
      const impact = Math.max(0, d.wallUntil - now) / 260
      const shake = Math.sin(now * 0.082) * impact * 0.115
      eye.set(
        d.x - s * dist + c * shake,
        d.y + height - slope * dist + shake,
        d.z + c * dist + s * shake,
      )
      // Leave the lower third clear for both thumbs on tall screens.
      const ahead = chase && portrait ? 3 : 7
      look.set(d.x + Math.sin(sight) * ahead, d.y + 0.87 + slope * ahead, d.z - Math.cos(sight) * ahead)
      if (d.rescueUntil > now) {
        // Swing outside the lip before the kart drops behind the road deck.
        // Keep the deck in view as the kart falls and returns to the centre.
        const left = Math.min(1, (d.rescueUntil - now) / rescueTime)
        const swing = Math.min(1, (1 - left) * 6, left * 3)
        const side = Math.sign(d.lane) * 4.6
        const tx = Math.sin(road.angle),
          tz = -Math.cos(road.angle)
        eye.lerp(
          this.shift.set(
            d.x - tx * 6.5 - tz * side,
            Math.max(d.y, road.y) + 5,
            d.z - tz * 6.5 + tx * side,
          ),
          swing,
        )
        look.lerp(this.shift.set(d.x + tx, d.y + 0.9, d.z + tz), swing)
        fov += swing * 5
      }
    }
    this.mode = mode
    if (
      !cut &&
      (chase || this.lastFocus.distanceToSquared(this.shift.set(d.x, d.y, d.z)) < (dt * 67 + 0.4) ** 2)
    ) {
      this.shift.set(d.x, d.y, d.z).sub(this.lastFocus)
      camera.position.add(this.shift)
      this.aim.add(this.shift)
    }
    this.lastFocus.set(d.x, d.y, d.z)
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
    theme: ThemeId,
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
    this.atmosphere(theme, dt, this.canvas.height)
    this.sky(this.camera.position, now * 0.001, dt)
    this.scenery(now * 0.001)
    for (let i = 0; i < drivers.length; i++) {
      const dx = drivers[i].x - drivers[focus].x,
        dz = drivers[i].z - drivers[focus].z
      const behind = dz * Math.cos(this.heading) - dx * Math.sin(this.heading)
      const across = dx * Math.cos(this.heading) + dz * Math.sin(this.heading)
      const car = this.cars[i]
      // Keep the driver's view clear of pursuers between the bumper and lens.
      car.root.visible = mode !== 'Chase' || behind < 0.86 || behind > 13 || Math.abs(across) > 2.25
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

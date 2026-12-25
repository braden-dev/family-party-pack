import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Frustum,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  Object3D,
  PlaneGeometry,
  type PerspectiveCamera,
  Shape,
  Sphere,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { TrackPoint } from '../../../shared/games/kart'

export const pi = Math.PI
export const half = pi / 2
export const cream = '#fff8e5',
  gold = '#ffbd29',
  red = '#ed284a',
  mint = '#10b79c'
export const candy = ['#fd4567', '#5ae9c5', '#ffe148', '#a187ff', '#ff9748', '#56c1ff']
export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function star(bevelEnabled = true) {
  const shape = new Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * pi) / 5,
      radius = i % 2 ? 0.51 : 1
    const x = Math.sin(a) * radius,
      y = Math.cos(a) * radius
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return new ExtrudeGeometry(shape, {
    depth: 0.26,
    bevelEnabled,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 1,
  }).center()
}

export class Palette {
  geometry = {
    cube: new BoxGeometry(1, 1, 1),
    soft: new RoundedBoxGeometry(1, 1, 1, 1, 0.16),
    ball: new SphereGeometry(1, 14, 10),
    bead: new SphereGeometry(1, 8, 5),
    rock: new IcosahedronGeometry(1, 0),
    pole: new CylinderGeometry(1, 1, 1, 12),
    cone: new CylinderGeometry(0.015, 1, 1, 10),
    tier: new CylinderGeometry(0.16, 1, 1, 9),
    ring: new TorusGeometry(1, 0.14, 7, 20),
    hoop: new TorusGeometry(1, 0.045, 6, 40),
    star: star(),
    plane: new PlaneGeometry(1, 1),
  }
  // Switch the shared solids together if reducing pixel count alone cannot
  // keep up. The same transforms, materials and colors work at either detail.
  private simple = {
    soft: this.geometry.cube,
    ball: new SphereGeometry(1, 8, 6),
    bead: this.geometry.rock,
    pole: new CylinderGeometry(1, 1, 1, 7),
    cone: new CylinderGeometry(0, 1, 1, 6),
    tier: new CylinderGeometry(0.16, 1, 1, 6),
    ring: new TorusGeometry(1, 0.14, 4, 10),
    hoop: new TorusGeometry(1, 0.045, 4, 22),
    star: star(false),
  }
  private models = new Map<InstancedMesh, keyof Palette['simple']>()
  private low = false
  register(mesh: InstancedMesh, kind: Primitive) {
    if (!(kind in this.simple)) return
    const key = kind as keyof Palette['simple']
    this.models.set(mesh, key)
    if (this.low) mesh.geometry = this.simple[key]
  }
  setDetail(low: boolean) {
    if (low === this.low) return
    this.low = low
    for (const [mesh, key] of this.models) mesh.geometry = low ? this.simple[key] : this.geometry[key]
  }
  geometries() {
    return new Set<BufferGeometry>([...Object.values(this.geometry), ...Object.values(this.simple)])
  }
  finish = {
    paint: new MeshPhongMaterial({ shininess: 38, specular: 0x432c24 }),
    matte: new MeshPhongMaterial({ shininess: 5, specular: 0x090909, flatShading: true }),
    bright: new MeshBasicMaterial({ side: DoubleSide }),
    glass: new MeshPhongMaterial({
      shininess: 84,
      specular: 0xffffff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
    glow: new MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      map: canvasMap(64, 64, (c) => {
        const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
        g.addColorStop(0, '#ffffffe0')
        g.addColorStop(0.35, '#ffffff7e')
        g.addColorStop(1, '#ffffff00')
        c.fillStyle = g
        c.fillRect(0, 0, 64, 64)
      }),
    }),
    // Soft contact patches are shared by the karts and instanced scenery.
    shadow: new MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: canvasMap(96, 96, (c) => {
        const shade = c.createRadialGradient(48, 48, 0, 48, 48, 48)
        shade.addColorStop(0, '#151637b6')
        shade.addColorStop(0.57, '#24224f75')
        shade.addColorStop(1, '#42347800')
        c.fillStyle = shade
        c.fillRect(0, 0, 96, 96)
      }),
    }),
    shade: new MeshBasicMaterial({
      color: 0x251342,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
    }),
  }
}
type Primitive = keyof Palette['geometry']
type Finish = keyof Palette['finish']
type Batch = {
  kind: Primitive
  geo: BufferGeometry
  material: Material
  transforms: Matrix4[]
  colors: Color[]
}

// A tree, a house or a whole forest can share one draw per primitive and
// finish. Build once in local coordinates and upload the instance matrices.
export class Shapes {
  private readonly batches = new Map<string, Batch>()
  private readonly cursor = new Object3D()
  private parent = new Matrix4()
  constructor(private palette: Palette) {}
  at(
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale: number,
    draw: () => void,
    pitch = 0,
    roll = 0,
  ) {
    const last = this.parent
    this.parent = this.matrix(x, y, z, scale, scale, scale, pitch, yaw, roll)
    draw()
    this.parent = last
  }
  on(p: TrackPoint, draw: () => void, scale = 1) {
    this.at(p.x, p.y, p.z, -p.angle, scale, draw, p.slope, p.bank)
  }
  private matrix(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx: number,
    ry: number,
    rz: number,
  ) {
    const t = this.cursor
    t.position.set(x, y, z)
    t.rotation.set(rx, ry, rz, 'YXZ')
    t.scale.set(w, h, d)
    t.updateMatrix()
    return new Matrix4().multiplyMatrices(this.parent, t.matrix)
  }
  add(
    shape: Primitive,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    rx = 0,
    ry = 0,
    rz = 0,
    finish: Finish = 'paint',
  ) {
    const key = shape + finish
    let batch = this.batches.get(key)
    if (!batch) {
      batch = {
        kind: shape,
        geo: this.palette.geometry[shape],
        material: this.palette.finish[finish],
        transforms: [],
        colors: [],
      }
      this.batches.set(key, batch)
    }
    batch.transforms.push(this.matrix(x, y, z, w, h, d, rx, ry, rz))
    batch.colors.push(new Color(color))
  }
  ball(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    finish: Finish = 'paint',
  ) {
    this.add('ball', color, x, y, z, w, h, d, 0, 0, 0, finish)
  }
  box(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    finish: Finish = 'paint',
  ) {
    this.add('cube', color, x, y, z, w, h, d, 0, 0, rz, finish)
  }
  glow(color: string, x: number, y: number, z: number, r: number) {
    this.add('bead', color, x, y, z, r, r, r, 0, 0, 0, 'bright')
  }
  private instances(batch: Batch, root: Object3D) {
    const mesh = new InstancedMesh(batch.geo, batch.material, batch.transforms.length)
    batch.transforms.forEach((m, i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, batch.colors[i])
    })
    this.palette.register(mesh, batch.kind)
    root.add(mesh)
    return mesh
  }
  build(root: Object3D = new Group()) {
    for (const batch of this.batches.values()) this.instances(batch, root)
    return root
  }

  // Static forests and towns surround an entire circuit. Culling only the
  // InstancedMesh would submit every tree, every candy stripe and every roof.
  // Pack just the visible instances into the existing buffers, preserving the
  // draw count. Reuse the previous layout until the camera sees a new subset.
  buildScenery(root: Object3D) {
    const clip = new Frustum(),
      view = new Matrix4()
    const batches = Array.from(this.batches.values(), (batch) => {
      const mesh = this.instances(batch, root)
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.instanceColor!.setUsage(DynamicDrawUsage)
      if (!batch.geo.boundingSphere) batch.geo.computeBoundingSphere()
      const bounds = batch.transforms.map((m) =>
        new Sphere().copy(batch.geo.boundingSphere!).applyMatrix4(m),
      )
      const previous = new Int32Array(bounds.length).fill(-1)
      return { mesh, batch, bounds, previous }
    })
    return (camera: PerspectiveCamera, low: boolean) => {
      clip.setFromProjectionMatrix(
        view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
      for (const { mesh, batch, bounds, previous } of batches) {
        let count = 0,
          changed = false
        for (let i = 0; i < bounds.length; i++) {
          const { center, radius } = bounds[i]
          if (!clip.intersectsSphere(bounds[i])) continue
          // Fog hides distant props. Skip subpixel decorations on small screens.
          const distance2 = camera.position.distanceToSquared(center)
          if (
            distance2 > ((low ? 134 : 200) + radius) ** 2 ||
            distance2 > (radius * (low ? 115 : 480)) ** 2
          )
            continue
          if (previous[count] !== i) {
            mesh.setMatrixAt(count, batch.transforms[i])
            mesh.setColorAt(count, batch.colors[i])
            previous[count] = i
            changed = true
          }
          count++
        }
        mesh.count = count
        mesh.visible = count > 0
        if (changed) {
          for (const attr of [mesh.instanceMatrix, mesh.instanceColor!]) {
            attr.clearUpdateRanges()
            attr.addUpdateRange(0, count * attr.itemSize)
            attr.needsUpdate = true
          }
        }
      }
    }
  }
}

export function canvasMap(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function sign(map: CanvasTexture, w: number, h: number) {
  return new Mesh(
    new PlaneGeometry(w, h),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
}

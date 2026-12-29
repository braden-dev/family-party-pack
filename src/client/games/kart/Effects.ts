import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Object3D,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Vector3,
  type Scene,
} from 'three'
import {
  course,
  driftLevel,
  giftLanes,
  giftRows,
  sampleTrack,
  tracks,
  wrap,
  type Driver,
  type Projectile,
  type TrackId,
} from '../../../shared/games/kart'
import { candy, cream, half, Palette, pi, randomSequence, red, Shapes } from './Shapes'
import { sparkTints } from './Sleigh'
import type { ThemeId } from '../../../shared/themes'
import { atmospheres } from './theme'

// Night courses already have stars attached to the moving sky dome.
export function midnightStars() {
  const random = randomSequence(452)
  const stars = new BufferGeometry()
  const positions = []
  for (let i = 0; i < 1500; i++) {
    const angle = random() * 2 * pi
    const elevation = random() * 0.9
    const r = 210 * Math.cos(elevation)
    positions.push(r * Math.sin(angle), 210 * Math.sin(elevation), r * Math.cos(angle))
  }
  stars.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const points = new Points(
    stars,
    new PointsMaterial({
      size: 1.5,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.85,
      fog: false,
      depthWrite: false,
    }),
  )
  points.renderOrder = -10
  return points
}

// Share the sky's world-space flake positions and camera wrapping. Only one
// particle layer draws at a time. Fade near the lens to keep the road clear.
export function seasonalParticles(scene: Scene, snow: Points) {
  const uniforms = {
    time: { value: 0 },
    height: { value: 0 },
    first: { value: new Color() },
    second: { value: new Color() },
    fireflies: { value: false },
    leaves: { value: false },
    petals: { value: false },
    fireworks: { value: false },
  }
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float time, height;
      uniform bool fireflies, leaves, petals, fireworks;
      varying float phase, alternate, opacity;
      void main() {
        float id = float(gl_VertexID);
        phase = id * 2.4 + time * (1.3 + mod(id, 4.) * .35);
        alternate = mod(id, 2.);
        vec3 p = position;
        float size = .32;
        if (fireflies || fireworks) {
          // Counter the underlying fall, then bob or shoot upwards.
          p.y += time * (.7 + mod(id, 4.) * .31) + sin(phase) * .35;
          if (fireworks) p.y += time * (3. + mod(id, 3.));
          p.y -= 31. * floor((p.y - cameraPosition.y) / 31. + .5);
          size = fireflies ? .58 : .46;
        }
        p.x += sin(phase) * (leaves || petals ? .64 : .2);
        vec4 view = modelViewMatrix * vec4(p, 1.);
        float depth = -view.z;
        opacity = smoothstep(3., 8., depth) * (1. - smoothstep(22., 30., depth));
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(height * size / max(depth, 1.), 1., height * .032);
      }
    `,
    fragmentShader: `
      uniform vec3 first, second;
      uniform bool fireflies, leaves, petals, fireworks;
      varying float phase, alternate, opacity;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float s = sin(phase), c = cos(phase);
        vec2 q = mat2(c, -s, s, c) * p;
        vec3 color = mix(first, second, alternate);
        float alpha;
        if (fireflies || fireworks) {
          float d = length(p);
          alpha = (1. - smoothstep(.07, 1., d)) * (.73 + .27 * s);
          if (fireworks) alpha *= 1. - smoothstep(.08, .42, abs(p.x));
          color += vec3(.7) * (1. - smoothstep(.09, .31, d));
        } else if (leaves || petals) {
          q.x *= 1.6 + .45 * s;
          float d = length(q);
          if (leaves) d += .18 * sin(7. * atan(q.y, q.x));
          else d += .22 * smoothstep(.5, .9, q.y) * (1. - smoothstep(0., .25, abs(q.x)));
          alpha = 1. - smoothstep(.72, .89, d);
        } else {
          // Four-point glints mixed with tumbling foil.
          float d = alternate < .5 ? length(q) + 3. * abs(q.x*q.y)
                                  : max(abs(q.x) * 2.7, abs(q.y) * 1.25);
          alpha = (1. - smoothstep(.72, .97, d)) * (.78 + .22 * c);
        }
        gl_FragColor = vec4(color, alpha * opacity);
        #include <colorspace_fragment>
      }
    `,
  })
  const particles = new Points(snow.geometry, material)
  particles.frustumCulled = false
  scene.add(particles)
  return {
    change(theme: ThemeId) {
      const palette = atmospheres[theme]
      particles.visible = !!palette
      snow.visible = !palette
      if (!palette) return
      uniforms.first.value.set(palette.particles[0])
      uniforms.second.value.set(palette.particles[1])
      uniforms.fireflies.value = theme === 'halloween'
      uniforms.leaves.value = theme === 'thanksgiving'
      uniforms.petals.value = theme === 'spring'
      uniforms.fireworks.value = theme === 'summer'
    },
    update(dt: number, height: number) {
      uniforms.time.value += dt
      uniforms.height.value = height
    },
  }
}

function present(palette: Palette, tint: string) {
  const b = new Shapes(palette)
  b.add('soft', tint, 0, 0, 0, 1.65, 1.58, 1.65, 0, 0, 0, 'glass')
  b.add('soft', tint, 0, 0.66, 0, 1.78, 0.33, 1.78)
  for (const s of [-1, 1]) {
    b.add('ring', '#ffee65', s * 0.297, 1.015, 0, 0.337, 0.196, 0.51, 0, 0, s * 0.47, 'bright')
    b.box('#fff4a6', 0, 0, s * 0.839, 0.25, 1.65, 0.067, 0, 'bright')
    b.box('#fff4a6', s * 0.839, 0, 0, 0.067, 1.65, 0.25, 0, 'bright')
    b.add('star', '#ffde39', 0, -0.048, s * 0.89, 0.48, 0.48, 0.3, 0, 0, 0, 'bright')
    b.add('star', cream, s * 0.89, -0.048, 0, 0.48, 0.48, 0.3, 0, half, 0, 'bright')
  }
  b.add('ring', '#82ffed', 0, -1.27, 0, 0.98, 0.98, 0.2, half, 0, 0, 'bright')
  return b.build()
}
function itemModel(palette: Palette, kind: Projectile['kind']) {
  const b = new Shapes(palette)
  if (kind === 'snowball') {
    b.ball('#ffffff', 0, 0, 0, 0.63)
    for (let i = 1; i < 5; i++) b.glow('#b6f8ff', 0, 0, i * 0.57, 0.46 - i * 0.08)
  } else if (kind === 'cane') {
    for (let i = 0; i < 7; i++)
      b.add('pole', i % 2 ? red : cream, 0, i * 0.22 - 0.74, 0, 0.156, 0.231, 0.156)
    for (let i = 0; i < 7; i++) {
      const a = (i * pi) / 7
      b.add(
        'pole',
        i % 2 ? cream : red,
        0.39 - Math.cos(a) * 0.39,
        0.73 + Math.sin(a) * 0.39,
        0,
        0.158,
        0.25,
        0.158,
        0,
        0,
        -a,
      )
    }
  } else {
    b.add('soft', '#8d3b27', 0, 0, 0, 1.65, 0.85, 1.41)
    b.add('soft', cream, 0, 0.41, 0, 1.73, 0.28, 1.44)
    b.box(red, 0, 0, 0, 0.26, 1.18, 1.471)
    b.box(red, 0, 0, 0, 1.76, 1.19, 0.26)
    for (const s of [-1, 1]) b.ball('#0db477', s * 0.23, 0.67, 0, 0.33, 0.116, 0.19)
    b.ball(red, 0, 0.82, 0, 0.172)
  }
  return b.build()
}
export function raceEffects(scene: Scene, palette: Palette, track: TrackId) {
  const gifts = giftRows.flatMap((at, j) =>
    giftLanes.map((lane, i) => {
      const box = present(palette, candy[(i + 2 * j) % 6])
      const p = sampleTrack(track, at, lane * tracks[track].halfWidth)
      scene.add(box)
      return { box, p, at, lane: lane * tracks[track].halfWidth, hideUntil: 0 }
    }),
  )
  const pool: Record<Projectile['kind'], Object3D[]> = { snowball: [], cane: [], fruitcake: [] }
  const sparks = new InstancedMesh(palette.geometry.rock, palette.finish.bright, 6 * 18)
  const smoke = new InstancedMesh(palette.geometry.bead, palette.finish.glass, 6 * 10)
  const glow = new InstancedMesh(palette.geometry.plane, palette.finish.glow, 12)
  const marks = new InstancedMesh(palette.geometry.cube, palette.finish.shade, 650)
  sparks.frustumCulled = marks.frustumCulled = glow.frustumCulled = smoke.frustumCulled = false
  marks.count = 0
  const root = new Group()
  root.add(sparks, marks, glow, smoke)
  scene.add(root)
  let nextMark = 0
  const last = Array.from({ length: 12 }, () => new Vector3())
  const next = new Vector3(),
    delta = new Vector3(),
    forward = new Vector3(0, 0, 1)
  const t = new Object3D(),
    colors = sparkTints.map((color) => new Color(color))
  const powder = [new Color('#ffffff'), new Color('#b5eaff')]
  const fire = [new Color('#fff8ad'), new Color('#ff8923')]
  const ash = new Color('#8992aa')
  const length = course(track).length
  return (drivers: Driver[], shots: Projectile[], now: number) => {
    const time = now * 0.001
    for (const list of Object.values(pool)) for (const o of list) o.visible = false
    for (const shot of shots) {
      let o = pool[shot.kind].find((model) => !model.visible)
      if (!o) {
        o = itemModel(palette, shot.kind)
        pool[shot.kind].push(o)
        scene.add(o)
      }
      const p = sampleTrack(track, shot.travel, shot.lane)
      o.visible = true
      o.position.set(p.x, p.y + (shot.kind === 'fruitcake' ? 0.49 : 1.1), p.z)
      o.rotation.set(p.slope, -p.angle, shot.kind === 'cane' ? time * 11 : p.bank)
    }
    gifts.forEach((g, i) => {
      const { p, box } = g
      if (
        drivers.some(
          (d) =>
            Math.abs(wrap(d.travel - g.at + 0.5) - 0.5) * length < 1.94 &&
            Math.abs(d.lane - g.lane) < 2.35 &&
            d.readyAt > now,
        )
      )
        g.hideUntil = now + 860
      box.visible = g.hideUntil < now
      box.position.set(p.x, p.y + 1.53 + Math.sin(time * 3 + i) * 0.17, p.z)
      box.rotation.set(0.05, -p.angle + time * 1.66 + i * 0.13, 0.07 * Math.sin(time * 4))
    })
    let n = 0,
      clouds = 0,
      lit = 0
    for (const [i, d] of drivers.entries()) {
      const sliding = d.drift && Math.abs(d.slip) > 0.045 && !d.finishedAt
      const snow = d.surface === 'offroad' && Math.abs(d.speed) > 1
      const wall = d.wallUntil > now
      const stall = d.stallUntil > now
      if (!sliding) {
        last[i * 2].set(0, 0, 0)
        last[i * 2 + 1].set(0, 0, 0)
        if (!snow && !wall && !stall) continue
      }
      const level = sliding && d.boostUntil <= now && d.shieldUntil <= now ? driftLevel(d.drift) : 0
      const road = sampleTrack(track, d.travel)
      const s = Math.sin(d.yaw),
        c = Math.cos(d.yaw)
      const relative = d.yaw - road.angle
      const pitch = road.slope * Math.cos(relative) + road.bank * Math.sin(relative)
      const bank = road.bank * Math.cos(relative) - road.slope * Math.sin(relative)
      for (const side of [-1, 1]) {
        const x = d.x - s * 1.08 + side * c * 0.98
        const z = d.z + c * 1.08 + side * s * 0.98
        const y = d.y - pitch * 1.08 + bank * side * 0.98
        if (stall) {
          for (let j = 0; j < 5; j++) {
            const u = wrap(time * 1.8 + j / 5)
            t.position.set(x - s * (0.7 + u), y + 0.4 + 1.4 * u, z + c * (0.7 + u))
            t.scale.setScalar(0.24 + 0.16 * Math.sin(u * pi))
            t.updateMatrix()
            smoke.setMatrixAt(clouds, t.matrix)
            smoke.setColorAt(clouds++, ash)
          }
          continue
        }
        const prev = last[i * 2 + (side === 1 ? 1 : 0)]
        next.set(x, y + 0.065, z)
        const distance = delta.subVectors(next, prev).length()
        if (!sliding) prev.set(0, 0, 0)
        else if (!prev.lengthSq() || distance > 3.6) prev.copy(next)
        else if (distance > 0.48) {
          t.position.lerpVectors(prev, next, 0.5)
          t.scale.set(0.265, 0.013, distance + 0.018)
          t.quaternion.setFromUnitVectors(forward, delta.normalize())
          prev.copy(next)
          t.updateMatrix()
          marks.setMatrixAt(nextMark, t.matrix)
          marks.count = Math.min(marks.count + 1, marks.instanceMatrix.count)
          nextMark = (nextMark + 1) % marks.instanceMatrix.count
          marks.instanceMatrix.needsUpdate = true
        }
        if (level) {
          t.position.copy(next)
          t.position.y += 0.21
          t.rotation.set(-0.52, -d.yaw, 0, 'YXZ')
          t.scale.setScalar(1.15 + level * 0.22 + Math.sin(time * 34) * 0.16)
          t.updateMatrix()
          glow.setMatrixAt(lit, t.matrix)
          glow.setColorAt(lit++, colors[level])
        }
        for (let j = 0; j < 9; j++) {
          const u = wrap(time * (3 + (j % 3)) + j * 0.39)
          const spread = side * u * (0.4 + (j % 4) * 0.24)
          const trail = u * (snow ? 3.2 : 2) * Math.sign(d.speed || 1)
          const flake = snow && (!level || j % 2 === 0)
          t.position.set(
            x + c * spread - s * trail,
            y + 0.17 + (flake ? 3 * u * (1 - u) : u * (1 - (j % 3) * 0.18)),
            z + s * spread + c * trail,
          )
          t.rotation.set(1.25, -d.yaw, -side * u, 'YXZ')
          const size = (1 - u) * (flake ? 0.25 : level || wall ? 0.155 : 0.094)
          t.scale.set(size * 0.78, size * (flake ? 1.12 : level || wall ? 2.8 : 1.97), size * 0.86)
          t.updateMatrix()
          sparks.setMatrixAt(n, t.matrix)
          sparks.setColorAt(n++, wall ? fire[j % 2] : flake ? powder[j % 2] : colors[j % 4 ? level : 0])
        }
      }
    }
    smoke.count = clouds
    if (clouds) {
      smoke.instanceMatrix.needsUpdate = true
      smoke.instanceColor!.needsUpdate = true
    }
    glow.count = lit
    if (lit) {
      glow.instanceMatrix.needsUpdate = true
      glow.instanceColor!.needsUpdate = true
    }
    sparks.count = n
    if (n) {
      sparks.instanceMatrix.needsUpdate = true
      sparks.instanceColor!.needsUpdate = true
    }
  }
}

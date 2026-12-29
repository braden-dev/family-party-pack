import {
  BackSide,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Scene,
} from 'three'
import { course, type TrackId } from '../../../shared/games/kart'
import { themes } from './theme'
import { clear, lakeLevel, lakeSnow, sceneryLimit } from './Terrain'
import { canvasMap, half, pi, randomSequence, Shapes } from './Shapes'

// The mountains are real, solid cones. Place the entire base outside
// the course's furthest extent in each direction, even on high ridges.
export function mountains(track: TrackId) {
  const random = randomSequence(271)
  const { samples } = course(track)
  if (track === 'starlight') return []
  return Array.from({ length: 41 }, (_, i) => {
    const angle = (i * pi * 2) / 41
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    const radius = 36 + random() * 47,
      h = random() * 32 + 27
    let extent = 0
    for (const p of samples) extent = Math.max(extent, (p.x - 111) * dx + p.z * dz)
    const distance = Math.max(210 + random() * 39, extent + sceneryLimit(track, radius))
    return { x: 111 + dx * distance, z: dz * distance, radius, angle, h }
  })
}

export function buildSky(scene: Scene, b: Shapes, track: TrackId) {
  const theme = themes[track],
    space = track === 'starlight',
    night = !!theme.night
  const random = randomSequence(7245)
  scene.fog = new Fog(theme.mist, space ? 55 : 34, space ? 202 : 172)
  scene.add(
    new HemisphereLight(
      night ? '#d2dcff' : '#fff5ef',
      night ? '#935cc1' : '#9bbcea',
      night ? 1.75 : 2.05,
    ),
  )
  const key = new DirectionalLight(night ? '#ffecd9' : '#fff0c7', night ? 2.16 : 2.32)
  key.position.set(-64, 92, 45)
  scene.add(key)
  const rim = new DirectionalLight('#b0f6ff', 1.04)
  rim.position.set(45, 32, -61)
  scene.add(rim)
  const sky = new Mesh(
    new SphereGeometry(247, 48, 24),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: new Color(theme.zenith) },
        horizon: { value: new Color(theme.horizon) },
        night: { value: night ? 1 : 0 },
        aurora: { value: space ? 1 : 0 },
        time: { value: 0 },
      },
      vertexShader: `
      varying vec3 vSky;
      void main(){
        vSky=position;
        gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 vSky;
      uniform vec3 zenith,horizon;
      uniform float night,aurora,time;
      void main(){
        vec3 d=normalize(vSky);
        float h=max(0.,d.y);
        vec3 color=mix(horizon,zenith,smoothstep(-.06,.32,h));
        float disc=distance(d,normalize(vec3(.45,.29,-1.)));
        vec3 sun=mix(vec3(1.,.86,.45),vec3(.83,.96,1.),night);
        color+=sun * pow(max(0.,1.-disc*1.95),4.)*.48;
        color=mix(color,sun*1.24,1.-smoothstep(.078,.080,disc));
        if(aurora>.5){
          float a=atan(d.x,d.z);
          float wave=.265+sin(3.*a+time)*.082+sin(6.*a-.42*time)*.062;
          float curtains=.82+.09*cos(75.*a+time)+.08*sin(131.*a-time);
          vec3 glow=mix(vec3(.08,1.,.61),vec3(.34,.2,1.),sin(a*4.)*.5+.5);
          color+=glow*curtains*smoothstep(wave-.05,wave,h)*exp(-abs(h-wave)*8.)*.73;
          color+=vec3(.46,.08,.52)*exp(-abs(h-wave-.19)*14.);
          color=mix(color,vec3(.016,.004,.106),smoothstep(.0,.4,-d.y));
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
  sky.renderOrder = -20
  scene.add(sky)
  if (night) {
    const stars: number[] = [],
      colors: number[] = []
    for (let i = 0; i < (space ? 3400 : 1200); i++) {
      const angle = random() * pi * 2,
        height = random() * 1.4 - (space ? 0.54 : 0.03)
      stars.push(
        Math.sin(angle) * 210 * Math.cos(height),
        Math.sin(height) * 210,
        Math.cos(angle) * 210 * Math.cos(height),
      )
      colors.push(random() * 0.6 + 0.4, random() * 0.6 + 0.4, 1)
    }
    const starGeo = new BufferGeometry()
    starGeo.setAttribute('position', new Float32BufferAttribute(stars, 3))
    starGeo.setAttribute('color', new Float32BufferAttribute(colors, 3))
    const starsMesh = new Points(
      starGeo,
      new PointsMaterial({
        size: space ? 1.55 : 1.2,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.89,
        fog: false,
        depthWrite: false,
      }),
    )
    starsMesh.renderOrder = -10
    sky.add(starsMesh)
  }
  if (!space) {
    const base =
      track === 'chimney' ? -17 : track === 'reindeer' ? -24 : track === 'frostbite' ? lakeLevel : -2.4
    const floor = new Mesh(
      track === 'frostbite' ? lakeSnow() : new PlaneGeometry(1350, 1350),
      new MeshBasicMaterial({ color: track === 'chimney' ? '#302458' : theme.ground }),
    )
    floor.rotation.x = -half
    floor.position.y = base
    scene.add(floor)
    for (const { x, z, radius: w, angle, h } of mountains(track)) {
      b.add('cone', theme.shade, x, base + h / 2, z, w, h, w, 0, angle, 0, 'matte')
      b.add(
        'cone',
        '#fff9f5',
        x,
        base + h * 0.824,
        z,
        w * 0.374,
        h * 0.37,
        w * 0.374,
        0,
        angle,
        0,
        'matte',
      )
      if (!night && clear(track, x * 0.78 + 9, z * 0.8, 21)) {
        const y = 36 + random() * 30
        for (let j = 0; j < 3; j++)
          b.add(
            'bead',
            '#fffbe5',
            x * 0.78 + j * 9,
            y + (j === 1 ? 4 : 0),
            z * 0.8,
            12,
            5 + (j % 2) * 3,
            9,
            0,
            0,
            0,
            'bright',
          )
      }
    }
  }
  const flakes: number[] = []
  const count = space ? 200 : 480
  for (let i = 0; i < count; i++) flakes.push(random() * 52 - 26, random() * 31 - 12, random() * 52 - 26)
  const snowGeo = new BufferGeometry()
  snowGeo.setAttribute('position', new Float32BufferAttribute(flakes, 3))
  const circle = canvasMap(24, 24, (c) => {
    c.fillStyle = 'white'
    c.beginPath()
    c.arc(12, 12, 10, 0, 2 * pi)
    c.fill()
  })
  const snow = new Points(
    snowGeo,
    new PointsMaterial({
      map: circle,
      color: space ? '#fffabc' : '#ffffff',
      size: 0.105,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  )
  snow.frustumCulled = false
  scene.add(snow)
  // Flakes remain in world space. Wrap them around the moving camera instead
  // of moving a static snow texture over the view.
  const center = new Vector3()
  return (position: Vector3, time: number, dt: number) => {
    sky.position.copy(position)
    sky.material.uniforms.time.value = time * 0.32
    center.copy(position)
    const a = snowGeo.attributes.position
    for (let i = 0; i < count; i++) {
      const x = a.getX(i) + dt * (0.44 + (i % 5) * 0.07)
      const y = a.getY(i) - dt * (0.7 + (i % 4) * 0.31)
      const z = a.getZ(i)
      a.setXYZ(
        i,
        x - 52 * Math.round((x - center.x) / 52),
        y - 31 * Math.round((y - center.y) / 31),
        z - 52 * Math.round((z - center.z) / 52),
      )
    }
    a.needsUpdate = true
  }
}

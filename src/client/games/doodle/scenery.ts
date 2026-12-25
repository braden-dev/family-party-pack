import { targets } from '../../../shared/games/doodle'
import { black, box, frame, gold, ivory, oval, path, star, type Pen } from './paint'

export function landscape(c: Pen, wave: number) {
  const sky = c.createLinearGradient(0, 0, 0, 680)
  sky.addColorStop(0, wave === 2 ? '#322d57' : '#123e52')
  sky.addColorStop(0.68, wave === 2 ? '#955174' : '#407982')
  sky.addColorStop(1, wave === 2 ? '#ffc188' : '#b1ded7')
  c.fillStyle = sky
  c.fillRect(-1000, -200, 3200, 1200)
  const glow = c.createRadialGradient(978, 128, 36, 978, 128, 214)
  glow.addColorStop(0, '#ffe6a666')
  glow.addColorStop(1, '#ffe6a600')
  c.fillStyle = glow
  c.fillRect(758, -120, 450, 500)
  oval(c, 978, 128, 64, 64, '#ffedbd')
  oval(c, 958, 100, 9, 9, '#f5d798')
  oval(c, 969, 118, 5, 5, '#f5d798')
  oval(c, 999, 152, 12, 12, '#f5d798')
  for (let i = 0; i < 42; i++) {
    const x = ((i * 153.321) % 2030) - 400,
      y = (i * 241) % 302
    if (i % 4 === 0) star(c, x, y, 4 + (i % 6), '#ffe59c')
    else oval(c, x, y, 2, 2, '#e9faf4')
  }
  path(
    c,
    'M-600 354L-150 178L130 378L361 156L560 386L705 250L848 418L1153 149L1277 270L1590 122L1960 495V697H-600Z',
    wave === 2 ? '#814768' : '#2c656f',
  )
  path(
    c,
    'M230 282L361 156L463 273L379 235L351 262L331 223ZM1025 261L1153 149L1244 241L1171 212L1150 244L1121 209Z',
    '#adced2',
  )
  for (let i = -6; i < 21; i++)
    frame(c, i * 110, 553 + Math.cos(i * 3) * 69, 1 + 0.4 * Math.sin(i * 23), () => {
      path(
        c,
        'M0-215L52-119H32L81-57H54L117 15H-117L-54-57H-81L-32-119H-52Z',
        wave === 2 ? '#432d4a' : '#154b54',
      )
      path(c, 'M0-215L34-151Q22-145 12-154Q-10-139-38-146Z', '#bfdbd8')
    })
  path(c, 'M-800 481Q-116 355 432 497T1290 466T2010 480V800H-800Z', '#8ec6ce')
  path(c, 'M-800 530Q-41 428 296 547T917 502Q1323 404 1900 519V795H-800Z', '#e4f5f4')
  path(c, 'M-600 616Q-30 528 288 594T1038 555Q1400 516 1950 543V840H-600Z', '#fcf9ef')
  for (let i = 0; i < 10; i++) oval(c, i * 247 - 493, 580 + Math.cos(i) * 50, 72, 5, '#b6d9df')
  if (wave === 1) {
    tree(c)
    gift(c, 180, 554, 1.08, '#d74a50', gold, -0.06)
    gift(c, 285, 588, 0.7, '#ffd35f', '#e63b41', 0.05)
    gift(c, 1024, 564, 1.21, '#25a282', '#eca04f', 0.07)
  }
  if (wave === 3) roofs(c)
}
function gift(c: Pen, x: number, y: number, s: number, color: string, ribbon: string, tilt: number) {
  frame(
    c,
    x,
    y,
    s,
    () => {
      box(c, -66, -45, 132, 95, 8, color, black, 5)
      box(c, -62, -36, 124, 17, 2, '#4b171d33')
      box(c, -68, -60, 136, 28, 6, color, black)
      box(c, -12, -57, 24, 104, 2, ribbon)
      path(c, 'M0-62Q-13-96-34-83Q-59-62 0-62Q50-60 36-81Q18-99 0-62', ribbon, black)
      oval(c, 0, -64, 10, 9, ribbon, black)
      path(c, 'M-51-5l9 9-9 9-9-9ZM40 18l9 9-9 9-9-9Z', '#ffffff55')
    },
    tilt,
  )
}
function tree(c: Pen) {
  oval(c, 598, 607, 368, 23, '#b3d2d4')
  box(c, 556, 484, 88, 115, 8, '#9a5032', black, 8)
  oval(c, 600, 603, 232, 19, '#cf3343', black, 5)
  for (let level = 0; level < 4; level++) {
    const y = 567 - level * 109
    frame(c, 600, y, 1 - level * 0.168, () => {
      path(
        c,
        'M0-363Q-186-145-395-40Q-456-5-345 5Q-275 50-191 9Q-84 54 0 18Q87 54 191 9Q275 50 345 5Q456-5 395-40Q186-145 0-363Z',
        '#0c4735',
        '#082b25',
        11,
      )
      path(
        c,
        'M0-363Q-159-152-391-45Q-409-12-319-20Q-278 22-196-19Q-110 26 0-9Q113 26 196-19Q278 22 319-20Q413-12 391-45Q159-152 0-363Z',
        level % 2 ? '#217152' : '#1a674e',
      )
      path(
        c,
        'M0-363Q-142-171-361-60Q-353-36-277-67Q-279-26-199-63Q-190-25-109-70Q-50-35 0-58Q61-32 109-70Q190-25 199-63Q279-26 277-67Q353-36 361-60Q142-171 0-363Z',
        '#fff8e6',
        '#d9eee4',
        5,
      )
      path(c, 'M-336-23Q-150 45-19-29Q148 34 317-24', undefined, '#193228', 5)
      for (let i = 0; i < 15; i++) {
        const x = -314 + 44 * i
        const y = -24 + 33 * Math.abs(Math.sin((Math.PI * (i + 0.4)) / 7))
        oval(c, x, y, 10, 13, [gold, '#ff8573', '#fffcea', '#87e7dd'][i % 4], '#69442c', 3)
      }
    })
  }
}
function cookie(c: Pen, x: number, y: number, scale: number) {
  frame(c, x, y, scale, () => {
    oval(c, 0, 0, 37, 36, '#d58642', black, 5)
    oval(c, 0, -4, 33, 30, '#ffc271')
    for (let i = 0; i < 9; i++)
      oval(c, Math.cos(i * 2.4) * (10 + i * 2.2), Math.sin(i * 2.4) * (8 + i * 2.1), 5, 4, '#612d20')
  })
}
export function bandit(c: Pen, t: number, bonk: number) {
  const point = targets(2, t)[0]
  const x = point.x,
    y = point.y + bonk * 42
  frame(
    c,
    x,
    y,
    1,
    () => {
      // Ringed tail, paws and the stolen cookie sit behind the striped mask.
      path(c, 'M42 123Q190 92 127 10Q107-18 95 14Q119 57 48 68Z', '#849495', black, 6)
      path(c, 'M93 16L131 14 143 45 103 48M82 62L123 85 101 106 62 80', '#273c44')
      oval(c, 0, 112, 75, 65, '#829795', black, 7)
      path(c, 'M-77-14L-94-70Q-83-105-34-46M77-14L94-70Q83-105 34-46', '#647880', black, 7)
      path(c, 'M-73-27L-79-61-49-39M73-27L79-61 49-39', '#ff9f98')
      path(c, 'M-86 23Q-77-63 0-59Q77-63 86 23L100 36Q92 77 0 84Q-92 77-100 36Z', '#97aaab', black, 6)
      path(c, 'M-93 36Q-63 79 0 79T93 36Q67 6 0 22Q-67 6-93 36Z', ivory)
      for (const s of [-1, 1]) {
        c.save()
        c.scale(s, 1)
        path(c, 'M10 25Q23-22 60-4Q84 8 86 42Q59 67 10 39Z', '#243843')
        if (bonk > 0) path(c, 'M30 12L54 36M54 12L30 36', undefined, ivory, 7)
        else {
          oval(c, 39, 21, 15, 18, ivory)
          oval(c, 34 + Math.sin(t / 330) * 4, 24, 9, 13, black)
          oval(c, 37, 19, 3.5, 3.5, ivory)
        }
        oval(c, 74, 45, 10, 5, '#fd9494')
        oval(c, 46, 91, 24, 20, '#273b42', black, 4)
        c.restore()
      }
      oval(c, 0, 44, 32, 22, ivory)
      path(c, 'M-12 45Q0 60 12 45', undefined, black, 4)
      oval(c, 0, 36, 15, 10, black)
      oval(c, -4, 33, 5, 2, '#856567')
      cookie(c, 18, 82, 0.78)
      frame(
        c,
        0,
        -35,
        1,
        () => {
          path(c, 'M-62 10Q-37-99 47-66Q83-59 94-17L64-12 35-36 57 8Z', '#ee4247', black, 6)
          box(c, -69, -10, 135, 33, 15, ivory, black, 5)
          oval(c, 91, -11, 19, 19, ivory, black)
          path(c, 'M-32-33Q-27-50-9-53', undefined, '#ff9a80', 8)
        },
        0.21,
      )
      if (bonk > 0)
        for (let j = 0; j < 3; j++)
          star(c, -70 + 65 * j, -125 + Math.sin(t / 100 + j) * 18, 19, gold, black)
    },
    Math.sin(t / 210) * 0.09 + bonk * 0.38,
  )
  for (let i = 0; i < 5; i++) {
    const gx = 172 + 214 * i
    gift(
      c,
      gx,
      519,
      1.55,
      ['#d64e5a', '#279d8d', '#f19845', '#9c6bc2', '#c93645'][i],
      i === 2 ? '#118875' : gold,
      i % 2 ? 0.03 : -0.03,
    )
    cookie(c, gx - 49, 591, 0.95)
    cookie(c, gx + 66, 606, 0.7)
  }
}
function roofs(c: Pen) {
  const palette = ['#ae5642', '#278879', '#96507d', '#ac683b']
  targets(3, 0).forEach(({ x, y }, i) => {
    frame(c, x, y, 1, () => {
      box(c, -134, 130, 268, 260, 0, palette[i], black, 5)
      for (let j = -1; j <= 1; j++) {
        box(c, 72 * j - 23, 211, 48, 64, 5, '#ffc85d', black, 6)
        c.fillStyle = '#733928'
        c.fillRect(72 * j - 1, 210, 4, 64)
        c.fillRect(72 * j - 23, 239, 48, 4)
      }
      path(
        c,
        'M-159 170L-27 65Q0 50 26 64L156 170Q168 198 132 195L0 104-129 193Q-163 207-159 170Z',
        '#503447',
        black,
        6,
      )
      path(
        c,
        'M-162 168L-23 59Q0 42 29 59L159 166Q181 212 129 182L56 129Q22 127 19 106L0 94-83 160Q-108 179-117 169Q-196 209-162 168Z',
        ivory,
        black,
        4,
      )
      box(c, -53, 7, 106, 121, 6, '#be5034', black, 5)
      path(
        c,
        'M-51 37H51M-51 67H51M-51 97H51M0 12V37M-23 37V67M12 67V97M-20 97V125',
        undefined,
        '#f39468',
        5,
      )
      box(c, -68, -3, 136, 36, 11, '#8b402d', black, 4)
      oval(c, 0, 0, 71, 20, ivory, black, 5)
      oval(c, 0, 0, 54, 12, '#4d2a20')
      oval(c, 0, 5, 49, 6, '#ffae47')
      path(c, 'M-59 127Q0 106 60 127Q63 152 20 145Q-57 158-59 127Z', ivory)
    })
  })
}
export function sleigh(c: Pen, t: number) {
  frame(c, ((t / 5.5) % 1950) - 360, 105 + 32 * Math.sin(t / 680), 0.86, () => {
    path(c, 'M-86 51L64 51Q97 50 95 27M47 20V49M-59 21V48', undefined, black, 14)
    path(c, 'M-86 51L64 51Q97 50 95 27M47 20V49M-59 21V48', undefined, gold, 7)
    gift(c, -45, -19, 0.61, '#289e78', gold, 0)
    oval(c, 20, -13, 37, 42, '#e95048', black, 5)
    oval(c, 25, -48, 27, 27, ivory, black)
    oval(c, 31, -53, 22, 14, '#f1ba8a')
    oval(c, 42, -55, 3, 5, black)
    path(c, 'M2-60Q2-103 40-88L52-64Z', '#dc3a45', black, 4)
    box(c, 0, -70, 56, 12, 4, ivory, black)
    oval(c, 3, -80, 11, 11, ivory)
    path(c, 'M-88-23H-64L-46-1H54L76-21Q83 30 44 34H-51Q-83 35-88-23', '#df3341', black, 5)
    star(c, -11, 12, 16, gold)
    for (let i = 1; i <= 10; i++)
      star(c, -102 - i * 28, 24 + Math.sin(t / 160 + i) * 14, 9 - i * 0.6, gold)
    path(c, 'M55-18Q78 16 170-34', undefined, gold, 3)
    frame(
      c,
      166,
      -31,
      1,
      () => {
        oval(c, 0, 0, 43, 23, '#b46636', black, 5)
        path(c, 'M-26 12L-51 37M17 12L47 23M26-9L63-22M-18 13L-7 31', undefined, black, 10)
        path(c, 'M30-37L17-65M34-43L40-69M29-53L12-56', undefined, '#532515', 7)
        oval(c, 48, -29, 27, 23, '#c47840', black, 5)
        oval(c, 54, -32, 4, 6, black)
        oval(c, 73, -23, 9, 9, '#ff4747', black)
      },
      Math.sin(t / 150) * 0.18,
    )
  })
}

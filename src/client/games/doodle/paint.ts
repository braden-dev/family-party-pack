export type Pen = CanvasRenderingContext2D
export type Stamp = 'Star' | 'Candy cane' | 'Heart' | 'Smiley'
export const black = '#3b2222',
  ivory = '#fff8e8',
  gold = '#ffd15b'
const paths = new Map<string, Path2D>()
export function path(c: Pen, d: string, fill?: string, stroke?: string, width = 4) {
  let shape = paths.get(d)
  if (!shape) {
    shape = new Path2D(d)
    if (paths.size < 400) paths.set(d, shape)
  }
  if (fill) {
    c.fillStyle = fill
    c.fill(shape)
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke(shape)
  }
}
export function oval(
  c: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  edge?: string,
  width = 4,
) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fillStyle = color
  c.fill()
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke()
  }
}
export function box(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  width = 4,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
export function frame(c: Pen, x: number, y: number, s: number, paint: () => void, rotation = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(rotation)
  c.scale(s, s)
  paint()
  c.restore()
}
export function star(c: Pen, x: number, y: number, size: number, color: string, edge?: string) {
  frame(c, x, y, size / 54, () =>
    path(
      c,
      'M0-54Q4-54 17-18L52-15Q60-13 28 12L34 46Q34 55 0 34L-33 50Q-38 51-29 12L-53-10Q-60-16-17-18Q-4-54 0-54',
      color,
      edge,
      6,
    ),
  )
}
export function drawStamp(c: Pen, stamp: Stamp) {
  c.save()
  c.clearRect(0, 0, 128, 128)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (stamp === 'Star') {
    star(c, 64, 65, 56, gold, black)
    path(c, 'M59 40l5-11', undefined, ivory, 6)
  }
  if (stamp === 'Smiley') oval(c, 64, 64, 52, 52, gold, black, 6)
  if (stamp === 'Star' || stamp === 'Smiley') {
    for (const x of [48, 80]) {
      oval(c, x, 62, 5, 7, black)
      oval(c, x + (x > 64 ? 9 : -9), 73, 8, 5, '#ff866f')
    }
    path(c, 'M54 75q10 14 20 0', undefined, black, 5)
  }
  if (stamp === 'Heart') {
    path(c, 'M64 111C-42 41 43-8 64 35C94-9 161 46 64 111Z', '#ff4c56', black, 6)
    path(c, 'M28 51Q29 39 42 37', undefined, ivory, 7)
  }
  if (stamp === 'Candy cane') {
    const curve = 'M38 106L67 34C79 8 118 24 105 54'
    path(c, curve, undefined, black, 31)
    path(c, curve, undefined, ivory, 22)
    c.setLineDash([12, 14])
    c.lineCap = 'butt'
    path(c, curve, undefined, '#f04444', 22)
    c.setLineDash([])
  }
  c.restore()
}

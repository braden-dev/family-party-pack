import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Check, Trash2, Undo2 } from 'lucide-react'
const colors = ['#dd2e42', '#ffb12c', '#038968', '#286bd4', '#8c4fbf', '#342321']
const palette = colors.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))
const size = 384
// Browser PNG encoders spend most of their space on near-identical hues
// around the edges of strokes. Keep the six brush colors and soft edges
// in the exported copy. The original undo frames stay at full resolution.
function compress(source: HTMLCanvasElement) {
  const full = source.toDataURL('image/png')
  if (full.length < 20490) return full
  const dest = document.createElement('canvas')
  const context = dest.getContext('2d', { willReadFrequently: true })!
  for (const side of [256, 128, 64, 48]) {
    dest.width = dest.height = side
    context.imageSmoothingQuality = 'high'
    context.drawImage(source, 0, 0, side, side)
    const frame = context.getImageData(0, 0, side, side)
    const pixels = frame.data
    for (let i = 0; i < pixels.length; i += 4) {
      if (!pixels[i + 3]) continue
      let nearest = palette[0],
        distance = Infinity
      for (const rgb of palette) {
        const delta =
          (pixels[i] - rgb[0]) ** 2 + (pixels[i + 1] - rgb[1]) ** 2 + (pixels[i + 2] - rgb[2]) ** 2
        if (delta < distance) {
          nearest = rgb
          distance = delta
          if (!delta) break
        }
      }
      pixels.set(nearest, i)
      pixels[i + 3] = Math.round(pixels[i + 3] / 32) * 32
    }
    context.putImageData(frame, 0, 0)
    const png = dest.toDataURL('image/png')
    if (png.length < 20490) return png
  }
  // An incompressible 48 × 48 RGBA image still fits in one 15 KiB packet.
  return dest.toDataURL('image/png')
}
export function SketchPad({
  onSave,
  onDraft,
  initial,
}: {
  onSave: (png: string) => void
  onDraft?: (png?: string) => void
  initial?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const history = useRef<ImageData[]>([])
  const lastDraft = useRef(0)
  const drawing = useRef<number | undefined>(undefined)
  const [color, pick] = useState(colors[5])
  const [ink, setInk] = useState(false)
  const [length, setLength] = useState(0)
  const ctx = () => canvas.current!.getContext('2d', { willReadFrequently: true })!
  const original = useRef(initial)
  useEffect(() => {
    if (!original.current) return
    const img = new Image()
    img.onload = () => {
      if (canvas.current && !history.current.length) {
        ctx().drawImage(img, 0, 0, size, size)
        setInk(true)
      }
    }
    img.src = original.current
    return () => {
      img.onload = null
    }
  }, [])
  const submit = () => {
    if (canvas.current && ink) onSave(compress(canvas.current))
  }
  const save = () => {
    const stack = history.current
    stack.push(ctx().getImageData(0, 0, size, size))
    if (stack.length > 24) stack.shift()
    setLength(stack.length)
  }
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) * size) / r.width, ((e.clientY - r.top) * size) / r.height] as const
  }
  function begin(e: PointerEvent<HTMLCanvasElement>) {
    if (drawing.current !== undefined) return
    drawing.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    save()
    const p = ctx()
    p.lineWidth = 17
    p.lineCap = 'round'
    p.lineJoin = 'round'
    p.strokeStyle = p.fillStyle = color
    p.beginPath()
    p.arc(...point(e), p.lineWidth / 2, 0, Math.PI * 2)
    p.fill()
    p.beginPath()
    p.moveTo(...point(e))
    setInk(true)
    lastDraft.current = performance.now()
    onDraft?.(compress(e.currentTarget))
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (drawing.current !== e.pointerId) return
    const p = ctx()
    const [x, y] = point(e)
    p.lineTo(x, y)
    p.stroke()
    p.beginPath()
    p.moveTo(x, y)
    if (performance.now() - lastDraft.current > 250) {
      lastDraft.current = performance.now()
      onDraft?.(compress(e.currentTarget))
    }
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (drawing.current === e.pointerId) {
      drawing.current = undefined
      onDraft?.(compress(e.currentTarget))
    }
  }
  function undo() {
    const frame = history.current.pop()
    if (frame) {
      ctx().putImageData(frame, 0, 0)
      const visible = frame.data.some((n, i) => i % 4 === 3 && n > 0)
      setInk(visible)
      onDraft?.(visible ? compress(canvas.current!) : undefined)
      setLength(history.current.length)
    }
  }
  return (
    <div className="sketch-pad">
      <div className="canvas-space">
        <div className="canvas-paper">
          {!ink && <span>Draw here</span>}
          <canvas
            aria-label="Drawing pad"
            width={size}
            height={size}
            ref={canvas}
            onPointerDown={begin}
            onPointerMove={move}
            onPointerUp={end}
            onLostPointerCapture={end}
            onPointerCancel={end}
          />
        </div>
      </div>
      <div className="paint-colors">
        {colors.map((c, i) => (
          <button
            key={c}
            aria-label={['Red', 'Gold', 'Green', 'Blue', 'Purple', 'Brown'][i]}
            aria-pressed={color === c}
            onClick={() => pick(c)}
          >
            <span style={{ backgroundColor: c }}>{color === c && <Check strokeWidth={3} />}</span>
          </button>
        ))}
      </div>
      <div className="pad-actions">
        <button className="soft-btn" onClick={undo} aria-label="Undo" disabled={!length}>
          <Undo2 />
        </button>
        <button
          className="soft-btn"
          onClick={() => {
            save()
            ctx().clearRect(0, 0, size, size)
            setInk(false)
            onDraft?.()
          }}
          aria-label="Clear"
          disabled={!ink}
        >
          <Trash2 />
        </button>
        <button className="gold-btn" disabled={!ink} onClick={submit}>
          <Check /> Done
        </button>
      </div>
    </div>
  )
}

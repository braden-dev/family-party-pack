import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Check, Trash2, Undo2 } from 'lucide-react'
import { useBeforeDeadline } from '../room'
import type { Part } from '../../shared/games/snow'
import { drawStamp, type Stamp } from './doodle/paint'

const colors = ['#dd2e42', '#ffb12c', '#038968', '#286bd4', '#8c4fbf', '#342321']
const stamps: Stamp[] = ['Star', 'Candy cane', 'Heart', 'Smiley']
function StampButton({ stamp, choose }: { stamp: Stamp; choose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => drawStamp(canvas.current!.getContext('2d')!, stamp), [stamp])
  return (
    <button className="stamp-button" aria-label={stamp} type="button" onClick={choose}>
      <canvas ref={canvas} width="128" height="128" />
    </button>
  )
}
function compress(source: HTMLCanvasElement) {
  const dest = document.createElement('canvas')
  dest.width = dest.height = 128
  const ctx = dest.getContext('2d')!
  for (const size of [128, 96, 64, 48]) {
    const small = document.createElement('canvas')
    small.width = small.height = size
    small.getContext('2d')!.drawImage(source, 0, 0, size, size)
    ctx.clearRect(0, 0, 128, 128)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(small, 0, 0, 128, 128)
    const png = dest.toDataURL('image/png')
    if (png.length < 20490) return png
  }
  throw new Error('Unable to compress drawing')
}
export function SketchPad({
  onSave,
  part,
  onCancel,
  onDraft,
  initial,
}: {
  onSave: (png: string) => void
  part?: Part
  onCancel?: () => void
  onDraft?: (png?: string) => void
  initial?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const history = useRef<ImageData[]>([])
  const drawing = useRef<number | undefined>(undefined)
  const [color, pick] = useState(colors[0])
  const [ink, setInk] = useState(false)
  const [length, setLength] = useState(0)
  const ctx = () => canvas.current!.getContext('2d', { willReadFrequently: true })!
  const original = useRef(initial)
  useEffect(() => {
    if (!original.current) return
    const img = new Image()
    img.onload = () => {
      if (canvas.current && !history.current.length) {
        ctx().drawImage(img, 0, 0)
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
  useBeforeDeadline(submit, ink)
  const save = () => {
    const stack = history.current
    stack.push(ctx().getImageData(0, 0, 128, 128))
    if (stack.length > 24) stack.shift()
    setLength(stack.length)
  }
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) * 128) / r.width, ((e.clientY - r.top) * 128) / r.height] as const
  }
  function begin(e: PointerEvent<HTMLCanvasElement>) {
    if (drawing.current !== undefined) return
    drawing.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    save()
    const p = ctx()
    p.lineWidth = 7
    p.lineCap = 'round'
    p.lineJoin = 'round'
    p.strokeStyle = p.fillStyle = color
    p.beginPath()
    p.arc(...point(e), 3.5, 0, Math.PI * 2)
    p.fill()
    p.beginPath()
    p.moveTo(...point(e))
    setInk(true)
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (drawing.current !== e.pointerId) return
    const p = ctx()
    const [x, y] = point(e)
    p.lineTo(x, y)
    p.stroke()
    p.beginPath()
    p.moveTo(x, y)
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
  function stamp(s: Stamp) {
    save()
    drawStamp(ctx(), s)
    setInk(true)
    onDraft?.(compress(canvas.current!))
  }
  return (
    <div className={`sketch-pad ${part ? 'part-pad' : ''}`}>
      <div className={`canvas-paper ${part ?? ''}`}>
        {!ink && <span>{part ? `Draw the ${part}` : 'Draw here'}</span>}
        <canvas
          aria-label="Drawing pad"
          width="128"
          height="128"
          ref={canvas}
          onPointerDown={begin}
          onPointerMove={move}
          onPointerUp={end}
          onLostPointerCapture={end}
          onPointerCancel={end}
        />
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
      {!part && (
        <div className="stamp-row">
          {stamps.map((s) => (
            <StampButton key={s} stamp={s} choose={() => stamp(s)} />
          ))}
        </div>
      )}
      <div className="pad-actions">
        <button className="soft-btn" onClick={undo} aria-label="Undo" disabled={!length}>
          <Undo2 />
        </button>
        <button
          className="soft-btn"
          onClick={() => {
            save()
            ctx().clearRect(0, 0, 128, 128)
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
      {onCancel && (
        <button className="soft-btn cancel-redraw" onClick={onCancel}>
          Keep my old one
        </button>
      )}
    </div>
  )
}

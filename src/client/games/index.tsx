import { useRef, useState } from 'react'
import { Download, ZoomIn } from 'lucide-react'
import { Dialog } from '../ui'
import { Grinch } from './grinch/Grinch'
import { Sleigh } from './sleigh/Sleigh'
import { Choir } from './choir/Choir'
import { Snow } from './snow/Snow'
import { Doodle } from './doodle/Doodle'
import { World } from './doodle/World'
import { useRoom } from '../room'
import { Kart } from './kart/Kart'

export function GameScreen({ camera = 0 }: { camera?: number }) {
  const { state } = useRoom()
  if (state.game?.id === 'doodle') return <Doodle game={state.game} />
  if (state.game?.id === 'snow') return <Snow game={state.game} />
  if (state.game?.id === 'choir') return <Choir game={state.game} />
  if (state.game?.id === 'sleigh') return <Sleigh game={state.game} />
  if (state.game?.id === 'grinch') return <Grinch game={state.game} />
  if (state.game?.id === 'kart') return <Kart game={state.game} camera={camera} />
  return null
}
export function FinalArt() {
  const { state } = useRoom()
  const [enlarged, show] = useState(false)
  const art = useRef<HTMLDivElement>(null)
  if (state.game?.id !== 'doodle') return null
  function download() {
    const canvas = art.current?.querySelector('canvas')
    if (!canvas) return
    const link = document.createElement('a')
    link.download = 'our-family-tree-' + state.code + '.png'
    link.href = canvas.toDataURL('image/png')
    link.click()
  }
  return (
    <>
      <button className="family-tree" aria-label="Enlarge our family tree" onClick={() => show(true)}>
        <World game={state.game} finale />
        <span>
          <ZoomIn size={19} /> View &amp; save
        </span>
      </button>
      {enlarged && (
        <Dialog title="Our family tree" onClose={() => show(false)}>
          <div className="tree-print" ref={art}>
            <World game={state.game} finale />
          </div>
          <button className="gold-btn" onClick={download}>
            <Download /> Save our tree
          </button>
        </Dialog>
      )}
    </>
  )
}

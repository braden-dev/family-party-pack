import { Download } from 'lucide-react'
import { useRef } from 'react'
import type { Masterpiece } from '../../../shared/games/sketch'
import { useRoom } from '../../room'
import { playerById } from '../../ui'

export function Gallery({ entries }: { entries: Masterpiece[] }) {
  const { state, images } = useRoom()
  const gallery = useRef<HTMLDivElement>(null)
  if (!entries.length) return <p>No drawings this time. Try another round!</p>
  async function download() {
    const art = Array.from(gallery.current!.querySelectorAll('img'))
    await Promise.all(art.map((img) => img.decode()))
    const sheet = document.createElement('canvas')
    const columns = Math.min(entries.length, entries.length > 3 ? 3 : 2)
    sheet.width = 48 + columns * 480
    sheet.height = 130 + Math.ceil(entries.length / columns) * 550
    const ctx = sheet.getContext('2d')!
    ctx.fillStyle = '#11382c'
    ctx.fillRect(0, 0, sheet.width, sheet.height)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffdc83'
    ctx.font = '650 48px Fredoka'
    ctx.fillText('Gallery of Masterpieces', sheet.width / 2, 76, sheet.width - 52)
    entries.forEach(({ artist, title }, i) => {
      const x = 264 + (i % columns) * 480,
        y = 120 + Math.floor(i / columns) * 550
      ctx.fillStyle = '#e5aa45'
      ctx.fillRect(x - 226, y - 6, 452, 522)
      ctx.fillStyle = '#fff9ea'
      ctx.fillRect(x - 218, y + 2, 436, 506)
      ctx.drawImage(art[i], x - 207, y + 10, 414, 414)
      ctx.fillStyle = '#382616'
      ctx.font = '650 25px Fredoka'
      ctx.fillText(title, x, y + 457, 414)
      ctx.font = '900 22px Nunito'
      ctx.fillStyle = '#b62b39'
      ctx.fillText(playerById(state, artist)!.name, x, y + 489, 405)
    })
    const link = document.createElement('a')
    link.download = 'sketch-gallery-' + state.code + '.png'
    link.href = sheet.toDataURL('image/png')
    link.click()
  }
  return (
    <section className="gallery">
      <div className="gallery-grid" ref={gallery}>
        {entries.map(({ artist, art, title }) => (
          <figure key={artist}>
            <img src={images.get(art)} alt={title} />
            <figcaption>{playerById(state, artist)!.name}</figcaption>
          </figure>
        ))}
      </div>
      <button className="white-btn" onClick={download}>
        <Download /> Save gallery
      </button>
    </section>
  )
}

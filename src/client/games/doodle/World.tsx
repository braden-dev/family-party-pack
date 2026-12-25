import { useEffect, useRef } from 'react'
import {
  arrangeGallery,
  breeze,
  position,
  targets,
  world,
  type DoodleView,
  type Throw,
} from '../../../shared/games/doodle'
import { synth } from '../../audio/synth'
import { useBurst, useRoom } from '../../room'
import { bandit, landscape, sleigh } from './scenery'
import { black, drawStamp, frame, gold, ivory, oval, star, type Pen } from './paint'

type Flight = { path: Throw; sounded: boolean; color: string; name: string }
function landing(c: Pen, f: Flight, age: number, combo = 1) {
  const { path, color } = f
  const { x, y } = path.to
  const t = age / 860
  c.save()
  c.globalAlpha = 1 - t
  if (path.hit) {
    for (let i = 0; i < 10; i++) {
      const theta = (i * Math.PI) / 5
      const distance = 21 + 112 * t
      star(
        c,
        x + Math.sin(theta) * distance,
        y - Math.cos(theta) * distance + 45 * t * t,
        10 * (1 - t),
        i % 2 ? gold : color,
      )
    }
  }
  c.lineWidth = 6
  c.textAlign = 'center'
  c.font = '650 34px Fredoka, sans-serif'
  c.strokeStyle = black
  c.fillStyle = path.hit ? gold : ivory
  const text =
    path.wave === 2 && combo > 1
      ? `BONK ×${combo}!`
      : path.wave === 2
        ? `Bonk! +${path.points}`
        : path.star
          ? `Star! +${path.points}`
          : '+' + path.points
  const ty = Math.max(40, y - 48 - 68 * t)
  c.strokeText(text, x, ty)
  c.fillText(text, x, ty)
  c.restore()
}

export function World({ game, finale = false }: { game: DoodleView; finale?: boolean }) {
  const { state, images, now } = useRoom()
  const canvas = useRef<HTMLCanvasElement>(null)
  const flights = useRef<Flight[]>([])
  const latest = useRef(game)
  latest.current = game
  const wave = finale ? 1 : state.round
  const started = state.phaseStartedAt
  useBurst((e) => {
    if (e.type !== 'toss' || finale || e.path.wave !== wave) return
    const p = state.players.find((p) => p.id === e.path.id)
    const index = state.players.indexOf(p!)
    const color = ['#ff706a', '#7debd0', '#ffca55', '#d197ff', '#8ed0ff'][index % 5] ?? gold
    flights.current.push({ path: e.path, sounded: false, color, name: p?.name ?? '' })
    synth.effect('whoosh')
  })
  useEffect(() => {
    const screen = canvas.current!,
      c = screen.getContext('2d')!
    const backdrop = document.createElement('canvas')
    const stamp = document.createElement('canvas')
    stamp.width = stamp.height = 128
    drawStamp(stamp.getContext('2d')!, 'Star')
    const loaded = new Map<string, HTMLImageElement>()
    const keepsake = finale ? arrangeGallery(latest.current.gallery) : undefined
    let scale = 1,
      x0 = 0,
      y0 = 0,
      raf = 0,
      bonked = -2000
    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.8)
      screen.width = Math.max(1, Math.round(screen.clientWidth * ratio))
      screen.height = Math.max(1, Math.round(screen.clientHeight * ratio))
      backdrop.width = screen.width
      backdrop.height = screen.height
      scale = Math.min(screen.width / world.width, screen.height / world.height)
      x0 = (screen.width - world.width * scale) / 2
      y0 = (screen.height - world.height * scale) / 2
      const bg = backdrop.getContext('2d')!
      bg.setTransform(scale, 0, 0, scale, x0, y0)
      bg.lineCap = 'round'
      bg.lineJoin = 'round'
      landscape(bg, wave)
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(screen)
    resize()
    function art(id: string | undefined, x: number, y: number, radius: number, rotate = 0) {
      if (id && !loaded.has(id) && images.has(id)) {
        const img = new Image()
        img.src = images.get(id)!
        loaded.set(id, img)
      }
      const img = id ? loaded.get(id) : undefined
      frame(
        c,
        x,
        y,
        1,
        () => {
          if (id) {
            oval(c, 2, 3, radius, radius, '#162a2866')
            oval(c, 0, 0, radius, radius, ivory, '#f6bd65', 3.6)
          }
          c.drawImage(
            img?.complete && img.naturalWidth ? img : stamp,
            -radius,
            -radius,
            radius * 2,
            radius * 2,
          )
        },
        rotate,
      )
    }
    function render() {
      const abs = now(),
        t = abs - started,
        g = latest.current
      c.resetTransform()
      c.drawImage(backdrop, 0, 0)
      c.setTransform(scale, 0, 0, scale, x0, y0)
      c.lineJoin = c.lineCap = 'round'
      const goals = targets(wave, t)
      if (wave === 2) bandit(c, t, Math.max(0, 1 - (t - bonked) / 475))
      if (wave === 3) sleigh(c, t)
      for (let i = 0; i < 64; i++) {
        const x = ((i * 165.5) % 2140) - 470 + 24 * Math.sin(t / 800 + i)
        oval(
          c,
          x,
          ((i * 211 + t * (0.026 + 0.009 * (i % 5))) % 740) - 60,
          2 + (i % 3),
          2 + (i % 3),
          '#fffaf07d',
        )
      }
      if (wave === 1) {
        for (const target of goals) {
          if (target.star) {
            star(c, finale ? 600 : target.x, target.y, 54 + 4 * Math.sin(t / 200), gold, '#864a25')
            star(c, finale ? 600 : target.x, target.y, 27, '#fff7ac')
          } else if (!finale) {
            c.beginPath()
            c.arc(target.x, target.y, 40 + Math.sin(t / 245) * 3, 0, Math.PI * 2)
            c.fillStyle = '#f8ce552e'
            c.fill()
            c.lineWidth = 5
            c.strokeStyle = '#ffe888'
            c.setLineDash([8, 9])
            c.lineDashOffset = -t / 60
            c.stroke()
            c.setLineDash([])
          }
        }
        g.gallery.forEach((o, index) => {
          const hook = keepsake?.[index]
          if (hook) o = hook
          const i = ((o.landed ?? 0) % 157) + Number(o.id.slice(1)) * 7
          if (!finale && (o.landed ?? 0) > abs) return
          const spin =
            Math.sin(t / 420 + i * 11) * (0.08 + Math.max(0, 1 - (abs - (o.landed ?? 0)) / 1700) * 0.53)
          const x = hook?.x ?? o.x + Math.sin(i * 2.7) * 16,
            y = hook?.y ?? o.y + Math.cos(i * 2.4) * 14
          const radius = hook?.radius ?? (o.star ? 39 : 36)
          c.beginPath()
          c.moveTo(x, y - radius - 19)
          c.lineTo(x, y - radius + 2)
          c.lineWidth = 4
          c.strokeStyle = gold
          c.stroke()
          art(o.art, x + spin * 10, y, radius, spin)
        })
      }
      if (wave === 3) {
        goals.forEach(({ x, y }, i) => {
          const h = y - 38 + Math.sin(t / 230 + i) * 7
          const glow = c.createRadialGradient(x, y, 0, x, y, 99)
          glow.addColorStop(0, '#ffd056c0')
          glow.addColorStop(1, '#ffd05600')
          c.fillStyle = glow
          c.fillRect(x - 100, y - 100, 200, 200)
          c.beginPath()
          c.moveTo(x - 25, h - 17)
          c.lineTo(x, h)
          c.lineTo(x + 25, h - 17)
          c.strokeStyle = '#ffde68'
          c.lineWidth = 13
          c.stroke()
        })
      }
      if ((wave === 3 || g.modifier === 'Snowy Gust') && !finale) {
        const wind = breeze(wave, g.modifier, t)
        frame(c, 600, 243, 1, () => {
          c.beginPath()
          c.moveTo(-wind * 1.2, 0)
          c.bezierCurveTo(-wind, -26, wind, 26, wind * 1.2, 0)
          c.lineWidth = 9
          c.strokeStyle = '#ffcc75'
          c.stroke()
          const sign = Math.sign(wind)
          c.beginPath()
          c.moveTo(wind * 1.2 - 13 * sign, -13)
          c.lineTo(wind * 1.2, 0)
          c.lineTo(wind * 1.2 - 13 * sign, 13)
          c.stroke()
        })
      }
      const bonks = flights.current.filter((f) => {
        const age = abs - f.path.at - f.path.duration
        return f.path.wave === 2 && f.path.hit && age >= 0 && age <= 870
      })
      flights.current = flights.current.filter((f) => {
        const { path: p } = f
        const age = abs - p.at - p.duration
        if (age > 870) return false
        const progress = (abs - p.at) / p.duration
        if (age < 0) {
          const { x, y } = position(p, progress)
          for (let i = 5; i > 0; i--) {
            const a = position(p, progress - 0.025 * i)
            oval(c, a.x, a.y, 14 - i * 2, 14 - i * 2, f.color)
          }
          const jelly = g.modifier === 'Bouncy Jelly' ? Math.sin(progress * 25) * 0.22 : 0
          const radius = g.modifier === 'Giant Doodles' ? 70 : 46
          c.save()
          c.translate(x, y)
          c.scale(1 + jelly, 1 - jelly)
          art(p.art, 0, 0, radius, Math.sin(progress * 3.15) * 0.5)
          c.restore()
          c.font = '600 23px Fredoka,sans-serif'
          c.textAlign = 'center'
          c.lineWidth = 4
          c.strokeStyle = black
          c.fillStyle = ivory
          c.strokeText(f.name, x, y + radius + 28)
          c.fillText(f.name, x, y + radius + 28)
        } else {
          if (!f.sounded) {
            f.sounded = true
            if (p.wave === 2 && p.hit) bonked = t
            synth.effect(
              p.star ? 'sparkle' : !p.hit ? 'pop' : wave === 2 ? 'bonk' : wave === 1 ? 'hang' : 'drop',
            )
          }
          if (!p.hit) {
            const b = age / 870
            art(
              p.art,
              p.to.x + Math.sin(p.to.x) * b * 260,
              p.to.y - 490 * b + 1320 * b * b,
              40 * (1 - b),
              b * 8,
            )
          }
          if (p.hit && (wave !== 2 || f === bonks.at(-1))) landing(c, f, age, bonks.length)
        }
        return true
      })
      raf = requestAnimationFrame(render)
    }
    raf = requestAnimationFrame(render)
    return () => {
      resizeObserver.disconnect()
      cancelAnimationFrame(raf)
      flights.current = []
    }
  }, [wave, started, finale, images, now])
  return (
    <canvas
      className={finale ? 'toss-world tree-gallery' : 'toss-world'}
      ref={canvas}
      aria-label={finale ? 'Family tree gallery' : 'Doodle Toss stage'}
    />
  )
}

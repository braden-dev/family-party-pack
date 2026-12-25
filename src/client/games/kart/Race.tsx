import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Flag, Timer } from 'lucide-react'
import { clamp } from '../../../shared/catalog'
import {
  course,
  itemNames,
  lapOf,
  sampleTrack,
  type KartItem,
  type KartView,
  type TrackId,
} from '../../../shared/games/kart'
import { Character } from '../../art/Characters'
import { synth } from '../../audio/synth'
import { useBurst, useClock, useRoom } from '../../room'
import { Assist, Controls, useKeyboard } from './Controls'
import { cameras, Session, type CameraMode } from './Session'
import type { Scene3D } from './Scene3D'

export const place = (rank: number) => rank + (['', 'st', 'nd', 'rd'][rank] || 'th')
export function trackMap(track: TrackId) {
  const samples = course(track).samples.filter((_, i) => i % 8 === 0)
  const xs = samples.map((p) => p.x),
    zs = samples.map((p) => p.z)
  const x = Math.min(...xs),
    z = Math.min(...zs),
    w = Math.max(...xs) - x,
    h = Math.max(...zs) - z
  const scale = Math.min(104 / w, 78 / h)
  const project = (p: { x: number; z: number }) => [
    64 + (p.x - x - w / 2) * scale,
    48 + (p.z - z - h / 2) * scale,
  ]
  const path =
    'M' +
    samples
      .map((p) =>
        project(p)
          .map((v) => v.toFixed(1))
          .join(','),
      )
      .join('L') +
    'Z'
  return { project, path }
}
function MapHUD({ game, session }: { game: KartView; session: Session }) {
  const { project, path } = useMemo(() => trackMap(game.track), [game.track])
  // Cars can be only a metre apart at the start. Fan overlapping dots out
  // around their true locations so the whole pack stays readable.
  const dots = session.drivers.map((d) => project(sampleTrack(game.track, d.travel, d.lane * 2)))
  for (let pass = 0; pass < 6; pass++) {
    for (const [i, a] of dots.entries())
      for (let j = 0; j < i; j++) {
        const b = dots[j]
        const x = a[0] - b[0] || (i % 2 ? 0.05 : -0.05),
          y = a[1] - b[1]
        const distance = Math.hypot(x, y)
        if (distance >= 9) continue
        const push = (9 - distance) / distance / 2
        a[0] += x * push
        b[0] -= x * push
        a[1] += y * push
        b[1] -= y * push
      }
    for (const p of dots) {
      p[0] = clamp(p[0], 7, 121)
      p[1] = clamp(p[1], 7, 89)
    }
  }
  return (
    <svg viewBox="0 0 128 96" className="k-map" role="img" aria-label="Live minimap">
      <path d={path} fill="none" stroke="#142039" strokeWidth="11" />
      <path d={path} fill="none" stroke="#f6f6fd" strokeWidth="5.2" />
      {session.order
        .reverse()
        .sort((a, b) => Number(a === session.mine) - Number(b === session.mine))
        .map((i) => {
          const [x, y] = dots[i]
          const own = i === session.mine
          return (
            <g key={i}>
              {own && <circle cx={x} cy={y} r="9" fill="white" />}
              <circle
                cx={x}
                cy={y}
                r={own ? 6 : 4.6}
                fill={game.grid[i].color}
                stroke="#151737"
                strokeWidth="2.35"
              />
            </g>
          )
        })}
    </svg>
  )
}
function Standings({ session, game }: { session: Session; game: KartView }) {
  const { state } = useRoom()
  const order = session.order
  return (
    <ol className="k-running" aria-label="Live standings">
      {order.map((i, rank) => {
        const { name, avatar, color, id, bot } = game.grid[i]
        const d = session.drivers[i]
        const away = !bot && !state.players.find((p) => p.id === id)?.connected
        return (
          <li
            key={id + '-' + rank}
            style={{ '--kart': color } as CSSProperties}
            data-position={rank + 1}
            data-driver={name}
          >
            <strong>{place(rank + 1)}</strong>
            <Character index={avatar} />
            <b>{name}</b>
            <span>
              {d.finishedAt ? (
                <Flag />
              ) : away ? (
                'Away'
              ) : (
                'L' + lapOf(d.travel, game.laps) + '/' + game.laps
              )}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
function eventText(game: KartView, event: KartItem) {
  const name = (id: string) => game.grid.find((p) => p.id === id)?.name
  const actor = name(event.actor),
    item = itemNames[event.item]
  if (event.hit)
    return event.blocked
      ? name(event.hit) + ' blocked a ' + item + '!'
      : actor + ' bonked ' + name(event.hit) + ' with a ' + item + '!'
  return (
    actor +
    (event.item === 'fruitcake'
      ? ' dropped a '
      : event.item === 'cane' || event.item === 'snowball'
        ? ' launched a '
        : ' used ') +
    item +
    '!'
  )
}
function StartLights({ time }: { time: number }) {
  const { state } = useRoom()
  const left = state.phase === 'countdown' ? Math.ceil(((state.phaseEndsAt ?? time) - time) / 1000) : 0
  if (state.phase === 'racing' && time - state.phaseStartedAt > 920) return null
  return (
    <div className={'k-lights' + (left <= 0 ? ' go' : '')} role="status">
      <span>
        {[3, 2, 1].map((n) => (
          <i key={n} className={left <= n ? 'on' : ''} />
        ))}
      </span>
      <b key={left}>{left > 3 ? 'READY' : left > 0 ? left : 'GO!'}</b>
    </div>
  )
}

function RenderStage({ session, game, mode }: { session: Session; game: KartView; mode: CameraMode }) {
  const { send, now } = useRoom()
  const canvas = useRef<HTMLCanvasElement>(null)
  const tags = useRef<HTMLDivElement>(null)
  const latest = useRef({ mode, send })
  latest.current = { mode, send }
  const [fallback, showFallback] = useState(false)
  const { grid, track } = game
  const initialGrid = useRef(grid).current
  useEffect(() => {
    let scene: Scene3D | undefined,
      stopped = false,
      raf = 0
    const element = canvas.current!
    const resize = new ResizeObserver(() => scene?.resize())
    resize.observe(element)
    async function mount() {
      try {
        const { Scene3D } = await import('./Scene3D')
        if (stopped) return
        scene = new Scene3D(
          element,
          track,
          initialGrid,
          Array.from(tags.current!.children) as HTMLElement[],
        )
      } catch (error) {
        if (!stopped) {
          console.warn('The 3D view could not start. Using the track map.', error)
          showFallback(true)
        }
      }
    }
    let lastPaint = now()
    // Keep the 60 Hz simulation and outgoing poses moving independently if
    // the browser skips paints while compiling shaders or under GPU load.
    const backup =
      session.mine < 0
        ? undefined
        : window.setInterval(() => {
            const time = now()
            if (!document.hidden && time - lastPaint > 28) session.step(time, latest.current.send)
          }, 1000 / 60)
    function draw() {
      const time = now()
      const dt = clamp((time - lastPaint) / 1000, 0, 0.25)
      lastPaint = time
      session.step(time, latest.current.send)
      const focus = latest.current.mode === 'Chase' ? session.mine : session.order[0]
      if (scene) {
        scene.draw(session.drivers, session.shots, focus, latest.current.mode, time, dt)
        if (!element.dataset.ready) element.dataset.ready = 'true'
      }
      raf = requestAnimationFrame(draw)
    }
    void mount()
    draw()
    return () => {
      stopped = true
      window.clearInterval(backup)
      resize.disconnect()
      cancelAnimationFrame(raf)
      scene?.dispose()
    }
  }, [track, initialGrid, session, now])
  return (
    <>
      <canvas className="k-stage" ref={canvas} aria-label="Live 3D race" />
      <div className="k-tags" ref={tags} aria-hidden="true">
        {grid.map((p) => (
          <span key={p.id} style={{ '--kart': p.color } as CSSProperties}>
            {p.name}
          </span>
        ))}
      </div>
      {fallback && (
        <div className="k-fallback">
          <MapHUD game={game} session={session} />
          <p>Live map · 3D unavailable on this screen</p>
        </div>
      )}
    </>
  )
}
export function Race({ game, camera }: { game: KartView; camera: number }) {
  const { state, tv, me, connected } = useRoom()
  const [session] = useState(() => new Session(game, me?.id))
  const [feed, setFeed] = useState<{ at: number; text: string }[]>([])
  const time = useClock(80)
  useKeyboard(session)
  useEffect(() => {
    session.update(game.frame, !connected)
    session.ready(state.phase === 'racing', connected)
  }, [session, game.frame, state.phase, connected])
  useBurst((event) => {
    if ((event.type !== 'kartFrame' && event.type !== 'kartItem') || event.turn !== state.turn) return
    if (event.type === 'kartFrame') session.update(event)
    else {
      if (tv) synth.effect(event.blocked ? 'sparkle' : event.hit ? 'bonk' : 'whoosh')
      if (tv || !session.me || event.hit === me?.id || event.actor === me?.id)
        setFeed((old) => [...old.slice(-1), { at: time, text: eventText(game, event) }])
    }
  })
  const d = session.me
  const position = session.order.indexOf(session.mine) + 1
  const lastSeconds = clamp(Math.ceil(((session.frame.endsAt ?? time) - time) / 1000), 0, 120)
  return (
    <main className={'k-race ' + (tv ? 'k-tv' : d ? 'k-phone' : 'k-watch')}>
      <RenderStage session={session} game={game} mode={d ? 'Chase' : cameras[camera]} />
      {d ? (
        <>
          <div className="k-phone-top">
            <div className="k-rank">
              <b>{place(position)}</b>
              <small>/ {game.grid.length}</small>
            </div>
            <div className="k-lap">
              <Flag /> <span>Lap</span> {lapOf(d.travel, game.laps)} / {game.laps}
            </div>
            <MapHUD game={game} session={session} />
            <Assist session={session} />
          </div>
          <div className="k-rotate">↻ Rotate sideways for wider view</div>
          {d.finishedAt ? (
            <div className="k-finished">
              <Flag /> {place(position)} place!
            </div>
          ) : (
            <Controls session={session} time={time} />
          )}
        </>
      ) : (
        <>
          <Standings session={session} game={game} />
          <MapHUD game={game} session={session} />
          {!tv && (
            <div className="k-watching">
              {me?.isSpectator
                ? 'Cheer squad'
                : state.round < state.rounds
                  ? 'Watch now · Next grid soon'
                  : 'Watch the finish!'}
            </div>
          )}
        </>
      )}
      {state.phase === 'racing' && lastSeconds <= 15 && (
        <div className="k-time">
          <Timer />
          {lastSeconds}s
        </div>
      )}
      <div className="k-feed">
        {feed
          .filter((row) => time - row.at < 2700)
          .map((row) => (
            <div className="rise" key={row.at + row.text}>
              {row.text}
            </div>
          ))}
      </div>
      <StartLights time={time} />
    </main>
  )
}

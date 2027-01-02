import { flavor } from './flavor'
import type { ThemeId } from '../../../shared/themes'
import { useId, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { clamp } from '../../../shared/catalog'
import {
  edges,
  hexes,
  pips,
  ports,
  vertices,
  viewBox,
  type Board,
  type PortKind,
  type Resource,
  type Terrain,
} from '../../../shared/games/pioneers'

// Resource colors never follow the room theme. Only water and frame do.
export const land: Record<Terrain, { fill: string; edge: string; ink: string; name: string }> = {
  wood: { fill: '#17593b', edge: '#0d3a25', ink: '#dff5d8', name: 'Forest' },
  brick: { fill: '#cf6a42', edge: '#8a3a1c', ink: '#ffe1cf', name: 'Hills' },
  wool: { fill: '#b4e46e', edge: '#6da033', ink: '#28470f', name: 'Pasture' },
  grain: { fill: '#f2b41f', edge: '#b07a05', ink: '#5a3c00', name: 'Fields' },
  ore: { fill: '#8d97b3', edge: '#59627f', ink: '#1d2338', name: 'Mountains' },
  desert: { fill: '#ecdcb4', edge: '#bfa470', ink: '#6b5427', name: 'Desert' },
}
// Color plus a badge shape, so no seat relies on color alone.
export const seatStyle = [
  { fill: '#f0324b', ink: '#fff', name: 'Red', badge: 'M0-8L8 6H-8Z' },
  { fill: '#2f7bff', ink: '#fff', name: 'Blue', badge: 'M-7-7H7V7H-7Z' },
  { fill: '#fffaf0', ink: '#23202e', name: 'White', badge: 'M0-8A8 8 0 1 1 0 8A8 8 0 1 1 0-8Z' },
  { fill: '#1d1a26', ink: '#fff', name: 'Black', badge: 'M0-9L9 0 0 9-9 0Z' },
] as const
const outline = '#1f130e'
const halo = '#fffdf6'

const corner = (radius: number, i: number) => {
  const a = (Math.PI / 3) * i - Math.PI / 2
  return [radius * Math.cos(a), radius * Math.sin(a)].map((n) => n.toFixed(1)).join(' ')
}
const hexPath = (radius: number) =>
  'M' + [0, 1, 2, 3, 4, 5].map((i) => corner(radius, i)).join('L') + 'Z'

const scenery: Record<Terrain, ReactNode> = {
  wood: [-50, -18, 18, 50].map((x, i) => (
    <path
      key={x}
      d={`M${x} ${-62 + (i % 2) * -10}l17 30h-9l13 22h-42l13-22h-9Z`}
      fill="#3f9a63"
      stroke="#0f3f27"
      strokeWidth="3"
    />
  )),
  wool: (
    <>
      <path d="M-62 46Q-30 30 0 46T62 46" fill="none" stroke="#6da033" strokeWidth="5" />
      {[-34, 30].map((x) => (
        <g key={x} transform={`translate(${x} -48)`}>
          <path d="M-9 12v9M9 12v9" stroke="#3b3340" strokeWidth="5" />
          <path
            d="M-19 5a9 9 0 0 1 4-16a11 11 0 0 1 19-4a10 10 0 0 1 14 8a9 9 0 0 1-2 15q-18 8-35-3Z"
            fill="#fffdf6"
            stroke="#6b6472"
            strokeWidth="3"
          />
          <circle cx="20" cy="-4" r="7" fill="#3b3340" />
        </g>
      ))}
    </>
  ),
  grain: [-46, -23, 0, 23, 46].map((x, i) => (
    <path
      key={x}
      d={`M${x} ${-34 + (i % 2) * 6}v-34m0 8l-8-8m8 8l8-8m-8 19l-8-8m8 8l8-8`}
      fill="none"
      stroke="#a26b00"
      strokeWidth="5"
    />
  )),
  brick: [0, 1, 2].map((row) => (
    <g key={row} transform={`translate(${row % 2 ? -44 : -56} ${-76 + row * 16})`}>
      {[0, 1, 2, 3].slice(0, row % 2 ? 3 : 4).map((i) => (
        <rect
          key={i}
          x={i * 28}
          width="26"
          height="14"
          rx="3"
          fill="#e08257"
          stroke="#7f3219"
          strokeWidth="3"
        />
      ))}
    </g>
  )),
  ore: (
    <>
      <path d="M-64-28L-32-82-8-44 12-72 62-28Z" fill="#6a7391" stroke="#3c435c" strokeWidth="4" />
      <path d="M-42-65l10-17 11 17-9-4-6 6ZM2-58l10-14 13 17-10-4-6 6Z" fill="#fffdf6" />
    </>
  ),
  desert: (
    <>
      <path d="M-58 30Q-24 8 4 30T60 26" fill="none" stroke="#cdb47e" strokeWidth="6" />
      <path
        d="M-4-12v-44m0 26h-16v-13m16 20h16v-16"
        fill="none"
        stroke="#4f8a4c"
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
}
// Small resource marks, shared by ports, hand cards, costs and trade rows.
export function ResourceMark({ kind, size = 24 }: { kind: Resource; size?: number }) {
  const art: Record<Resource, ReactNode> = {
    wood: (
      <path
        d="M4 15h15a4 4 0 1 0 0-8H4a4 4 0 1 0 0 8ZM19 7a4 4 0 0 0 0 8M8 11h6"
        fill="#b47a45"
        stroke="#4d2c12"
      />
    ),
    brick: <path d="M2 7h20v5H2ZM2 12h20v5H2ZM9 7v5M15 12v5" fill="#d9683f" stroke="#64230d" />,
    wool: (
      <path
        d="M6 16a4 4 0 0 1-1-7 5 5 0 0 1 8-4 4 4 0 0 1 6 4 4 4 0 0 1-1 7ZM9 16v4M15 16v4"
        fill="#fffdf6"
        stroke="#4b4452"
      />
    ),
    grain: <path d="M12 22V6m0 4L7 5m5 5l5-5m-5 10l-5-5m5 5l5-5" fill="none" stroke="#8a5a00" />,
    ore: <path d="M3 18L8 7l5 4 3-5 5 12Z" fill="#8d97b3" stroke="#30374f" />,
  }
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {art[kind]}
    </svg>
  )
}
function PortSign({ kind, port }: { kind: PortKind; port: (typeof ports)[number] }) {
  return (
    <g className="pn-port">
      {[port.a, port.b].map((v) => (
        <path
          key={v}
          d={`M${port.x} ${port.y}L${vertices[v].x + (port.x - vertices[v].x) * 0.16} ${vertices[v].y + (port.y - vertices[v].y) * 0.16}`}
          stroke="#8a5a33"
          strokeWidth="11"
          strokeDasharray="7 4"
        />
      ))}
      <g transform={`translate(${port.x} ${port.y})`}>
        <circle r="33" fill={halo} stroke="#8a5a33" strokeWidth="5" />
        {kind === 'any' ? (
          <text className="pn-rate" y="9" fontSize="28">
            3:1
          </text>
        ) : (
          <>
            <g transform="translate(-15 -27)">
              <ResourceMark kind={kind} size={30} />
            </g>
            <text className="pn-rate" y="23" fontSize="22">
              2:1
            </text>
          </>
        )}
      </g>
    </g>
  )
}
export function Road({ edge, seat, ghost = false }: { edge: number; seat: number; ghost?: boolean }) {
  const a = vertices[edges[edge].a],
    b = vertices[edges[edge].b]
  // Stop short of both corners, so buildings sit cleanly on top.
  const at = (t: number) => `${a.x + (b.x - a.x) * t} ${a.y + (b.y - a.y) * t}`
  const d = `M${at(0.2)}L${at(0.8)}`
  return (
    <g className={ghost ? 'pn-ghost' : 'pn-road'} strokeLinecap="round">
      <path d={d} stroke={seat === 3 ? halo : outline} strokeWidth="26" />
      <path d={d} stroke={seatStyle[seat].fill} strokeWidth="17" />
    </g>
  )
}
export function Building({
  vertex,
  seat,
  city,
  ghost = false,
}: {
  vertex: number
  seat: number
  city: boolean
  ghost?: boolean
}) {
  const { x, y } = vertices[vertex]
  const s = seatStyle[seat]
  return (
    <g transform={`translate(${x} ${y})`} className={ghost ? 'pn-ghost' : 'pn-building'}>
      <g stroke={seat === 3 ? halo : outline} strokeWidth="6" strokeLinejoin="round">
        {city ? (
          <path d="M-36 27V-8L-20-26-4-8V-2H34V27ZM-4-8V27" fill={s.fill} />
        ) : (
          <path d="M-22 22V-6L0-27 22-6V22Z" fill={s.fill} />
        )}
      </g>
      <path
        d={s.badge}
        transform={city ? 'translate(15 13) scale(.85)' : 'translate(0 6) scale(.95)'}
        fill={s.ink}
      />
    </g>
  )
}
function Robber({ hex, theme }: { hex: number; theme: ThemeId }) {
  const { x, y } = hexes[hex]
  return (
    <g className="pn-robber" style={{ transform: `translate(${x + 50}px, ${y - 12}px)` }}>
      <ellipse cy="27" rx="24" ry="7" fill="#0005" />
      <title>The {flavor[theme].robber}</title>
      {flavor[theme].skin}
    </g>
  )
}

export type Pick = {
  kind: 'vertex' | 'edge' | 'hex'
  ids: number[]
  chosen?: number
  onPick: (id: number) => void
}
const center = (kind: Pick['kind'], id: number) => {
  if (kind === 'hex') return hexes[id]
  if (kind === 'vertex') return vertices[id]
  const a = vertices[edges[id].a],
    b = vertices[edges[id].b]
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}
// The nearest legal spot wins, so spots behave like tiles with no gaps and no
// overlap. Anything further than one hex side is a deliberate miss.
export function nearest(pick: Pick, x: number, y: number) {
  let id: number | undefined,
    best = 92
  for (const candidate of pick.ids) {
    const c = center(pick.kind, candidate)
    const d = Math.hypot(c.x - x, c.y - y)
    if (d <= best) {
      best = d
      id = candidate
    }
  }
  return id
}
export function Island({
  board,
  theme,
  rolled,
  pick,
  seat = 0,
  piece,
  children,
}: {
  board: Board
  theme: ThemeId
  rolled?: number
  pick?: Pick
  seat?: number
  piece?: 'road' | 'town' | 'city'
  children?: ReactNode
}) {
  const ref = useRef<SVGSVGElement>(null)
  const uid = useId()
  const [touch, setTouch] = useState<number>()
  const [focus, setFocus] = useState<number>()
  const aim = (e: PointerEvent) => {
    const svg = ref.current!
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse())
    const id = nearest(pick!, p.x, p.y)
    setTouch(e.pointerType === 'touch' ? id : undefined)
    return id
  }
  const lens =
    pick && touch !== undefined && pick.ids.includes(touch) ? center(pick.kind, touch) : undefined
  const scene = (
    <>
      {hexes.map((h) => {
        const kind = board.terrain[h.id]
        const token = board.tokens[h.id]
        const hot = token > 0 && token === rolled && board.robber !== h.id
        return (
          <g
            key={h.id}
            data-hex={h.id}
            transform={`translate(${h.x} ${h.y})`}
            className={'pn-hex' + (hot ? ' hot' : '')}
          >
            <path d={hexPath(99)} fill={land[kind].edge} />
            <path d={hexPath(90)} fill={land[kind].fill} />
            {scenery[kind]}
            {token > 0 && (
              <g transform="translate(0 30)">
                <circle r="36" fill={halo} stroke={outline} strokeWidth="4" />
                <text
                  className={'pn-token' + (token === 6 || token === 8 ? ' red' : '')}
                  y="9"
                  fontSize="43"
                >
                  {token}
                </text>
                {Array.from({ length: pips(token) }, (_, i) => (
                  <circle
                    key={i}
                    cx={(i - (pips(token) - 1) / 2) * 8}
                    cy="21"
                    r="3"
                    fill={token === 6 || token === 8 ? '#c8102e' : outline}
                  />
                ))}
              </g>
            )}
          </g>
        )
      })}
      {board.roads.map((s, e) => s !== null && <Road key={e} edge={e} seat={s} />)}
      {board.towns.map(
        (t, v) => t && <Building key={v + '-' + t.city} vertex={v} seat={t.seat} city={t.city} />,
      )}
      <Robber theme={theme} hex={board.robber} />
      {pick?.ids.map((id) => {
        const c = center(pick.kind, id)
        return (
          <circle
            key={id}
            data-spot={id}
            className={
              'pn-spot' +
              (pick.kind === 'hex' ? ' tile' : '') +
              (pick.chosen === id ? ' selected' : '') +
              (focus === id || touch === id ? ' aiming' : '')
            }
            cx={c.x}
            cy={pick.kind === 'hex' ? c.y + 30 : c.y}
            r={pick.kind === 'hex' ? 46 : 21}
          />
        )
      })}
      {pick?.chosen !== undefined && piece === 'road' && <Road ghost edge={pick.chosen} seat={seat} />}
      {pick?.chosen !== undefined && (piece === 'town' || piece === 'city') && (
        <Building ghost vertex={pick.chosen} seat={seat} city={piece === 'city'} />
      )}
      {pick?.kind === 'hex' && pick.chosen !== undefined && (
        <g className="pn-ghost">
          <Robber theme={theme} hex={pick.chosen} />
        </g>
      )}
      {children}
    </>
  )
  return (
    <>
      <svg
        ref={ref}
        viewBox={viewBox}
        className={'pn-island' + (pick ? ' picking' : '')}
        role="img"
        aria-label="Island board"
        onPointerDown={
          pick &&
          ((e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            aim(e)
          })
        }
        onPointerMove={pick && ((e) => e.buttons && aim(e))}
        onPointerUp={(e) => {
          if (pick && e.currentTarget.hasPointerCapture(e.pointerId)) {
            const id = aim(e)
            if (id !== undefined) pick.onPick(id)
          }
          setTouch(undefined)
        }}
        onPointerCancel={() => setTouch(undefined)}
      >
        {flavor[theme].motifs}
        <path className="pn-shore" d={hexPath(470)} transform="rotate(30)" />
        {ports.map((p) => (
          <PortSign key={p.id} port={p} kind={board.ports[p.id]} />
        ))}
        <g id={uid}>{scene}</g>
        {lens && (
          // At the top edge keep the lens beside the finger, clear of the palm.
          <g
            className="pn-loupe"
            transform={`translate(${clamp(lens.x + (lens.y < -120 ? (lens.x < 25 ? 230 : -230) : 0), -345, 395)} ${lens.y < -120 ? Math.max(-335, lens.y) : lens.y - 230})`}
          >
            <clipPath id={uid + 'c'}>
              <circle r="125" />
            </clipPath>
            <circle r="131" fill="#1f130e" />
            <g clipPath={`url(#${uid}c)`}>
              <circle r="125" fill="#3d93c4" />
              <use href={'#' + uid} transform={`scale(2) translate(${-lens.x} ${-lens.y})`} />
            </g>
            <circle r="125" fill="none" stroke="#fffdf6" strokeWidth="6" />
          </g>
        )}
      </svg>
      {pick && (
        <div className="pn-keys">
          {pick.ids.map((id) => {
            const tiles =
              pick.kind === 'hex' ? [id] : pick.kind === 'edge' ? edges[id].hexes : vertices[id].hexes
            const label =
              { vertex: 'Corner', edge: 'Road', hex: 'Tile' }[pick.kind] +
              ': ' +
              tiles
                .map((h) => board.terrain[h] + (board.tokens[h] ? ' ' + board.tokens[h] : ''))
                .join(', ')
            return (
              <button
                key={pick.kind + id}
                onFocus={() => setFocus(id)}
                onBlur={() => setFocus(undefined)}
                onClick={() => {
                  setFocus(undefined)
                  pick.onPick(id)
                }}
                aria-pressed={pick.chosen === id}
              >
                {label} · {id + 1}
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}

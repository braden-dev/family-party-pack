import { memo, type CSSProperties } from 'react'
import { getTheme, splitPackTitle, type ThemeId } from '../../shared/themes'
import { propKey } from '../../shared/props'
import { Star } from './Characters'

function Fir({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      stroke="#092823"
      strokeWidth="5"
      strokeLinejoin="round"
    >
      <path d="M-9-90H9V1H-9Z" fill="#934229" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(0 ${-17 - i * 52}) scale(${1 - i * 0.16})`}>
          <path
            d="M0-124Q-34-52-79-10Q-85-1-54-3Q-24 12 0 3Q25 12 54-3Q83-1 79-10Q34-52 0-124"
            fill={['#15473e', '#1f5647', '#286653'][i]}
          />
          <path
            d="M0-124Q-20-85-58-38Q-64-25-39-30Q-24-23-9-36Q5-21 16-32Q37-24 41-33Q60-25 58-38Q20-85 0-124"
            fill="#c9ebe0"
            strokeWidth="3"
          />
        </g>
      ))}
    </g>
  )
}
// Three oversized playing cards under the marquee. The center card follows the preview.
function ShowCards({ theme }: { theme: ThemeId }) {
  return (
    <svg className="lodge show-cards" viewBox="0 0 660 330" aria-hidden="true">
      <defs>
        <radialGradient id="footlights">
          <stop stopColor="var(--gold)" stopOpacity=".28" />
          <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="330" cy="177" rx="320" ry="155" fill="url(#footlights)" />
      <ellipse cx="330" cy="282" rx="195" ry="17" fill="var(--pine)" opacity=".6" />
      {[-1, 1, 0].map((side) => {
        const color = side < 0 ? 'var(--red)' : side ? 'var(--mint)' : 'var(--gold)'
        return (
          <g
            key={side}
            transform={`translate(${330 + side * 114} ${148 + Math.abs(side) * 18}) rotate(${side * 22})`}
          >
            <rect
              x="-82"
              y="-102"
              width="164"
              height="222"
              rx="22"
              fill="var(--pine)"
              stroke="var(--pine)"
              strokeWidth="8"
            />
            <rect
              x="-82"
              y="-110"
              width="164"
              height="222"
              rx="22"
              fill="var(--cream)"
              stroke="var(--pine)"
              strokeWidth="6"
            />
            <rect x="-70" y="-98" width="140" height="198" rx="13" fill={color} />
            <rect
              x="-63"
              y="-91"
              width="126"
              height="184"
              rx="10"
              fill="none"
              stroke="#fff9"
              strokeWidth="3"
              strokeDasharray="5 6"
            />
            <Star x={-48} y={-74} size={10} color="var(--pine)" />
            <Star x={48} y={74} size={10} color="var(--pine)" />
            <circle r="55" fill="var(--cream)" />
            <image
              x="-47"
              y="-47"
              width="94"
              height="94"
              href={`/props/${propKey(side < 0 ? '🏆' : side ? '🎭' : getTheme(theme).icon)}.svg`}
            />
          </g>
        )
      })}
      {[
        [77, 108, 17],
        [140, 38, 9],
        [524, 38, 15],
        [590, 191, 10],
        [100, 247, 10],
        [510, 274, 7],
      ].map(([x, y, size], i) => (
        <Star key={x} x={x} y={y} size={size} color={i % 2 ? 'var(--mint)' : 'var(--gold)'} />
      ))}
    </svg>
  )
}

export function Lodge({ theme }: { theme: ThemeId }) {
  if (theme !== 'christmas') return <ShowCards theme={theme} />
  return (
    <svg className="lodge" viewBox="0 0 660 350" aria-hidden="true">
      <defs>
        <radialGradient id="cabinlight">
          <stop stopColor="#ffdf6c" stopOpacity=".55" />
          <stop offset="1" stopColor="#fb803f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="warm" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#fff7a6" />
          <stop offset="1" stopColor="#ff9b42" />
        </linearGradient>
      </defs>
      <ellipse cx="316" cy="193" rx="272" ry="155" fill="url(#cabinlight)" />
      <path d="M17 292Q130 251 211 269T519 266Q780 316 426 314T17 292Z" fill="#9dcfca" />
      <Fir x={191} y={271} scale={0.92} />
      <Fir x={79} y={297} scale={0.61} />
      <Fir x={480} y={285} scale={1.18} />
      <g stroke="#3f2422" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M378 133V66H424V133" fill="#ba4d3c" />
        <path
          d="M388 52Q407 38 393 30T403 10"
          stroke="#fce7c3"
          strokeOpacity=".47"
          strokeWidth="11"
          fill="none"
        />
        <rect x="370" y="58" width="61" height="20" rx="8" fill="snow" />
        <path d="M195 170L317 71L448 170V281H195Z" fill="#995039" />
        <path
          d="M198 185H444M198 202H444M198 220H444M198 238H444M198 256H444"
          stroke="#602f26"
          opacity=".65"
          strokeWidth="3"
        />
        <path d="M185 189Q166 196 157 171L316 45L477 174Q484 187 462 190L318 81Z" fill="#d03b38" />
        <path
          d="M149 171Q146 156 181 133L288 44Q315 23 339 43L479 155Q496 173 480 181Q466 191 435 157Q425 159 409 142L346 92Q322 74 304 84L266 115Q251 129 236 130L202 158Q188 173 166 178Q155 182 149 171Z"
          fill="#fff8eb"
        />
        <circle cx="318" cy="134" r="25" fill="url(#warm)" />
        <path d="M318 110V157M294 134h48" />
        <path d="M285 282V215Q285 185 318 185T351 215V282Z" fill="#247164" />
        <circle cx="318" cy="222" r="20" stroke="#0d4035" strokeWidth="12" fill="none" />
        <circle cx="332" cy="249" r="5" fill="#ffda54" strokeWidth="1" />
        <path
          d="M318 210Q297 189 303 219L318 215L334 219Q340 189 318 210Z"
          strokeWidth="2"
          fill="#ff524c"
        />
        {[213, 373].map((x) => (
          <g key={x}>
            <rect x={x} y="194" width="51" height="53" rx="6" fill="url(#warm)" />
            <path d={`M${x + 25} 195v51m-24-26h49`} strokeWidth="4" />
            <rect x={x - 4} y="244" width="61" height="11" rx="5" strokeWidth="3" fill={cream} />
          </g>
        ))}
        {Array.from({ length: 13 }, (_, i) => (
          <circle
            key={i}
            cx={188 + i * 22}
            cy={103 + Math.abs(i - 6) * 13}
            r="5.5"
            fill={[cream, '#ff564f', '#ffc72c', '#46d6a9'][i % 4]}
            strokeWidth="2"
          />
        ))}
      </g>
      <Fir x={138} y={299} scale={0.77} />
      <Fir x={565} y={313} scale={0.72} />
      <Fir x={505} y={304} scale={0.5} />
      <g fill={cream}>
        <path d="M32 301Q92 275 165 290Q211 265 280 278Q360 289 413 278Q487 270 539 298Q600 284 632 310Q561 323 461 314Q371 325 284 313Q218 328 153 310Q83 318 32 301" />
      </g>
      {[0, 1, 2].map((i) => (
        <ellipse key={i} cx={320 + i * 13} cy={286 + 11 * i} rx={8 + i * 3} ry="3.8" fill="#acd6c9" />
      ))}
      <Star x={481} y={40} size={23} />
      <Star x={93} y={101} size={10} />
      <Star x={534} y={127} size={7} color={cream} />
    </svg>
  )
}
const cream = '#fff8ee'
const Particles = memo(function Particles() {
  return (
    <div className="snowfall" aria-hidden="true">
      {Array.from({ length: 54 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 31.78) % 100) + '%',
            width: (i % 4) + 1.2 + 'px',
            opacity: 0.22 + (i % 6) * 0.1,
            animationDelay: -((i * 7.3) % 18) + 's',
            animationDuration: 10 + (i % 13) + 's',
          }}
        />
      ))}
    </div>
  )
})
function lightsY(t: number) {
  return 5 + 44 * Math.abs(Math.sin(Math.PI * t * 3))
}
export const Backdrop = memo(function Backdrop({ home = false }: { home?: boolean }) {
  return (
    <div className={`backdrop ${home ? 'home-land' : ''}`} aria-hidden="true">
      <div className="haze" />
      <svg className="mountains" viewBox="0 0 1600 600" preserveAspectRatio="none">
        <path
          d="M0 108L267 344 425 165 755 395 902 272 1110 365 1370 94 1600 354V600H0"
          fill="#1c564d"
        />
        <path
          d="M290 317L425 165 554 255 461 234 425 278 405 234ZM1160 307L1370 94 1522 267 1413 216 1392 236 1367 170 1336 231 1316 208Z"
          fill="#659388"
        />
        <path d="M0 155Q402 546 747 418T1600 260V600H0" fill="#0e392f" />
        {Array.from({ length: 22 }, (_, i) => (
          <path
            key={i}
            transform={`translate(${i * 82 - 40} ${525 - 126 * Math.cos(i * 0.31)}) scale(${1 + (i % 4) * 0.2})`}
            d="M0-176L32-112H18L52-52H33L77 20H-77L-33-52H-52L-18-112H-32Z"
            fill="#0b2a22"
          />
        ))}
        <path d="M0 324Q350 603 990 474T1600 331V600H0" fill="#081f1b" />
      </svg>
      <Particles />
      <svg className="bats" viewBox="0 0 1200 500" preserveAspectRatio="xMidYMin slice">
        {[
          [80, 134, 1],
          [205, 89, 0.56],
          [1060, 130, 0.85],
          [1010, 220, 0.52],
          [1130, 282, 1.2],
        ].map(([x, y, k]) => (
          <path
            key={x}
            transform={`translate(${x} ${y}) scale(${k}) rotate(${(x % 40) - 20})`}
            d="M0 18Q-6 3-19 11Q-22-3-38 3Q-36-13-55-19Q-22-24-6-7L-5-15L0-11L6-15L6-7Q22-24 55-19Q36-13 38 3Q22-3 19 11Q6 3 0 18Z"
          />
        ))}
      </svg>
      <div className="fairy">
        <svg viewBox="0 0 1440 80" preserveAspectRatio="none">
          <path
            d={Array.from(
              { length: 145 },
              (_, i) => (i === 0 ? 'M' : 'L') + i * 10 + ' ' + lightsY(i / 144),
            ).join(' ')}
            stroke="#061915"
            strokeWidth="4"
            fill="none"
          />
        </svg>
        {Array.from({ length: 30 }, (_, i) => {
          const t = (i + 0.5) / 30
          return (
            <i
              key={i}
              style={
                {
                  left: t * 100 + '%',
                  top: lightsY(t) * 1.25 + '%',
                  color: `var(--bulb-${i % 4})`,
                  animationDelay: -i * 0.33 + 's',
                  '--tilt': Math.sin(i * 1.2) * 22 + 'deg',
                } as CSSProperties
              }
            />
          )
        })}
      </div>
    </div>
  )
})
export function Wordmark({ title }: { title: string }) {
  const [name, suffix] = splitPackTitle(title)
  return (
    <div className="mark" aria-label={title}>
      <div className="mark-top">
        <b>{name}</b>
        <span>✦</span>
      </div>
      <div className="ribbon">
        <span>✦</span> {suffix} <span>✦</span>
      </div>
    </div>
  )
}

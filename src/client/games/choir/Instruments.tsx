import { Bell, Star } from '../../art/Characters'
import { instruments, type Instrument } from '../../../shared/games/choir'
import { Prop } from '../../ui'
export function Handbell({ color, shaker = false }: { color?: string; shaker?: boolean }) {
  return (
    <svg
      className={`handbell ${shaker ? 'shaker' : ''}`}
      aria-hidden="true"
      viewBox="0 0 140 140"
      fill="#ffc652"
      stroke="#462415"
      strokeWidth="4.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shaker ? (
        <g transform="rotate(17 70 70)">
          <path d="M18 75Q8 26 70 24T122 75L108 67Q107 45 70 45T32 67Z" fill="#98442c" />
          <rect x="22" y="65" width="96" height="20" rx="10" fill="#c85241" />
          <path d="M42 74h53" stroke="#ff9d78" />
          {[-1, 0, 1].map((i) => (
            <g key={i} transform={`translate(${70 + i * 39} ${98 + Math.abs(i) * -4})`}>
              <circle r="21" fill="#ffcf50" />
              <path d="M-17 0Q0 6 17 0M-6 19Q-4 6 0 7Q6 12 6 19" fill="#492921" />
              <path d="M-13-8l6-5" stroke="#fffad2" />
            </g>
          ))}
          <Star x={72} y={32} size={15} color="#fff6ca" />
        </g>
      ) : (
        <>
          <Bell color={color} />
          <path d="M68 35Q39 2 30 30Q31 51 68 42Q100 57 110 33Q109 12 91 22L72 34Z" fill="#e43f4a" />
          <circle cx="69" cy="37" r="11" fill="#fd6558" />
          <path d="M42 30l15 5M85 36l13-5" stroke="#a4212d" strokeWidth="3.5" />
          <Star x={72} y={72} size={13} color="#fff2b8" />
        </>
      )}
    </svg>
  )
}
export function InstrumentName({ name }: { name: Instrument }) {
  const [symbol, ...label] = instruments[name].split(' ')
  return (
    <span className="instrument-name">
      <Prop symbol={symbol} />
      {label.join(' ')}
    </span>
  )
}

import { useRoom } from '../room'
import { propKey } from '../../shared/props'
import { avatars } from '../../shared/catalog'
import type { GameId } from '../../shared/catalog'
import type { ReactNode } from 'react'

const ink = '#392324',
  cream = '#fff8e4',
  red = '#ef464a',
  gold = '#ffca4d',
  mint = '#32b79a'
function Eyes({ y = 80, x = 50, blink = false }: { y?: number; x?: number; blink?: boolean }) {
  return (
    <g stroke="none">
      {[x, 140 - x].map((cx) => (
        <g key={cx}>
          <ellipse
            cx={cx + (cx > 70 ? 10 : -10)}
            cy={y + 10}
            rx="10"
            ry="6"
            fill="#ff8e88"
            opacity=".85"
          />
          {blink ? (
            <path d={`M${cx - 5} ${y} q5 -8 10 0`} fill="none" stroke={ink} strokeWidth="4" />
          ) : (
            <>
              <ellipse cx={cx} cy={y} rx="5.2" ry="7.5" fill={ink} />
              <circle cx={cx - 1} cy={y - 3} r="1.8" fill="white" />
            </>
          )}
        </g>
      ))}
    </g>
  )
}
export function Star({
  x = 70,
  y = 70,
  size = 18,
  color = gold,
}: {
  x?: number
  y?: number
  size?: number
  color?: string
}) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${size / 20})`}
      fill={color}
      d="M0-20Q2-20 7-7L21-5Q23-4 12 5L14 19Q13 21 0 13L-14 19Q-16 18-12 5L-22-5L-7-7Q-2-20 0-20Z"
    />
  )
}
function SantaHat() {
  return (
    <g transform="rotate(-9 70 45)">
      <path d="M27 43Q42-2 90 10Q114 11 124 42L107 43 91 31 100 52Z" fill={red} />
      <path d="M56 22Q70 14 84 17" stroke="#ff8f76" fill="none" strokeWidth="5" />
      <circle cx="120" cy="45" r="12" fill={cream} />
      <rect x="18" y="35" width="91" height="22" rx="11" fill={cream} />
    </g>
  )
}
function Knit({ color = mint }: { color?: string }) {
  return (
    <g transform="rotate(8 70 52)">
      <path d="M27 52Q28 12 70 12T113 52Z" fill={color} />
      <circle cx="68" cy="13" r="11" fill={cream} />
      <path d="M38 31L48 37 58 29 68 37 78 29 88 37 98 31" fill="none" stroke={cream} />
      <rect x="22" y="42" width="96" height="18" rx="8" fill={color} />
      <path d="M34 49v4m13-4v4m13-4v4m13-4v4m13-4v4m13-4v4" stroke={cream} strokeWidth="3" />
    </g>
  )
}
export function Character({ index, className = '' }: { index: number; className?: string }) {
  const face = [
    '#214351',
    '#ffd8ac',
    '#c87534',
    '#ba6034',
    '#ffca93',
    '#fff4db',
    '#f7ac68',
    '#f7feff',
    '#e76533',
    '#935534',
    '#c1845a',
    '#fff5e2',
  ][index]
  const animal = [3, 5, 6, 8, 9, 11].includes(index)
  return (
    <svg
      className={`character ${className}`}
      viewBox="0 0 140 140"
      role="img"
      aria-label={avatars[index]}
      fill={cream}
      stroke={ink}
      strokeWidth="4.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {[3, 9].includes(index) &&
        [1, -1].map((s) => (
          <g key={s} transform={`translate(70 0) scale(${s} 1)`}>
            <path
              d="M29 55Q62 32 48 11M48 35Q33 34 32 19M51 29Q64 33 64 17"
              stroke={ink}
              fill="none"
              strokeWidth="14"
            />
            <path
              d="M29 55Q62 32 48 11M48 35Q33 34 32 19M51 29Q64 33 64 17"
              stroke="#f4b268"
              fill="none"
              strokeWidth="6"
            />
            <ellipse cx="51" cy="60" rx="16" ry="9" fill={face} transform="rotate(-35 51 60)" />
          </g>
        ))}
      {[6, 8, 10].includes(index) && (
        <path d="M23 68L15 17Q15 10 53 37L87 36Q128 10 125 21L118 73Z" fill={face} />
      )}
      {[6, 8].includes(index) && (
        <path d="M30 53L25 33L44 44M110 53L115 33L96 44" stroke="none" fill="#ff9b9a" />
      )}
      {index === 5 && (
        <>
          <circle cx="25" cy="53" r="16" fill={face} />
          <circle cx="115" cy="53" r="16" fill={face} />
        </>
      )}
      {index === 11 &&
        [1, -1].map((s) => (
          <g key={s} transform={`translate(70 0) scale(${s} 1) rotate(13 25 37)`}>
            <ellipse cx="24" cy="41" rx="15" ry="37" />
            <ellipse cx="24" cy="43" rx="7" ry="25" fill="#fa9a9d" stroke="none" />
          </g>
        ))}
      {index === 4 && <path d="M33 67L4 56Q3 94 33 94M107 67L136 56Q137 94 107 94" fill={face} />}
      <path d="M19 80Q20 30 70 30Q120 30 121 80T70 126Q18 126 19 80" fill={face} />
      {index === 0 && <path d="M70 74Q40 38 30 82Q26 116 70 119T110 82Q100 38 70 74" stroke="none" />}
      {index === 1 && (
        <path d="M24 69Q6 90 19 104Q20 121 41 120Q59 141 76 129Q100 138 108 118Q136 106 115 71Q110 80 100 87L69 92Q34 91 24 69" />
      )}
      {index === 4 && (
        <path d="M25 75L20 48L41 41 100 43 116 75 95 58Q90 84 59 59Q48 77 38 61Z" fill="#a94c1b" />
      )}
      {index === 8 && (
        <path d="M21 86Q53 72 70 97Q87 72 119 86Q115 121 70 123Q25 122 21 86" stroke="none" />
      )}
      {index === 10 && (
        <>
          <circle cx="48" cy="77" r="23" />
          <circle cx="92" cy="77" r="23" />
        </>
      )}
      {animal && index !== 8 && (
        <ellipse
          cx="70"
          cy="102"
          rx={index === 9 ? 37 : 23}
          ry={index === 9 ? 21 : 16}
          stroke="none"
          fill={index === 9 ? '#ffc892' : cream}
        />
      )}
      <Eyes blink={index === 2 || index === 7} y={index === 1 ? 71 : 78} />
      {animal && (
        <>
          <path d="M70 98v6m-11-2q5 8 11 2 6 6 11-2" fill="none" strokeWidth="3" />
          <ellipse
            cx="70"
            cy="95"
            rx={index === 3 ? 15 : 8}
            ry={index === 3 ? 12 : 6}
            fill={index === 3 ? red : ink}
            strokeWidth="3"
          />
          <ellipse cx="67" cy="92" rx="3" ry="2" stroke="none" />
        </>
      )}
      {(index === 0 || index === 10) && (
        <path d="M58 90Q70 81 82 90L70 101Z" fill="#ffad3b" strokeWidth="3" />
      )}
      {index === 1 && (
        <>
          <path d="M70 90Q57 77 35 98Q57 111 70 96Q83 111 105 98Q84 77 70 90" />
          <ellipse cx="70" cy="84" rx="12" ry="8" stroke="none" fill="#ef946c" />
        </>
      )}
      {index === 2 && (
        <>
          <path d="M33 66q6-22 19-12t26-3 26 10" fill="none" stroke={cream} strokeWidth="7" />
          <path d="M54 94Q70 117 86 94" stroke={cream} fill="none" strokeWidth="6" />
        </>
      )}
      {index === 4 && <path d="M59 92q10 18 22 0Z" fill={red} strokeWidth="3" />}
      {index === 7 && (
        <>
          <path d="M72 81Q63 86 69 93L101 87Z" fill="#ff8d2c" strokeWidth="3" />
          {[0, 1, 2, 3, 4].map((n) => (
            <circle
              key={n}
              cx={48 + n * 11}
              cy={101 - (n - 2) ** 2 * 1.7}
              r="2.9"
              stroke="none"
              fill={ink}
            />
          ))}
        </>
      )}
      {index === 1 && <SantaHat />}
      {index === 0 && (
        <>
          <g className="holiday-hat">
            <SantaHat />
          </g>
          <g className="party-hat" transform="rotate(-11 70 48)">
            <path d="M39 44L68 5L99 44Q70 51 39 44Z" fill="var(--red)" />
            <path d="M51 28L79 20L86 30L43 40Z" fill="var(--gold)" stroke="none" />
            <circle cx="68" cy="8" r="7" fill="var(--gold)" />
          </g>
        </>
      )}
      {index === 4 && (
        <>
          <path d="M22 46L64 4 119 46Z" fill={mint} />
          <path d="M18 53l5-17 88-1 10 18-19-6-15 7-17-7-15 7-14-7Z" fill={red} />
          <circle cx="64" cy="9" r="7" fill={gold} />
        </>
      )}
      {[5, 7].includes(index) && <Knit color={index === 5 ? mint : red} />}
      {index === 6 && (
        <path d="M29 93L8 90M30 100L10 105M111 93L132 90M110 100L130 105" strokeWidth="3" />
      )}
      {index === 9 && <path d="M48 41Q70 8 91 42" fill={red} />}
      {[0, 3, 5, 6, 7, 8, 9, 10, 11].includes(index) && (
        <g>
          <path d="M36 111Q70 127 104 111L106 125Q70 141 34 125Z" fill={index % 2 ? mint : red} />
          <path d="M54 121l-2 7m12-5-2 7m28-10 2 6" stroke={cream} strokeWidth="4" />
        </g>
      )}
      {[2, 11].includes(index) && (
        <g
          transform={index === 2 ? 'translate(93 26) rotate(20)' : 'translate(36 47) rotate(-25)'}
          fill={red}
        >
          <path d="M0 0Q-35-26-20 9Q-28 24 0 7Q31 22 20-5Q29-24 0 0Z" />
          <circle cx="0" cy="1" r="7" fill={gold} />
        </g>
      )}
    </svg>
  )
}
export function Bell({ color = gold }: { color?: string }) {
  return (
    <g>
      <rect x="60" y="5" width="20" height="41" rx="9" fill="#b35434" />
      <path d="M65 14h10" stroke="#ffb273" />
      <circle cx="70" cy="111" r="15" fill="#f18e29" />
      <path d="M24 100Q36 80 36 64Q38 33 70 33Q102 33 104 64Q104 80 116 100Z" fill={color} />
      <path d="M47 68Q48 51 60 48" stroke="#fff6bd" strokeWidth="8" fill="none" />
      <path
        d="M78 42Q108 65 84 99L111 99Q103 89 100 63Q97 46 78 42"
        stroke="none"
        fill="#d36c27"
        opacity=".45"
      />
      <rect x="18" y="94" width="104" height="19" rx="9" fill={color} />
      <path d="M30 101h25" stroke="#fff6bd" strokeWidth="5" />
    </g>
  )
}
function RibbonGift({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="39" height="37" rx="4" fill={color} />
      <path d="M20 3v31M3 13h33" stroke={gold} strokeWidth="6" />
      <path d="M19 1q-24-7-12-15 8-3 12 15 4-18 12-15 12 8-12 15" fill={gold} />
    </g>
  )
}
export function GameArt({ game, className = '' }: { game: GameId; className?: string }) {
  const { state } = useRoom()
  let art: ReactNode
  switch (game) {
    case 'feud':
      art = (
        <g transform="rotate(-5 70 70)">
          <rect x="7" y="18" width="125" height="86" rx="19" fill="#b95c1e" />
          <rect x="7" y="12" width="125" height="84" rx="19" fill={gold} />
          <rect x="17" y="22" width="105" height="64" rx="12" fill="#203758" strokeWidth="3" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g
              key={i}
              transform={'translate(' + (23 + 49 * (i % 2)) + ' ' + (28 + 18 * Math.floor(i / 2)) + ')'}
            >
              <rect width="44" height="14" rx="4" fill="#4b91cd" strokeWidth="2.3" />
              <path d="M7 7H24" stroke={cream} strokeWidth="3" />
              <circle cx="36" cy="7" r="3.4" fill={gold} stroke="none" />
            </g>
          ))}
          {[24, 40, 56, 72, 88, 104, 120].map((x) => (
            <circle key={x} cx={x} cy="17" r="2.7" stroke="none" fill={cream} />
          ))}
          <path d="M29 107Q28 96 70 96T112 107V119Q112 132 70 132T29 119Z" fill="#b95c1e" />
          <ellipse cx="70" cy="107" rx="42" ry="12" fill={gold} />
          <path d="M39 104C39 65 100 65 101 104Q70 118 39 104" fill={red} />
          <path d="M49 94Q54 84 68 84" stroke="#ffdac0" fill="none" strokeWidth="6" />
          <Star x={114} y={33} size={15} />
          <Star x={16} y={102} size={10} color={cream} />
        </g>
      )
      break
    case 'wheel':
      art = (
        <g transform="rotate(11 70 70)">
          <path d="M35 130L62 58H80L111 130Z" fill="#cf6337" />
          <circle cx="70" cy="68" r="61" fill="#c56a30" />
          <circle cx="70" cy="63" r="59" fill={gold} />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={'rotate(' + i * 30 + ' 70 63)'}>
              <path
                d="M70 63L56.8 13.74A51 51 0 0 1 83.2 13.74Z"
                strokeWidth="2.8"
                fill={[red, cream, mint, '#80bfed'][i % 4]}
              />
              <circle cx="70" cy="8" r="2.8" fill={cream} stroke="none" />
              <path d="M70 23v10" stroke="#fff" strokeWidth="4" opacity=".8" />
            </g>
          ))}
          <circle cx="70" cy="63" r="19" fill="#7e3340" />
          <Star x={70} y={63} size={15} />
          <path d="M60 2Q70-2 80 2L70 24Z" fill={red} />
          <path d="M39 132H101" strokeWidth="10" />
          <path d="M39 130H101" stroke={gold} strokeWidth="5" />
          <Star x={15} y={105} size={10} color={cream} />
          <Star x={121} y={18} size={9} />
        </g>
      )
      break
    case 'taboo':
      art = (
        <>
          <g transform="rotate(15 82 55)">
            <rect x="56" y="10" width="72" height="97" rx="10" fill="#cd7e4d" />
            <rect x="50" y="5" width="72" height="97" rx="10" fill={cream} />
            <path d="M60 23H112" strokeWidth="11" stroke={red} />
            {[39, 51, 63, 75, 87].map((y) => (
              <path key={y} d={'M63 ' + y + 'h42'} stroke="#bc7c69" strokeWidth="5" />
            ))}
            <path d="M85 47L107 69M107 47 85 69" stroke={ink} strokeWidth="12" />
            <path d="M85 47L107 69M107 47 85 69" stroke={red} strokeWidth="7" />
          </g>
          <path d="M14 104L14 75C14 27 84 27 84 75V104Z" fill="#db2638" />
          <path d="M21 82V74C21 39 74 39 77 74L77 84Q47 94 21 82" fill="#ff6254" stroke="none" />
          <path d="M30 72Q30 55 48 55" stroke="#fff5ce" strokeWidth="7" fill="none" />
          <path d="M5 106Q5 96 49 96T93 106V119Q93 130 49 130T5 119Z" fill="#355172" />
          <ellipse cx="49" cy="106" rx="44" ry="10" fill="#80aabf" />
          <path d="M47 77v-9M47 86v1" stroke={cream} strokeWidth="7" />
          <path d="M5 52L-1 46M18 36L12 24M36 29L37 14" stroke={gold} strokeWidth="7" />
          <Star x={114} y={109} size={13} />
        </>
      )
      break
    case 'trivia':
      art = (
        <g transform="rotate(6 70 70)">
          <path
            d="M18 48Q5 42 9 63Q20 96 58 90M122 48Q135 42 131 63Q120 96 82 90"
            fill="none"
            strokeWidth="14"
          />
          <path
            d="M18 48Q5 42 9 63Q20 96 58 90M122 48Q135 42 131 63Q120 96 82 90"
            fill="none"
            stroke={gold}
            strokeWidth="7"
          />
          <path d="M61 86L56 115H84L79 86" fill="#e78f28" />
          <rect x="34" y="112" width="72" height="19" rx="7" fill="#933d3a" />
          <path d="M44 112H96M60 122H80" stroke={gold} strokeWidth="6" />
          <circle cx="70" cy="56" r="45" fill="#64bdec" />
          <path
            d="M44 20L57 26L48 40L39 42L44 56L56 55L66 64L57 77L55 91L43 82L38 65L26 58Q24 34 44 20ZM76 13L76 28L91 37L80 45L91 66L112 57Q115 23 76 13Z"
            fill={mint}
            stroke="#176a67"
            strokeWidth="3"
          />
          <path d="M39 39Q48 22 69 21" fill="none" stroke={cream} strokeWidth="6" opacity=".9" />
          <path d="M19 63Q70 86 121 63Q112 101 70 104T19 63" fill={gold} />
          <Star x={70} y={81} size={17} color={cream} />
          <Star x={107} y={25} size={17} />
          <Star x={20} y={19} size={9} color={cream} />
        </g>
      )
      break
    case 'pioneers':
      art = (
        <g>
          <ellipse cx="70" cy="112" rx="63" ry="21" fill="#4fb0dc" />
          <path d="M24 111q9-6 18 0t18 0 18 0 18 0 18 0" fill="none" stroke={cream} strokeWidth="3" />
          <path d="M70 12L98 28V60L70 76 42 60V28Z" fill="#3c9a5f" />
          <path d="M42 60L70 76V108L42 124 14 108V76Z" fill="#f2b41f" />
          <path d="M98 60L126 76V108L98 124 70 108V76Z" fill="#cf6a42" />
          <path d="M57 50l8-17 8 17ZM72 47l7-15 8 15Z" fill="#17593b" strokeWidth="3" />
          <path d="M31 84v25M42 80v29M53 84v25" stroke="#a26b00" strokeWidth="5" />
          <path d="M84 82h27M84 92h27M92 82v10M104 92v10M84 102h27" stroke="#8a3a1c" strokeWidth="4" />
          <path d="M70 76L98 60" stroke={ink} strokeWidth="13" />
          <path d="M70 76L98 60" stroke={red} strokeWidth="6.5" />
          <path d="M52 86V66L70 51 88 66V86Z" fill={red} />
          <path d="M65 86V74H75V86" fill={cream} strokeWidth="3" />
          <Star x={116} y={25} size={14} />
          <Star x={19} y={45} size={10} color={cream} />
        </g>
      )
      break
    case 'kart':
      art = (
        <g transform="rotate(-8 70 70)">
          <path d="M16 51h24M8 72h20M15 90h25" stroke={cream} strokeWidth="8" />
          <path d="M33 76V12" stroke={ink} strokeWidth="6" />
          <path fill={cream} d="M33 13h51v34H33Z" />
          <path stroke="none" fill={ink} d="M33 13h17v17H33ZM67 13h17v17H67ZM50 30h17v17H50Z" />
          <path d="M46 70Q43 39 72 38Q101 36 100 73" fill="#1e5b66" />
          <path d="M51 77Q51 46 73 59Q90 45 95 76" fill={cream} stroke="none" />
          {state.settings.theme === 'christmas' ? (
            <>
              <path d="M42 49Q56 9 85 21L111 44 80 48" fill={red} />
              <circle cx="108" cy="45" r="8" fill={cream} />
              <rect x="43" y="40" width="57" height="12" rx="6" fill={cream} />
            </>
          ) : (
            <>
              <path d="M42 50Q44 20 72 20Q98 20 101 50Z" fill="var(--red)" />
              <path d="M66 22H78L81 45H63Z" fill="var(--gold)" stroke="none" />
              <rect x="58" y="43" width="53" height="9" rx="4" fill="var(--gold)" />
            </>
          )}
          <path d="M69 65v3M87 63v3" strokeWidth="6" />
          <path d="M71 72h14l-6 7Z" fill={gold} strokeWidth="2" />
          <path d="M26 64Q43 63 48 80H86Q97 63 120 77L128 97 113 111H40Q20 108 26 64" fill={red} />
          <path d="M31 69L47 84H90L100 78" fill="none" stroke={gold} strokeWidth="6" />
          {[48, 105].map((x) => (
            <g key={x}>
              <circle cx={x} cy="109" r="17" fill="#41345b" />
              <circle cx={x} cy="109" r="8" fill={gold} strokeWidth="3" />
            </g>
          ))}
          <Star x={76} y={99} size={11} />
          <circle cx="119" cy="87" r="7" fill={cream} />
        </g>
      )
      break
    case 'sketch':
      art = (
        <>
          <g transform="rotate(-11 60 70)">
            <rect x="18" y="17" width="89" height="112" rx="10" fill="#4fc7af" />
            <rect x="15" y="12" width="88" height="109" rx="10" fill={cream} />
            <path d="M31 14v104" stroke="#e9ac8e" strokeWidth="2" />
            {[29, 47, 65, 83, 101].map((y) => (
              <g key={y}>
                <circle cx="22" cy={y} r="3.5" fill={ink} />
                <path d={`M9 ${y}h13`} stroke="#76553b" strokeWidth="6" />
              </g>
            ))}
            {state.settings.theme === 'christmas' ? (
              <>
                <path d="M65 40L45 68H54L38 92H90L76 68H85Z" fill={mint} stroke="#166a59" />
                <path d="M63 94v10" strokeWidth="9" stroke="#ad6641" />
                <Star x={65} y={38} size={13} />
                <path d="M53 71l21 8M67 59l8 3" stroke={cream} strokeWidth="3" />
              </>
            ) : (
              <Star x={64} y={67} size={28} color="var(--gold)" />
            )}
            <circle cx="81" cy="25" r="4" fill={red} stroke="none" />
          </g>
          <g transform="rotate(23 106 69)">
            <path d="M96 76Q98 1 107 4Q117 3 117 76Z" fill={red} />
            <path d="M104 58l2-34" stroke="#ffb194" strokeWidth="3" />
            <path d="M95 70h23l-1 24H96Z" fill="#9ecad9" />
            <path d="M97 81h19" stroke="#538cab" strokeWidth="3" />
            <path d="M96 94Q81 108 88 131Q95 124 109 122Q131 116 117 94Z" fill="#c17445" />
            <path d="M89 106Q97 115 118 109Q125 119 105 125L87 134Z" fill="#408aea" />
          </g>
          <Star x={121} y={53} size={10} />
        </>
      )
      break
    case 'stocking':
      if (state.settings.theme !== 'christmas') {
        art = <image width="140" height="140" href={`/props/${propKey('💰')}.svg`} />
        break
      }
      art = (
        <g transform="rotate(9 70 70)">
          <path d="M107 38Q125 2 132 17Q138 30 111 47" fill="none" stroke={red} strokeWidth="9" />
          <path
            d="M48 46L49 75Q43 82 25 85Q-2 92 11 116Q24 142 75 128L108 113Q131 100 111 46Z"
            fill={red}
          />
          <path
            d="M19 88Q45 98 37 131Q9 129 9 107Q8 94 19 88ZM117 81Q89 81 94 120Q128 107 117 81Z"
            fill="#39b995"
          />
          <path
            d="M41 119Q83 118 109 99"
            stroke="#ac2335"
            strokeWidth="5"
            fill="none"
            strokeDasharray="4 8"
          />
          <Star x={73} y={88} size={17} />
          <g transform="translate(42 -8) scale(.54)">
            <path d="M14 101L39 55 100 55 126 101 103 124 38 124Z" fill="#594578" />
            <path d="M27 66Q71 48 113 66Q116 105 89 109L70 99 51 109Q24 105 27 66Z" fill="#23334d" />
            <path d="M38 75l23 8q-26 15-23-8M102 75L79 83q26 15 23-8" fill="#fff4cc" stroke="none" />
            <path d="M30 54L45 17Q49 8 68 16Q95 8 98 22L111 54Z" fill="#8065b2" />
            <path d="M17 55h104" stroke={ink} strokeWidth="15" />
          </g>
          {[
            [36, 28, 14],
            [105, 26, 12],
            [18, 58, 10],
          ].map(([x, y, r]) => (
            <g key={x}>
              <circle cx={x} cy={y} r={r} fill={gold} />
              <path d={`M${x - 3} ${y - 4}l6 8`} stroke="#dc7b18" />
            </g>
          ))}
          <path
            d="M42 46Q49 40 56 45Q66 41 75 46Q87 40 96 45Q119 36 120 53Q125 70 105 65Q96 71 85 65Q74 73 66 66Q58 70 48 65Q29 66 37 49Z"
            fill={cream}
          />
        </g>
      )
      break
    case 'choir':
      art = (
        <>
          <g transform="translate(-18 6) scale(.76) rotate(-24 70 65)">
            <Bell color="#ff9776" />
          </g>
          <g transform="translate(29 14) scale(.83) rotate(23 70 65)">
            <Bell />
          </g>
          <path d="M109 39l17-16M116 51l14-3M65 17l5-10" stroke={ink} />
        </>
      )
      break
    case 'sleigh':
      if (state.settings.theme !== 'christmas') {
        art = (
          <g transform="rotate(-6 70 70)">
            <rect x="29" y="21" width="82" height="73" rx="20" fill={red} />
            <path d="M32 104v21h13v-21m50 0v21h13v-21" fill={gold} />
            <rect x="16" y="76" width="108" height="33" rx="11" fill={red} />
            <path d="M11 89V64Q11 48 28 53L37 89ZM129 89V64Q129 48 112 53L103 89Z" fill={gold} />
            <path
              d="M58 45Q63 30 78 36T75 54L70 58M70 69v1"
              stroke={cream}
              strokeWidth="8"
              fill="none"
            />
          </g>
        )
        break
      }
      art = (
        <g transform="rotate(-9 70 70)">
          <path d="M35 90v23m56-23v23m-76 0h94q20-2 16-21" stroke={ink} strokeWidth="13" fill="none" />
          <path d="M35 90v23m56-23v23m-76 0h94q20-2 16-21" stroke={gold} strokeWidth="6" fill="none" />
          <RibbonGift x={23} y={39} color={mint} />
          <RibbonGift x={62} y={47} color="#e77996" />
          <path
            d="M8 55Q32 51 45 75H86Q111 74 108 51Q108 33 120 43Q136 58 121 83Q110 103 65 99H39Q16 98 15 68Z"
            fill={red}
          />
          <path d="M14 58Q31 54 45 77H91Q114 75 110 49" fill="none" stroke={gold} strokeWidth="7" />
          <circle cx="64" cy="30" r="22" fill={cream} />
          <path d="M57 24Q59 16 67 19T65 32V34M65 41v1" strokeWidth="6" fill="none" />
        </g>
      )
      break
    case 'grinch':
      art = (
        <g transform="rotate(-12 70 70)">
          <path d="M14 101L39 55 100 55 126 101 103 124 38 124Z" fill="#594578" />
          <path d="M27 66Q71 48 113 66Q116 105 89 109L70 99 51 109Q24 105 27 66Z" fill="#23334d" />
          <path d="M38 75l23 8q-26 15-23-8M102 75L79 83q26 15 23-8" fill="#fff4cc" stroke="none" />
          <path d="M30 54L45 17Q49 8 68 16Q95 8 98 22L111 54Z" fill="#675483" />
          <path d="M37 34Q64 41 104 34L108 52 31 52Z" fill={red} />
          <rect x="9" y="48" width="121" height="16" rx="8" fill="#9b80c6" />
          <path d="M93 93l33 33" strokeWidth="16" />
          <circle
            cx="90"
            cy="87"
            r="21"
            fill="#8aedf6"
            fillOpacity=".48"
            stroke={gold}
            strokeWidth="7"
          />
          <path d="M79 84q0-6 8-7" stroke="#fff" />
        </g>
      )
      break
  }
  return (
    <svg
      viewBox="0 0 140 140"
      aria-hidden="true"
      className={`game-art ${className}`}
      stroke={ink}
      strokeWidth="4.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {art}
    </svg>
  )
}

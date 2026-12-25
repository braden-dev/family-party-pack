import { tints, stickers, type PartArt, type Part, type Snowman } from '../../../shared/games/snow'
import { Star } from '../../art/Characters'
import { useRoom } from '../../room'

const ink = '#3a2526',
  snow = '#fffefa',
  blue = '#b6e5ee',
  red = '#e03d4d',
  gold = '#ffbf44'
type Costume = { i: number; c: string }
function Head({ i, c }: Costume) {
  return (
    <>
      {i === 1 && <path d="M46 57L32 26L55 31L58 8L80 26L98 6L106 28L128 23L122 64Z" fill={gold} />}
      <circle cx="80" cy="70" r="43" fill={blue} />
      <ellipse cx="77" cy="65" rx="39" ry="40" fill={snow} stroke="none" />
      <ellipse cx="53" cy="82" rx="9" ry="5" fill="#ff9793" stroke="none" />
      <ellipse cx="107" cy="82" rx="9" ry="5" fill="#ff9793" stroke="none" />
      {i === 4 ? (
        <path d="M54 68q8 12 16 0m20 0q8 12 16 0" fill="none" />
      ) : (
        [62, 98].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="68" rx="4.5" ry="6.5" fill={ink} />
            <circle cx={x + 1} cy="65" r="1.8" fill="white" stroke="none" />
          </g>
        ))
      )}
      {i === 5 ? <path d="M56 55Q82 68 106 52L109 79Q90 84 81 72Q64 89 52 75Z" fill="#402a54" /> : null}
      {i === 0 ? (
        <path
          d="M80 89Q53 76 43 94Q56 97 64 101Q79 101 80 95Q86 107 117 92Q101 79 80 89Z"
          fill="#442826"
        />
      ) : i === 1 ? (
        <path d="M66 88Q82 115 96 86Z" fill={red} />
      ) : i === 4 ? (
        <ellipse cx="78" cy="93" rx="6" ry="5" fill={ink} />
      ) : (
        <path d="M66 90Q79 103 93 89" fill="none" />
      )}
      <path d="M74 75Q69 80 78 85L104 78Z" fill="#fc8c2c" strokeWidth="2.5" />
      {i === 0 && (
        <g transform="rotate(-10 80 40)">
          <path d="M53 48L47 9H109L108 49Z" fill="#3d4157" />
          <path d="M51 29H108V44H53Z" fill={c} />
          <rect x="32" y="39" width="96" height="12" rx="6" fill="#3d4157" />
          <Star x={99} y={37} size={9} />
        </g>
      )}
      {i === 1 && (
        <>
          <path d="M31 69Q19 21 77 19Q133 18 128 63L114 71Q102 47 79 49Q52 47 42 76Z" fill={c} />
          {[55, 104].map((x) => (
            <g key={x}>
              <circle cx={x} cy="35" r="11" fill="white" />
              <circle cx={x + 1} cy="37" r="4" fill={ink} />
            </g>
          ))}
          <path d="M52 52l7 10 6-13 9 8 6-9 8 9 9-7 6 12 5-10" fill={snow} strokeWidth="2" />
        </>
      )}
      {i === 2 && (
        <>
          <path d="M105 98Q132 104 132 78V21" stroke={ink} strokeWidth="12" fill="none" />
          <path d="M105 98Q132 104 132 78V21" stroke={c} strokeWidth="6" fill="none" />
          <rect x="126" y="13" width="12" height="15" rx="3" fill={gold} />
          <rect x="33" y="45" width="95" height="36" rx="17" fill={c} />
          <rect x="40" y="51" width="81" height="24" rx="11" fill="#234956" />
          <path d="M58 54L49 69M71 54L62 69M101 54L94 67" stroke="#b3fff4" strokeWidth="5" />
          <circle cx="25" cy="26" r="7" fill={blue} />
          <circle cx="34" cy="10" r="4" fill={snow} />
        </>
      )}
      {i === 3 && (
        <g transform="rotate(5 80 45)">
          <path d="M43 18L63 30L79 8L99 30L118 15L113 51H49Z" fill={gold} />
          <rect x="44" y="42" width="72" height="11" rx="5" fill="#f19d35" />
          {[46, 79, 116].map((x, k) => (
            <circle key={x} cx={x} cy={k === 1 ? 8 : 16} r="6" fill={c} />
          ))}
          <path d="M79 22L87 32L79 42 70 32Z" fill={c} />
        </g>
      )}
      {i === 4 && (
        <>
          <path d="M38 54Q41 3 91 14Q125 20 135 49L104 39 109 59Z" fill={c} />
          <rect x="34" y="44" width="84" height="14" rx="7" fill="#ffe4de" />
          <circle cx="133" cy="48" r="10" fill={snow} />
          <Star x={75} y={30} size={10} />
        </>
      )}
      {i === 5 && (
        <>
          <path
            d="M39 66Q21 46 43 26L59 32L64 6 78 17L106 3 104 25 129 24 108 50 76 44 52 62Z"
            fill={c}
          />
          <path d="M60 38L80 33 68 29 95 19" fill="none" stroke={gold} strokeWidth="5" />
          <Star x={95} y={66} size={11} color={gold} />
          <path d="M44 77Q25 93 47 95" stroke={gold} fill="none" strokeWidth="5" />
        </>
      )}
      {i === 6 && (
        <>
          <path d="M80 16V5" strokeWidth="6" />
          <circle cx="80" cy="6" r="5" fill={red} />
          <ellipse cx="80" cy="62" rx="54" ry="51" stroke={ink} fill="#78d3fc40" strokeWidth="14" />
          <ellipse cx="80" cy="62" rx="54" ry="51" stroke={c} fill="none" strokeWidth="7" />
          <path d="M45 51Q54 26 79 26" stroke={snow} fill="none" strokeWidth="6" />
          <rect x="16" y="49" width="16" height="29" rx="6" fill={gold} />
          <rect x="128" y="49" width="16" height="29" rx="6" fill={gold} />
        </>
      )}
      {i === 7 && (
        <>
          <path d="M35 49Q43 12 81 13Q116 17 121 49Z" fill={c} />
          <circle cx="82" cy="14" r="11" fill={gold} />
          <path d="M49 32l9 9 11-12 10 10 9-10 10 11 11-8" stroke={snow} fill="none" />
          <rect x="31" y="42" width="97" height="17" rx="6" fill={c} />
          <path d="M41 48v6m13-6v6m13-6v6m13-6v6m13-6v6m13-6v6" stroke={snow} />
        </>
      )}
    </>
  )
}
function Body({ i, c }: Costume) {
  return (
    <>
      <path
        d="M42 54L11 26M23 37L9 43M23 37L26 16M118 54L149 26M137 37L151 43M137 37L134 16"
        fill="none"
        strokeWidth="7"
      />
      <ellipse cx="80" cy="51" rx="53" ry="48" fill={blue} />
      <ellipse cx="78" cy="48" rx="49" ry="44" fill={snow} stroke="none" />
      {[0, 2, 5].includes(i) &&
        [36, 53, 70].map((y) => <circle key={y} cx="80" cy={y} r="4" fill={ink} />)}
      {i === 0 && (
        <>
          <path d="M93 21L111 16L133 85L114 92Z" fill={c} />
          <path d="M38 19Q77 33 122 19L120 6Q76-4 40 7Z" fill={c} />
          <path
            d="M53 7l-1 13m13-12-1 13m13-11v12m33 34 11-6m-8 16 12-6"
            stroke={gold}
            strokeWidth="5"
          />
        </>
      )}
      {i === 1 && (
        <>
          <path
            d="M38 14L29 42L21 28L8 45L32 54Q34 108 98 93L138 95 126 79Q147 64 126 20L109 8Z"
            fill={c}
          />
          <ellipse cx="81" cy="55" rx="30" ry="39" fill="#fff3bf" />
          <path d="M57 40H104M53 55H109M57 72H104" stroke="#e3bd67" />
          <path d="M124 28l15-10-4 18 14 4-14 7 11 14-14-1" fill={gold} />
        </>
      )}
      {i === 2 && (
        <>
          <path d="M33 62Q69 75 128 57Q159 58 151 78Q108 106 32 92Q0 80 14 60Z" fill={c} />
          <path d="M28 76Q12 58 28 28Q8 21 19 8Q53-1 48 26Q32 39 43 73" fill="#ff8b9d" />
          <path d="M16 14Q5 19 8 36L22 26Z" fill={gold} />
          <circle cx="30" cy="17" r="3" fill={ink} />
          <path d="M85 77q31-26 53-12Q118 94 90 86Z" fill="#f78aa8" />
        </>
      )}
      {i === 3 && (
        <>
          <path d="M60 9Q8 22 31 74Q49 101 80 86Q110 105 129 71Q147 27 99 9Z" fill="#263248" />
          <path d="M51 11L73 63 107 11Z" fill={snow} />
          <path d="M55 7L73 15 99 6V28L78 21 56 27Z" fill={c} />
          <path d="M41 27l12 14-6 4 23 24M114 25l-9 13 5 5-26 26" fill="none" stroke="#6b7391" />
          <circle cx="78" cy="69" r="4" fill={gold} />
        </>
      )}
      {i === 4 && (
        <>
          <path
            d="M65 7L46 12 20 43 39 51 34 80Q84 108 126 79L121 51 140 43 114 12 97 7 78 25Z"
            fill={c}
          />
          <path d="M80 26V90M23 37l18 8m94-8-17 8" stroke={snow} />
          {[48, 72].map((x, k) => (
            <Star key={x} x={x + 12} y={41 + k * 25} size={10} />
          ))}
          <Star x={105} y={36} size={9} />
          <path d="M101 60h15v12q-6 8-15 0Z" fill={snow} />
        </>
      )}
      {i === 5 && (
        <>
          <path d="M43 12L102 82" stroke={c} strokeWidth="9" />
          <g transform="rotate(-28 80 54)">
            <path
              d="M32 32Q4 57 22 78Q38 95 56 78Q64 68 77 78Q103 70 83 46L88 30Q70 26 60 39Q47 22 32 32Z"
              fill={c}
            />
            <circle cx="58" cy="56" r="14" fill="#442241" />
            <path d="M63 50H135L145 46 151 65 138 61H63Z" fill="#ad6441" />
            <path d="M33 57H140" stroke={gold} strokeWidth="3" />
            <Star x={36} y={60} size={10} />
          </g>
        </>
      )}
      {i === 6 && (
        <>
          <rect x="20" y="21" width="118" height="59" rx="16" fill={c} />
          <rect x="34" y="8" width="91" height="81" rx="29" fill={snow} />
          <path d="M44 26H111M38 72H121" stroke={c} strokeWidth="8" />
          <rect x="52" y="35" width="55" height="28" rx="7" fill="#475e7a" />
          <circle cx="64" cy="49" r="6" fill="#92f3d3" />
          <path d="M80 44H96M80 53H92" stroke={gold} />
          <path d="M21 71L31 95 36 80M139 71L130 95 125 80" fill="#ff9746" />
        </>
      )}
      {i === 7 && (
        <>
          <path
            d="M40 13L14 50 31 61 41 50 34 83Q82 102 125 83L119 50 134 59 150 49 119 13 101 9Q79 26 59 9Z"
            fill={c}
          />
          <path
            d="M40 64L52 73 65 63 78 73 91 63 103 73 122 64M51 23L63 32 76 23 89 32 106 23"
            stroke={snow}
            fill="none"
          />
          <path d="M80 29L60 57H100Z" fill="#11755f" />
          <Star x={80} y={34} size={9} />
          <path d="M40 80Q80 92 119 80" stroke={gold} fill="none" strokeWidth="5" />
        </>
      )}
    </>
  )
}
function Feet({ i, c }: Costume) {
  return (
    <>
      <ellipse cx="80" cy="30" rx="58" ry="28" fill={blue} />
      {[0, 1].map((k) => (
        <g key={k} transform={k ? 'translate(160 0) scale(-1 1)' : ''}>
          {i === 0 && (
            <>
              <path d="M31 19H68V56Q39 68 15 54Q-1 39 20 30Q13 51 33 39Z" fill={c} />
              <path d="M25 13H73V28L63 24 51 33 40 23 30 29Z" fill="#15966f" />
              <circle cx="16" cy="29" r="7" fill={gold} />
            </>
          )}
          {i === 1 && (
            <>
              <path d="M10 53Q9 27 42 32L45 15 70 20 76 59Q38 66 10 58Z" fill={c} />
              <path d="M11 52L6 67 23 59 26 69 38 60 45 68 54 58" fill="#fff1c2" />
              <circle cx="24" cy="35" r="7" fill="white" />
              <circle cx="22" cy="34" r="2" fill={ink} />
              <path d="M30 29L28 19 44 30" fill={gold} />
            </>
          )}
          {i === 2 && (
            <>
              <path d="M12 44Q9 11 43 13Q68 16 68 44Q65 73 13 60Z" fill={ivory} />
              <path d="M10 48Q33 63 68 43L73 55Q40 78 9 60Z" fill={c} />
              <path d="M12 49L33 34 65 48" stroke={c} strokeWidth="8" fill="none" />
              <Star x={33} y={35} size={9} />
            </>
          )}
          {i === 3 && (
            <>
              <path
                d="M8 55Q10 69 68 63M31 51V61M58 45V61"
                stroke="#5e839c"
                strokeWidth="6"
                fill="none"
              />
              <path d="M34 5H68L71 46Q70 55 17 50Q4 29 31 25Z" fill={ivory} />
              <rect x="32" y="9" width="37" height="12" rx="4" fill={c} />
              <path d="M32 23l13 4m-18 4 13 4" stroke={red} />
            </>
          )}
          {i === 4 && (
            <>
              <rect x="12" y="31" width="59" height="32" rx="15" fill={c} />
              <ellipse cx="20" cy="22" rx="7" ry="17" fill="#ffc2d3" transform="rotate(-20 20 22)" />
              <ellipse cx="39" cy="20" rx="7" ry="17" fill="#ffc2d3" />
              <circle cx="30" cy="42" r="19" fill="#ffe0ec" />
              <path d="M22 37v4m16-4v4m-11 6 3 2 3-2" fill="none" />
            </>
          )}
          {i === 5 && (
            <>
              <path d="M14 33Q21 27 33 26L39 7H70V58H11Z" fill={c} />
              <path d="M11 46H71V63H11Z" fill="#5f4379" />
              <Star x={49} y={25} size={12} />
              <path d="M22 54H61" stroke={gold} />
            </>
          )}
          {i === 6 && (
            <>
              <path d="M28 43L17 64 34 58 39 75 56 46" fill="#ff874c" />
              <path d="M14 38L36 13H67V48H12Z" fill={ivory} />
              <rect x="32" y="7" width="37" height="20" rx="6" fill={c} />
              <path d="M19 39H66" stroke="#596b84" strokeWidth="6" />
            </>
          )}
          {i === 7 && (
            <>
              <path d="M38 9H69V47Q60 67 22 62Q2 60 9 44Q12 35 37 37Z" fill={c} />
              <path d="M41 17H66M41 29H65M36 42V59M20 41V59" stroke={ivory} strokeWidth="7" />
              <path d="M10 41Q22 46 14 59" stroke={gold} strokeWidth="6" fill="none" />
            </>
          )}
        </g>
      ))}
    </>
  )
}
const ivory = '#fff3c7'
const sizes = { head: 116, middle: 104, feet: 76 }
export function Piece({ part, art }: { part: Part; art: PartArt }) {
  const { images } = useRoom()
  const h = sizes[part],
    i = art.sticker,
    c = tints[art.tint]
  const Component = part === 'head' ? Head : part === 'middle' ? Body : Feet
  return (
    <svg
      viewBox={`0 0 160 ${h}`}
      className={`piece ${part}`}
      aria-label={art.art ? 'Hand drawn ' + part : stickers[part][i]}
      fill={snow}
      stroke={ink}
      strokeWidth={3.3}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {art.art ? (
        <>
          <ellipse cx="80" cy={h * 0.53} rx={part === 'head' ? 49 : 62} ry={h * 0.45} fill={snow} />
          <image x={(160 - h) / 2} y="0" width={h} height={h} href={images.get(art.art)} />
        </>
      ) : (
        <Component i={i} c={c} />
      )}
    </svg>
  )
}
export function SnowFigure({ man, dancing = false }: { man: Snowman; dancing?: boolean }) {
  return (
    <div className={`snow-figure ${dancing ? 'dancing' : ''}`}>
      <Piece part="head" art={man.head} />
      <Piece part="middle" art={man.middle} />
      <Piece part="feet" art={man.feet} />
    </div>
  )
}

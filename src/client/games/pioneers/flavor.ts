import { createElement as svg, type ReactNode } from 'react'
import type { ThemeId } from '../../../shared/themes'

const path = (d: string, fill: string, stroke = 'none', strokeWidth = 2) =>
  svg('path', { d, fill, stroke, strokeWidth, strokeLinejoin: 'round', strokeLinecap: 'round' })
const dot = (cx: number, cy: number, r: number, fill: string) => svg('circle', { cx, cy, r, fill })
const group = (...nodes: ReactNode[]) => svg('g', {}, ...nodes)
const ink = '#211b30',
  cream = '#fffaf0',
  gold = '#ffcb54'
const eyes = group(dot(-7, -13, 3, cream), dot(7, -13, 3, cream))
const mask = path('M-16-20Q0-16 16-20L15-9Q9-3 0-10Q-9-3-15-9Z', '#100f18')
function pawn(face: string, extra: ReactNode) {
  return group(
    path('M-22 26Q-20-4 0-4T22 26Z', ink, cream, 4),
    dot(0, -14, 19, cream),
    dot(0, -14, 16, face),
    extra,
  )
}
// Repeat a pair of illustrations in clear water, away from ports and pieces.
function water(a: ReactNode, b: ReactNode) {
  return svg(
    'g',
    { opacity: 0.32 },
    ...[
      [435, -235],
      [-401, 337],
      [446, 248],
      [-394, -293],
    ].map(([x, y], i) =>
      svg(
        'g',
        { transform: 'translate(' + x + ' ' + y + ') rotate(' + (i % 2 ? -9 : 8) + ')' },
        i < 2 ? a : b,
      ),
    ),
  )
}
const leaf = (c: string) => path('M0 34V20L-27-6L-10-3L0-30L10-3L27-6L0 20', c, c, 5)
const wave = path('M-40 14q10-7 20 0t20 0t20 0t20 0', 'none', cream, 5)
export const flavor: Record<ThemeId, { robber: string; skin: ReactNode; motifs: ReactNode }> = {
  general: {
    robber: 'Robber',
    skin: pawn('#af724d', group(mask, eyes)),
    motifs: water(
      group(path('M-32 1H32L22 11H-20ZM-3-34V-4H-28ZM3-25L20-4H3Z', cream), wave),
      group(wave, path('M-38 0Q0-20 38 0', 'none', gold, 6)),
    ),
  },
  christmas: {
    robber: 'Grinch',
    skin: pawn(
      '#63ac45',
      group(
        mask,
        eyes,
        path('M-17-20Q-7-47 23-29L15-26L13-20Z', '#ec3045', cream, 3),
        dot(22, -28, 5, cream),
      ),
    ),
    motifs: water(
      path('M-40 1L-25-14 12-18 39 0 24 15-24 14Z', cream, '#c9eeff', 6),
      group(
        path('M-44-14Q0 18 44-14', 'none', cream, 4),
        dot(-24, 4, 7, gold),
        dot(0, 10, 7, '#fd4957'),
        dot(24, 4, 7, gold),
      ),
    ),
  },
  newyears: {
    robber: 'Party Crasher',
    skin: pawn(
      ink,
      group(
        eyes,
        path('M-19-21H-12L-15-39H15L12-21H19V-18H-19Z', ink, cream, 3),
        path('M-12-24H12', 'none', gold, 4),
      ),
    ),
    motifs: water(
      group(dot(0, 0, 29, gold), dot(0, 0, 24, ink), path('M-9-14L0 0V-19', 'none', gold, 5)),
      path('M-30-20l8 10m7 22l-5 12M6-4l11-9m12 30l9-5', 'none', gold, 8),
    ),
  },
  halloween: {
    robber: 'Ghoul',
    skin: group(
      path('M-21 25V-10C-21-43 21-43 21-10V25L11 17L0 26L-11 17Z', cream, ink, 4),
      dot(-7, -11, 4, ink),
      dot(7, -11, 4, ink),
      dot(0, 3, 4, ink),
    ),
    motifs: water(
      path(
        'M-40-15Q-18-22-8-5L-6-17L0-10L8-17L9-5Q18-22 40-15Q27-10 33 5Q10-2 0 19Q-10-2-33 5Q-27-10-40-15',
        ink,
      ),
      group(wave, path('M-26 0H27', 'none', cream, 6)),
    ),
  },
  thanksgiving: {
    robber: 'Raccoon',
    skin: pawn(
      '#a49a98',
      group(
        path('M-16-18L-20-33L-6-26M16-18L20-33L6-26', ink, cream),
        mask,
        eyes,
        dot(0, -4, 5, cream),
        dot(0, -4, 3, ink),
      ),
    ),
    motifs: water(leaf(gold), leaf('#ff8652')),
  },
  spring: {
    robber: 'Fox',
    skin: pawn(
      '#ef7018',
      group(
        path('M-16-14L-20-35L-4-26M16-14L20-35L4-26', '#ff761c', cream),
        path('M-16-10Q0-5 16-10L0 5Z', cream),
        dot(0, -2, 4, ink),
        dot(-7, -14, 3, ink),
        dot(7, -14, 3, ink),
      ),
    ),
    motifs: water(
      path('M0 0L27-14A30 25 0 1 0 27 14Z', '#188741'),
      group(
        ...[-1, 1].flatMap((x) => [-1, 1].map((y) => dot(x * 12, y * 12, 14, '#ffdada'))),
        dot(0, 0, 9, gold),
      ),
    ),
  },
  summer: {
    robber: 'Pirate',
    skin: pawn(
      '#ce8053',
      group(
        path('M-16-19Q0-39 16-19Z', '#cb2331'),
        eyes,
        path('M-16-21L17-9', 'none', ink, 4),
        dot(7, -12, 7, ink),
      ),
    ),
    motifs: water(
      group(
        path('M0-25a25 25 0 1 0 .01 0', 'none', cream, 13),
        path('M0-31v12M0 31V19M-31 0h12M31 0H19', 'none', '#ff4747', 12),
      ),
      path('M-38-8Q-12-11 0 9Q12-11 38-8', 'none', cream, 6),
    ),
  },
}

import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { highway, needsElf, noteName, pitchColor, type ChoirView } from '../../../shared/games/choir'
import { Character } from '../../art/Characters'
import { synth } from '../../audio/synth'
import { useBurst, useRoom } from '../../room'
import { playerById, Prop } from '../../ui'
import { Handbell } from './Instruments'

const ghost = 'ghost'
export function Highway({ game: g }: { game: ChoirView }) {
  const { state, now } = useRoom()
  const current = useRef({ state, g })
  current.current = { state, g }
  const notes = useMemo(() => highway(g), [g.song, g.instrument, g.lanes])
  const lanes = [...g.lanes]
  if (notes.some((n) => !n.owner)) lanes.push({ id: ghost, pitches: [] })
  const board = useRef<HTMLDivElement>(null)
  const elements = useRef(new Map<number, HTMLDivElement>()).current
  const sprites = useRef(new Map<string, HTMLDivElement>()).current
  const marked = useRef(new Set<number>()).current
  const start = state.phaseStartedAt
  const flash = (id: string, grade: string) => {
    const el = sprites.get(id)
    if (!el) return
    el.querySelector('.handbell')?.animate(
      [
        { transform: 'rotate(0)' },
        { transform: 'rotate(26deg) scale(1.1)' },
        { transform: 'rotate(-23deg)' },
        { transform: 'rotate(0)' },
      ],
      { duration: 380 },
    )
    const score = el.querySelector('.ring-grade')!
    score.textContent = grade
    score.animate(
      [
        { transform: 'translateY(40%) scale(.72)', opacity: 0 },
        { opacity: 1, offset: 0.1 },
        { opacity: 1, offset: 0.64 },
        { transform: 'translateY(-22%) scale(1.05)', opacity: 0 },
      ],
      { duration: 650 },
    )
  }
  useBurst((e) => {
    if (e.type !== 'ring') return
    const { id, pitch, index, grade } = e.ring
    if (index !== undefined) marked.add(index)
    synth.ring(pitch, g.instrument, grade === 'Clang!' ? 0.45 : 1)
    flash(id, grade)
    if (!pitch) {
      const el = board.current?.querySelector('.jingle-flash')
      el?.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: 550 })
    }
  })
  // The transport uses server time rather than accumulating frame deltas.
  // Recovery never replays old notes after a hidden tab or hibernation.
  const processed = useRef(new Set<number>()).current
  useEffect(() => {
    let raf = 0
    function render() {
      const time = now() - start
      const { state, g } = current.current
      const hits = new Set([...g.hits, ...marked])
      const online = new Set(state.players.filter((p) => p.connected).map((p) => p.id))
      for (const note of notes) {
        const until = note.at - time
        const el = elements.get(note.index)
        if (!el || until > 2750) continue
        if (!hits.has(note.index) && until > -190) {
          el.style.visibility = 'visible'
          el.style.top = `${78 - (78 * until) / 2500}%`
        } else if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'
        const absent = !note.owner || !online.has(note.owner)
        if (until > (absent ? 0 : -100) || processed.has(note.index)) continue
        processed.add(note.index)
        if (until < -285 || !needsElf(notes, note, online, hits)) continue
        synth.ring(note.pitch, g.instrument, 0.6)
        flash(note.owner ?? ghost, 'Elf!')
      }
      raf = requestAnimationFrame(render)
    }
    raf = requestAnimationFrame(render)
    return () => cancelAnimationFrame(raf)
  }, [notes, start, elements, marked, processed, now, sprites])
  return (
    <div className="music-board" ref={board}>
      <div className="choir-lanes" style={{ '--lanes': lanes.length } as CSSProperties}>
        {lanes.map((lane, i) => {
          const p = playerById(state, lane.id)
          const color = [
            '#ffd167',
            '#69e7c4',
            '#fe9dac',
            '#a3ceff',
            '#ccadff',
            '#f4a363',
            '#bfec88',
            '#f5edcb',
          ][i % 8]
          return (
            <div
              className={`music-lane ${!p?.connected ? 'elf-lane' : ''}`}
              key={lane.id}
              ref={(el) => {
                if (el) sprites.set(lane.id, el)
                else sprites.delete(lane.id)
              }}
              style={{ '--lane': p ? color : '#bce1ce' } as CSSProperties}
            >
              <div className="lane-heading">
                {p ? <Character index={p.avatar} /> : <Prop symbol="👻" />}
                <div>
                  <b>{p?.name ?? 'Ghost Elf'}</b>
                  <span>
                    {p?.connected
                      ? lane.pitches.map(noteName).join(' · ')
                      : p
                        ? 'Elf helping'
                        : 'Helping out'}
                  </span>
                </div>
              </div>
              <div className="lane-track">
                {notes
                  .filter((n) => (n.owner ?? ghost) === lane.id)
                  .map((n) => (
                    <div
                      key={n.index}
                      ref={(el) => {
                        if (el) elements.set(n.index, el)
                        else elements.delete(n.index)
                      }}
                      className="music-note"
                      style={{ '--pitch': pitchColor(n.pitch) } as CSSProperties}
                    >
                      <span>♪</span> {noteName(n.pitch)}
                    </div>
                  ))}
                <div className="strike-line" />
                <div className="strike-bell">
                  <Handbell color={p ? color : '#a9dacc'} />
                </div>
                <div className="ring-grade" />
              </div>
            </div>
          )
        })}
      </div>
      <span className="jingle-flash">✦ Jingle! ✦</span>
    </div>
  )
}

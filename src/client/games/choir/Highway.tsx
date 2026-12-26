import { useEffect, useRef, type CSSProperties } from 'react'
import {
  bellColors,
  bellShapes,
  missAfter,
  noteName,
  performanceAt,
  type ChoirView,
  type Lane,
  type Note,
} from '../../../shared/games/choir'
import { Character } from '../../art/Characters'
import { synth } from '../../audio/synth'
import { useBurst, useRoom } from '../../room'
import { playerById } from '../../ui'

export function nextPitch(lane: Lane, bell: number, notes: Note[], hits: number[], time: number) {
  return (
    notes.find(
      (n) =>
        n.owner === lane.id && n.bell === bell && n.at + missAfter >= time && !hits.includes(n.index),
    )?.pitch ?? lane.pitches[bell]
  )
}

export function Highway({ game: g, notes, time }: { game: ChoirView; notes: Note[]; time: number }) {
  const { state, now, tv, me } = useRoom()
  const lanes = tv ? g.lanes : g.lanes.filter((l) => l.id === me?.id)
  const elements = useRef(new Map<number, HTMLDivElement>()).current
  const grades = useRef(new Map<string, HTMLDivElement>()).current
  const processed = useRef(new Set<number>()).current
  const board = useRef<HTMLDivElement>(null)
  const hits = useRef(new Set(g.hits))
  hits.current = new Set(g.hits)
  const start = state.phaseStartedAt
  // Give a soloist enough vertical separation for consecutive sixteenths.
  const travel =
    g.lanes.length > 5 ? 4100 : g.lanes.length > 2 ? 3200 : g.lanes.length === 2 ? 2150 : 1560
  function flash(id: string, grade: string) {
    const burst = grades.get(id)
    if (!burst) return
    const failed = grade === 'MISS!' || grade === 'CLANK!'
    burst.textContent = failed ? grade : '✦ ' + grade + ' ✦'
    burst.classList.toggle('sour', failed)
    burst.dataset.grade = grade
    burst.getAnimations().forEach((a) => a.cancel())
    burst.animate(
      [
        { transform: 'translateY(20%) scale(.6)', opacity: 0 },
        { transform: 'scale(1.14)', opacity: 1, offset: 0.12 },
        { transform: 'scale(1)', opacity: 1, offset: 0.68 },
        { transform: 'translateY(-60%)', opacity: 0 },
      ],
      { duration: 760 },
    )
  }
  // Audio is exclusively an acknowledgement of an accepted human input.
  useBurst((event) => {
    if (event.type !== 'ring') return
    const { grade, id, pitch, index } = event.ring
    if (index !== undefined) hits.current.add(index)
    if (tv) {
      if (grade === 'CLANK!') synth.clank(g.instrument)
      else synth.ring(pitch, g.instrument)
      if (grade === 'JINGLE!')
        board.current
          ?.querySelector('.jingle-flash')
          ?.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: 490 })
    }
    flash(id, grade)
  })
  useEffect(() => {
    let frame = 0
    function render() {
      const elapsed = now() - start
      for (const note of notes) {
        const el = elements.get(note.index)
        if (!el || processed.has(note.index)) continue
        const until = note.at - elapsed
        if (until > travel + 300) continue
        if (hits.current.has(note.index) || until < -missAfter) {
          processed.add(note.index)
          el.style.visibility = 'hidden'
          // Join the stage in progress on reload, without replaying old misses.
          if (
            !hits.current.has(note.index) &&
            until > -missAfter - 165 &&
            g.away[note.owner] === undefined &&
            !g.excused.includes(note.index) &&
            (g.clanks[note.owner]?.jamUntil ?? 0) <= elapsed
          )
            flash(note.owner, 'MISS!')
        } else {
          el.style.visibility = 'visible'
          el.style.top = 78 - (78 * until) / travel + '%'
        }
      }
      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frame)
  }, [now, start, notes, elements, processed, travel, grades, g.away, g.excused, g.clanks])
  const columns = lanes.length <= 5 ? lanes.length : Math.ceil(lanes.length / 2)
  return (
    <div ref={board} className={`music-board ${lanes.length > 5 ? 'two-rows' : ''}`}>
      <div className="choir-lanes" style={{ '--lanes': Math.max(1, columns) } as CSSProperties}>
        {lanes.map((lane) => {
          const player = playerById(state, lane.id)!
          const mine = notes.filter((n) => n.owner === lane.id)
          const result = performanceAt(g, mine, time, lane.id)
          return (
            <div key={lane.id} className="music-lane" data-player={lane.id}>
              {tv && (
                <div className="lane-heading">
                  <Character index={player.avatar} />
                  <b>{player.name}</b>
                  <span className={result.possible && result.percent < 55 ? 'struggling' : ''}>
                    {player.connected ? (result.possible ? result.percent + '%' : '—') : 'Away'}
                  </span>
                </div>
              )}
              <div className="lane-track">
                {bellColors.map((color, bell) => (
                  <div
                    key={color}
                    className="bell-track"
                    style={{ '--bell': color } as CSSProperties}
                    data-bell={bell}
                  >
                    {mine
                      .filter((n) => n.bell === bell)
                      .map((n) => (
                        <div
                          key={n.index}
                          data-at={n.at}
                          data-index={n.index}
                          ref={(el) => {
                            if (el) elements.set(n.index, el)
                            else elements.delete(n.index)
                          }}
                          className="music-note"
                        >
                          <span>{bellShapes[bell]}</span>
                          <b>{noteName(n.pitch)}</b>
                        </div>
                      ))}
                    <div className="bell-target">{bellShapes[bell]}</div>
                    {tv && (
                      <span className="pitch-name">
                        {noteName(nextPitch(lane, bell, mine, g.hits, time))}
                      </span>
                    )}
                  </div>
                ))}
                <div className="strike-line" />
                <div
                  className="ring-grade"
                  aria-live="polite"
                  ref={(el) => {
                    if (el) grades.set(lane.id, el)
                    else grades.delete(lane.id)
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
      {tv && <span className="jingle-flash">✦ Jingle! ✦</span>}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { VolumeX, Volume2, Volume1, Music2, Video } from 'lucide-react'
import { cups, tracks } from '../shared/games/kart'
import { cameras } from './games/kart/Session'
import { bgm, soundtrack } from './audio/bgm'
import { games } from '../shared/catalog'
import { Character, GameArt } from './art/Characters'
import { synth } from './audio/synth'
import { useClock, useRoom } from './room'
import { Confetti, Crew, HostControls, Invite, LiveCheers, PlayerTag, Prop, Shelf, Timer } from './ui'
import { FinalArt, GameScreen } from './games'

function Sound() {
  const { state, now } = useRoom()
  const [volume, setVolume] = useState(synth.volume)
  const [muted, setMuted] = useState(synth.muted)
  const [music, setMusic] = useState(bgm.enabled)
  const [ready, setReady] = useState(synth.ready)
  const path = soundtrack(state)
  useEffect(() => {
    bgm.enabled = music
    if (ready || !music || path === null) bgm.play(path, path === null)
  }, [path, music, ready])
  const prev = useRef(state)
  const time = useClock(200)
  const seconds = state.phaseEndsAt ? Math.ceil((state.phaseEndsAt - time) / 1000) : 0
  useEffect(() => {
    const play = () => {
      void synth.unlock().then(() => setReady(synth.ready))
      bgm.play(path, path === null)
    }
    const click = (e: MouseEvent) => {
      if ((e.target as Element)?.closest('button')) synth.effect('pop')
    }
    window.addEventListener('pointerdown', play)
    window.addEventListener('keydown', play)
    window.addEventListener('click', click)
    return () => {
      window.removeEventListener('pointerdown', play)
      window.removeEventListener('keydown', play)
      window.removeEventListener('click', click)
    }
  }, [path])
  useEffect(() => {
    if (state.players.length > prev.current.players.length) synth.effect('join')
    if (state.turn !== prev.current.turn) {
      if (state.phase === 'racing') synth.raceLight(true)
      else if (state.phase === 'awards' || state.phase === 'crown') synth.effect('winner')
      else if (['intro', 'wave', 'parade'].includes(state.phase)) synth.effect('start')
      else if (
        ['truth', 'verdict'].includes(state.phase) &&
        !(state.game?.id === 'grinch' && state.game.guess)
      )
        synth.effect('reveal')
    }
    prev.current = state
  }, [state])
  const guessed = state.game?.id === 'grinch' && !!state.game.guess
  useEffect(() => {
    const roll = state.phase === 'unmask'
    if (!roll && !(guessed && state.phase === 'verdict')) return
    const duration = roll ? 2000 : 1900
    let id: number
    const beat = () => {
      const t = (now() - state.phaseStartedAt) / duration
      if (t >= 1) {
        if (t < 1.15) synth.effect('reveal')
        return
      }
      if (roll) synth.snare(0.32 + 0.65 * t)
      id = window.setTimeout(beat, Math.min((1 - t) * duration, roll ? 145 - 95 * t : duration))
    }
    beat()
    return () => window.clearTimeout(id)
  }, [state.phase, state.phaseStartedAt, guessed, now])
  useEffect(() => {
    if (seconds > 0 && seconds <= 3 && state.phase !== 'song' && state.phase !== 'unmask') {
      if (state.phase === 'countdown') synth.raceLight(false)
      else synth.effect('tick')
    }
  }, [seconds, state.phase])
  useEffect(() => {
    if (ready !== synth.ready) setReady(synth.ready)
  }, [ready, time])
  return (
    <div className="sound">
      {!ready && !muted && (
        <button className="sound-unlock" onClick={() => void synth.unlock()}>
          <Volume2 /> Click anywhere or tap Unmute for TV sound
        </button>
      )}
      <button
        className="sound-toggle lobby-music"
        aria-label={state.phase === 'lobby' ? 'Lobby music' : 'Background music'}
        aria-pressed={music}
        title={music ? 'Turn off music' : 'Turn on music'}
        onClick={() => setMusic(!music)}
      >
        <Music2 size={21} />
      </button>
      <button
        className="sound-toggle"
        aria-label={muted ? 'Unmute' : 'Mute'}
        onClick={() => {
          synth.mute(!muted)
          setMuted(!muted)
          if (muted) void synth.unlock()
        }}
      >
        {muted || !volume ? <VolumeX /> : volume > 0.4 ? <Volume2 /> : <Volume1 />}
      </button>
      <input
        aria-label="TV volume"
        type="range"
        min="0"
        max="1"
        step=".02"
        value={muted ? 0 : volume}
        onChange={(e) => {
          const value = Number(e.target.value)
          setMuted(false)
          synth.mute(false)
          synth.setVolume(value)
          setVolume(value)
        }}
      />
    </div>
  )
}
function Lobby() {
  const { state } = useRoom()
  return (
    <main className="tv-lobby rise">
      <aside className="left-ticket">
        <section className="ticket join-ticket">
          <Invite />
        </section>
        <Crew players={state.players} />
      </aside>
      <Shelf />
    </main>
  )
}
export function Intro() {
  const { state } = useRoom()
  const game = games[state.selected]
  return (
    <main className="intro rise">
      <GameArt game={state.selected} />
      <p className="kicker">How to play</p>
      <h1>{game.title}</h1>
      <div className="steps">
        {game.steps.map((step, i) => (
          <div className="step-card" key={step}>
            <b>{i + 1}</b>
            <Prop symbol={game.icons[i]} />
            <h3>{step}</h3>
          </div>
        ))}
      </div>
    </main>
  )
}
function Awards() {
  const { state } = useRoom()
  const players = state.players
    .filter((p) => !p.isSpectator)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
  return (
    <main className={`awards rise finale-${state.selected}`}>
      <Confetti />
      <p className="kicker">{games[state.selected].title}</p>
      <h1>{state.selected === 'doodle' ? 'Our family tree' : 'A round of applause!'}</h1>
      {state.game?.id === 'grinch' && <h3 className="gold">Secret word · {state.game.secret}</h3>}
      <div className="podium-row">
        <FinalArt />
        <div className="podium">
          {players.map((p, i) => (
            <div key={p.id} className={`podium-step place-${i}`}>
              <Character index={p.avatar} />
              <div>
                <b>{p.name}</b>
                <span>{p.score} pts</span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="award-ribbons">
        {state.awards.map((a) => (
          <div key={a.title}>
            <span>{a.title}</span>
            <PlayerTag id={a.id} />
            <small>{a.value}</small>
          </div>
        ))}
      </div>
      <HostControls />
    </main>
  )
}
export function TVView() {
  const { state } = useRoom()
  const lobby = state.phase === 'lobby'
  const [camera, setCamera] = useState(0)
  const kart = state.game?.id === 'kart' ? state.game : undefined
  const racing = kart && (state.phase === 'racing' || state.phase === 'countdown')
  return (
    <div
      className={`tv-screen ${lobby ? 'in-lobby' : 'in-game'} stage-${state.selected} ${racing ? 'broadcast' : ''}`}
    >
      <header className="tv-header">
        <div className="tv-brand">
          {lobby ? (
            <>
              <img src="/stocking.svg" alt="" />
              North Pole <b>Party Pack</b>
            </>
          ) : racing ? (
            <>
              <GameArt game="kart" />
              <span>
                {tracks[kart.track].name}
                <small>
                  {kart.mode === 'cup'
                    ? cups[kart.cup] + ' · Race ' + state.round + ' / 4'
                    : 'Single race'}{' '}
                  · {kart.laps} laps
                </small>
              </span>
            </>
          ) : (
            <>
              <GameArt game={state.selected} />
              <span>
                {games[state.selected].title}
                {state.round > 0 && state.phase !== 'awards' && (
                  <small>
                    {state.selected === 'doodle' ? 'Wave' : kart ? 'Race' : 'Round'} {state.round} /{' '}
                    {state.rounds}
                  </small>
                )}
              </span>
            </>
          )}
        </div>
        {!lobby && state.phase !== 'awards' && !racing && <Timer />}
        <div className="tv-controls">
          {racing && (
            <button
              className="soft-btn k-camera"
              onClick={() => setCamera((camera + 1) % cameras.length)}
            >
              <Video size={19} /> {cameras[camera]}
            </button>
          )}
          {!lobby && state.phase !== 'awards' && <HostControls />}
          <Sound />
          {!lobby && <Invite small />}
        </div>
      </header>
      {lobby ? (
        <Lobby />
      ) : state.phase === 'intro' ? (
        <Intro />
      ) : state.phase === 'awards' && !kart ? (
        <Awards />
      ) : (
        <GameScreen camera={camera} />
      )}
      <LiveCheers />
    </div>
  )
}

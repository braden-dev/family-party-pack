import { useEffect, useLayoutEffect, useState } from 'react'
import {
  Crown,
  Gamepad2,
  ChevronDown,
  Pencil,
  Check,
  Tv,
  Volume2,
  VolumeX,
  SkipForward,
} from 'lucide-react'
import { games } from '../shared/catalog'
import { Awards } from './TVView'
import { synth } from './audio/synth'
import { useStageSounds } from './audio/useStageSounds'
import { Character, GameArt } from './art/Characters'
import { useBurst, useRoom } from './room'
import {
  advanceLabel,
  CheerBar,
  Crew,
  Dialog,
  HostControls,
  Invite,
  LiveCheers,
  Shelf,
  Timer,
} from './ui'
import { PlayerFields } from './HomeView'
import { Intro } from './Intro'
import { GameScreen } from './games'

function HostRemote() {
  const { state, canOpenTV } = useRoom()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (state.phase === 'intro') setOpen(false)
  }, [state.phase])
  return (
    <>
      <button className="remote-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Crown size={18} fill="currentColor" />
        Host Remote
        <ChevronDown size={17} />
      </button>
      {open && (
        <Dialog title="Host Remote" onClose={() => setOpen(false)}>
          {canOpenTV ? (
            <>
              <p>Open this link on a shared screen. You’ll keep control on your phone.</p>
              <a href={'/tv/' + state.code} target="_blank" rel="noopener" className="soft-btn open-tv">
                <Tv /> Open TV View
              </a>
            </>
          ) : (
            <p>To reconnect the TV, use the browser that created this room.</p>
          )}
          <HostControls
            remote
            onAction={() => {
              if (state.phase !== 'clue' || !state.spoken) setOpen(false)
            }}
          />
        </Dialog>
      )}
    </>
  )
}
function EditPlayer({ close }: { close: () => void }) {
  const { me, send } = useRoom()
  const [name, setName] = useState(me!.name)
  const [avatar, setAvatar] = useState(me!.avatar)
  return (
    <Dialog title="Edit my player" onClose={close}>
      <form
        className="edit-player"
        onSubmit={(event) => {
          event.preventDefault()
          send({ type: 'profile', avatar, name })
          close()
        }}
      >
        <PlayerFields avatar={avatar} name={name} setAvatar={setAvatar} setName={setName} />
        <button className="gold-btn full">
          <Check /> Save changes
        </button>
      </form>
    </Dialog>
  )
}
function GreenRoom() {
  const { state, me, send } = useRoom()
  const game = games[state.selected]
  const [editing, edit] = useState(false)
  return (
    <main className="green-room rise">
      <div className="ticket phone-invite">
        <Invite />
      </div>
      <Crew players={state.players} />
      {state.host === me!.id ? (
        <Shelf remote />
      ) : (
        <article className={`selected-game row-${state.selected}`}>
          <GameArt game={state.selected} />
          <span>HOST’S PICK</span>
          <h2>{game.title}</h2>
          <p>{game.hook}</p>
        </article>
      )}
      <button className="my-seat" aria-label="Edit my player" onClick={() => edit(true)}>
        <Character index={me!.avatar} />
        <div>
          <p className="kicker">{me!.isSpectator ? 'Cheer squad' : 'You’re in!'}</p>
          <h1>{me!.name}</h1>
          <b className="gold">★ {me!.stars} party stars</b>
        </div>
        <Pencil size={20} />
      </button>
      {editing && <EditPlayer close={() => edit(false)} />}
      <button
        className="soft-btn switch-mode"
        onClick={() => send({ type: 'spectate', watch: !me!.isSpectator })}
      >
        {me!.isSpectator ? (
          <>
            <Gamepad2 size={20} /> Switch to play
          </>
        ) : (
          <>Join the cheer squad</>
        )}
      </button>
    </main>
  )
}
function PhoneSound() {
  const { state } = useRoom()
  const [muted, setMuted] = useState(synth.muted)
  const silent = state.tvConnected || state.pausedAt !== undefined
  useLayoutEffect(() => {
    synth.routeToTV(silent)
    return () => synth.routeToTV(false)
  }, [silent])
  useStageSounds()
  useBurst((event) => {
    if (event.type !== 'ring' || state.game?.id !== 'choir') return
    if (event.ring.grade === 'CLANK!') synth.clank(state.game.instrument)
    else synth.ring(event.ring.pitch, state.game.instrument)
  })
  useEffect(() => {
    const unlock = () => void synth.unlock()
    const click = (e: MouseEvent) => {
      if ((e.target as Element)?.closest('button')) synth.effect('pop')
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    window.addEventListener('click', click)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      window.removeEventListener('click', click)
    }
  }, [])
  if (silent) return null
  return (
    <button
      className="phone-sound"
      aria-label={muted ? 'Unmute' : 'Mute'}
      onClick={() => {
        synth.mute(!muted)
        setMuted(!muted)
      }}
    >
      {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
    </button>
  )
}
export function PhoneView() {
  const { state, me, send } = useRoom()
  if (!me) return null
  const host = state.host === me.id
  const paused = state.pausedAt !== undefined
  const shelf = state.phase === 'lobby'
  const kart = state.game?.id === 'kart'
  const race = kart && ['countdown', 'racing'].includes(state.phase)
  const sketch = state.game?.id === 'sketch' ? state.game : undefined
  const sketchWaiting =
    sketch &&
    (!sketch.roster.includes(me.id) ||
      sketch.artist === me.id ||
      (state.phase === 'draw' && !!sketch.mine) ||
      (state.phase === 'bluff' && !!sketch.myBluff))
  const passive =
    state.phase !== 'intro' &&
    (me.isSpectator ||
      sketchWaiting ||
      shelf ||
      ['awards', 'rating', 'truth', 'verdict', 'unmask'].includes(state.phase))
  return (
    <>
      {paused && (
        <Dialog title="TV reconnecting…">
          <p role="status">Game paused. We’ll pick up right here when the TV is back.</p>
          {host && (
            <button className="gold-btn" onClick={() => send({ type: 'phoneOnly' })}>
              Continue on Phones
            </button>
          )}
        </Dialog>
      )}
      <div
        inert={paused}
        className={`phone phase-${state.phase} phone-${state.selected} ${race ? 'driving' : ''}`}
      >
        <header className="phone-top">
          {shelf ? (
            <span className="phone-code">
              ROOM <b>{state.code}</b>
            </span>
          ) : (
            <span className="my-score">
              <Character index={me.avatar} />
              {me.score}
            </span>
          )}
          <PhoneSound />
          {host && !paused && <HostRemote />}
          {state.phaseEndsAt !== null ? (
            <Timer compact />
          ) : (
            shelf && <span className="online-dot" aria-label="Connected" />
          )}
        </header>
        {!shelf && state.phase !== 'intro' && state.phase !== 'awards' && !kart && (
          <div className="phone-pace">
            <span>
              {games[state.selected].title} · {state.round}/{state.rounds}
            </span>
            {state.phaseEndsAt === null && <Timer compact />}
            {host && (
              <button className="soft-btn" onClick={() => send({ type: 'next' })}>
                <SkipForward size={16} />
                {advanceLabel(state)}
              </button>
            )}
          </div>
        )}
        {shelf ? (
          <GreenRoom />
        ) : state.phase === 'awards' && !kart ? (
          <Awards />
        ) : state.phase === 'intro' ? (
          <Intro />
        ) : race && paused ? null : (
          <GameScreen />
        )}
        {state.phase === 'awards' && host && <HostControls />}
        {!race && <LiveCheers />}
        {passive && !race && (
          <footer className="phone-reactions">
            {shelf && <p>Send a cheer</p>}
            <CheerBar large={me.isSpectator && !shelf} />
          </footer>
        )}
      </div>
    </>
  )
}

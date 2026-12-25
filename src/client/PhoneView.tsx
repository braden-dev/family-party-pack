import { useEffect, useState } from 'react'
import { Crown, Gamepad2, ChevronDown, Pencil, Check } from 'lucide-react'
import { games } from '../shared/catalog'
import { Character, GameArt } from './art/Characters'
import { useRoom } from './room'
import { CheerBar, Confetti, Dialog, HostControls, PlayerTag, Prop, Timer, Wait } from './ui'
import { PlayerFields } from './HomeView'
import { GameScreen } from './games'

function HostRemote() {
  const { state } = useRoom()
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
      <button className="my-seat" aria-label="Edit my player" onClick={() => edit(true)}>
        <Character index={me!.avatar} />
        <div>
          <p className="kicker">{me!.isSpectator ? 'Cheer squad' : 'You’re in!'}</p>
          <h1>{me!.name}</h1>
        </div>
        <Pencil size={20} />
      </button>
      {editing && <EditPlayer close={() => edit(false)} />}
      <article className={`selected-game row-${state.selected}`}>
        <GameArt game={state.selected} />
        <span>ON THE SHELF</span>
        <h2>{game.title}</h2>
        <p>{game.hook}</p>
      </article>
      <p>
        {state.host === me!.id
          ? 'Use Host Remote to pick a game and start.'
          : 'Watch the TV for the start!'}
      </p>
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
function PhoneEnd() {
  const { state, me } = useRoom()
  const badge =
    state.awards.find((a) => a.id === me?.id)?.title ??
    (me?.isSpectator
      ? 'Cheer Captain'
      : {
          doodle: 'North Pole Artist',
          snow: 'Snow Sculptor',
          choir: 'Jingle Star',
          sleigh: 'Sleigh Scout',
          grinch: 'Polar Detective',
          kart: 'Sleigh Pilot',
        }[state.selected])
  return (
    <main className="phone-finale rise">
      <Confetti />
      <Prop symbol="🏆" />
      <p className="kicker">{badge}</p>
      <h1>
        {me?.isSpectator ? 'Great cheering!' : `${me?.score} ${me?.score === 1 ? 'point' : 'points'}!`}
      </h1>
      <h3>{games[state.selected].title}</h3>
      {state.game?.id === 'grinch' && <h3 className="gold">Secret word · {state.game.secret}</h3>}
      <div className="mini-winners">
        {state.players
          .filter((p) => !p.isSpectator)
          .sort((a, b) => b.score - a.score)
          .slice(0, 3)
          .map((p) => (
            <PlayerTag key={p.id} id={p.id} points />
          ))}
      </div>
      <p>Stay here for the next game.</p>
    </main>
  )
}
export function PhoneView() {
  const { state, me } = useRoom()
  if (!me) return null
  const shelf = state.phase === 'lobby'
  const kart = state.game?.id === 'kart'
  const race = kart && ['countdown', 'racing'].includes(state.phase)
  const passive =
    me.isSpectator ||
    shelf ||
    [
      'awards',
      'intro',
      'parade',
      'voting',
      'crown',
      'rating',
      'truth',
      'verdict',
      'unmask',
      'interlude',
    ].includes(state.phase)
  return (
    <div className={`phone phase-${state.phase} phone-${state.selected} ${race ? 'driving' : ''}`}>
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
        {state.host === me.id && <HostRemote />}
        {!shelf ? <Timer compact /> : <span className="online-dot" aria-label="Connected" />}
      </header>
      {shelf ? (
        <GreenRoom />
      ) : state.phase === 'awards' && !kart ? (
        <PhoneEnd />
      ) : me.isSpectator && state.phase !== 'verdict' && state.phase !== 'steal' && !kart ? (
        <Wait title="Cheer squad" symbol="🎉">
          Send a little love to the big screen!
        </Wait>
      ) : state.phase === 'intro' ? (
        <main className="phone-intro rise">
          <GameArt game={state.selected} />
          <h1>{games[state.selected].title}</h1>
          <p>Get ready! Watch the TV.</p>
        </main>
      ) : (
        <GameScreen />
      )}
      {passive && !race && (
        <footer className="phone-reactions">
          {shelf && <p>Send a cheer to the TV</p>}
          <CheerBar large={me.isSpectator && !shelf} />
        </footer>
      )}
    </div>
  )
}

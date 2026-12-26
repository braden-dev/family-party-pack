import { useEffect, useState } from 'react'
import { Crown, Gamepad2, ChevronDown, Pencil, Check } from 'lucide-react'
import { games } from '../shared/catalog'
import { banned } from '../shared/games/choir'
import { ribbon } from '../shared/quips'
import { Character, GameArt } from './art/Characters'
import { useRoom } from './room'
import { CheerBar, Confetti, Dialog, HostControls, PlayerTag, Prop, Timer, Wait } from './ui'
import { PlayerFields } from './HomeView'
import { Intro } from './Intro'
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
          <b className="gold">★ {me!.stars} party stars</b>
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
  const award = state.awards.find((a) => a.id === me?.id)
  const ban = state.game?.id === 'choir' && banned(state.game)
  const badge = award
    ? ribbon(award.title)[0]
    : me?.isSpectator
      ? 'Cheer Captain'
      : {
          sketch: 'Banned From Pictionary',
          stocking: 'Broke But Happy',
          choir: 'Technically Present',
          sleigh: 'Wrong, But Confident',
          grinch: 'Suspicious For No Reason',
          kart: 'Took the Scenic Route',
          feud: 'In Good Company',
          wheel: 'On a Roll',
          taboo: 'Watch Your Words',
          trivia: 'Full of Surprises',
        }[state.selected]
  return (
    <main className="phone-finale rise">
      {!ban && <Confetti />}
      <Prop symbol={ban ? '💫' : '🏆'} />
      <p className="kicker">{badge}</p>
      <h1>
        {me?.isSpectator
          ? 'Great cheering!'
          : state.selected === 'wheel'
            ? '$' + me!.score.toLocaleString('en-US')
            : `${me?.score} ${me?.score === 1 ? 'point' : 'points'}!`}
      </h1>
      <h3>{games[state.selected].title}</h3>
      {award && <p>{ribbon(award.title)[1]}</p>}
      <p className="gold">★ {me?.stars} party stars tonight</p>
      {state.game?.id === 'grinch' && <h3 className="gold">Secret word · {state.game.secret}</h3>}
      <div className="mini-winners">
        {state.podium.map((id) => (
          <PlayerTag key={id} id={id} points />
        ))}
      </div>
      <p>Stay here for the next game.</p>
    </main>
  )
}
export function PhoneView() {
  const { state, me } = useRoom()
  if (!me) return null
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
          {state.host === me.id && !paused && <HostRemote />}
          {!shelf ? <Timer compact /> : <span className="online-dot" aria-label="Connected" />}
        </header>
        {shelf ? (
          <GreenRoom />
        ) : state.phase === 'awards' && !kart ? (
          <PhoneEnd />
        ) : state.phase === 'intro' ? (
          <Intro />
        ) : me.isSpectator && state.phase !== 'verdict' && state.phase !== 'steal' && !kart ? (
          <Wait title="Cheer squad" symbol="🎉">
            Send a little love to the big screen!
          </Wait>
        ) : race && paused ? null : (
          <GameScreen />
        )}
        {passive && !race && (
          <footer className="phone-reactions">
            {shelf && <p>Send a cheer to the TV</p>}
            <CheerBar large={me.isSpectator && !shelf} />
          </footer>
        )}
      </div>
    </>
  )
}

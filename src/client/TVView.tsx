import { hasWheelTeams } from '../shared/games/wheel'
import { getTheme, splitPackTitle } from '../shared/themes'
import { RoomSettingsButton } from './SettingsModal'
import { useState } from 'react'
import { VolumeX, Volume2, Volume1, Music2, Video } from 'lucide-react'
import { cups, tracks } from '../shared/games/kart'
import { cameras } from './games/kart/Session'
import { setAudio, useRoomAudio } from './audio/device'
import { ribbon } from '../shared/quips'
import { Character, GameArt } from './art/Characters'
import { synth } from './audio/synth'
import { useRoom } from './room'
import { Confetti, Crew, HostControls, Invite, LiveCheers, PlayerTag, Prop, Shelf, Timer } from './ui'
import { GameScreen } from './games'
import { Intro } from './Intro'
import { Gallery } from './games/sketch/Gallery'
import { banned, harmony, themedRating } from '../shared/games/choir'

function Sound() {
  const { state } = useRoom()
  const { volume, muted, music, ready } = useRoomAudio()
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
        onClick={() => setAudio({ music: !music })}
      >
        <Music2 size={21} />
      </button>
      <button
        className="sound-toggle"
        aria-label={muted ? 'Unmute' : 'Mute'}
        onClick={() => {
          setAudio({ muted: !muted })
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
          setAudio({ volume: value, muted: false })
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
export function Awards() {
  const { state } = useRoom()
  const theme = getTheme(state.settings.theme)
  // Pioneers are won by claiming the target first, so a rival may hold more points.
  const island = state.game?.id === 'pioneers' ? state.game : undefined
  const champion = island?.winner === undefined ? undefined : island.seats[island.winner].id
  const rank = (p: { id: string; score: number }) => (p.id === champion ? Infinity : p.score)
  const players = state.podium
    .map((id) => state.players.find((p) => p.id === id)!)
    .sort((a, b) => (rank(a) === rank(b) ? 0 : rank(b) - rank(a)))
  const choir = state.game?.id === 'choir' ? state.game : undefined
  const teamGame = state.game?.id === 'feud' || state.game?.id === 'taboo' ? state.game : undefined
  const winningTeam = teamGame?.teams?.[players[0]?.id]
  const teamTitle =
    winningTeam && teamGame
      ? teamGame.scores.red === teamGame.scores.green
        ? 'Both teams tie!'
        : theme.teams[winningTeam].name + ' win!'
      : undefined
  const wheelWinners =
    state.game?.id === 'wheel' && hasWheelTeams(state.game.seats)
      ? state.game.seats.filter((s) => s.members.some((id) => state.podium.includes(id)))
      : []
  const wheelTitle =
    wheelWinners.length > 1 ? 'Teams tie!' : wheelWinners[0] && wheelWinners[0].name + ' win!'
  const headline =
    teamTitle ??
    wheelTitle ??
    {
      sketch: 'The Louvre Said No',
      stocking: 'Greed Worked! (For One Person)',
      sleigh: 'So THAT’S Who You People Are',
      grinch:
        state.settings.theme === 'christmas' ? 'Trust Is Gone. Merry Christmas!' : 'Who can you trust?',
      choir:
        choir && harmony(choir.performed, choir.possible) >= 55
          ? 'They Let You Finish!'
          : 'Please Stop Clapping',
      kart: 'Photo Finish!',
      feud: 'Survey says…',
      wheel: 'The big payout!',
      taboo:
        state.game?.id === 'taboo' && state.game.cooperative
          ? players[0]?.score >= 15
            ? 'You beat the clock!'
            : 'So close to 15!'
          : 'Time’s up!',
      trivia: 'The final scores',
      pioneers:
        state.game?.id === 'pioneers' && state.game.winner !== undefined
          ? state.game.seats[state.game.winner].name + ' rules the island!'
          : 'Called on account of snacks',
    }[state.selected]
  return (
    <main className={`awards rise finale-${state.selected}`}>
      {(!choir || !banned(choir)) && <Confetti />}
      <p className="kicker">{theme.games[state.selected].title}</p>
      <h1>{headline}</h1>
      {island && (
        <section className="pn-standings" aria-label="Final standings">
          {[...island.seats]
            .sort((a, b) => (a.id === champion ? -1 : b.id === champion ? 1 : b.points - a.points))
            .map((s) => (
              <div key={s.id}>
                <b>{s.name}</b>
                <strong>{s.points} VP</strong>
                <small>
                  {s.bot && 'Bot · '}
                  {s.victory ? 'Includes ' + s.victory + ' hidden VP' : 'No hidden VP'}
                </small>
              </div>
            ))}
        </section>
      )}
      {state.game?.id === 'choir' && (
        <h3 className="gold">
          {themedRating(harmony(state.game.performed, state.game.possible), state.settings.theme === 'christmas')} ·{' '}
          {harmony(state.game.performed, state.game.possible)}% Harmony
        </h3>
      )}
      {state.game?.id === 'grinch' && <h3 className="gold">Secret word · {state.game.secret}</h3>}
      <div className="podium-row">
        {state.game?.id === 'sketch' && <Gallery entries={state.game.gallery ?? []} />}
        <div className={'podium' + (players.length > 5 ? ' full-team' : '')}>
          {players.map((p) => (
            <div
              key={p.id}
              className={`podium-step place-${players.findIndex((q) => rank(q) === rank(p))}`}
            >
              <Character index={p.avatar} />
              <div>
                <b>{p.name}</b>
                <span>
                  {state.selected === 'wheel'
                    ? '$' + p.score.toLocaleString('en-US')
                    : p.score + (p.score === 1 ? ' pt' : ' pts')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="award-ribbons">
        {state.awards.map((a) => (
          <div key={a.title}>
            <span>{ribbon(a.title)[0]}</span>
            <PlayerTag id={a.id} />
            <small>{a.value}</small>
            <small className="ribbon-joke">{ribbon(a.title)[1]}</small>
          </div>
        ))}
      </div>
      {!state.me && !state.displayOnly && <HostControls />}
    </main>
  )
}
export function TVView() {
  const { state } = useRoom()
  const theme = getTheme(state.settings.theme)
  const [name, suffix] = splitPackTitle(theme.packTitle)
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
              <Prop symbol={theme.icon} />
              {name} <b>{suffix}</b>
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
                {theme.games[state.selected].title}
                {state.selected === 'pioneers' && state.phase !== 'awards' ? (
                  <small>First to {state.rounds} points</small>
                ) : (
                  state.round > 0 &&
                  state.phase !== 'awards' && (
                    <small>
                      {state.selected === 'sketch'
                        ? 'Drawing'
                        : state.selected === 'trivia'
                          ? 'Question'
                          : state.selected === 'taboo'
                            ? 'Turn'
                            : kart
                              ? 'Race'
                              : 'Round'}{' '}
                      {state.round} / {state.rounds}
                    </small>
                  )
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
          {!lobby && state.phase !== 'awards' && !state.displayOnly && <HostControls />}
          <Sound />
          <RoomSettingsButton />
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

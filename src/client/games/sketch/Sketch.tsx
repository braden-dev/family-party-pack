import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'
import type { Picture, SketchView } from '../../../shared/games/sketch'
import { GameArt } from '../../art/Characters'
import { synth } from '../../audio/synth'
import { useBeforeDeadline, useClock, usePhaseDelay, useRoom } from '../../room'
import { PlayerTag, Prop, StatusCount, Wait, playerById } from '../../ui'
import { SketchPad } from '../SketchPad'
import './sketch.css'

function Pictures({ picture }: { picture: Picture }) {
  if (!picture.icons) return null
  return (
    <span className="picture-pair">
      {picture.icons.map((icon) => (
        <Prop key={icon} symbol={icon} />
      ))}
    </span>
  )
}
function Draw({ game: g }: { game: SketchView }) {
  const { tv, send, images } = useRoom()
  if (tv)
    return (
      <main className="art-studio rise">
        <GameArt game="sketch" />
        <p className="kicker">{g.mode === 'family' ? 'Family Picture' : 'Drawful Bluff'}</p>
        <h1>Draw your secret prompt!</h1>
        <p>Keep it hidden. No letters or numbers!</p>
        <div className="studio-progress">
          <i style={{ width: (100 * g.ready) / Math.max(g.needed, 1) + '%' }} />
        </div>
        <StatusCount {...g} verb="masterpieces ready" />
      </main>
    )
  if (!g.prompt)
    return (
      <Wait title="Watch the artists!" symbol="🎨">
        Join the next gallery.
      </Wait>
    )
  if (g.mine)
    return (
      <main className="art-studio rise">
        <p className="kicker">Signed &amp; sealed!</p>
        <img className="art-frame" alt="Your drawing" src={images.get(g.mine)} />
        <h2>{g.prompt.title}</h2>
        <StatusCount {...g} verb="ready" />
      </main>
    )
  return (
    <main className="draw-prompt rise">
      <div className="secret-prompt">
        <Pictures picture={g.prompt} />
        <div>
          <p className="kicker">Only you can see this</p>
          <h2>{g.prompt.title}</h2>
        </div>
      </div>
      <SketchPad
        initial={g.draft && images.get(g.draft)}
        onDraft={(png) => send(png ? { type: 'drawing', png, draft: true } : { type: 'eraseDraft' })}
        onSave={(png) => send({ type: 'drawing', png })}
      />
    </main>
  )
}

function Bluff({ game: g }: { game: SketchView }) {
  const { tv, send } = useRoom()
  const [text, setText] = useState(g.textDraft ?? '')
  const save = () => send({ type: 'bluff', text })
  useBeforeDeadline(save, !tv && !g.myBluff && !!text.trim())
  useEffect(() => {
    if (tv || g.myBluff || text === (g.textDraft ?? '')) return
    const timer = window.setTimeout(() => send({ type: 'bluff', text, draft: true }), 350)
    return () => window.clearTimeout(timer)
  }, [text, send, g.myBluff, tv, g.textDraft])
  if (g.myBluff)
    return (
      <Wait title="Bluff locked in!" symbol="🎭">
        “{g.myBluff}”
      </Wait>
    )
  return (
    <>
      <p className="kicker">Make them believe it</p>
      <h1>Write a bluff!</h1>
      <p>Invent a funny fake title for this drawing. Earn 100 points for every player you fool.</p>
      {!tv && (
        <form
          className="bluff-form"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <input
            aria-label="Fake title"
            placeholder="Your sneaky fake…"
            value={text}
            maxLength={42}
            onChange={(e) => setText(e.target.value)}
            autoComplete="off"
          />
          <small>{text.length} / 42</small>
          <button className="gold-btn" disabled={!text.trim()}>
            Send bluff
          </button>
        </form>
      )}
      <StatusCount {...g} verb="bluffs in" />
    </>
  )
}
function Vote({ game: g }: { game: SketchView }) {
  const { tv, send } = useRoom()
  const armed = usePhaseDelay(700)
  const options = g.options ?? []
  const family = g.mode === 'family'
  return (
    <>
      <h1>{family ? 'Which picture?' : 'Spot the real prompt!'}</h1>
      <div
        className={`sketch-choices ${family ? 'picture-choices' : ''} ${options.length > 5 ? 'many' : ''}`}
      >
        {options.map((o) => {
          const contents = (
            <>
              <Pictures picture={o} />
              <span>{o.title}</span>
            </>
          )
          return tv ? (
            <div key={o.index}>{contents}</div>
          ) : (
            <button
              key={o.index}
              disabled={!armed || g.myVote !== undefined}
              aria-pressed={g.myVote === o.index}
              onClick={() => send({ type: 'sketchVote', index: o.index })}
            >
              {contents}
            </button>
          )
        })}
      </div>
      {g.myVote !== undefined ? (
        <h3 className="gold">Vote locked in!</h3>
      ) : (
        <StatusCount {...g} verb="votes in" />
      )}
    </>
  )
}
function Reveal({ game: g }: { game: SketchView }) {
  const { tv, state, me, send } = useRoom()
  const elapsed = useClock(100) - state.phaseStartedAt
  const reveals = g.reveals!
  const step = Math.min(
    reveals.length - 1,
    Math.floor(Math.max(0, elapsed) / Math.min(2900, 7300 / Math.max(1, reveals.length - 1))),
  )
  const { real, author, choice, voters } = reveals[step]
  const who = playerById(state, author)
  useEffect(() => {
    if (tv) synth.effect(real ? 'reveal' : 'bonk')
  }, [step, real, tv])
  return (
    <>
      <div key={step} className={`reveal-title rise ${real ? 'real' : 'fake'}`}>
        <p>
          {real ? 'THE REAL PROMPT!' : 'FOOLED BY ' + (who?.name ?? 'Workshop Elf').toUpperCase() + '!'}
        </p>
        <Pictures picture={choice} />
        <h1>{choice.title}</h1>
        <div className="caught-players">
          {voters.map((id) => (
            <PlayerTag id={id} key={id} />
          ))}
        </div>
        {real ? (
          voters.length ? (
            <h3>+100 each · Artist +{50 * voters.length}</h3>
          ) : (
            <h3>Nobody guessed it!</h3>
          )
        ) : (
          <h3>{who ? '+' + voters.length * 100 + ' for ' + who.name : 'The elves win this one!'}</h3>
        )}
      </div>
      {tv ? (
        <p className="love-count">
          <Prop symbol="❤️" /> {g.hearts} · Send a heart for Crowd Favorite
        </p>
      ) : (
        me?.id !== g.artist &&
        g.roster.includes(me!.id) && (
          <button
            className="soft-btn love-btn"
            aria-pressed={g.liked}
            disabled={g.liked}
            onClick={() => send({ type: 'heart' })}
          >
            <Heart fill={g.liked ? 'currentColor' : 'none'} />{' '}
            {g.liked ? 'Loved it!' : 'Love this drawing!'}
          </button>
        )
      )}
    </>
  )
}
export function Sketch({ game: g }: { game: SketchView }) {
  const { tv, me, state, images } = useRoom()
  if (state.phase === 'draw') return <Draw game={g} />
  const artist = g.artist === me?.id
  const watching = !tv && !g.roster.includes(me!.id)
  const voting = state.phase === 'vote'
  const revealing = state.phase === 'reveal'
  return (
    <main className={`sketch-stage ${voting ? 'guessing' : ''} ${g.mode}`}>
      <figure className="art-display">
        <img className="art-frame" src={images.get(g.art!)} alt="Drawing on show" />
        <figcaption>
          {artist ? (
            'Your masterpiece!'
          ) : (
            <>
              Art by <PlayerTag id={g.artist!} />
            </>
          )}
        </figcaption>
      </figure>
      <section className="sketch-prompt" key={state.turn}>
        {revealing ? (
          <Reveal game={g} />
        ) : artist || watching ? (
          <>
            <h2>{artist ? 'Keep a straight face!' : 'Cheer them on!'}</h2>
            <p>{voting ? 'They’re picking the real prompt.' : 'They’re writing fake titles.'}</p>
            <StatusCount {...g} />
          </>
        ) : voting ? (
          <Vote game={g} />
        ) : (
          <Bluff game={g} />
        )}
      </section>
    </main>
  )
}

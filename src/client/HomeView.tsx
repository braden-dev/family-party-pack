import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, ChevronLeft, PartyPopper, Smartphone, Tv } from 'lucide-react'
import { avatars, keys, validCode } from '../shared/catalog'
import { defaultSettings, getTheme, type RoomSettings, type ThemeId } from '../shared/themes'
import { SettingsButton } from './SettingsModal'
import { Character } from './art/Characters'
import { Lodge, Wordmark } from './art/Backdrop'
import { go, newSeat, saveTicket, status, ticket, usePageTheme } from './room'
import { synth } from './audio/synth'
import { bgm } from './audio/bgm'

export function HomeView({ initial = '' }: { initial?: string }) {
  const [settings, setSettings] = useState<RoomSettings>({ ...defaultSettings })
  usePageTheme(settings.theme)
  const theme = getTheme(settings.theme)
  const [code, setCode] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const previous = ticket()
  async function host(phone: boolean) {
    if (busy) return
    setBusy(true)
    setMessage('')
    void synth.unlock()
    if (!phone) bgm.play('/audio/lobby.mp3')
    try {
      const params = new URLSearchParams({
        theme: settings.theme,
        content: settings.content,
        pace: settings.pace,
      })
      if (phone) params.set('mode', 'phone')
      const res = await fetch('/api/rooms?' + params, {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
      })
      if (!res.ok) throw Error()
      const { code } = await res.json()
      if (phone) {
        saveTicket({
          roomCode: code,
          playerId: newSeat(),
          name: previous?.name ?? '',
          avatar: previous?.avatar ?? 0,
          isSpectator: false,
        })
        go('/play/' + code)
      } else go('/tv/' + code)
    } catch {
      bgm.play(null, true)
      setMessage('Couldn’t start a party. Check your connection and try again.')
      setBusy(false)
    }
  }
  async function join(e: FormEvent) {
    e.preventDefault()
    void synth.unlock()
    if (busy) return
    const clean = code.trim().toUpperCase()
    if (!validCode(clean)) {
      setMessage('Enter the four-character room code.')
      return
    }
    setMessage('')
    setBusy(true)
    try {
      if (!(await status(clean)).exists) {
        setMessage('No party found. Check the room code.')
        return
      }
      go('/play/' + clean)
    } catch {
      setMessage('Check your internet connection and try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="home">
      <div className="home-poster">
        <Wordmark title={theme.packTitle} />
        <p>
          {theme.packSubtitle} · {keys.length} games
        </p>
        <SettingsButton
          home
          settings={settings}
          change={(patch) => setSettings((s) => ({ ...s, ...patch }))}
        />
        <Lodge theme={settings.theme} />
      </div>
      <section className="ticket home-ticket rise">
        <div className="ticket-corners" />
        <div className="icon-circle">
          <Smartphone size={31} />
        </div>
        <button className="primary full create-phone" onClick={() => host(true)} disabled={busy}>
          <Smartphone />{' '}
          <span>
            Create Room<small>Play on Phones</small>
          </span>
        </button>
        <div className="divider">
          <span>OR</span>
        </div>
        <h1>🎟️ Join with Code</h1>
        <form onSubmit={join}>
          <label htmlFor="code">Enter the four-character room code</label>
          <input
            id="code"
            name="code"
            className="code-input"
            value={code}
            maxLength={4}
            autoComplete="off"
            placeholder="ABCD"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => {
              setMessage('')
              setCode(
                e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, '')
                  .slice(0, 4),
              )
            }}
          />
          <button type="submit" className="pine-btn full" disabled={busy}>
            Join <ArrowRight />
          </button>
        </form>
        {message && (
          <p role="alert" className="error-text">
            {message}
          </p>
        )}
        {previous && (
          <button type="button" className="rejoin" onClick={() => go('/play/' + previous.roomCode)}>
            <Character index={previous.avatar} /> Rejoin {previous.roomCode}
          </button>
        )}
        <div className="divider">
          <span>OR</span>
        </div>
        <button type="button" className="tv-host full" onClick={() => host(false)} disabled={busy}>
          <Tv /> Host on a TV Screen
        </button>
      </section>
      <div className="home-friends" aria-hidden="true">
        <Character index={0} />
        <Character index={3} />
        <Character index={2} />
      </div>
    </main>
  )
}

export function PlayerFields({
  name,
  avatar,
  setAvatar,
  setName,
}: {
  name: string
  avatar: number
  setAvatar: (index: number) => void
  setName: (name: string) => void
}) {
  return (
    <>
      <div className="avatar-grid">
        {avatars.map((label, index) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-pressed={index === avatar}
            onClick={() => setAvatar(index)}
          >
            <Character index={index} />
          </button>
        ))}
      </div>
      <label className="name-label" htmlFor="name">
        Your name <span>optional</span>
      </label>
      <input
        id="name"
        autoComplete="off"
        maxLength={18}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={avatars[avatar]}
      />
    </>
  )
}

export function JoinView({ code, onJoin }: { code: string; onJoin: () => void }) {
  const [avatar, setAvatar] = useState(0)
  const [name, setName] = useState('')
  const [watch, setWatch] = useState(false)
  const [theme, setTheme] = useState<ThemeId>()
  const [locked, setLocked] = useState(false)
  usePageTheme(theme)
  useEffect(() => {
    let live = true
    void status(code)
      .then((room) => {
        if (!live || !room.exists) return
        setTheme(room.theme)
        setLocked(!room.canPlay)
        if (!room.canPlay) setWatch(true)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [code])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function join(e: FormEvent) {
    e.preventDefault()
    void synth.unlock()
    setBusy(true)
    try {
      const room = await status(code)
      if (!room.exists) {
        setMessage('That room has closed. Check the room code.')
        return
      }
      if (!watch && !room.canPlay) {
        setLocked(true)
        setWatch(true)
        return
      }
      saveTicket({ roomCode: code, playerId: newSeat(), name: name.trim(), avatar, isSpectator: watch })
      onJoin()
    } catch {
      setMessage('Couldn’t reach the party. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="join-page">
      <form onSubmit={join} className="join-form rise">
        <div className="join-top">
          <button className="soft-btn" type="button" onClick={() => go('/')}>
            <ChevronLeft /> Home
          </button>
          <b>ROOM {code}</b>
        </div>
        <h1>Pick your pal</h1>
        <PlayerFields avatar={avatar} name={name} setAvatar={setAvatar} setName={setName} />
        {locked && <p>New players can join at the game shelf. You can watch and cheer now.</p>}
        <div className="segmented">
          <button type="button" disabled={locked} aria-pressed={!watch} onClick={() => setWatch(false)}>
            <PartyPopper size={21} /> Play
          </button>
          <button type="button" aria-pressed={watch} onClick={() => setWatch(true)}>
            👏 Watch & cheer
          </button>
        </div>
        {message && (
          <p className="error-text" role="alert">
            {message}
          </p>
        )}
        <button type="submit" className="primary full" disabled={busy}>
          Join {code} <ArrowRight />
        </button>
      </form>
    </main>
  )
}

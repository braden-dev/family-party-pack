import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { validCode } from '../shared/catalog'
import { Backdrop } from './art/Backdrop'
import { HomeView, JoinView } from './HomeView'
import { PhoneView } from './PhoneView'
import { TVView } from './TVView'
import { Party, ticket } from './room'
import { bgm } from './audio/bgm'
import './style.css'
import './shell.css'
import './phone.css'

function Route() {
  const [url, navigate] = useState(() => new URL(location.href))
  useEffect(() => {
    const read = () => navigate(new URL(location.href))
    window.addEventListener('popstate', read)
    return () => window.removeEventListener('popstate', read)
  }, [])
  const match = /^\/(tv|play)\/([a-zA-Z0-9]{4})\/?$/.exec(url.pathname)
  const code = (match?.[2] ?? url.searchParams.get('room') ?? '').toUpperCase()
  const tv = match?.[1] === 'tv'
  const inRoom = validCode(code)
  useEffect(() => {
    // The shared home page becomes a TV only after the host gesture.
    if (inRoom && !tv) bgm.play(null, true)
    if (!inRoom && bgm.hosting) bgm.play('/audio/lobby.mp3')
  }, [tv, inRoom])
  return (
    <>
      <Backdrop home={!inRoom} />
      {!inRoom ? (
        <HomeView initial={code.slice(0, 4)} />
      ) : tv ? (
        <Party key={'tv' + code} code={code}>
          <TVView />
        </Party>
      ) : (
        <PlayerRoute code={code} key={code} />
      )}
    </>
  )
}
function PlayerRoute({ code }: { code: string }) {
  const [seat, setSeat] = useState(() => ticket(code))
  useEffect(() => {
    if (location.pathname !== '/play/' + code) history.replaceState(null, '', '/play/' + code)
  }, [code])
  return seat ? (
    <Party code={code} seat={seat}>
      <PhoneView />
    </Party>
  ) : (
    <JoinView code={code} onJoin={() => setSeat(ticket(code))} />
  )
}
createRoot(document.getElementById('root')!).render(<Route />)

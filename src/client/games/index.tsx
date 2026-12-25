import { Grinch } from './grinch/Grinch'
import { Sleigh } from './sleigh/Sleigh'
import { Choir } from './choir/Choir'
import { Sketch } from './sketch/Sketch'
import { Stocking } from './stocking/Stocking'
import { useRoom } from '../room'
import { Kart } from './kart/Kart'

export function GameScreen({ camera = 0 }: { camera?: number }) {
  const { state } = useRoom()
  if (state.game?.id === 'sketch') return <Sketch game={state.game} />
  if (state.game?.id === 'stocking') return <Stocking game={state.game} />
  if (state.game?.id === 'choir') return <Choir game={state.game} />
  if (state.game?.id === 'sleigh') return <Sleigh game={state.game} />
  if (state.game?.id === 'grinch') return <Grinch game={state.game} />
  if (state.game?.id === 'kart') return <Kart game={state.game} camera={camera} />
  return null
}

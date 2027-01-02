import { Trivia } from './classics/Trivia'
import { Taboo } from './classics/Taboo'
import { Wheel } from './classics/Wheel'
import { Feud } from './classics/Feud'
import { Grinch } from './grinch/Grinch'
import { Sleigh } from './sleigh/Sleigh'
import { Choir } from './choir/Choir'
import { Sketch } from './sketch/Sketch'
import { Stocking } from './stocking/Stocking'
import { useRoom } from '../room'
import { Kart } from './kart/Kart'
import { Pioneers } from './pioneers/Pioneers'

export function GameScreen({ camera = 0 }: { camera?: number }) {
  const { state } = useRoom()
  if (state.game?.id === 'sketch') return <Sketch game={state.game} />
  if (state.game?.id === 'stocking') return <Stocking game={state.game} />
  if (state.game?.id === 'choir') return <Choir game={state.game} />
  if (state.game?.id === 'sleigh') return <Sleigh game={state.game} />
  if (state.game?.id === 'grinch') return <Grinch game={state.game} />
  if (state.game?.id === 'kart') return <Kart game={state.game} camera={camera} />
  if (state.game?.id === 'feud') return <Feud game={state.game} />
  if (state.game?.id === 'wheel') return <Wheel game={state.game} />
  if (state.game?.id === 'taboo') return <Taboo game={state.game} />
  if (state.game?.id === 'trivia') return <Trivia game={state.game} />
  if (state.game?.id === 'pioneers') return <Pioneers game={state.game} />
  return null
}

import type { PioneersView } from '../../../shared/games/pioneers'
import { useRoom } from '../../room'
import { Phone } from './Phone'
import { Table } from './Table'
import { Setup } from './Setup'
import './pioneers.css'

export function Pioneers({ game }: { game: PioneersView }) {
  const { tv, state } = useRoom()
  if (state.phase === 'setup') return <Setup game={game} />
  return tv ? <Table game={game} /> : <Phone game={game} />
}

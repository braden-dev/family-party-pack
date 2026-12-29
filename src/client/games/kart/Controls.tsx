import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsUp,
  CircleGauge,
  LifeBuoy,
  Smartphone,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import { clamp } from '../../../shared/catalog'
import {
  driftLevel,
  itemNames,
  items,
  rocketTime,
  steerCurve,
  type Item,
} from '../../../shared/games/kart'
import { useRoom } from '../../room'
import { Prop } from '../../ui'
import { readManualGas, setManualGas, type Session } from './Session'

const keys = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
  'Space',
]
export function useKeyboard(session: Session) {
  const { send, now } = useRoom()
  // The room changes send() at GO. Keep the listeners and any held fingers
  // or keys alive across that turn boundary while firing on the current turn.
  const latest = useRef({ send, now })
  latest.current = { send, now }
  useEffect(() => {
    if (session.mine < 0) return
    const press = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || e.metaKey || e.altKey || e.ctrlKey) return
      if (keys.includes(e.code)) session.keys.add(e.code)
      else if (['KeyE', 'KeyF', 'Enter'].includes(e.code)) {
        if (!e.repeat) session.fire(latest.current.send, latest.current.now())
      } else return
      e.preventDefault()
    }
    const release = (e: KeyboardEvent) => session.keys.delete(e.code)
    const reset = () => session.clearInput()
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      reset()
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', reset)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [session])
}

type MotionSupport = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> }
// An iOS permission grant survives the setup -> countdown component change,
// but we must ask again on a fresh document, from a user gesture.
let tiltGranted = false
export function Assist({ session }: { session?: Session }) {
  const { me, state, send } = useRoom()
  const assist = !!me && state.game?.id === 'kart' && state.game.assists.includes(me.id)
  useEffect(() => {
    if (session) session.controls.assist = assist
  }, [session, assist])
  const [manual, setManual] = useState(readManualGas)
  const [gyro, setGyro] = useState(() => {
    try {
      const sensor = window.DeviceOrientationEvent as MotionSupport | undefined
      return (
        tiltGranted ||
        (!!sensor && !sensor.requestPermission && sessionStorage.getItem('kart-tilt') === 'on')
      )
    } catch {
      return false
    }
  })
  const [hint, setHint] = useState('')
  const [waiting, setWaiting] = useState(false)
  useEffect(() => {
    if (!hint) return
    const id = window.setTimeout(() => setHint(''), 2800)
    return () => clearTimeout(id)
  }, [hint])
  const fallback = () => {
    tiltGranted = false
    setGyro(false)
    try {
      sessionStorage.setItem('kart-tilt', 'off')
    } catch {
      /* private mode */
    }
    setHint('Tilt unavailable · Use the joystick')
  }
  async function toggle() {
    if (gyro) {
      tiltGranted = false
      setGyro(false)
      try {
        sessionStorage.setItem('kart-tilt', 'off')
      } catch {
        /* private mode */
      }
      setHint('Joystick steering')
      return
    }
    const sensor = window.DeviceOrientationEvent as MotionSupport | undefined
    if (!sensor) return fallback()
    setWaiting(true)
    try {
      if (sensor.requestPermission && (await sensor.requestPermission()) !== 'granted') return fallback()
      tiltGranted = true
      setGyro(true)
      try {
        sessionStorage.setItem('kart-tilt', 'on')
      } catch {
        /* private mode */
      }
      setHint(session ? 'Hold steady to center tilt' : 'Tilt ready · Hold steady at the start')
    } catch {
      fallback()
    } finally {
      setWaiting(false)
    }
  }
  useEffect(() => {
    if (!gyro || !session) return
    let zero: number | undefined
    const reset = () => {
      zero = undefined
      session.tilt = 0
    }
    const timeout = window.setTimeout(() => {
      if (zero === undefined) fallback()
    }, 1750)
    const read = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return
      const turn =
        screen.orientation?.angle ?? (window as Window & { orientation?: number }).orientation ?? 0
      const rad = Math.PI / 180
      const angle = turn * rad
      // Project gravity laterally so leaning back past vertical on the couch never reverses steering.
      const lateral =
        Math.sin(event.gamma * rad) * Math.cos(event.beta * rad) * Math.cos(angle) +
        Math.sin(event.beta * rad) * Math.sin(angle)
      if (!Number.isFinite(lateral)) return
      if (zero === undefined) {
        zero = lateral
        setHint('Tilt centered · Tip left or right')
      }
      const delta = clamp((lateral - zero) / Math.sin(28 * rad), -1, 1)
      session.tilt += (steerCurve(delta) - session.tilt) * 0.27
    }
    window.addEventListener('deviceorientation', read)
    window.addEventListener('orientationchange', reset)
    return () => {
      clearTimeout(timeout)
      window.removeEventListener('deviceorientation', read)
      window.removeEventListener('orientationchange', reset)
      reset()
    }
  }, [gyro, session])
  return (
    <>
      <div className="k-assist">
        <button aria-label="Tilt Steer" aria-pressed={gyro} disabled={waiting} onClick={toggle}>
          <Smartphone /> {session ? 'Tilt' : 'Tilt Steer'}
        </button>
        <button
          aria-label="Kid Assist"
          aria-pressed={assist}
          onClick={() => {
            send({ type: 'kartAssist', on: !assist })
            if (session) session.controls.assist = !assist
            setHint(
              assist ? 'Kid Assist off · You steer' : 'Kid Assist · Assisted steering at 92% speed',
            )
          }}
        >
          <LifeBuoy /> Kid Assist
        </button>
        {!session && (
          <button
            aria-pressed={manual}
            onClick={() => {
              setManualGas(!manual)
              setManual(!manual)
              setHint(
                manual ? 'Auto-accelerate on · You start at GO!' : 'Manual Gas · Hold GAS to drive',
              )
            }}
          >
            <ChevronsUp /> Manual Gas
          </button>
        )}
      </div>
      {hint && (
        <div className="k-hint" role="status">
          {hint}
        </div>
      )}
    </>
  )
}

function Joystick({ session }: { session: Session }) {
  const pointer = useRef<number | undefined>(undefined)
  const knob = useRef<HTMLSpanElement>(null)
  const apply = (e: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return
    const rect = e.currentTarget.getBoundingClientRect()
    const axis = clamp((e.clientX - rect.left - rect.width / 2) / (rect.width * 0.39), -1, 1)
    const y = clamp((e.clientY - rect.top - rect.height / 2) / (rect.height * 0.39), -1, 1)
    session.controls.steer = steerCurve(axis)
    knob.current!.style.transform = 'translate(' + axis * 66 + '%,' + y * 16 + '%)'
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointer.current) return
    session.controls.steer = 0
    pointer.current = undefined
    knob.current!.style.transform = ''
  }
  return (
    <div
      className="k-stick"
      role="group"
      aria-label="Steering joystick"
      onPointerDown={(e) => {
        if (pointer.current !== undefined) return
        e.preventDefault()
        pointer.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        apply(e)
      }}
      onPointerMove={apply}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
    >
      <ChevronLeft />
      <span ref={knob}>
        <i />
      </span>
      <ChevronRight />
    </div>
  )
}

function ItemIcon({ item }: { item: Item }) {
  if (item === 'cane')
    return (
      <svg className="prop" viewBox="0 0 60 60" fill="none" strokeLinecap="round">
        <path d="M15 51 32 15Q40 2 49 13Q54 20 47 28" stroke="#fff7ed" strokeWidth="13" />
        <path
          d="M15 51 32 15Q40 2 49 13Q54 20 47 28"
          stroke="#ef234a"
          strokeDasharray="5 11"
          strokeWidth="13"
        />
      </svg>
    )
  return <Prop symbol={{ snowball: '⚪', cocoa: '☕', star: '⭐', fruitcake: '🍰' }[item]} />
}
export function Controls({ session, time }: { session: Session; time: number }) {
  const { send, now, state } = useRoom()
  const d = session.me
  const input = session.input
  const rolling = d.readyAt > time && d.item
  type Pedal = 'gas' | 'brake' | 'drift'
  const fingers = useRef<Partial<Record<Pedal, number>>>({})
  function hold(key: Pedal) {
    const release = (e: PointerEvent<HTMLButtonElement>) => {
      if (fingers.current[key] !== e.pointerId) return
      delete fingers.current[key]
      session.controls[key] = false
    }
    return {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.preventDefault()
        if (session.controls[key]) return
        e.currentTarget.setPointerCapture(e.pointerId)
        fingers.current[key] = e.pointerId
        session.controls[key] = true
      },
      'aria-pressed': input[key],
      onPointerCancel: release,
      onPointerUp: release,
      onLostPointerCapture: release,
    }
  }
  return (
    <>
      <Joystick session={session} />
      <div className="k-actions">
        {input.manualGas && (
          <button aria-label="Gas" className="k-gas" {...hold('gas')}>
            <ChevronsUp />
            <b>GAS</b>
          </button>
        )}
        <button className={'k-drift level-' + driftLevel(d.drift)} aria-label="Drift" {...hold('drift')}>
          <CircleGauge />
          <b>DRIFT</b>
          <span>
            {[1, 2, 3].map((i) => (
              <i key={i} className={driftLevel(d.drift) >= i ? 'lit' : ''} />
            ))}
          </span>
        </button>
        <button className="k-brake" aria-label="Brake / Reverse" {...hold('brake')}>
          <TriangleAlert />
          <b>BRAKE / REV</b>
        </button>
        <button
          className={'k-item' + (rolling ? ' rolling' : d.item ? ' ready' : '')}
          aria-label="Use item"
          data-item={d.item || ''}
          title={d.item ? itemNames[d.item] : 'Collect a gift'}
          onPointerDown={(e) => {
            e.preventDefault()
            e.currentTarget.setPointerCapture(e.pointerId)
            session.fire(send, now())
          }}
          onClick={(e) => {
            if (e.detail === 0) session.fire(send, now())
          }}
        >
          {d.item ? (
            <ItemIcon item={rolling ? items[Math.floor(time / 92) % 5] : d.item} />
          ) : (
            <Sparkles />
          )}
          <b>ITEM</b>
        </button>
      </div>
      {d.rescueUntil > time ? (
        <div className="k-event">
          <Prop symbol="🎅" /> Elf Rescue!
        </div>
      ) : d.wrongWay ? (
        <div className="k-event k-wrong" role="alert">
          ⚠️ WRONG WAY!
        </div>
      ) : d.stallUntil > time ? (
        <div className="k-event">Over-rev! Too early</div>
      ) : d.spinUntil > time ? (
        <div className="k-event">
          Bonked! <Prop symbol="💫" />
        </div>
      ) : d.shieldUntil > time ? (
        <div className="k-event">★ Shield · {Math.ceil((d.shieldUntil - time) / 1000)}s</div>
      ) : d.boostUntil > time ? (
        <div className="k-event k-boost">
          {time - state.phaseStartedAt < rocketTime ? 'ROCKET START!' : 'TURBO!'}
        </div>
      ) : d.surface === 'offroad' ? (
        <div className="k-event">Deep snow</div>
      ) : state.phase === 'countdown' ? (
        <div className="k-event">Hold {input.manualGas ? 'GAS' : 'DRIFT'} on 2 for Rocket Start!</div>
      ) : input.manualGas && !input.gas && !input.brake && !d.speed ? (
        <div className="k-event">Hold GAS to drive</div>
      ) : null}
    </>
  )
}

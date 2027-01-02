import { expect, it } from 'vitest'
import { soundtrack } from '../src/client/audio/bgm'
import { feudBoards } from '../src/worker/decks/feud.deck'
import { gameShowCue, phaseCue, revealCue } from '../src/client/audio/cues'
import { party } from './party'

it('lets the trap land before a bust and saves the sad trombone for the ban', () => {
  const p = party(1)
  p.start('stocking')
  p.state('stocking').bust = 'fruitcake'
  expect(phaseCue(p.snapshot())).toBeUndefined()
  expect(revealCue(p.snapshot())).toBe('bust')
  p.next()
  expect(revealCue(p.snapshot())).toBeUndefined()
  p.ok({ type: 'lobby' })
  p.start('choir')
  p.next()
  p.next()
  expect(phaseCue(p.snapshot())).toBe('sad')
  for (const [percent, effect] of [
    [34, 'sad'],
    [35, 'bonk'],
    [74, 'bonk'],
    [75, 'winner'],
  ] as const) {
    p.state('choir').roundPercent = percent
    expect(phaseCue(p.snapshot())).toBe(effect)
  }
  while (p.r.phase !== 'awards') p.next()
  expect(phaseCue(p.snapshot())).toBe('sad')
})

it('reserves the happy chime for catching a suspect or stealing successfully', () => {
  const p = party(3)
  p.start('grinch')
  const g = p.state('grinch')
  p.next()
  p.next()
  p.next()
  g.accused = p.ids.find((id) => !g.culprits.includes(id))
  expect(revealCue(p.snapshot())).toBe('groan')
  g.accused = g.culprits[0]
  expect(revealCue(p.snapshot())).toBe('reveal')
  p.next()
  p.ok({ type: 'steal', index: (g.secret + 1) % 16 }, g.accused)
  expect(phaseCue(p.snapshot())).toBeUndefined()
  expect(revealCue(p.snapshot())).toBe('fail')
  g.result = 'stolen'
  expect(revealCue(p.snapshot())).toBe('reveal')
})

it('groans only when nobody predicted the real answer', () => {
  const p = party(3)
  p.start('sleigh')
  const g = p.state('sleigh')
  const guest = p.ids.find((id) => id !== g.hotSeat)!
  p.ok({ type: 'choose', index: 0 }, g.hotSeat)
  p.ok({ type: 'choose', index: 1 }, guest)
  p.next()
  p.next()
  expect(phaseCue(p.snapshot())).toBe('groan')
  g.choices[guest] = 0
  expect(phaseCue(p.snapshot())).toBe('reveal')
})

it('plays one Feud cue per buzz, flip and strike, including repeated answers from the same player', () => {
  const p = party(4)
  p.start('feud')
  const g = p.state('feud')
  expect(soundtrack(p.snapshot())).toBe('/audio/action.mp3')
  const cueSince = (before: ReturnType<typeof p.snapshot>) => gameShowCue(p.snapshot(), before)
  let before = structuredClone(p.snapshot())
  p.ok({ type: 'buzz' }, g.duel[0], p.r.phaseStartedAt + 2500)
  expect(cueSince(before)).toBe('buzzIn')
  before = structuredClone(p.snapshot())
  p.ok({ type: 'feudGuess', text: feudBoards[g.board].answers[0].label }, g.active)
  expect(cueSince(before)).toBe('ding')
  p.next()
  for (let i = 0; i < 3; i++) {
    before = structuredClone(p.snapshot())
    p.ok({ type: 'feudGuess', text: 'zzzx' }, g.active)
    expect(cueSince(before)).toBe('strike')
    expect(cueSince(p.snapshot())).toBeUndefined()
  }
})
it('plays only one horn for a Taboo card even with simultaneous judges and extra snapshots', () => {
  const p = party(6)
  p.start('taboo')
  const g = p.state('taboo')
  expect(soundtrack(p.snapshot())).toBe('/audio/sneaky.mp3')
  p.ok({ type: 'tabooGo' }, g.giver)
  const judges = p.ids.filter((id) => p.get('taboo', id).role === 'buzzer')
  const seq = g.seq
  const calls = judges.map((id) => {
    const before = structuredClone(p.snapshot())
    p.ok({ type: 'tabooJudge', result: 'buzz', seq }, id, g.shownAt + 900)
    return gameShowCue(p.snapshot(), before)
  })
  expect(calls).toEqual(['tabooHorn', undefined, undefined])
})
it('sounds the Wheel letter tick and Bankrupt once each', () => {
  const p = party(3)
  p.start('wheel')
  const g = p.state('wheel')
  expect(soundtrack(p.snapshot())).toBe('/audio/action.mp3')
  let before = structuredClone(p.snapshot())
  g.exposed++
  expect(gameShowCue(p.snapshot(), before)).toBe('letter')
  p.next()
  p.next()
  p.ok({ type: 'spin' }, g.active)
  g.spin!.wedge = 14
  before = structuredClone(p.snapshot())
  p.step()
  expect(gameShowCue(p.snapshot(), before)).toBe('bankrupt')
  expect(gameShowCue(p.snapshot(), p.snapshot())).toBeUndefined()
})
it('switches to sneaky music for the wager and keeps each trivia reveal to one cue', () => {
  const p = party(1)
  p.start('trivia')
  while (p.r.phase !== 'awards') {
    const before = structuredClone(p.snapshot())
    p.step()
    const current = p.snapshot()
    const final = current.round === 8 && current.phase !== 'awards'
    expect(soundtrack(current)).toBe(final ? '/audio/sneaky.mp3' : '/audio/action.mp3')
    if (current.phase === 'answer') expect(gameShowCue(current, before)).toBe('answer')
    if (current.phase === 'wager') expect(gameShowCue(current, before)).toBe('warning')
    expect(gameShowCue(current, current)).toBeUndefined()
  }
})

it('plays just the strongest new island cue and ignores repeated snapshots', () => {
  const p = party(2)
  p.start('pioneers')
  const g = p.state('pioneers')
  let previous = structuredClone(p.snapshot())
  const check = (sound: string) => {
    const current = structuredClone(p.snapshot())
    expect(gameShowCue(current, previous)).toBe(sound)
    expect(gameShowCue(p.snapshot(), current)).toBeUndefined()
    previous = current
  }
  g.log.push({ kind: 'roll', seq: 1, seat: 0, dice: [3, 5], gains: [], short: [] })
  check('dice')
  g.log.push({ kind: 'roll', seq: 2, seat: 0, dice: [3, 4], gains: [], short: [] })
  check('warning')
  g.log.push({ kind: 'town', seq: 3, seat: 0, at: 12 })
  check('hammer')
  g.log.push({ kind: 'road', seq: 4, seat: 0, at: 12 }, { kind: 'longest', seq: 5, seat: 0, length: 5 })
  check('reveal')
})

it('uses normal year-round music outside Christmas and Christmas tracks only on Christmas theme', () => {
  const p = party(2)
  expect(soundtrack(p.snapshot())).toBe('/audio/lobby.mp3')
  p.ok({ type: 'settings', theme: 'halloween' })
  expect(soundtrack(p.snapshot())).toBe('/audio/lobby.mp3')
  p.ok({ type: 'settings', theme: 'christmas' })
  expect(soundtrack(p.snapshot())).toBe('/audio/christmas/lobby.mp3')
  p.start('feud')
  expect(soundtrack(p.snapshot())).toBe('/audio/christmas/action.mp3')
  p.ok({ type: 'settings', theme: 'general' })
  expect(soundtrack(p.snapshot())).toBe('/audio/action.mp3')
  p.ok({ type: 'lobby' })
  p.start('kart')
  p.ok({ type: 'kartSetup', track: 'evergreen', mode: 'single' })
  p.next()
  expect(soundtrack(p.snapshot())).toBe('/audio/kart/evergreen.mp3')
  p.ok({ type: 'settings', theme: 'christmas' })
  expect(soundtrack(p.snapshot())).toBe('/audio/christmas/evergreen.mp3')
  p.ok({ type: 'settings', theme: 'general' })
  expect(soundtrack(p.snapshot())).toBe('/audio/kart/evergreen.mp3')
})

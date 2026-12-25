import { describe, expect, it } from 'vitest'
import { soundtrack } from '../src/client/audio/bgm'
import { prompts } from '../src/shared/games/sketch'
import { validTurn } from '../src/worker/engine'
import { party } from './party'

function studio(count = 4, family = false) {
  const p = party(count)
  p.ok({ type: 'start' })
  if (family) p.ok({ type: 'sketchMode', mode: 'family' }, 'p1')
  p.next()
  expect(p.r.phase).toBe('draw')
  expect(p.r.phaseEndsAt! - p.r.phaseStartedAt).toBe(45000)
  expect(soundtrack(p.snapshot())).toBe('/audio/action.mp3')
  const art = (id: string, draft = false) => p.ok({ type: 'drawing', png: 'ink-' + id, draft }, id)
  const vote = (id: string, index: number) =>
    p.ok({ type: 'sketchVote', index }, id, p.r.phaseStartedAt + 700)
  const draw = () => p.ids.forEach((id) => art(id))
  return { ...p, art, vote, draw, g: p.state('sketch') }
}
describe('Sketch & Bluff', () => {
  it('lets either host change the rules only during intro and resets stale ready checks', () => {
    const p = party(3)
    p.ok({ type: 'start' })
    expect(p.r.sketchMode).toBe('bluff')
    p.ok({ type: 'ready', on: true }, 'p3')
    expect(p.send({ type: 'sketchMode', mode: 'family' }, 'p2').error).toBeTruthy()
    p.ok({ type: 'sketchMode', mode: 'family' })
    expect(p.r.ready).toEqual([])
    p.ok({ type: 'sketchMode', mode: 'bluff' }, 'p1')
    p.next()
    expect(p.send({ type: 'sketchMode', mode: 'family' }, 'p1').error).toBeTruthy()
    expect(p.get('sketch').mode).toBe('bluff')
  })
  it('keeps the deck and every other assignment private and cycles without repeats across replays', () => {
    expect(prompts.length).toBeGreaterThanOrEqual(48)
    expect(new Set(prompts.map((p) => p.title)).size).toBe(prompts.length)
    expect(prompts.every((p) => p.icons?.length === 2 && p.title.length <= 42)).toBe(true)
    const p = party(7)
    const seen: string[] = []
    for (let i = 0; i < 11; i++) {
      p.start('sketch')
      const titles = p.ids.map((id) => p.get('sketch', id).prompt!.title)
      expect(new Set(titles).size).toBe(7)
      seen.push(...titles)
      expect(p.get('sketch').prompt).toBeUndefined()
      expect(JSON.stringify(p.snapshot('p3'))).not.toContain(titles[0])
      p.ok({ type: 'lobby' })
    }
    expect(new Set(seen.slice(0, prompts.length)).size).toBe(prompts.length)
  })
  it('retains ink for disconnected seats, erases and restores drafts, caps showtime at six and saves the entire gallery', () => {
    const p = studio(9)
    p.art('p1', true)
    expect(p.get('sketch', 'p1').draft).toBe('art1')
    expect(JSON.stringify(p.snapshot())).not.toContain('art1')
    expect(JSON.stringify(p.snapshot('p2'))).not.toContain('art1')
    p.ok({ type: 'eraseDraft' }, 'p1')
    expect(p.get('sketch', 'p1').draft).toBeUndefined()
    p.art('p1', true)
    p.connect('p1', false)
    const turn = p.r.turn
    p.ids.slice(1).forEach((id) => p.art(id))
    expect(p.r.phase).toBe('draw')
    p.grace()
    expect(p.r.phase).toBe('bluff')
    expect(p.g.drawings.p1).toBe('art2')
    expect(validTurn(p.r, { type: 'drawing', png: 'stale' }, turn)).toBe(false)
    expect(p.r.rounds).toBe(6)
    for (let i = 0; i < 6; i++) {
      expect(p.get('sketch').gallery).toBeUndefined()
      p.next()
      p.next()
      p.next()
    }
    expect(p.r.phase).toBe('awards')
    expect(p.get('sketch').gallery).toHaveLength(9)
  })
  it('rejects true and duplicate titles privately, guards taps, hides authors and scores bluffs, spotters and artists once', () => {
    const p = studio()
    p.draw()
    const view = p.get('sketch')
    expect(p.r.phase).toBe('bluff')
    expect(soundtrack(p.snapshot())).toBe('/audio/sneaky.mp3')
    expect(p.r.phaseEndsAt! - p.r.phaseStartedAt).toBe(35000)
    const artist = view.artist!
    const [a, b, c] = p.ids.filter((id) => id !== artist)
    const truth = prompts[p.g.prompts[artist]].title
    expect(JSON.stringify(p.snapshot())).not.toContain(truth)
    expect(p.send({ type: 'bluff', text: 'Oops' }, artist).error).toBeTruthy()
    expect(p.send({ type: 'bluff', text: truth.toUpperCase() + '!!' }, a).error).toBe(
      "Whoa, that's the REAL prompt! Write a sneaky fake!",
    )
    expect(JSON.stringify(p.snapshot(b))).not.toContain(truth)
    p.ok({ type: 'bluff', text: 'Santa ate the homework' }, a)
    expect(p.send({ type: 'bluff', text: 'Santa ate the homework!' }, b).error).toBeTruthy()
    p.ok({ type: 'bluff', text: 'Holiday hedgehog' }, b)
    p.ok({ type: 'bluff', text: 'Gingerbread fireworks' }, c)
    expect(p.r.phase).toBe('vote')
    expect(p.r.phaseEndsAt! - p.r.phaseStartedAt).toBe(25000)
    const options = p.get('sketch').options!
    expect(options).toHaveLength(4)
    for (const o of options) expect(Object.keys(o).sort()).toEqual(['index', 'title'])
    const correct = options.find((o) => o.title === truth)!.index
    const fake = options.find((o) => o.title === 'Santa ate the homework')!.index
    expect(p.get('sketch', a).options!.some((o) => o.index === fake)).toBe(false)
    expect(p.send({ type: 'sketchVote', index: fake }, a, p.r.phaseStartedAt + 800).error).toBeTruthy()
    expect(
      p.send({ type: 'sketchVote', index: fake }, artist, p.r.phaseStartedAt + 800).error,
    ).toBeTruthy()
    expect(p.ok({ type: 'sketchVote', index: fake }, b, p.r.phaseStartedAt + 699).ignore).toBe(true)
    p.vote(a, correct)
    p.vote(b, fake)
    expect(
      p.send({ type: 'sketchVote', index: correct }, b, p.r.phaseStartedAt + 800).error,
    ).toBeTruthy()
    expect(p.get('sketch', c).myVote).toBeUndefined()
    expect(p.get('sketch').reveals).toBeUndefined()
    p.vote(c, fake)
    expect(p.r.phase).toBe('reveal')
    expect(p.r.phaseEndsAt! - p.r.phaseStartedAt).toBe(12000)
    expect(soundtrack(p.snapshot())).toBe('/audio/action.mp3')
    expect(p.get('sketch').reveals).toMatchObject([
      { real: false, author: a, voters: [b, c] },
      { real: true, voters: [a] },
    ])
    expect(p.score(a)).toBe(300)
    expect(p.score(artist)).toBe(50)
    expect(p.score(b)).toBe(0)
    p.ok({ type: 'heart' }, c)
    expect(p.send({ type: 'heart' }, c).error).toBeTruthy()
    expect(p.send({ type: 'heart' }, artist).error).toBeTruthy()
    while (p.r.phase !== 'awards') p.next()
    expect(p.score(a)).toBe(300)
    expect(p.r.awards.map((x) => x.title)).toEqual(['Master Artist', 'Smooth Bluffer', 'Crowd Favorite'])
    expect(p.r.awards.every((x) => p.ids.includes(x.id))).toBe(true)
    expect(p.r.awards.map((x) => x.value)).toEqual(['1 match', '2 players fooled', '1 heart'])
  })
  it('supplies distinct decoys and uses the last private draft at the deadline in a two-player room', () => {
    const p = studio(2)
    p.draw()
    const voter = p.ids.find((id) => id !== p.get('sketch').artist)!
    p.ok({ type: 'bluff', text: 'My brave pudding', draft: true }, voter)
    expect(p.get('sketch', voter).textDraft).toBe('My brave pudding')
    expect(JSON.stringify(p.snapshot())).not.toContain('My brave pudding')
    p.tick()
    expect(p.get('sketch').options!.some((o) => o.title === 'My brave pudding')).toBe(true)
    expect(new Set(p.get('sketch', voter).options!.map((o) => o.title)).size).toBeGreaterThanOrEqual(3)
    p.tick()
    p.next()
    p.tick()
    expect(new Set(p.get('sketch').options!.map((o) => o.title)).size).toBeGreaterThanOrEqual(3)
  })
  it('requires zero typing in Family Picture and gives three distinct illustrated decoys and matching rewards', () => {
    const p = studio(4, true)
    p.ids.forEach((id) => expect(p.get('sketch', id).prompt?.icons).toHaveLength(2))
    p.draw()
    for (let round = 1; round <= 4; round++) {
      expect(p.r.phase).toBe('vote')
      const { artist, options } = p.get('sketch')
      expect(new Set(options!.map((o) => o.title)).size).toBe(4)
      expect(new Set(options!.map((o) => o.icons?.join())).size).toBe(4)
      expect(options!.every((o) => o.icons?.length === 2)).toBe(true)
      const correct = options!.find((o) => o.title === prompts[p.g.prompts[artist!]].title)!
      for (const id of p.ids) if (id !== artist) p.vote(id, correct.index)
      expect(p.r.phase).toBe('reveal')
      expect(p.get('sketch').reveals).toHaveLength(1)
      p.next()
    }
    expect(p.r.players.every((player) => player.score === 450)).toBe(true)
    expect(p.r.awards.map((x) => x.title)).toContain('Eagle Eye')
    p.ok({ type: 'start' })
    expect(p.r.sketchMode).toBe('bluff')
  })
})

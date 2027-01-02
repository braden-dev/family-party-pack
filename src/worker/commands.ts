import { contentModes, paceModes, themeIds } from '../shared/themes'
import { z } from 'zod'
import { avatars, cheers, keys } from '../shared/catalog'
import { encore, songs } from '../shared/games/choir'
import { trackIds } from '../shared/games/kart'
import { boardModes, botModes, resources } from '../shared/games/pioneers'

const index = (count: number) => z.number().int().min(0).lt(count)
const seat = z.string().regex(/^p[1-9]\d{0,8}$/)
const label = (max: number) =>
  z
    .string()
    .max(120)
    .transform((value) =>
      value
        .normalize('NFKC')
        .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
        .trim()
        .replace(/\s+/g, ' '),
    )
    .pipe(z.string().max(max))
const playerName = label(300).transform((name) => Array.from(name).slice(0, 18).join(''))
const png = z
  .string()
  .max(20502)
  .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/)
  .refine((value) => {
    // Restrict decoded dimensions as well as the compressed message size.
    try {
      const bytes = atob(value.slice(22))
      const dimensions = new DataView(
        Uint8Array.from(bytes.slice(16, 24), (c) => c.charCodeAt(0)).buffer,
      )
      const side = dimensions.getUint32(0)
      return (
        bytes.length < 15360 &&
        bytes.startsWith('\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR') &&
        [48, 64, 128, 256, 384].includes(side) &&
        dimensions.getUint32(4) === side &&
        bytes.endsWith('IEND\xaeB\x60\x82')
      )
    } catch {
      return false
    }
  })

// Nineteen cards of each resource exist, so no pile can hold more.
const amount = z.number().int().min(0).max(19)
const cards = z.object({ wood: amount, brick: amount, wool: amount, grain: amount, ore: amount })
const resource = z.enum(resources)
const hex = index(19)
const vertex = index(54)
const edge = index(72)
const tableSeat = index(4)

export const settingsPatch = z.object({
  theme: z.enum(themeIds).optional(),
  content: z.enum(contentModes).optional(),
  pace: z.enum(paceModes).optional(),
  guestSettings: z.boolean().optional(),
  allowLateJoin: z.boolean().optional(),
})

const commands = z.discriminatedUnion('type', [
  settingsPatch.extend({ type: z.literal('settings') }),
  z.object({ type: z.literal('resetStars') }),
  z.object({
    type: z.literal('join'),
    name: playerName,
    avatar: index(avatars.length),
    isSpectator: z.boolean(),
  }),
  z.object({ type: z.literal('profile'), name: playerName, avatar: index(avatars.length) }),
  z.object({ type: z.literal('spectate'), watch: z.boolean() }),
  z.object({ type: z.literal('cheer'), emoji: z.enum(cheers) }),
  z.object({ type: z.literal('promote'), id: seat }),
  z.object({ type: z.literal('remove'), id: seat }),
  z.object({ type: z.literal('select'), game: z.enum(keys) }),
  z.object({ type: z.literal('spoken'), on: z.boolean() }),
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('next') }),
  z.object({ type: z.literal('lobby') }),
  z.object({ type: z.literal('drawing'), png, draft: z.boolean().optional() }),
  z.object({ type: z.literal('eraseDraft') }),
  z.object({ type: z.literal('ready'), on: z.boolean() }),
  z.object({ type: z.literal('sketchMode'), mode: z.enum(['bluff', 'family']) }),
  z.object({ type: z.literal('bluff'), text: label(42), draft: z.boolean().optional() }),
  z.object({ type: z.literal('sketchVote'), index: index(50) }),
  z.object({ type: z.literal('heart') }),
  z.object({ type: z.literal('decision'), choice: z.enum(['stay', 'bank']) }),
  z.object({ type: z.literal('stockingReady') }),
  z.object({ type: z.literal('shaker'), on: z.boolean() }),
  z.object({ type: z.literal('instrument'), vote: z.enum(encore) }),
  z.object({ type: z.literal('song'), index: index(songs.length) }),
  z.object({ type: z.literal('ring'), at: z.number(), bell: index(3) }),
  z.object({ type: z.literal('choose'), index: index(4) }),
  z.object({ type: z.literal('clue'), text: label(42) }),
  z.object({ type: z.literal('said') }),
  z.object({ type: z.literal('gotIt') }),
  z.object({ type: z.literal('phoneOnly') }),
  z.object({ type: z.literal('accuse'), id: seat }),
  z.object({ type: z.literal('steal'), index: index(16) }),
  z.object({
    type: z.literal('kartSetup'),
    mode: z.enum(['cup', 'single']).optional(),
    cup: z.union([z.literal(0), z.literal(1)]).optional(),
    track: z.enum(trackIds).optional(),
    laps: z.union([z.literal(2), z.literal(3)]).optional(),
    bots: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('kartPose'),
    x: z.number().min(-400).max(400),
    z: z.number().min(-400).max(400),
    y: z.number().min(-60).max(80),
    angle: z.number().min(-7).max(7),
    speed: z.number().min(0).max(70),
    drift: z.number().min(-10).max(10),
    lap: z.number().int().min(1).max(3),
    progress: z.number().min(-0.03).max(1),
    finishedAt: z.number().nonnegative().nullable(),
    rescue: z.boolean().optional(),
  }),
  z.object({ type: z.literal('buzz') }), // Face-Off and Toss-Up
  z.object({ type: z.literal('feudControl'), play: z.boolean() }),
  z.object({ type: z.literal('feudGuess'), text: label(42) }),
  z.object({ type: z.literal('feudHuddle'), text: label(42) }),
  z.object({ type: z.literal('spin') }),
  z.object({ type: z.literal('letter'), letter: z.string().regex(/^[A-Z]$/) }), // consonant or vowel
  z.object({ type: z.literal('mystery'), open: z.boolean() }),
  z.object({ type: z.literal('solve'), text: label(60) }),
  z.object({ type: z.literal('solving') }), // reserves the turn while they type
  z.object({ type: z.literal('tabooGo') }),
  z.object({
    type: z.literal('tabooJudge'),
    result: z.enum(['got', 'skip', 'buzz']),
    seq: z.number().int().nonnegative(),
  }),
  z.object({ type: z.literal('triviaVote'), index: index(3) }),
  z.object({ type: z.literal('triviaAnswer'), index: index(4) }),
  z.object({ type: z.literal('triviaWager'), percent: z.number().int().min(0).max(100) }),
  z.object({ type: z.literal('kartAssist'), on: z.boolean() }),
  z.object({ type: z.literal('kartFire') }),
  z.object({
    type: z.literal('pioneersSetup'),
    target: z.union([z.literal(8), z.literal(10)]).optional(),
    bots: z.enum(botModes).optional(),
    board: z.enum(boardModes).optional(),
  }),
  z.object({ type: z.literal('pioneersFound'), vertex, edge }),
  z.object({ type: z.literal('pioneersRoll') }),
  z.object({ type: z.literal('pioneersDiscard'), cards }),
  z.object({ type: z.literal('pioneersRobber'), hex, from: tableSeat.optional() }),
  z.object({
    type: z.literal('pioneersBuild'),
    piece: z.enum(['road', 'town', 'city']),
    at: edge, // an edge for roads, a vertex otherwise
  }),
  z.object({ type: z.literal('pioneersDev') }),
  z.object({ type: z.literal('pioneersKnight'), hex, from: tableSeat.optional() }),
  z.object({ type: z.literal('pioneersRoads'), edges: z.array(edge).min(1).max(2) }),
  z.object({ type: z.literal('pioneersPlenty'), take: z.array(resource).min(1).max(2) }),
  z.object({ type: z.literal('pioneersMonopoly'), resource }),
  z.object({ type: z.literal('pioneersBank'), give: resource, want: resource }),
  z.object({
    type: z.literal('pioneersOffer'),
    give: cards,
    want: cards,
    to: tableSeat.optional(),
  }),
  z.object({
    type: z.literal('pioneersReply'),
    answer: z.enum(['yes', 'no', 'counter']),
    give: cards.optional(),
    want: cards.optional(),
  }),
  z.object({ type: z.literal('pioneersDeal'), seat: tableSeat }),
  z.object({ type: z.literal('pioneersCancel') }),
  z.object({ type: z.literal('pioneersEnd') }),
])
export type Command = z.infer<typeof commands>
export type WireMessage = { type: 'ping'; sent: number } | { turn?: number; command: Command }
export function parseMessage(input: string | ArrayBuffer): WireMessage | null {
  if (typeof input !== 'string' || input.length > 22000) return null
  try {
    const json = JSON.parse(input)
    if (json?.type === 'ping' && Number.isFinite(json.sent)) return { type: 'ping', sent: json.sent }
    const parsed = commands.safeParse(json)
    if (!parsed.success) return null
    const command = parsed.data
    if (command.type !== 'join' && command.type !== 'cheer' && !Number.isSafeInteger(json.turn))
      return null
    return { turn: json.turn, command }
  } catch {
    return null
  }
}

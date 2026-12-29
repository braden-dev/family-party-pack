import { alphabet, validCode } from '../shared/catalog'
import type { GameRoom } from './room'
export { GameRoom } from './room'

export interface Env {
  GAME_ROOM: DurableObjectNamespace<GameRoom>
  ASSETS: Fetcher
}
function newCode() {
  let code = ''
  while (code.length < 4) {
    const n = crypto.getRandomValues(new Uint8Array(1))[0]
    if (n < 256 - (256 % alphabet.length)) code += alphabet[n % alphabet.length]
  }
  return code
}
const error = (message: string, status: number) => Response.json({ error: message }, { status })

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    const origin = request.headers.get('Origin')
    if (origin && origin !== url.origin) return error('Join from the party page.', 403)
    const stub = (code: string) => env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code))
    if (url.pathname === '/api/rooms') {
      if (request.method !== 'POST') return error('Use POST to create a room.', 405)
      for (let attempts = 0; attempts < 8; attempts++) {
        const code = newCode()
        const result = await stub(code).fetch(
          `https://room.internal/init/${code}` +
            (url.searchParams.get('mode') === 'phone' ? '?mode=phone' : ''),
          { method: 'POST' },
        )
        if (result.status === 409) continue
        if (!result.ok) return error('Couldn’t start this party. Try again.', 503)
        const key = await result.text()
        if (!key) return Response.json({ code }, { headers: { 'Cache-Control': 'no-store' } })
        // An invite shares the room code only. Host rights stay on the TV
        // that created this room, including across page reloads.
        return Response.json(
          { code },
          {
            headers: {
              'Set-Cookie': `tv_${code}=${key}; Path=/api/rooms/${code}/; HttpOnly; SameSite=Strict; Max-Age=86400${url.protocol === 'https:' ? '; Secure' : ''}`,
              'Cache-Control': 'no-store',
            },
          },
        )
      }
      return error('Try hosting again in a moment.', 503)
    }
    const match = /^\/api\/rooms\/([A-Z2-9]{4})\/(status|ws)$/.exec(url.pathname)
    if (!match || !validCode(match[1])) return error('Room not found.', 404)
    if (request.method !== 'GET') return error('Use GET to join a room.', 405)
    return stub(match[1]).fetch(request)
  },
} satisfies ExportedHandler<Env>

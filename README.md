# North Pole Party Pack

Five Christmas party games share one TV and one room code. The TV runs the show and plays the audio. Each phone gets a private controller. Everyone keeps the same seat between games.

## Run it locally

Use a current Node 22 LTS or newer with npm. The development command builds the static assets and starts a real local Worker with Durable Objects.

```sh
npm ci
npm run dev -- --port 8787
```

Open [the local party](http://localhost:8787) on the TV browser. For live UI edits, run `npx vite` in another terminal while Wrangler listens on port 8787. Vite proxies HTTP and WebSocket traffic to the Worker. Rebuild with `npm run build` to refresh Wrangler’s static assets.

For a LAN rehearsal, use `npm run dev -- --ip 0.0.0.0 --port 8787` on a trusted network and open the computer’s LAN address **on the TV**. The QR code uses that page’s origin. A QR code generated on localhost points each phone at itself. Use HTTPS for screen wake lock and clipboard support.

## Host a game

1. Choose **Host on TV** on the laptop connected to the TV. Keep this browser open. Check the speaker and lobby music buttons and set the TV volume.
2. Scan the QR with a phone or enter the four characters from the TV. Tap a pal and join. The name is optional. **Watch & cheer** works without a player assignment.
3. The first phone gets **Host Remote**. The TV can pass it to any connected guest by clicking their avatar in **Party crew**. Tap your own name or portrait in the phone lobby to edit it.
4. Choose a game and start. The TV shows a five-second visual guide. The host can skip phases, move to the next round, play again, or take everyone back to the shelf. During a game, click the corner code to enlarge the invitation.
5. Keep using the same browser to resume a seat. Reopening the invite or using **Rejoin** restores its score and private role. A separate browser profile is a separate seat.

| Game | Minimum | What happens |
| --- | --- | --- |
| Doodle Toss | 1 | Draw or stamp, then flick through three 40-second challenges. A tap aims for you. Flicks are faster and worth double. Open the tree at the end to save a PNG. |
| Snowbody Knows | 1 | Make one to three parts with stickers or ink. Two rounds mix six possible themes. A larger assignment gives the workshop 50 seconds. A one-part build gets 35 seconds. Vote for the funniest of at least four snowmen. |
| The Terrible Bell Choir | 1 | Pick a melody lane or a shaker. The host can choose a song during setup. The room votes for the encore instrument. A Ghost Elf covers missing and idle musicians. See [the bell book](MUSIC.md) for the four historical scores. |
| Sleigh Dilemmas | 2 | One Hot Seat turn per starting player, up to eight. Everyone predicts together. Family guesses appear for four seconds before the truth flips. |
| Grinch Undercover | 2 for practice, 3+ recommended | Select typed or spoken clues on the shelf. Seven or more players get two bluffers. Debate for up to 75 seconds, change votes until lock, and try a last-chance steal. Only the verdict and awards identify the secret publicly. |

Guests can join during play. A new arrival can start tossing, enter a workshop, vote for a snowman or join a song as a shaker. Fixed-role games seat new arrivals at the next round. Switch between playing and watching in the lobby. The room remembers drawn themes, songs, prompts and boards across replays.

## Check the build

```sh
npm run typecheck
npm run build
npm test
npx wrangler deploy --dry-run
```

With `npx wrangler dev --port 8787` running, use another terminal for the network and browser checks.

```sh
npm run smoke
npm run playtest
npm run test:resilience
npm run test:family
npm run test:recovery
```

- `smoke` creates an actual room, checks all SPA paths, opens TV and phone sockets, waits for a real alarm, launches a doodle and verifies score restoration.
- `playtest` decodes the on-screen QR code and runs four separate phone sessions and a TV through all five games. It checks audio dispatch, the tree download, private role interactions, and both clue modes.
- `test:resilience` checks sketch autosaves, sticker and freehand recovery, small phone controls, a short reconnect and a longer dropout.
- `test:family` uses a couch host, seven more players and a spectator at 1280 × 720. It checks two-bluffer privacy, the offline steal, framing and a burst of concurrent flicks.

- `test:recovery` runs its own isolated local Wrangler process on an unused port with disposable SQLite storage. It restarts that process twice to verify the host, score, artwork, private roles and unrevealed clues survive. This command can run independently after the build.

Browser checks use Playwright and the installed Chrome by default. To use bundled Chromium, run `npx playwright install chromium` and set `CHROME_CHANNEL=chromium`. For WebKit, install the Playwright WebKit browser with its OS dependencies and set `BROWSER_ENGINE=webkit`. Override `PARTY_ORIGIN` for another test server or `PARTY_CAPTURE_DIR` to change the default screenshot folder, `/tmp/north-pole-party-review`. The browser checks create fresh rooms.

## Cloudflare

The release command is `npm run deploy` from an authenticated Wrangler environment. It bundles the frontend and deploys the Worker, assets and the initial SQLite-backed `GameRoom` migration in `wrangler.jsonc`. The Worker accepts same-origin requests. The TV and phones should use a single HTTPS origin such as the Worker URL or a mapped custom domain. Custom domain and DNS setup are separate from the build.

- `src/worker/index.ts` routes room creation, status and WebSocket upgrades. Static assets provide fallback SPA routes.
- `src/worker/room.ts` owns hibernatable sockets, heartbeats, storage, the next alarm and per-socket art delivery. It stores artwork independently from the frequently updated room record. A room expires after twelve empty hours.
- `src/worker/engine.ts` owns the host permissions, phase changes and per-seat snapshots. Players who drop during an unfinished action get a six-second grace period before an all-ready advance. The original deadline still applies.
- `src/worker/games/` contains the five authoritative scoring and phase machines. `src/shared/games/` holds the decks, view types, note charts and shared motion math. `src/client/games/` contains the TV and phone renderers.
- `src/client/room.tsx` handles seat storage, reconnect, clock offset and screen wake lock. `src/client/audio/synth.ts` generates TV-only Web Audio effects and instrument sounds.

The invite code is for sharing with a trusted group. Up to 48 seats and 96 concurrent sockets are accepted per room. Public seat IDs are separate from private reconnect tokens. The TV authenticates with a room-scoped HttpOnly cookie. Avoid sharing browser storage or raw socket URLs. Use the invite link from the TV. As in a physical party game, anyone with the code can join. Guests should keep role screens private.

All fonts, QR generation and illustrations run locally. The original character art, painted canvas scenes and sticker sets are in the client. The build packages selected Google Noto vector props for cards and reactions. See [asset credits](public/licenses/NOTICE.txt).

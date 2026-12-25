# North Pole Party Pack

Six Christmas party games share one TV and one room code. The TV runs the show and plays the audio. Each phone gets a private controller. Everyone keeps the same seat between games.

## Run it locally

Use a current Node 22 LTS or newer with npm. The development command builds the static assets and starts a real local Worker with Durable Objects.

```sh
npm ci
npm run dev -- --port 8787
```

Open [the local party](http://localhost:8787) on the TV browser. For live UI edits, run `npx vite` in another terminal while Wrangler listens on port 8787. Vite proxies HTTP and WebSocket traffic to the Worker. Rebuild with `npm run build` to refresh Wrangler’s static assets.

For a LAN rehearsal, use `npm run dev -- --ip 0.0.0.0 --port 8787` on a trusted network and open the computer’s LAN address **on the TV**. The QR code uses that page’s origin. A QR code generated on localhost points each phone at itself. Use HTTPS for screen wake lock and clipboard support.

## Host a game

1. Choose **Host on TV** on the laptop connected to the TV. Keep this browser open. Set the volume with the speaker controls. The music button toggles the [background recordings](MUSIC.md) independently. The music pauses during handbell performances.
2. Scan the QR with a phone or enter the four characters from the TV. Tap a pal and join. The name is optional. **Watch & cheer** works without a player assignment.
3. The first phone gets **Host Remote**. The TV can pass it to any connected guest by clicking their avatar in **Party crew**. Tap your own name or portrait in the phone lobby to edit it.
4. Choose a game and start. The guide stays up while you explain the rules. Guests tap **👍 I'm Ready!** to check in. Either host can start with **Got it — Let's Play! ▶**. On the TV you can also press Enter or Space. The host can skip phases, move to the next round, play again, or take everyone back to the shelf. During a game, click the corner code to enlarge the invitation.
5. Keep using the same browser to resume a seat. Reopening the invite or using **Rejoin** restores its score and private role. A separate browser profile is a separate seat.

| Game | Minimum | What happens |
| --- | --- | --- |
| Sketch & Bluff | 2 | Pick Drawful Bluff or Family Picture on the guide. Everyone gets 45 seconds to draw. Up to six pictures go on show. Guess the real title for 100 points or earn 100 for each player fooled. Artists earn 50 per correct guess. Send hearts during the reveal and save the whole gallery on the TV. |
| Greedy Stocking | 1 | Share gifts over five rounds. Bank to keep your stash plus a share of floor loot. A lone runner gets 40 extra. Staying in risks everything in your hands when a trap repeats. A missed decision counts as staying. |
| The Terrible Bell Choir | 1 | Match the three shapes when they reach the gold line on the TV or phone. Each bell shows its next pitch. Only a human strike makes a sound. Misses and clanks drop Harmony. Kid Mode offers one easy shaker. Vote on an instrument for the encore. See [the bell book](MUSIC.md) for the four scores. |
| Sleigh Dilemmas | 2 | One Hot Seat turn per starting player, up to eight. Everyone can change their pick until the last player answers. Family guesses appear for four seconds before the truth flips. |
| Grinch Undercover | 2 for practice, 3+ recommended | Select typed or spoken clues on the shelf. Seven or more players get two bluffers. Early votes leave 30 seconds to debate before the final countdown. The host can extend the 75-second timer or skip ahead. A pending clue or steal sends automatically near the deadline. Only the verdict and awards identify the secret publicly. |
| Sleigh Kart Grand Prix | 1 | Race a four-track Candy Cane or North Star Cup, or pick any one of eight tracks. Choose two or three laps. Optional bots fill the grid to six. |

Guests can cheer during play. Players join the next Stocking round, Choir setup or race grid. A new Sketch game deals fresh prompts to the whole crew. Switch between playing and watching in the lobby. The room remembers songs, prompts and boards across replays.

## Race a sleigh

On the TV or first player's **Host Remote**, set the race options and tap **Start race**. After 20 seconds the current selection starts automatically. The TV cycles through three cameras. Players joining mid-race can watch live and enter the next grid. In a group larger than six, those with fewer starts get priority for the next race.

- Hold the phone sideways for a wide view, or keep it upright. The kart accelerates automatically. Drag the stick or enable **Tilt** and hold steady to set the center. Motion controls need a supported browser and may require HTTPS and permission.
- Hold **Drift** while steering, then release for a turbo. Blue, orange and purple sparks signal bigger boosts. **Kid Assist** guides you away from edges and prevents falls on Starlight Sleighway.
- Pick up a floating gift and tap **Item** after the roulette stops. Snowballs fly forward. Candy canes home in, fruitcakes catch pursuers, cocoa boosts speed and a star protects you for five seconds.
- On a keyboard, steer with Left/Right or A/D, brake with Down or S, drift with Shift or Space and fire with E, F or Enter.
- A win earns 15 points. The next five places earn 12, 10, 8, 6 and 4. Races close 15 seconds after the first finish or at two minutes, whichever comes first. The host can start the next race during the ten-second standings break.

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
npm run test:kart
npm run test:kart-load
npm run test:recovery
```

- `smoke` creates a room, checks all SPA paths, opens TV and phone sockets, waits on the manual guide, and verifies a real pull alarm, safe bank and score restoration.
- `playtest` decodes the QR code and uses four phones and a TV. It plays both Sketch modes, saves the PNG, plays five Stocking rounds with a natural bust, and checks silent Choir misses, clanks and pitched hits. It also tests private roles and both clue modes. Set `PARTY_DEADLINES=1` to check a full silent encore and wait for real clue, discussion and steal deadlines.
- `test:resilience` checks drawing and bluff recovery, both autosave deadlines, small phone controls, a short reconnect and a longer dropout.
- `test:family` checks two-bluffer privacy, an offline steal, simultaneous bluffs and the ten-player vault at 1280 × 720. It checks the Choir stage with one, two, eight and ten players and a 375 × 553 controller.
- `test:kart` uses Chrome, a TV and two landscape phones. It exercises WebGL, the cameras, music crossfades, touch, keyboard, live poses, items, assists and the awards. Set `KART_ALL=1` for all eight tracks. Set `KART_FULL=1` for a real-time four-race cup, a mid-race join and reconnect, and a three-lap single race. On Linux the test enables Vulkan automatically when `/dev/nvidia0` is present. Use `KART_GPU=vulkan` for other Vulkan devices or `KART_GPU=software` for SwiftShader.
- `test:kart-load` drives six simulated phones at 20 poses and 20 pings per second each for five seconds. It checks every driver’s final position on all eight sockets, including a TV and a spectator, and checks the size and frequency of the broadcast frames.
- `test:recovery` runs its own isolated local Wrangler process on an unused port with disposable SQLite storage. It restarts that process during three games to verify the host, score, artwork, private roles, unrevealed clues and live race checkpoint survive. This command can run independently after the build.

Browser checks use Playwright and the installed Chrome by default. To use bundled Chromium, run `npx playwright install chromium` and set `CHROME_CHANNEL=chromium`. For WebKit, install the Playwright WebKit browser with its OS dependencies and set `BROWSER_ENGINE=webkit`. The kart controls test uses Chrome’s multi-touch debugging protocol and stays on Chromium. Override `PARTY_ORIGIN` for another test server or `PARTY_CAPTURE_DIR` to change the default screenshot folder, `/tmp/north-pole-party-review`. The browser checks create fresh rooms.

## Cloudflare

The release command is `npm run deploy` from an authenticated Wrangler environment. It bundles the frontend and deploys the Worker, assets and the initial SQLite-backed `GameRoom` migration in `wrangler.jsonc`. The Worker accepts same-origin requests. The TV and phones should use a single HTTPS origin such as the Worker URL or a mapped custom domain. Custom domain and DNS setup are separate from the build.

- `src/worker/index.ts` routes room creation, status and WebSocket upgrades. Static assets provide fallback SPA routes.
- `src/worker/room.ts` owns hibernatable sockets, heartbeats, storage, the next alarm and per-socket art delivery. It stores artwork independently from the frequently updated room record. A room expires after twelve empty hours.
- `src/worker/engine.ts` owns the host permissions, phase changes and per-seat snapshots. A brief disconnect retains a player in rosters and ready checks for six seconds, even across phase changes. The original deadline still applies.
- `src/worker/games/` contains the six authoritative scoring and phase machines. `src/shared/games/` holds the decks, view types, note charts and shared motion math. `src/client/games/` contains the TV and phone renderers.
- The kart controller runs local 60 Hz physics against shared track splines. Each phone sends its own pose about 15 times per second. The room simulates bots, resolves items and relays one compact frame per tick. It checkpoints progress every two seconds and saves phase changes immediately.
- `src/client/room.tsx` handles seat storage, reconnect, clock offset and screen wake lock. `src/client/audio/synth.ts` generates TV-only Web Audio effects and instrument sounds. `src/client/audio/bgm.ts` streams the two sides of a music crossfade through the same volume control.

The invite code is for sharing with a trusted group. Up to 48 seats and 96 concurrent sockets are accepted per room. Public seat IDs are separate from private reconnect tokens. The TV authenticates with a room-scoped HttpOnly cookie. Avoid sharing browser storage or raw socket URLs. Use the invite link from the TV. As in a physical party game, anyone with the code can join. Guests should keep role screens private.

All fonts, QR generation and illustrations run locally. The original character art and game illustrations are in the client. The build packages selected Google Noto vector props for cards and reactions. See [asset credits](public/licenses/NOTICE.txt).

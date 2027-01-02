# Family Party Pack

Play eleven party games on phones with one room code. Everyone sees the live board and their private controls. A shared TV is optional. Everyone keeps the same seat between games.

## Run it locally

Use a current Node 22 LTS or newer with npm. The development command builds the static assets and starts a real local Worker with Durable Objects.

```sh
npm ci
npm run dev -- --port 8787
```

Open [the local party](http://localhost:8787) in a browser. For live UI edits, run `npx vite` in another terminal while Wrangler listens on port 8787. Vite proxies HTTP and WebSocket traffic to the Worker. Rebuild with `npm run build` to refresh Wrangler’s static assets.

For a LAN rehearsal, use `npm run dev -- --ip 0.0.0.0 --port 8787` on a trusted network and open the computer’s LAN address on the hosting device. The QR code uses that page’s origin. A QR code generated on localhost points each phone at itself. Use HTTPS for screen wake lock and clipboard support.

## Host a game

1. Choose **Create Room · Play on Phones** to join as the first player and host. For a TV with its own host controls, choose **Host on a TV Screen** in the TV browser instead.
2. Share the invite link, tap the QR code to enlarge it or read out the four-character code. Guests choose **Join with Code** and a pal. Names are optional. Tap your portrait in the phone lobby to edit it.
3. Choose a game on the host phone or the original TV. In Chill mode the guide stays up until the host starts. Players can take their time to draw, vote and type. The host can skip ahead if anyone steps away. Taboo turns, songs and races still run on a clock.
4. To add a shared screen to a phone party, open the **Host Remote** link **Open TV View** on that screen. The phones hand off sound to the TV. If it disconnects, reconnect it or choose **Continue on Phones**. If the host phone goes offline, the remote passes to a connected guest after 30 seconds and returns when the host reconnects.
5. Keep the same room for **Party stars**. First, second and third on the human podium earn three, two and one stars. Each ribbon adds one more. Everyone tied for a podium place shares its medal and placement stars, including ties for third. In team rounds of Family Feud, Wheel of Fortune and Party Taboo each winner gets two stars and each runner-up gets one. Tied teams share the win. Look for the gold badge in **Party crew** to see who leads the night.
6. Keep using the same browser to resume a seat. Reopening the invite or using **Rejoin** restores its score and private role. A separate browser profile is a separate seat.

Open **Settings** from the theme pill on Home to preview General, Christmas, New Year’s Eve, Halloween, Thanksgiving, Spring or Summer. The new room inherits your selection. Use the gear on the TV or a phone to switch the room live or adjust that device’s audio. In the lobby, choose **Classic Timed** for countdowns or **Chill** for untimed input. The host phone and original TV can lock settings, close late player seats while keeping spectators and reconnects, and reset party stars without changing game scores.

## Eleven party games

| Game | Minimum | What happens |
| --- | --- | --- |
| Family Feud | 2 | Buzz in and name a top survey answer. At four or more, two teams can play, pass or steal after three strikes. Smaller groups play individually with two misses per board. Round four pays double. |
| Wheel of Fortune | 2 | Buzz in for a $1,000 Toss-Up before each puzzle. Spin for consonants, buy vowels for $250, then solve to bank the cash. Five or more players share three teams. The third puzzle pays double. |
| Party Taboo | 2 | Give clues for 60 seconds without saying the five forbidden words. Rivals can buzz to take away a point. A trio rotates roles. A pair tries for 15 words together in four turns. |
| Grand Trivia Night | 1 | Vote on categories. Answers start at 1,000 points and settle at 500 after 20 seconds, with no deadline in Chill mode. The longest streak earns the On Fire award. Wager on the eighth question after seeing its category. Even at zero, you can wager 500 points. |
| Sketch & Bluff | 2 | Two players start in Family Picture mode. Pick either mode on the guide and keep it on replay. Everyone draws at their own pace. Skipping saves drawings and valid bluffs in progress. Up to six pictures go on show. Guess the real title for 100 points or earn 100 for each player fooled. Artists earn 50 per correct guess. Send hearts during the reveal and save the whole gallery on the TV. |
| Greedy Vault | 1 | Share gifts over five rounds. Bank to keep your stash plus a share of floor loot. The gift pot scales with the starting group. In multiplayer, banking alone adds 25% of your stash, at least 10 points. Two matching traps wipe out unbanked gifts. Miss two decisions and your phone banks automatically. Tap **I’m back!** to join the next round. |
| The Terrible Bell Choir | 1 | Match the three shapes when they reach the gold line on the TV or phone. Each bell shows its next pitch. Only a human strike makes a sound. A clank costs up to 10 points and jams your bells for 450 ms. Misses and clanks drop Harmony. Kid Mode offers a one-button shaker that scores on the beat. Vote on an instrument for the encore. See [the bell book](MUSIC.md) for the four scores. |
| Hot Seat Dilemmas | 2 | Rotate the Hot Seat for four to eight rounds. A match in a two-player game earns 100 each. A Plot Twist needs at least three incorrect guesses and no matches. Everyone can change their pick until the last player answers. Family guesses appear for four seconds before the truth flips. |
| Spy Undercover | 2 for practice, 3+ recommended | Select typed or spoken clues on the shelf. Play three rounds with five or more players, two with smaller groups. At seven players, two spies know each other. Avoid the words on the board. Correct voters earn 50 extra when the detectives win. Votes lock three seconds after everyone votes. Changing a vote restarts the grace period. The host can lock votes early. Only the verdict and awards identify the secret publicly. |
| Grand Prix Kart | 1 | Race a four-track Candy Cane or North Star Cup, or pick any one of eight tracks. Choose two or three laps. Optional bots fill the grid to six. |
| Island Pioneers | 1 | Found two settlements, trade resources and build across a shared island. Up to four people play, bots can fill empty seats and everyone else can watch and cheer. |

Guests can cheer during play. Players join the next Vault round, Choir setup or race grid. Late arrivals can bluff and vote on the next Sketch drawing. Switch between playing and watching in the lobby. The room remembers songs, prompts and boards across replays.

## Play Pioneers

1. Pick **10 Classic** or **8 Quick**. Choose how many seats to fill with bots. With at least two people you can turn bots off. Choose **Balanced** or **Random**, then tap **Shuffle island** until you like the preview. Tap **Start game**.
2. Pick a white corner, then a connecting road. Drag to magnify the board. Tap **Undo** to change your mind or **Settle here** to confirm. The second round goes in reverse order. Your second settlement gives you the resources it touches.
3. Roll for everyone. Matching tiles pay one card per settlement and two per city. A seven makes everyone holding at least eight cards discard half, rounded down. Move the robber to block a tile and steal a random card from a neighbor there.
4. Build and trade in any order. Ports improve bank rates automatically. A player offer stays open until the active player chooses a deal or closes it. Tap **Costs ?** for prices and rules, or a player's name to see their pieces and ports.
5. Reach the goal on your own turn. Settlements earn one point each and cities earn two. Longest Road starts at five roads and Largest Army at three played knights. Each bonus is worth two points. Your private total includes victory cards.

## Race a sleigh

On the TV or first player's **Host Remote**, set the race options and tap **Start race**. Setup waits for the host in Chill mode. Each phone can choose **Kid Assist** and **Tilt Steer** before the start. The TV has three cameras. **Follow Leader** follows the leading human. Players joining mid-race can watch live and enter the next grid. In a group larger than six, those with fewer starts get priority for the next race.

- Hold the phone sideways for a wide view, or keep it upright. The kart accelerates automatically. Drag the stick or enable **Tilt** and hold steady to set the center. Motion controls need a supported browser and may require HTTPS and permission.
- Hold **Drift** while turning, then release for a turbo. Sharp turns charge faster. A turbo has to end before you can charge another. Blue, orange and purple sparks signal bigger boosts. **Kid Assist** guides you away from edges and prevents falls on Starlight Sleighway at 94% of normal top speed.
- Pick up a floating gift and tap **Item** after the roulette stops. Snowballs fly forward. Candy canes home in, fruitcakes catch pursuers, cocoa boosts speed and a star protects you for five seconds.
- On a keyboard, steer with Left/Right or A/D, brake with Down or S, drift with Shift or Space and fire with E, F or Enter.
- A win earns 15 points. The next five places earn 12, 10, 8, 6 and 4. Races end when everyone finishes, 15 seconds after the first human finish or at two minutes, whichever comes first. The host can start the next race during the ten-second standings break. Bots earn race points, but the final podium celebrates the top humans.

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
npm run test:classics
npm run test:pioneers
npm run test:kart
npm run test:kart-load
npm run test:recovery
```

- `smoke` creates a room, checks all SPA paths, opens TV and phone sockets, waits on the manual guide, and verifies a real pull alarm, safe bank and score restoration.
- `playtest` decodes the QR code and uses four phones and a TV. It plays both Sketch modes, saves the PNG, plays five Stocking rounds with a natural bust, and checks silent Choir misses, clanks and pitched hits. It also tests private roles and both clue modes. Set `PARTY_DEADLINES=1` to check a full silent encore and automatic vote locking.
- `test:resilience` checks drawing and bluff recovery, drafts on host skip, small phone controls, a short reconnect, a longer dropout, remote handoff and restoration, a two-TV pause, and removal of both offline and duplicate players.
- `test:pioneers` checks touch and keyboard placement, trades, bots, spectators, socket privacy, reconnects and seven themes in Chrome. Allow just over two minutes for the real turn timer. Set `PARTY_ORIGIN` to your Worker and `PARTY_CAPTURE_DIR` for screenshots. `test:recovery` also restarts the Worker during a bot turn.
- `test:classics` plays all four game shows with a TV, four phones and a spectator. It checks both shelf sizes, compact phones, private socket views, tied podiums, TV sound and the production bundle. Set `PARTY_CLASSICS="feud trivia"` to run a subset.
- `test:family` checks two-bluffer privacy, an offline steal, simultaneous bluffs and the ten-player vault at 1280 × 720. It checks the Choir stage with one, two, eight and ten players and the bells and ten-player vote grid on a 375 × 553 controller.
- `test:kart` uses Chrome, a TV and two phones in landscape and portrait. It exercises WebGL, the cameras, music crossfades, touch, keyboard, live poses, items, assists and the awards. Set `KART_ALL=1` for all eight tracks. Set `KART_FULL=1` for a real-time four-race cup, a mid-race join and reconnect, and a three-lap single race. On Linux the test enables Vulkan automatically when `/dev/nvidia0` is present. Use `KART_GPU=vulkan` for other Vulkan devices or `KART_GPU=software` for SwiftShader.
- `test:kart-load` drives six simulated phones at 20 poses and 20 pings per second each for five seconds. It checks every driver’s final position on all eight sockets, including a TV and a spectator, checks the size and frequency of the broadcast frames and verifies the relay pauses with the TV.
- `test:recovery` runs its own isolated local Wrangler process on an unused port with disposable SQLite storage. It restarts that process during three games to verify the host, score, artwork, private roles, unrevealed clues and live race checkpoint survive. This command can run independently after the build.

Browser checks use Playwright and the installed Chrome by default. To use bundled Chromium, run `npx playwright install chromium` and set `CHROME_CHANNEL=chromium`. For WebKit, install the Playwright WebKit browser with its OS dependencies and set `BROWSER_ENGINE=webkit`. The kart controls test uses Chrome’s multi-touch debugging protocol and stays on Chromium. Override `PARTY_ORIGIN` for another test server or `PARTY_CAPTURE_DIR` to change the default screenshot folder, `/tmp/north-pole-party-review`. The browser checks create fresh rooms.

## Cloudflare

The release command is `npm run deploy` from an authenticated Wrangler environment. It bundles the frontend and deploys the Worker, assets and the initial SQLite-backed `GameRoom` migration in `wrangler.jsonc`. The Worker accepts same-origin requests. The TV and phones should use a single HTTPS origin such as the Worker URL or a mapped custom domain. Custom domain and DNS setup are separate from the build.

- `src/worker/index.ts` routes room creation, status and WebSocket upgrades. Static assets provide fallback SPA routes.
- `src/worker/room.ts` owns hibernatable sockets, heartbeats, storage, the next alarm and per-socket art delivery. It stores artwork independently from the frequently updated room record. A room expires after twelve empty hours.
- `src/worker/engine.ts` owns the host permissions, phase changes and per-seat snapshots. A brief disconnect retains a player in rosters and ready checks for six seconds, even across phase changes. Only the last TV disconnecting pauses game deadlines. Phone grace and remote handoff keep running.
- `src/worker/games/` contains the eleven authoritative scoring and phase machines. The game shows keep private boards, puzzles, cards and questions in `src/worker/decks/`. Only the allowed fields reach each screen. `src/shared/games/` holds the public view types, note charts and shared motion math. `src/client/games/` contains the TV and phone renderers.
- The kart controller runs local 60 Hz physics against shared track splines. Each phone sends its own pose about 15 times per second. The room simulates bots, resolves items and relays one compact frame per tick. It checkpoints progress every two seconds and saves phase changes immediately.
- `src/client/room.tsx` handles seat storage, reconnect, clock offset and screen wake lock. `src/client/audio/synth.ts` routes Web Audio effects and instrument sounds to the TV when connected and to phones otherwise. `src/client/audio/bgm.ts` streams the two sides of a music crossfade through the same volume control.

The invite code is for sharing with a trusted group. Up to 48 seats and 96 concurrent sockets are accepted per room. Public seat IDs are separate from private reconnect tokens. A hosting TV authenticates with a room-scoped HttpOnly cookie. Phone-created rooms accept read-only TV displays by code. Avoid sharing browser storage or raw socket URLs. Use the invite link from the lobby. As in a physical party game, anyone with the code can join. Guests should keep role screens private.

All fonts, QR generation and illustrations run locally. The original character art and game illustrations are in the client. The build packages selected Google Noto vector props for cards and reactions. See [asset credits](public/licenses/NOTICE.txt).

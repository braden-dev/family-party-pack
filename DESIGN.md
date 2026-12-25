# North Pole Party Pack — Design & Architecture Spec

A Jackbox-style Christmas family party pack hosted on **Cloudflare Workers + Durable Objects + Static Assets** (`christmas.bradenk.dev`).
One laptop plugged into the living-room TV hosts the shared stage; everyone joins **once** from their phone via QR code or 4-letter room code, then plays across 6 distinct Christmas games ranked by complexity (★ to ★★★★), returning to the same lobby without rejoining.

---

## 1. Visual & Audio Direction

- **Theme:** Cozy Storybook Christmas Lodge ("Jackbox meets Nintendo Holiday Special").
- **Palette:**
  - Deep Pine (`#0b241d`, `#12352b`), Hearth Amber (`#f4a261`), Fairy-Light Gold (`#ffd166`), Candy-Cane Red (`#e63946`), Snow Cream (`#fff8ee`), Frost Mint (`#94d2bd`), Cocoa Ink (`#1f130e`).
- **Typography:** Load `Fredoka` (display/headers) and `Nunito` (body/UI) from Google Fonts with rounded system fallbacks. High contrast everywhere, never rely on color alone to distinguish players.
- **TV Audio (Web Audio API):**
  - **All sound effects & music play exclusively from the TV page** (never depend on iPhone audio because of iOS mute switches).
  - Include a clean Web Audio synthesizer module (`src/client/audio/synth.ts`) with:
    - UI chimes (join chime, countdown ticks, round fanfare, winner celebration, button pops)
    - Stocking card pops, bank chimes, warning thuds and a descending bust horn
    - Bell Choir pitched instruments: **Classic Handbells** (rich FM/harmonic bell decay), **Meowing Cats** (pitch-swept formant synth), **Rubber Chickens** (squawk envelope), **Retro 8-Bit Chiptune**, plus **Sleigh Bell Shaker** (filtered noise jingle)!
  - Show a friendly **"Click anywhere or tap Unmute for TV Sound 🔊"** pill if `AudioContext.state === 'suspended'`, plus a Mute/Volume toggle in the TV top bar.

---

## 2. Architecture (Cloudflare Workers + Durable Objects)

- **Single project** in `/home/braden/PersonalProjects/north-pole-party` (Node/npm or Bun-compatible; use `npm` scripts so `wrangler dev` and `wrangler deploy` work everywhere cleanly).
- **`wrangler.jsonc`:**
  - `name`: `"north-pole-party"`
  - `main`: `"src/worker/index.ts"`
  - `compatibility_date`: `"2025-12-01"`
  - `assets`: `{ "directory": "./dist", "binding": "ASSETS", "not_found_handling": "single-page-application", "run_worker_first": ["/api/*"] }`
  - `durable_objects`: `{ "bindings": [{ "name": "GAME_ROOM", "class_name": "GameRoom" }] }`
  - `migrations`: `[{ "tag": "v1", "new_sqlite_classes": ["GameRoom"] }]` (SQLite-backed DO works on BOTH Cloudflare Free and Paid plans!).
- **Routes:**
  - `POST /api/rooms` → generates a 4-letter uppercase room code from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no `O/0/I/1/L`), initializes the DO, returns `{ code }`.
  - `GET /api/rooms/:code/status` → checks if room exists & player count.
  - `GET /api/rooms/:code/ws?role=tv|player&playerId=...` → WebSocket upgrade forwarded to `env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code))`.
  - Everything else → served by `env.ASSETS` (SPA routing for `/`, `/tv/:code`, `/play/:code`).
- **Durable Object (`GameRoom`):**
  - Uses Hibernatable WebSocket API (`ctx.acceptWebSocket(server)`, `webSocketMessage`, `webSocketClose`, `webSocketError`, `alarm()`).
  - Stores connection metadata via `ws.serializeAttachment({ role, playerId })` and persists lightweight room state to DO storage (or in-memory + snapshot persist on state transitions) so brief hibernation never wipes a room!
  - Uses `ctx.storage.setAlarm(timestamp)` for server-authoritative phase timers (with `phaseEndsAt` epoch ms sent to clients for smooth synced countdown bars).
  - **Private View Filtering:** `buildSnapshotFor(role, playerId)` produces:
    - TV snapshot (never includes secret Grinch roles or hidden votes before reveal)
    - Player snapshot (includes that player's private data: e.g. Grinch role / secret word, their own locked choice, whether they are Host Remote).
  - **Drop-in / Drop-out & Reconnect:**
    - Reconnecting with an existing `playerId` restores avatar, name, score, host status, and active game participation immediately.
    - A disconnected phone keeps its seat in the current turn for six seconds. After that grace period, it stops holding up the other players. It can still reconnect to the same seat and score.
    - Spectator mode (`isSpectator: true`) lets non-playing family members send floating live emoji cheers (`🎄😂❤️🔥😱👏`) that rise across the TV!

---

## 3. Mobile & TV UX Non-Negotiables

- **Zero-Friction Join:**
  - Landing page (`/`): Giant **"📺 Host on TV"** button + **"📱 Join a Room"** card (4-letter auto-uppercase input).
  - Scanning TV QR code goes directly to `/?room=XXXX` → pre-fills room code & jumps right to Avatar + Optional Name picker (auto-generates fun default like `"Cozy Penguin"` if blank so a 4-year-old just taps an avatar + **JOIN**).
  - Save `{ roomCode, playerId, name, avatar }` in `localStorage` for 1-tap or silent auto-reconnect.
- **iOS Safari / Android Phone Hardening:**
  - Use `100dvh`, `overscroll-behavior: none`, `user-select: none`, `-webkit-touch-callout: none` on game surfaces.
  - Use `touch-action: none` on drawing canvases and handbells.
  - All `<input>` elements ≥ `16px` font size so iOS Safari never auto-zooms.
  - Tap targets ≥ `64px` in kid-friendly games; no quit/destructive buttons near the bottom gesture bar.
  - Request `navigator.wakeLock?.request('screen')` on player & TV screens and re-request on `visibilitychange`.
  - **Host Remote:** The TV laptop always has full Host Controls (select game, start, skip timer, next round, back to lobby, mute). The first joined player (or any player promoted by TV) also gets a collapsible **"👑 Host Remote"** button at the top of their phone so the host can run the whole night from the couch!
- **Persistent Lobby & Game Shelf:**
  - TV Lobby shows: Giant Room Code + real SVG/Canvas QR Code (via `qrcode` npm package) + Copy Invite Link + dancing connected players + floating live cheers + the **6-Game Shelf** with **Complexity Stars (`★☆☆☆` to `★★★★`)**, Age Badge, Est. Duration, and 1-line hook.
  - Keep the three illustrated steps and stakes visible until the TV or host phone starts the game. Ready checks are informational, and the guide has no deadline.
  - At the end of every game: animated Podium / Fun Awards screen on TV with **"Play Again"** and **"Back to Game Shelf"** (keeps everyone in the same lobby!).

---

## 4. The 6 Games

### Game 1 · Sketch & Bluff

Everyone gets 45 seconds to draw a private prompt. SketchPad keeps the last 24 undo steps and sends a size-bounded PNG after each stroke. The room deals 64 illustrated prompts without replacement. After drawing, up to six submissions go on show.

- In Drawful Bluff, everyone except the artist writes a fake title in 35 seconds. Matching the real title prompts a private retry. Anonymous shuffled voting lasts up to 25 seconds. A phone cannot see or vote for its own title.
- Family Picture skips typing and uses four illustrated choices. A correct guess pays 100 points and gives the artist 50. Each successful bluff pays another 100 per fooled voter.
- During the 12-second reveal, show the tricked voters before the real title. Hearts count toward Crowd Favorite. The final gallery includes every submitted picture and downloads as a PNG.

### Game 2 · Greedy Stocking

Across five rounds, players choose to bank or stay after each pull. The 18-card deck has nine traps, eight gifts and a doubling ribbon. Open with a gift and increase the value of the extra gifts each round.

- Split gifts evenly among players still in. Remainders fall on the floor. Banking players split the floor pile and a sole runner earns 40 more points. Only banked points reach the vault.
- A second copy of any trap wipes out the unbanked stashes. The first copy just lights the danger tracker.
- A pull takes 2.5 seconds, a decision takes up to nine seconds, and a round recap takes four seconds. Silence counts as staying. A banked phone can send cheers.

### Game 3 · The Terrible Bell Choir

The room plays two short rounds, Classic Bells and Chaos Encore, using the four scores credited in [MUSIC.md](MUSIC.md). The TV and every phone use the same room clock and the same chart.

- During 15-second setup, choose three bells or opt into the one-button Kid Mode shaker. Choose the encore sound by vote.
- Each musician covers three shapes and colors. Each button shows its next pitch, so a single musician can play a complete melody. Large groups alternate on held tones. The stage uses two rows for six to ten players.
- Each note requires human input. A perfect strike earns 25 points and a good one earns 15. A miss is silent. A wrong or off-beat strike makes a sour clank. Both break the streak and lower Harmony.
- The combined hit rate counts clanks as failed attempts. Aim for 90% to earn Carnegie Hall. Below 35% earns a ban from the North Pole.

### Game 4: **Sleigh Dilemmas** — `★★★☆` (Ages 7+ · Social Party · ~5 min)
- **Hook:** One player takes the Festive Hot Seat with an absurd illustrated Christmas dilemma. Can the rest of the family predict what they'd pick?
- **Loop (4–5 Rounds, rotating Hot Seat across active players):**
  - Curated deck of **32 hilarious, wholesome-funny Christmas dilemmas**, each with 4 distinct choices featuring a **large icon/emoji + short punchy label** (easy for kids & grandparents to scan!).
  - **Phase 1 — Hot Seat + Prediction (30s):**
    - TV spotlights the Hot Seat player with the dilemma & 4 illustrated cards.
    - Hot Seat player taps their true answer privately on their phone.
    - Simultaneously (no boring waiting!), everyone else taps the card they predict the Hot Seat will pick!
  - **Phase 2 — Dramatic Reveal (12s, Host can click Next):**
    - TV first shows how the family voted (avatars stacked on the 4 cards), pauses 2 seconds for suspense, then flips the Hot Seat's real pick with fanfare!
    - Scoring: +100 pts for each family member who nailed it; Hot Seat gets +50 pts per person who got it right (up to +200) OR +100 "Plot Twist!" bonus if nobody guessed it!
  - **Drop-in/out:** If the Hot Seat disconnects, server picks a playful "Santa's Guess" or skips smoothly; new players can vote on the very next round immediately.

### Game 5: **Grinch Undercover** — `★★★★` (Ages 10+ · Social Deduction · ~6 min)
- **Hook:** Everyone knows the secret Christmas word from the TV's 16-card board — except the secret Grinch, who has to bluff their way past the family!
- **Content:** **6 distinct 16-card Christmas/Winter Theme Boards** (*Christmas Movies*, *Holiday Treats*, *Holiday Chaos & Traditions*, *Winter Places*, *Christmas Songs*, *Stocking Stuffers*).
- **Loop (2–3 Rounds per game, Host can pick "Typed Clues" or "Spoken Couch Mode"):**
  1. **Role Deal (12s):**
     - Server chooses 1 Theme Board + 1 Secret Card on it + 1 Secret Grinch (2 Grinches if ≥7 players).
     - TV shows the full 4×4 Grid of 16 Cards (never reveals the secret card!).
     - Each phone shows a **Tap-and-Hold / Toggle Privacy Card**:
       - Nice List players see: `"NICE LIST — Secret Word: [Card]"`
       - Grinch sees: `"YOU ARE THE GRINCH! Blend in and figure out the word!"`
  2. **Clue Round (45s in Typed Mode, or Host-paced in Spoken Mode):**
     - Typed Mode (default): Each player submits a 1–3 word clue on their phone (cannot contain the exact secret word!). Once all connected players submit (or timer hits 0), ALL clues reveal together on the TV alongside the 4×4 grid!
     - Spoken Mode toggle (Host option): TV highlights players one by one to say a 1-word clue out loud in the living room, then advances straight to discussion/voting.
  3. **Debate & Vote (35s):**
     - Family debates out loud while looking at the TV clues + 4×4 grid, then taps who they accuse on their phones.
     - TV reveals votes & unmasks the most-voted suspect!
  4. **Grinch's Last-Chance Steal (15s):**
     - If an innocent Nice List player was accused → **Grinch wins the round (+200 pts)!**
     - If the Grinch was caught → **Grinch gets ONE shot** to tap the secret word from the 4×4 grid on their phone!
       - Correct steal → **Grinch escapes with the win (+150 pts)!**
       - Wrong guess → **Nice List wins (+100 pts each)!**
  - **Minimum player handling:** Works great with 3+ players (even supports a fun 2-player demo/practice mode or clear note in lobby recommending 3+ players).

### Game 6 · Sleigh Kart Grand Prix

Choose a single track or a four-race cup. Play two or three laps with up to six racers, optional bots, a live TV broadcast and touch, tilt or keyboard controls. See [the racing guide](README.md#race-a-sleigh).

---

## 5. Verification & Quality Standards

- `npm run typecheck` — zero TypeScript errors across shared, worker, and client.
- `npm run build` — clean Vite production build into `dist/`.
- `npm test` — Vitest unit/integration tests covering:
  - Room lifecycle (create, join, reconnect with saved `playerId`, drop-out without stalling, spectator reactions, host remote promotion, returning to lobby between games).
  - Server-side state machine & private-view filtering for all 6 games (especially verifying the Grinch & TV NEVER receive the secret word early!).
- Live `wrangler dev` smoke verification confirming HTTP assets + WebSocket room creation, player join, and game launch work end-to-end.

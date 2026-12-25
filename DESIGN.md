# North Pole Party Pack — Design & Architecture Spec

A Jackbox-style Christmas family party pack hosted on **Cloudflare Workers + Durable Objects + Static Assets** (`christmas.bradenk.dev`).
One laptop plugged into the living-room TV hosts the shared stage; everyone joins **once** from their phone via QR code or 4-letter room code, then plays across 5 distinct Christmas games ranked by complexity (★ to ★★★★), returning to the same lobby without rejoining.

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
    - Doodle Toss SFX (whoosh, ornament hang, raccoon bonk/boing, chimney score, golden star sparkle)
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
    - Disconnected players are marked `connected: false` (dimmed badge, kept in room for reconnect) and excluded from "waiting on all players" fast-forward checks so nobody ever stalls a round!
    - Spectator mode (`isSpectator: true`) lets non-playing family members send floating live emoji cheers (`🎄😂❤️🔥❄️👏`) that rise across the TV!

---

## 3. Mobile & TV UX Non-Negotiables

- **Zero-Friction Join:**
  - Landing page (`/`): Giant **"📺 Host on TV"** button + **"📱 Join a Room"** card (4-letter auto-uppercase input).
  - Scanning TV QR code goes directly to `/?room=XXXX` → pre-fills room code & jumps right to Avatar + Optional Name picker (auto-generates fun default like `"Cozy Penguin"` if blank so a 4-year-old just taps an avatar + **JOIN**).
  - Save `{ roomCode, playerId, name, avatar }` in `localStorage` for 1-tap or silent auto-reconnect.
- **iOS Safari / Android Phone Hardening:**
  - Use `100dvh`, `overscroll-behavior: none`, `user-select: none`, `-webkit-touch-callout: none` on game surfaces.
  - Use `touch-action: none` on drawing canvases and flick zones; keep a **30px side inset** on flick zones so iOS edge back-swipe isn't triggered.
  - All `<input>` elements ≥ `16px` font size so iOS Safari never auto-zooms.
  - Tap targets ≥ `64px` in kid-friendly games; no quit/destructive buttons near the bottom gesture bar.
  - Request `navigator.wakeLock?.request('screen')` on player & TV screens and re-request on `visibilitychange`.
  - **Host Remote:** The TV laptop always has full Host Controls (select game, start, skip timer, next round, back to lobby, mute). The first joined player (or any player promoted by TV) also gets a collapsible **"👑 Host Remote"** button at the top of their phone so the host can run the whole night from the couch!
- **Persistent Lobby & Game Shelf:**
  - TV Lobby shows: Giant Room Code + real SVG/Canvas QR Code (via `qrcode` npm package) + Copy Invite Link + dancing connected players + floating live cheers + the **5-Game Shelf** with **Complexity Stars (`★☆☆☆` to `★★★★`)**, Age Badge, Est. Duration, and 1-line hook.
  - Before each game starts, show a crisp **5-second (or Host-skippable) Visual How-To-Play Banner** on the TV so everyone immediately understands the objective!
  - At the end of every game: animated Podium / Fun Awards screen on TV with **"Play Again"** and **"Back to Game Shelf"** (keeps everyone in the same lobby!).

---

## 4. The 5 Games

### Game 1: **Doodle Toss** — `★☆☆☆` (Ages 4+ · No Reading · ~3 min)
- **Hook:** Draw your own ornament/snowball/gift on your phone, then flick it onto the TV to beat 3 hilarious 45-second physics challenges!
- **Loop:**
  1. **Sketch Phase (20s, skippable):** Simple thick-brush canvas on phone (6 festive colors, Undo/Clear, plus 4 instant 1-tap festive stamps — Star, Candy Cane, Heart, Smiley — for toddlers or non-drawers). Compressed small PNG/dataURL (`128x128`, <15KB) sent to room. Players can hit "Redraw" anytime between/during waves!
  2. **3 Action Waves (40s each, 6s transition):**
     - **Wave 1: Trim the Tree** — Big pine tree on TV with glowing target slots + moving Golden Star at top. Flicked doodles fly in 2D arcs, stick to the tree & wobble like real ornaments! Fill the Family Festive Meter!
     - **Wave 2: Cookie Bandit** — Cheeky raccoon in a Santa hat pops out from behind gift boxes trying to steal cookies! Flick doodles to bonk him away (funny bounce + star burst + cookie saved!).
     - **Wave 3: Chimney Drop** — Santa's sleigh glides over snowy rooftops with glowing chimneys + wind ribbon! Flick doodles down the chimneys!
  3. **Mutators:** Random playful wave modifier (e.g., *Giant Doodles*, *Moon Gravity*, *Bouncy Jelly*, *Snowy Gust*).
  4. **Phone Controller during waves:** Huge upward **Flick Pad** showing your doodle + pulsing upward arrow + a giant **"TOSS!" button** below for little kids/grandparents who prefer tapping!
  5. **Subtle Kid Aim Assist:** On the TV physics sim, if a player misses 2 throws in a row, gently nudge their next trajectory toward an active target.
  6. **Finale:** Keepsake view of the fully doodle-decorated tree + silly awards (*Tree Decorator*, *Bandit Bonker*, *Most Enthusiastic Flinger*).

### Game 2: **Snowbody Knows** — `★☆☆☆` (Ages 4+ · Creative Parade · ~4 min)
- **Hook:** Secretly create a snowman's Head, Middle, or Feet to match a silly theme — then watch the TV shuffle everyone's parts into a dancing Frankenstein parade and vote!
- **Loop (2–3 Rounds, selectable or default 2 rounds):**
  - Rotating Themes: *Beach Christmas*, *Royal Holiday Gala*, *Pajama Morning Chaos*, *Rockstar Noel*, *Outer Space Santa*, *Cozy Cabin Knitwear*.
  - **Build Phase (35s):** Each active player is assigned a part (`head`, `middle`, or `feet`, cycling across rounds; if <3 players, build 2 or 3 parts quickly).
    - **Sticker Mode (default — zero drawing stress!):** Pick from 8 rich, expressive custom SVG stickers per body part (e.g. Top Hat + Mustache, Dinosaur Hat, Scuba Mask, Crown, Ugly Sweater, Flamingo Floatie, Tuxedo, Pajamas, Dino Slippers, Ice Skates, Elf Boots, Flip-Flops) + optional accessory/color tint!
    - **Freehand Draw Toggle:** Switch to a simple thick-brush drawing canvas on the part silhouette if you want to doodle it yourself!
    - Auto-fills missing parts with cheeky Elf Defaults if someone steps away.
  - **Parade & Reaction Phase (TV Spotlight):** Server shuffles parts across different players so every stitched snowman is a surprise mashup! Each snowman walks/bounces onto a snowy red carpet on the TV with maker badges (*"Head: Grandpa · Middle: Mom · Feet: Leo"*). Phones show live reaction buttons (😂🔥❄️❤️).
  - **Voting Phase (20s):** Phones show thumbnails of the created snowmen; everyone votes for **Funniest Snowman** (can't vote only for self if >2 snowmen, or open voting for simplicity/kids). Winner gets crowned on the TV!

### Game 3: **The Terrible Bell Choir** — `★★☆☆` (Ages 5+ · Musical Comedy · ~4 min)
- **Hook:** Every phone is a giant glowing handbell. Tap when your note hits the strike line on the TV to stumble through Christmas classics — then survive the Chaos Encore with Meowing Cats or Rubber Chickens!
- **Loop (2 Songs per session: Classic Warmup + Chaos Encore):**
  - Song library (public domain melodies, clean tempo & clear rhythm charts):
    1. *Jingle Bells* (chorus + verse)
    2. *We Wish You a Merry Christmas*
    3. *Deck the Halls*
    4. *Joy to the World*
  - **Pre-Song Role & Instrument Setup (15s):**
    - Players can tap **"🔔 Melody Bell"** (default, assigned 1–2 notes automatically balanced across active players) OR **"✨ Jingle Shaker (Kid Mode)"** (sounds great on ANY tap and adds sparkle bonus points!).
    - For Round 2 (Chaos Encore), players vote on their phone for the TV instrument pack: **🐱 Meowing Cats**, **🐔 Rubber Chickens**, **🎺 Kazoo / Synth**, or **🚀 Turbo Bells**!
  - **TV Stage:**
    - Synchronized falling-note rhythm highway (smooth `requestAnimationFrame` driven by song elapsed clock), one color-coded column per assigned note/player with avatar + note name + swinging animated bell at the strike line.
    - When a player taps their giant phone bell, the server broadcasts the ring event (ultra-low latency!) → TV plays the exact pitched sound on Web Audio API, swings their bell, pops `PERFECT! / GOOD! / CLANG!`, and updates Choir Harmony % + Streak!
    - **Drop-in / Drop-out Ghost Elf:** If a lane has no player or an idle player misses 2 beats, a friendly translucent Ghost Elf auto-rings that note at 60% volume so the melody stays recognizable!
  - **Finale:** Choir Rating (*"Carnegie Hall"* → *"Charming Chaos"* → *"BANNED FROM THE NORTH POLE"*!) + individual awards (*Golden Timing*, *Enthusiastic Clanger*, *Sleigh Bell MVP*).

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

---

## 5. Verification & Quality Standards

- `npm run typecheck` — zero TypeScript errors across shared, worker, and client.
- `npm run build` — clean Vite production build into `dist/`.
- `npm test` — Vitest unit/integration tests covering:
  - Room lifecycle (create, join, reconnect with saved `playerId`, drop-out without stalling, spectator reactions, host remote promotion, returning to lobby between games).
  - Server-side state machine & private-view filtering for ALL 5 games (especially verifying the Grinch & TV NEVER receive the secret word early!).
- Live `wrangler dev` smoke verification confirming HTTP assets + WebSocket room creation, player join, and game launch work end-to-end.

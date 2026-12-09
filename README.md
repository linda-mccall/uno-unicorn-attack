# Uno Unicorn Attack

An 8-bit Christmas endless runner for the web browser, inspired by *Robot Unicorn Attack*.

A white-and-blue unicorn (with a reindeer antler and a red nose) gallops across icy platforms, collecting floating presents and smashing giant brussels sprouts.

## Play

Open `index.html` in any modern browser. No build step or install needed.

| Action | Keyboard | Touch |
|---|---|---|
| Jump (press again in the air to double jump, hold to jump higher) | `Z` | **Right half** of the screen (hold for a higher jump) |
| Dash (smashes sprouts) | `X` | **Left half** of the screen |
| Toggle music | `M` | **♪** button (top of the game) |
| Toggle sound effects | `N` | **SFX** button (top of the game) |
| Change music track | `B` | **♫** button (top of the game) |

With a mouse, clicking the game also jumps.

The ♪, SFX and ♫ buttons only appear during a run (music only plays then); the keys work at any time.

Music, track choice and sound effect settings are remembered in the browser (`localStorage`).

## Mobile

- Best played in landscape. In portrait a "rotate your device" prompt appears and the game pauses.
- Both thumbs can be held at once (e.g. hold Dash and tap Jump).
- The **fullscreen** button (top of the game) works on Android and iPad. On iPhone, use **Add to Home Screen** instead: the installed game launches fullscreen with its own icon.
- Add to Home Screen needs the game served over HTTP(S), not opened as a `file://`. For example, run `python3 -m http.server 8000` in the repo folder and open `http://<your-computer-ip>:8000` on the device. Installing on Android needs HTTPS, or `localhost` via `chrome://inspect` port forwarding.
- The phone vibrates on hits and present pickups (Android only; iOS Safari has no Vibration API).
- The game auto-pauses when the tab or app is hidden. Tap to resume.
- Scrolling, pinch/double-tap zoom, text selection and long-press menus are blocked during play.

## Rules

- **Presents** give +100 points and make the unicorn faster.
- **Giant brussels sprouts**: dash through them to smash them (+100). Touching one without dashing costs a life.
- **Falling** off a platform or **crashing** into the side of one also costs a life.
- **3 lives** per game. After each lost life, press Jump for your next life: the run restarts, your score carries over and speed resets.
- Some platforms have an **upper ledge**: land on it or run in the lane underneath.
- Sprouts are spaced so you can always dash again, jump over or change lanes before you reach the next one.
- Best score is saved in the browser (`localStorage`).
- **Leaderboard:** the title and Game Over screens show the global top 10, plus your own best and rank if you are outside it. The board is hidden when the game is opened as `file://` or offline.
- On Game Over, type a name (3–12 letters, numbers, spaces, `-` or `_`) and press SAVE/Enter. The name is remembered in this browser.
- After that, a new **personal high** under the saved name is **saved automatically**; other runs just show your best. Use **CHANGE NAME** to save under a different name.
- Each name has **one entry that keeps its highest score**. Names are case-insensitive and belong to the browser that first used them; another browser gets `NAME TAKEN`.

## Audio & licensing

- All audio is synthesized at runtime with the Web Audio API. The repo contains no audio files.
- The music is original 16-bit-style arrangements of five public-domain carols, so it is royalty free: Carol of the Bells (Leontovych's 1914 "Shchedryk" melody, instrumental only; the default), Jingle Bells, Deck the Halls, God Rest Ye Merry Gentlemen and We Wish You a Merry Christmas. Tempo rises as the unicorn speeds up. Press `B` or the **♫** button to cycle tracks.
- All sound effects (jump, double jump, dash, sprout smash with a comic "oh nooo" groan, present pickup, lost life, game over) are original to this project.
- Audio starts after the first key press or tap (browser autoplay rules).
- Press `M` to mute/unmute music, `B` to change track and `N` to mute/unmute sound effects.
- On iOS, the hardware silent switch mutes game audio.

## Files

- `index.html` – page, HUD, overlays (title, life lost, game over, pause, rotate prompt), touch zones, fullscreen button
- `manifest.json` – web app manifest (Add to Home Screen)
- `icons/` – home-screen icons
- `audio.js` – synthesized music (selectable carols) and sound effects, audio unlock, mute toggles, track select
- `net.js` – API client: run tracking, score submit and top scores (no-op when opened as `file://` or offline)
- `board.js` – leaderboard UI: title + Game Over boards, name entry, auto-save of personal highs
- `game.js` – game loop, physics, level generation, pixel-art sprites, rendering
- `og-image.png` – 1200×630 link-preview (social share) image
- `firebase.json` / `.firebaserc` – Firebase Hosting, Functions and emulator config; default project
- `firestore.rules` / `firestore.indexes.json` – deny-all client rules; TTL on `runs` and `limits`
- `functions/` – leaderboard + analytics API (Cloud Function `api`) and its emulator smoke test (`functions/test/smoke.mjs`)
- `BACKLOG.md` – planned work items

## Hosting & deploy (Firebase)

Live at **https://christmas-unicorn-attack.web.app** (project `christmas-unicorn-attack`). Hosting serves the repo root as-is (no build step); `functions/`, Markdown and config files are excluded via the `ignore` list in `firebase.json`. Requests to `/api/**` are rewritten to the Cloud Function `api` (2nd gen, us-central1) on the same origin.

Prerequisites:

- [firebase-tools](https://firebase.google.com/docs/cli) and `firebase login`
- The project on the **Blaze** plan (needed for Cloud Functions), ideally with a budget alert
- Java (for the Firestore emulator)
- `npm install --prefix functions`

Commands:

| Task | Command |
|---|---|
| Run locally (Hosting + API + Firestore emulators) | `firebase emulators:start --project demo-unicorn`, then open http://127.0.0.1:5050 |
| Tests (starts emulators, runs smoke test) | `npm test --prefix functions` |
| Deploy everything | `firebase deploy` |
| Deploy game files only | `firebase deploy --only hosting` |

- HTTPS is automatic on `*.web.app` and `*.firebaseapp.com`; plain HTTP redirects to HTTPS.
- Locally the emulator may warn that Node does not match `nodejs22`; that is expected.
- If deploy rejects the `ttl` field overrides, set TTL on `runs.expireAt` and `limits.expireAt` in Console → Firestore → TTL instead.
- **Custom domain (later):** Console → Hosting → Add custom domain → add the DNS records shown → SSL is provisioned automatically. Then update `canonical`, `og:url`, `og:image` and `twitter:image` in `index.html`.
- CI/CD is not set up yet; deploys are run locally.

## API

All responses are JSON; errors are `{ "error": "..." }`.

| Method + path | Body | Result |
|---|---|---|
| `GET /api/health` | – | `{ ok: true }` |
| `POST /api/runs` | – | `201 { runId }`; counts a play. Rate limited (30/min). |
| `POST /api/runs/:id/end` | `{ score, gifts, runTime }` | `200 { ok: true }`. Server sanity-checks score vs. run time and presents; implausible runs get `422` and cannot be submitted. `404` unknown run, `409` already ended. |
| `POST /api/scores` | `{ runId, name, token }` | `201 { ok, score, best, improved, scores, me }`. Name: 3–12 chars `A-Z a-z 0-9 space - _`, trimmed, inner spaces collapsed, profanity filter. `token`: 32-hex device id. One entry per case-insensitive name in `players`, keeping the best score (`improved` = this run raised it). The first token to use a name owns it; another token gets `409 name taken` and the run stays submittable. Score is taken from the validated run, not the request. One submission per run (`409`). `400` for bad input (checked before the rate limit), then rate limited (10/min). |
| `GET /api/scores/top?limit=N&name=X` | – | `{ scores: [{ name, score, gifts }], me }`, N 1–50 (default 10). `me` = `{ name, score, rank }` for name X, or `null`. Cached 30 s without `name`, `no-store` with it. |
| `GET /api/stats` | – | `{ plays, games, avgScore }` |

The game calls `Net.startRun()` on start, `Net.endRun()` on game over, then `Board.gameOver(score)`. `Net.submit(name)` waits for `endRun` before posting the score.

## Analytics & privacy

- Only aggregate counters are kept (`stats/global`): plays, finished games and the score sum (→ average score).
- No cookies, no third-party analytics, no personal data, so no consent banner is needed.
- For rate limiting, the IP address is hashed (SHA-256 with the date as salt) and never stored raw; these records expire after a day. Run records expire after 7 days.
- The leaderboard stores the chosen name, best score and presents in `players`. These entries do not expire.
- The browser keeps the name (`xmasUnicornName`) and a random device token (`xmasUnicornToken`) in `localStorage`. The token proves the name belongs to this browser; only its SHA-256 hash is stored server-side.
- The old `scores` collection (3-letter, one doc per run) is no longer used; its docs can be deleted in the console.
- Firestore rules deny all direct client access; only the Cloud Function reads and writes data.
- View stats: `curl https://christmas-unicorn-attack.web.app/api/stats`

## Tuning

The main gameplay numbers (gravity, jump, speed, dash timing, lives) are constants at the top of `game.js`.

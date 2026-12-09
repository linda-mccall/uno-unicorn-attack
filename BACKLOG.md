# Backlog

Work items for Uno Unicorn Attack. Each item has a goal, scope and acceptance criteria.

---

## 1. Mobile-friendly play

**Goal:** The game is comfortable to play on phones and tablets with on-screen Jump and Dash controls.

**Current state:** Basic on-screen JUMP and DASH buttons exist under the game, and tapping the game jumps. They have not been tested on real devices.

**Scope**
- Landscape-first layout: game fills the screen, with Jump and Dash as large thumb zones on the left and right edges (overlaid on the game, semi-transparent)
- "Rotate your device" prompt in portrait
- Fullscreen button (Fullscreen API) and "Add to Home Screen" support (web app manifest + icons)
- Prevent scroll, zoom, double-tap zoom, text selection and long-press menus during play
- Multi-touch: jump and dash can be pressed at the same time
- Optional haptic feedback on hit and present pickup (Vibration API, where supported)
- Pause automatically when the tab or app is hidden

**Acceptance criteria**
- Playable start to finish on iOS Safari and Android Chrome, on both a phone and a tablet
- Controls respond to touch with no noticeable delay, and holding Jump gives a higher jump
- No accidental page scroll or zoom during play
- Holds 60 fps on a mid-range phone

---

## 2. Music and sound effects

**Goal:** Add a festive chiptune soundtrack and 8-bit sound effects.

**Scope**
- Looping background music (Christmas theme, chiptune style), with licensing confirmed
- Sound effects: jump, double jump, dash, sprout smash, present pickup, lose a life, game over
- Mute toggle for music and SFX, remembered between visits
- Audio starts only after the first user input (browser autoplay rules)
- Music tempo or intensity could rise with speed (stretch goal)

**Acceptance criteria**
- Audio works on desktop and mobile (including iOS after the first tap)
- Mute setting persists
- No audio lag on jump or dash

---

## 3. Leaderboard

**Status:** done (Firebase Functions + Firestore)

**Goal:** Players can submit their score and see the top scores.

**Scope**
- Enter a free name (3–12 chars) on the Game Over screen; one best score per name, personal highs auto-saved under the saved name
- Global top 10 or top 50, plus the player's own best
- Small backend API (submit score, get top scores) with a database
- Basic anti-cheat: server-side sanity checks (score vs. run time and presents), rate limiting, profanity filter on names
- Optional: daily or weekly boards, and a company/team board

**Acceptance criteria**
- A score submitted from the Game Over screen appears on the board
- The board loads from the title screen and the Game Over screen
- Obviously impossible scores are rejected

**Depends on:** 4 (Hosting)

---

## 4. Hosting and deployment

**Goal:** The game is live at a public URL and deploys automatically.

**Scope**
- Static hosting for the game (e.g. GitHub Pages, Netlify, Vercel or Cloudflare Pages)
- Hosting for the leaderboard API and database (when item 3 starts)
- Deploy on push to `main` (CI workflow), with preview builds for pull requests
- Custom domain + HTTPS (optional)
- Social share image and page title/description for link previews
- Basic analytics (plays, average score), privacy-friendly

**Acceptance criteria**
- Merging to `main` updates the live site within a few minutes
- Site loads over HTTPS on desktop and mobile

---

## Smaller ideas

- Switch the lose-a-life explosion from the old teal/grey to white and blue
- Santa hat or scarf as an unlockable skin
- Reindeer / sleigh flying in the background
- Combo points for collecting presents in a row
- Pause button and settings menu
- Difficulty curve tuning after playtests

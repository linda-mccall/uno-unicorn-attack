# Uno Unicorn Attack

An 8-bit Christmas endless runner for the web browser, inspired by *Robot Unicorn Attack*.

A white-and-blue unicorn (with a reindeer antler and a red nose) gallops across icy platforms, collecting floating presents and smashing giant brussels sprouts.

## Play

Open `index.html` in any modern browser. No build step or install needed.

| Action | Keyboard | Touch |
|---|---|---|
| Jump (press again in the air to double jump, hold to jump higher) | `Z`, `Space`, `↑`, `W` | **Right half** of the screen (hold for a higher jump) |
| Dash (smashes sprouts) | `X`, `Shift`, `→`, `D` | **Left half** of the screen |
| Toggle music | `M` | **♪** button (top of the game) |
| Toggle sound effects | `N` | **SFX** button (top of the game) |

With a mouse, clicking the game also jumps.

Music and sound effect settings are remembered in the browser (`localStorage`).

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
- **Giant brussels sprouts**: dash through them to smash them (+100). Touching one without dashing costs a wish.
- **Falling** off a platform or **crashing** into the side of one also costs a wish.
- **3 wishes** per game. After each lost wish, press Jump to make your next wish: the run restarts, your score carries over and speed resets.
- Some platforms have an **upper ledge**: land on it or run in the lane underneath.
- Sprouts are spaced so you can always dash again, jump over or change lanes before you reach the next one.
- Best score is saved in the browser (`localStorage`).

## Audio & licensing

- All audio is synthesized at runtime with the Web Audio API. The repo contains no audio files.
- The music is an original chiptune arrangement of "We Wish You a Merry Christmas", a traditional English carol in the public domain, so it is royalty free. Its tempo rises as the unicorn speeds up.
- All sound effects (jump, double jump, dash, sprout smash, present pickup, lost wish, game over) are original to this project.
- Audio starts after the first key press or tap (browser autoplay rules).
- Press `M` to mute/unmute music and `N` to mute/unmute sound effects.
- On iOS, the hardware silent switch mutes game audio.

## Files

- `index.html` – page, HUD, overlays (title, wish, game over, pause, rotate prompt), touch zones, fullscreen button
- `manifest.json` – web app manifest (Add to Home Screen)
- `icons/` – home-screen icons
- `audio.js` – synthesized music and sound effects, audio unlock, mute toggles
- `game.js` – game loop, physics, level generation, pixel-art sprites, rendering
- `BACKLOG.md` – planned work items

## Tuning

The main gameplay numbers (gravity, jump, speed, dash timing, lives) are constants at the top of `game.js`.

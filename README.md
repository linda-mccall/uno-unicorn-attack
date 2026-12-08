# Uno Unicorn Attack

An 8-bit Christmas endless runner for the web browser, inspired by *Robot Unicorn Attack*.

A white-and-blue unicorn (with a reindeer antler and a red nose) gallops across icy platforms, collecting floating presents and smashing giant brussels sprouts.

## Play

Open `index.html` in any modern browser. No build step or install needed.

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Jump (press again in the air to double jump, hold to jump higher) | `Z`, `Space`, `↑`, `W` | **JUMP** button or tap the game |
| Dash (smashes sprouts) | `X`, `Shift`, `→`, `D` | **DASH** button |

## Rules

- **Presents** give +100 points and make the unicorn faster.
- **Giant brussels sprouts**: dash through them to smash them (+100). Touching one without dashing costs a wish.
- **Falling** off a platform or **crashing** into the side of one also costs a wish.
- **3 wishes** per game. After each lost wish, press Jump to make your next wish: the run restarts, your score carries over and speed resets.
- Some platforms have an **upper ledge**: land on it or run in the lane underneath.
- Sprouts are spaced so you can always dash again, jump over or change lanes before you reach the next one.
- Best score is saved in the browser (`localStorage`).

## Files

- `index.html` – page, HUD, overlays (title, wish, game over), on-screen buttons
- `game.js` – game loop, physics, level generation, pixel-art sprites, rendering
- `BACKLOG.md` – planned work items

## Tuning

The main gameplay numbers (gravity, jump, speed, dash timing, lives) are constants at the top of `game.js`.

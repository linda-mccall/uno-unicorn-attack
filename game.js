// Christmas Unicorn Attack — 8-bit endless runner draft
(() => {
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
const W = 320, H = 180;
const $ = id => document.getElementById(id);

// ---------- tuning ----------
const GRAV = 950, JUMP_V = 290, HOLD_T = 0.22;
const BASE_SPD = 115, SPD_PER_GIFT = 5, MAX_SPD = 270;
const DASH_T = 0.38, DASH_CD = 0.55, DASH_MULT = 2.1;
const LIVES = 3;
const PX = 64;                 // unicorn screen x
const PW = 18, PH = 16;        // unicorn hitbox (matches sprite)

// ---------- sprites (from reference unicorn) ----------
const UNI_TOP = [
  ".......a.a.h......",
  "........aa.w......",
  ".........aCC......",
  ".........CCBe.....",
  "........CCBBBBR...",
  "........DCBB......",
  "........DCBB......",
  "..CC....CBBB......",
  ".CCBBBBBBBBB......",
  ".CCBBBBBBBBB......",
  "CC.BBBBBBBBB......",
  "C..BBBBBBBBB......",
];
// 4-frame gallop: near legs B/f, far legs b/g (shaded) — hind pair cols 3-5, front pair cols 11-12
const UNI_LEGS = [
  ["...BBB.....BB.....", "...Bb.......bB....", "..B.b.......b.B...", ".f.g.........g.f.."],
  ["...BBB.....BB.....", "....bB.....bB.....", ".....bB...b.B.....", ".....g.f..g.f....."],
  ["...BBB.....BB.....", "....bB......bB....", ".....bB....gf.....", ".....gf..........."],
  ["...BBB.....BB.....", "....B.......bB....", "...Bb........bf...", "..fg.........g...."],
];
const UNI_JUMP = ["...BBB.....BB.....", "...Bb.......bB....", "..Bb.......gf.....", ".fg..............."];
// white & blue unicorn, silver horn, reindeer antler, red nose
const UNI_PAL = { B: '#f4f8ff', C: '#3a8dff', D: '#1d4fb8', h: '#ffffff', w: '#9aa6b8', a: '#9a6230', R: '#ff2a2a', e: '#0b1838', f: '#7aa6e0', b: '#b9cbea', g: '#4f78b8' };

// Brussels sprout obstacle: 16x16, angry face so it reads as danger
const SPROUT = (() => {
  const n = 16, c = 7.5, g = [];
  for (let y = 0; y < n; y++) {
    const row = [];
    for (let x = 0; x < n; x++) {
      const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
      let k = '.';
      if (d < 8) {
        if (d > 6.6) k = 'o';
        else if (dx < -1 && dy < -1 && d > 2.5 && d < 5) k = 'h';
        else if (Math.abs(Math.abs(dx) - (3 + dy * 0.35)) < 0.7 && dy > -5) k = 'l';
        else k = 'g';
      }
      row.push(k);
    }
    g.push(row);
  }
  const set = (x, y, k) => { g[y][x] = k; };
  [[3,5],[4,5],[5,6],[12,5],[11,5],[10,6]].forEach(([x,y]) => set(x, y, 'k'));      // angry brows
  [[4,7],[5,7],[4,8],[5,8],[10,7],[11,7],[10,8],[11,8]].forEach(([x,y]) => set(x, y, 'w')); // eyes
  set(5, 8, 'k'); set(10, 8, 'k');                                                     // pupils
  [[6,12],[7,11],[8,11],[9,12]].forEach(([x,y]) => set(x, y, 'k'));                     // frown
  return g.map(r => r.join(''));
})();
const SPROUT_PAL = { o: '#0b3d12', g: '#5cc83a', l: '#2f8a22', h: '#c9f59a', w: '#ffffff', k: '#000000' };

const GIFT = [
  "..y..y..",
  "...yy...",
  "bbbybbbb",
  "bbbybbbb",
  "yyyyyyyy",
  "bbbybbbb",
  "bbbybbbb",
  "bbbybbbb",
];
const GIFT_COLS = [['#e8343c', '#ffd84a'], ['#1fa05a', '#ffffff'], ['#3a6cf0', '#ffd84a'], ['#a542d6', '#ffffff']];

// each rows/palette/tint/scale combo is pre-rendered once, then blitted with drawImage
const spriteCache = new WeakMap();   // rows array -> Map(palette/tint/scale key -> canvas)
function sprite(rows, pal, x, y, tint, sc = 1) {
  let m = spriteCache.get(rows);
  if (!m) spriteCache.set(rows, m = new Map());
  const key = (tint || Object.values(pal).join()) + '|' + sc;   // gift palettes are fresh objects, so key by values
  let img = m.get(key);
  if (!img) {
    img = document.createElement('canvas');
    img.width = rows[0].length * sc; img.height = rows.length * sc;
    const c = img.getContext('2d');
    for (let r = 0; r < rows.length; r++)
      for (let k, i = 0; i < rows[r].length; i++) {
        if ((k = rows[r][i]) === '.') continue;
        c.fillStyle = tint || pal[k]; c.fillRect(i * sc, r * sc, sc, sc);
      }
    m.set(key, img);
  }
  ctx.drawImage(img, Math.round(x), Math.round(y));
}

// ---------- state ----------
let state = 'title', S;
let paused = false;            // only ever true while state === 'play'
let best = +(localStorage.getItem('xmasUnicornBest') || 0);
const keys = { jump: false, dash: false };
const rand = (a, b) => a + Math.random() * (b - a);

function newRun() {
  S = {
    t: 0, score: 0, gifts: 0, lives: LIVES, dist: 0,
    spd: BASE_SPD, shake: 0, flashMsg: '', flashT: 0,
    p: { y: 0, vy: 0, ground: false, jumps: 0, holdT: 0, dashT: 0, dashCd: 0, inv: 0, trail: [] },
    plats: [], obs: [], gifts_: [], parts: [], bgX: 0, dieT: 0, lifeT: 0,
  };
  resetWorld();
}

function resetWorld() {
  S.plats = [{ x: -20, y: 130, w: 340, h: 999 }];
  S.obs = []; S.gifts_ = []; S.parts = []; S.lastSp = null;
  const p = S.p;
  p.y = 130 - PH; p.vy = 0; p.jumps = 0; p.dashT = 0; p.dashCd = 0; p.inv = 1; p.trail = [];
  while (lastPlat().x + lastPlat().w < W + 200) addPlat();
}
const lastPlat = () => S.plats[S.plats.length - 1];

function addPlat() {
  const prev = lastPlat();
  const gap = rand(22, 34 + S.spd * 0.32);
  const y = Math.max(96, Math.min(160, prev.y + rand(-34, 42)));
  const w = rand(130, 300);
  const pl = { x: prev.x + prev.w + gap, y, w, h: 999 };
  // sometimes a second, upper layer: land on top or run in the gap between
  const two = S.dist > 500 && w > 170 && Math.random() < 0.45;
  let up = null;
  if (two) {
    const uw = rand(w * 0.5, w * 0.85);
    up = { x: pl.x + rand(0, w - uw), y: y - rand(46, 54), w: uw, h: 10 };
    S.plats.push(up);
  }
  S.plats.push(pl);           // main platform is always last
  // sprouts: any lane, but only once the dash would have recharged since the last one
  let sx = pl.x + rand(40, 80);
  while (sx < pl.x + pl.w - 40) {
    if (canSprout(sx) && Math.random() < 0.55) {
      const onUp = up && sx > up.x + 20 && sx < up.x + up.w - 40 && Math.random() < 0.4;
      addSprout(sx, onUp ? up.y : pl.y);
      sx += sproutGap();
    } else sx += rand(30, 70);
  }
  // presents: a short, well-spaced arc over the gap, plus a few above the platform
  const gn = 2 + (Math.random() * 2 | 0);
  for (let i = 0; i < gn; i++) {
    const f = (i + 1) / (gn + 1);
    tryGift(prev.x + prev.w - 10 + (gap + 20) * f, [Math.min(prev.y, y) - 34 - Math.sin(f * Math.PI) * 24]);
  }
  if (Math.random() < 0.6) {
    const gx = pl.x + rand(30, pl.w - 80);
    const ys = up ? [up.y - 28, y - 24, up.y - 44] : [y - 40, y - 28, y - 56];
    for (let i = 0; i < 3; i++) tryGift(gx + i * 26, ys);
  }
}
// distance the unicorn covers during one dash + its cooldown, plus a margin
function sproutGap() { const v = Math.min(MAX_SPD, S.spd + 25); return v * (DASH_T * DASH_MULT + DASH_CD) + 24; }
function canSprout(x) { return !S.lastSp || x - S.lastSp.x >= sproutGap(); }
function addSprout(x, top) { S.lastSp = { x, y: top - 32, s: 2 }; S.obs.push(S.lastSp); }  // always giant, like the stars in the original
// place a present at the first height that doesn't touch a platform, sprout or another present
function tryGift(x, ys) {
  for (const y of ys) {
    let ok = y > 6;
    for (const pl of S.plats) if (x + 20 > pl.x && x - 12 < pl.x + pl.w && y + 20 > pl.y && y - 12 < pl.y + pl.h) ok = false;
    for (const o of S.obs) if (x + 18 > o.x && x - 10 < o.x + 32 && y + 18 > o.y && y - 10 < o.y + 32) ok = false;
    for (const g of S.gifts_) if (Math.abs(g.x - x) < 28 && Math.abs(g.y - y) < 26) ok = false;
    if (ok) { S.gifts_.push(gift(x, y)); return; }
  }
}
// fairy-style flight: lazy figure-8 hover around its spot
function giftPos(g, dt = 0) {
  const t = S.t - dt;
  return { x: g.x + Math.sin(t * 1.8 + g.ph) * 6, y: g.y + Math.sin(t * 3.6 + g.ph * 2) * 5 + Math.sin(t * 0.9 + g.ph) * 2 };
}
const gift = (x, y) => ({ x, y, c: GIFT_COLS[Math.random() * GIFT_COLS.length | 0], ph: Math.random() * 6 });

// ---------- input ----------
function press(action) {
  if (paused) { if (!blocked()) resume(); return; }
  if (action === 'jump') {
    if (state === 'title' || state === 'over') { if (!S || S.lifeT <= 0) start(); return; }
    if (state === 'life') { if (S.lifeT <= 0) nextLife(); return; }
    if (state !== 'play') return;
    const p = S.p;
    if (p.jumps < 2) {
      p.vy = -JUMP_V * (p.jumps === 0 ? 1 : 0.92);
      p.jumps++; p.holdT = HOLD_T; p.ground = false; p.dashT = 0;
      Sound.sfx(p.jumps === 2 ? 'jump2' : 'jump');
      burst(PX + 6, p.y + PH, p.jumps === 2 ? '#39c4d8' : '#ffffff', 6);
    }
  } else if (action === 'dash' && state === 'play') {
    const p = S.p;
    if (p.dashCd <= 0) {
      p.dashT = DASH_T; p.dashCd = DASH_T + DASH_CD; p.vy = 0;
      if (p.jumps > 1) p.jumps = 1;   // dashing in mid-air gives back a jump
      S.shake = 2;
      Sound.sfx('dash');
    }
  }
}
const KEYMAP = { KeyZ: 'jump', KeyX: 'dash' };
const AUDIO_KEYS = { KeyM: 'toggleMusic', KeyN: 'toggleSfx', KeyB: 'nextTrack' };
addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return;   // typing a name
  if (AUDIO_KEYS[e.code]) { if (!e.repeat) Sound[AUDIO_KEYS[e.code]](); return; }
  const a = KEYMAP[e.code]; if (!a) return;
  e.preventDefault();
  if (!keys[a]) press(a);
  keys[a] = true;
});
addEventListener('keyup', e => { const a = KEYMAP[e.code]; if (a) keys[a] = false; });
for (const [id, fn] of [['btnMusic', 'toggleMusic'], ['btnSfx', 'toggleSfx'], ['btnTrack', 'nextTrack']])
  $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); Sound[fn](); });
const enableTouchUI = () => document.body.classList.add('touch');
if (matchMedia('(any-pointer: coarse)').matches) enableTouchUI();
$('stage').addEventListener('pointerdown', e => { if (e.pointerType === 'touch') enableTouchUI(); press('jump'); });   // mouse click / first touch

// ---------- touch zones ----------
// each zone tracks its own pointer ids, so both thumbs can be held at once;
// capture keeps a thumb that slides into the other half bound to its zone
const zones = [];
for (const [id, a] of [['zoneDash', 'dash'], ['zoneJump', 'jump']]) {
  const z = $(id), held = new Set();
  const up = e => { if (held.delete(e.pointerId) && !held.size) { keys[a] = false; z.classList.remove('on'); } };
  z.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { z.setPointerCapture(e.pointerId); } catch (_) {}
    held.add(e.pointerId); keys[a] = true; z.classList.add('on');
    press(state === 'play' ? a : 'jump');   // either thumb starts / continues from the overlays
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(ev, up);
  zones.push({ z, held, a });
}
function releaseAll() {
  for (const { z, held, a } of zones) { held.clear(); keys[a] = false; z.classList.remove('on'); }
  keys.jump = keys.dash = false;
}

// ---------- no scroll / zoom / long-press ----------
// no global touchstart preventDefault: it would swallow the buttons' click events
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
for (const ev of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(ev, e => e.preventDefault());   // iOS pinch, double-tap zoom, long-press menu

// ---------- fullscreen ----------
const fsBtn = $('btnFull'), root = document.documentElement;
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
fsBtn.classList.toggle('hidden', installed || !(document.fullscreenEnabled || document.webkitFullscreenEnabled));   // iPhone Safari has no element fullscreen
fsBtn.addEventListener('pointerdown', e => e.stopPropagation());   // don't jump via the stage handler
fsBtn.addEventListener('click', async () => {
  fsBtn.blur();   // so keys don't re-trigger it
  try {
    if (fsEl()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' });
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});   // Android only
    }
  } catch (_) {}
});

// ---------- pause ----------
const portrait = matchMedia('(orientation: portrait)');
const blocked = () => document.body.classList.contains('touch') && portrait.matches;   // rotate prompt is showing
function pause() {
  releaseAll();
  if (state !== 'play' || paused) return;
  paused = true; S.shake = 0;
  $('pause').classList.remove('hidden');
}
function resume() { paused = false; $('pause').classList.add('hidden'); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
portrait.addEventListener('change', () => { if (blocked()) pause(); });

// ---------- haptics ----------
const buzz = p => { if (navigator.vibrate) navigator.vibrate(p); };   // Android; iOS Safari has no Vibration API

function start() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();   // close name input / keyboard
  newRun(); state = 'play'; resume();
  Sound.startMusic();
  document.body.classList.add('playing');   // show audio buttons
  Net.startRun();
  $('title').classList.add('hidden'); $('over').classList.add('hidden'); $('lifeLost').classList.add('hidden');
}
function nextLife() {
  $('lifeLost').classList.add('hidden');
  S.spd = BASE_SPD; S.lifeScore = 0;
  resetWorld(); state = 'play'; resume();
}

// ---------- particles ----------
function burst(x, y, col, n, spd = 60) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = rand(spd * 0.3, spd);
    S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: rand(0.3, 0.7), col });
  }
}

// ---------- damage ----------
function hurt(reason) {
  if (state !== 'play') return;
  S.lives--; S.shake = 8; S.flashMsg = reason; S.flashT = 1.2;
  if (S.lives > 0) Sound.sfx('hurt'); else { Sound.stopMusic(); Sound.sfx('gameover'); }
  state = 'dying'; S.dieT = 1;
  buzz([80, 40, 120]);
  const y = Math.min(S.p.y, H - 10) + 7;
  burst(PX + 9, y, '#39c4d8', 16, 120); burst(PX + 9, y, '#4a4a4a', 16, 100); burst(PX + 9, y, '#ffd84a', 10, 140);
}
function afterDeath() {
  if (S.lives <= 0) { gameOver(); return; }
  state = 'life'; S.lifeT = 0.5;
  $('lifeReason').textContent = S.flashMsg;
  $('livesLeft').textContent = S.lives;
  $('livesHearts').innerHTML = Array.from({ length: LIVES }, (_, i) => `<span class="${i < S.lives ? '' : 'gone'}">♥</span>`).join(' ');
  $('lifeLost').classList.remove('hidden');
}

function gameOver() {
  state = 'over'; S.lifeT = 0.6;
  document.body.classList.remove('playing');   // hide audio buttons
  const sc = Math.floor(S.score);
  Net.endRun(sc, S.gifts, S.t);   // analytics + leaderboard run check
  const nb = sc > best;
  if (nb) { best = sc; localStorage.setItem('xmasUnicornBest', best); }
  $('finalScore').textContent = sc; $('finalGifts').textContent = S.gifts;
  $('newBest').classList.toggle('hidden', !nb);
  $('over').classList.remove('hidden');
  Board.gameOver(sc);   // leaderboard: auto-saves personal highs under the saved name
}

// ---------- update ----------
function update(dt) {
  S.t += dt;
  const p = S.p;
  const dashing = p.dashT > 0;
  const spd = S.spd * (dashing ? DASH_MULT : 1);
  const dx = spd * dt;
  S.dist += dx; S.bgX += dx;
  S.score += dx * 0.1;

  // move world
  for (const o of S.plats) o.x -= dx;
  for (const o of S.obs) o.x -= dx;
  if (S.lastSp && S.lastSp.dead) S.lastSp.x -= dx;   // keep spacing rule valid after a smash
  for (const o of S.gifts_) o.x -= dx;
  S.plats = S.plats.filter(o => o.x + o.w > -40);
  S.obs = S.obs.filter(o => o.x > -40 && !o.dead);
  S.gifts_ = S.gifts_.filter(o => o.x > -20 && !o.dead);
  while (lastPlat().x + lastPlat().w < W + 200) addPlat();

  // timers
  p.dashT = Math.max(0, p.dashT - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.inv = Math.max(0, p.inv - dt);
  S.flashT = Math.max(0, S.flashT - dt);
  S.shake = Math.max(0, S.shake - dt * 20);

  // vertical physics
  const prevBottom = p.y + PH, prevTop = p.y;
  if (dashing) p.vy = 0;
  else {
    let g = GRAV;
    if (keys.jump && p.holdT > 0 && p.vy < 0) { g *= 0.4; p.holdT -= dt; }
    p.vy = Math.min(p.vy + g * dt, 420);
    p.y += p.vy * dt;
  }

  // platforms
  p.ground = false;
  for (const pl of S.plats) {
    if (PX + PW - 3 <= pl.x || PX + 3 >= pl.x + pl.w) continue;
    const bot = pl.y + pl.h;
    if (p.vy >= 0 && prevBottom <= pl.y + 2 && p.y + PH >= pl.y) {
      p.y = pl.y - PH; p.vy = 0; p.ground = true; p.jumps = 0;
    } else if (p.vy < 0 && prevTop >= bot - 1 && p.y < bot) {
      p.y = bot; p.vy = 0; p.holdT = 0;               // bonk head on upper layer
    } else if (p.y + PH > pl.y + 3 && p.y < bot && PX + PW - 3 - pl.x < dx + 4) {
      hurt('CRASHED!'); return;
    }
  }
  if (p.y > H + 10) { hurt('FELL!'); return; }

  // trail
  p.trail.unshift({ y: p.y, d: dashing });
  if (p.trail.length > 14) p.trail.pop();

  // brussels sprouts: dash smashes them, touching them otherwise costs a life
  for (const c of S.obs) {
    const sz = 16 * c.s;
    if (PX + PW - 3 > c.x + 2 && PX + 3 < c.x + sz - 2 && p.y + PH > c.y + 3 && p.y < c.y + sz - 2) {
      if (dashing) {
        c.dead = true; S.score += 50 * c.s; S.shake = 3 + c.s * 2;
        Sound.sfx('smash');
        burst(c.x + sz / 2, c.y + sz / 2, '#5cc83a', 12 * c.s, 110);
        burst(c.x + sz / 2, c.y + sz / 2, '#2f8a22', 8 * c.s, 90);
        burst(c.x + sz / 2, c.y + sz / 2, '#c9f59a', 6 * c.s, 70);
      } else if (p.inv <= 0) { hurt('SPROUTED!'); return; }
    }
  }
  if (state !== 'play') return;

  // presents
  for (const g of S.gifts_) {
    const gp = giftPos(g), gy = gp.y;
    if (PX + PW > gp.x && PX < gp.x + 8 && p.y + PH > gy && p.y < gy + 8) {
      g.dead = true; S.gifts++; S.score += 100;
      buzz(20);
      Sound.sfx('gift');
      S.spd = Math.min(MAX_SPD, S.spd + SPD_PER_GIFT);
      burst(gp.x + 4, gy + 4, g.c[0], 6, 50); burst(gp.x + 4, gy + 4, g.c[1], 6, 50); burst(gp.x + 4, gy + 4, '#fff6b0', 6, 70);
    }
  }

  updParts(dt, dx);
}
function updParts(dt, dx) {
  for (const q of S.parts) { q.life -= dt; q.vy += 200 * dt; q.x += q.vx * dt - dx * 0.5; q.y += q.vy * dt; }
  S.parts = S.parts.filter(q => q.life > 0);
}

// ---------- background ----------
const STARS = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * 110, s: Math.random() * 6 }));
const FLAKES = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: rand(10, 30), d: rand(0.3, 1) }));
const SKY = ['#0b0f24', '#121a3d', '#1a2656', '#243270', '#2f3f86'];

function hill(x, f, a) { return Math.sin(x * f) * a + Math.sin(x * f * 2.3 + 1) * a * 0.5; }

function drawBG(dt, scroll) {
  SKY.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 36, W, 36); });
  for (const s of STARS) {
    ctx.fillStyle = (Math.floor(performance.now() / 300 + s.s) % 6) ? '#c8d4ff' : '#ffffff';
    ctx.fillRect(s.x | 0, s.y | 0, 1, 1);
  }
  // moon
  ctx.fillStyle = '#fff6d0';
  for (let y = -9; y <= 9; y++) { const w = Math.floor(Math.sqrt(81 - y * y)); ctx.fillRect(262 - w, 36 + y, w * 2, 1); }
  ctx.fillStyle = '#e8dcae'; ctx.fillRect(258, 32, 3, 3); ctx.fillRect(265, 39, 2, 2);
  // far snowy mountains
  const m = scroll * 0.08;
  for (let x = 0; x < W; x += 2) {
    const h = 95 + hill(x + m, 0.02, 16);
    ctx.fillStyle = '#2c4f9e'; ctx.fillRect(x, h, 2, H - h);
    ctx.fillStyle = '#dfe8ff'; ctx.fillRect(x, h, 2, 2);
  }
  // pine trees
  const t = scroll * 0.25, sp = 38;
  for (let i = -1; i < W / sp + 2; i++) {
    const wx = Math.floor((t) / sp) + i;
    const x = Math.round(i * sp - (t % sp) + ((wx * 37) % 17));
    const h = 22 + ((wx * 13) % 14);
    const base = 150;
    for (let r = 0; r < h; r++) {
      const w = Math.floor((r % 7) * 0.9 + r * 0.35) + 1;
      ctx.fillStyle = r % 7 === 0 ? '#dfe8ff' : '#14366e';
      ctx.fillRect(x - w, base - h + r, w * 2 + 1, 1);
    }
    ctx.fillStyle = '#3b2414'; ctx.fillRect(x - 1, base, 3, 4);
  }
  ctx.fillStyle = '#10234f'; ctx.fillRect(0, 153, W, H - 153);
}

function drawFlakes(dt) {
  ctx.fillStyle = '#ffffff';
  for (const f of FLAKES) {
    f.y += f.v * dt; f.x -= (state === 'play' ? S.spd * 0.15 * f.d : 10) * dt;
    if (f.y > H) { f.y = -2; f.x = Math.random() * W; }
    if (f.x < -2) f.x = W + 2;
    ctx.fillRect(f.x | 0, f.y | 0, f.d > 0.7 ? 2 : 1, f.d > 0.7 ? 2 : 1);
  }
}

// ---------- world drawing ----------
function drawPlat(pl) {
  const x = Math.round(pl.x), y = Math.round(pl.y), w = Math.round(pl.w);
  const b = Math.min(H, y + (pl.h || 999));
  ctx.fillStyle = '#1f4fa8'; ctx.fillRect(x, y, w, b - y);         // ice blocks
  if (b < H) { ctx.fillStyle = '#0c2560'; ctx.fillRect(x, b - 2, w, 2); }
  ctx.fillStyle = '#3470d0';
  for (let by = y + 8; by < b - 6; by += 8)
    for (let bx = x + ((by / 8) % 2 ? 0 : 6); bx < x + w - 2; bx += 12) ctx.fillRect(bx, by, 10, 6);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y, w + 2, 4);        // snow / icing
  ctx.fillStyle = '#cfe0ff'; ctx.fillRect(x - 1, y + 4, w + 2, 1);
  ctx.fillStyle = '#ffffff';
  for (let i = 4; i < w - 4; i += 9) ctx.fillRect(x + i, y + 4, 2, 2 + ((i * 7) % 4));
  // candy cane edges
  for (let r = 0; r < b - y; r++) {
    ctx.fillStyle = Math.floor(r / 3) % 2 ? '#ffffff' : '#e8343c';
    ctx.fillRect(x, y + r, 2, 1); ctx.fillRect(x + w - 2, y + r, 2, 1);
  }
}

function drawUnicorn(p) {
  const dashing = p.dashT > 0;
  // candy-cane dash trail
  p.trail.forEach((t, i) => {
    if (!t.d) return;
    for (let b = 0; b < 4; b++) {
      ctx.fillStyle = ['#e8343c', '#ffffff', '#1fa05a', '#ffffff'][b];
      ctx.fillRect(PX - 4 - i * 4, Math.round(t.y) + 3 + b * 2, 5, 2);
    }
  });
  if (p.inv > 0 && Math.floor(p.inv * 12) % 2) return;
  const tint = dashing && Math.floor(S.t * 30) % 2 ? '#ffd84a' : null;
  const y = Math.round(p.y);
  sprite(UNI_TOP, UNI_PAL, PX, y, tint);
  const legs = !p.ground ? UNI_JUMP : UNI_LEGS[Math.floor(S.t * 14) % 4];
  sprite(legs, UNI_PAL, PX, y + 12, tint);
}

function draw(dt) {
  ctx.save();
  if (S && S.shake > 0) ctx.translate(Math.round(rand(-S.shake, S.shake)), Math.round(rand(-S.shake, S.shake)));
  drawBG(dt, S ? S.bgX : performance.now() * 0.05);
  if (S) {
    S.plats.forEach(drawPlat);
    for (const c of S.obs) sprite(SPROUT, SPROUT_PAL, c.x, c.y, null, c.s);
    for (const g of S.gifts_) {
      for (let k = 3; k >= 1; k--) {            // twinkling fairy trail
        const tp = giftPos(g, k * 0.09);
        if ((Math.floor(S.t * 12) + k) % 3 === 0) continue;
        ctx.fillStyle = k === 1 ? '#fff6b0' : k === 2 ? '#9fd0ff' : '#5a8fe0';
        ctx.fillRect(Math.round(tp.x + 4 + k * 3), Math.round(tp.y + 4), 1, 1);
      }
      const gp = giftPos(g);
      sprite(GIFT, { b: g.c[0], y: g.c[1] }, gp.x, gp.y);
      if (Math.floor(S.t * 6 + g.ph) % 4 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(gp.x) + 7, Math.round(gp.y) - 1, 1, 1); }
    }
    if (state === 'play') drawUnicorn(S.p);
    for (const q of S.parts) { ctx.fillStyle = q.col; ctx.fillRect(q.x | 0, q.y | 0, 2, 2); }
    // dash meter under unicorn
    if (state === 'play') {
      const ready = S.p.dashCd <= 0;
      ctx.fillStyle = '#000'; ctx.fillRect(PX, Math.round(S.p.y) - 5, PW, 2);
      ctx.fillStyle = ready ? '#ffd84a' : '#e8343c';
      ctx.fillRect(PX, Math.round(S.p.y) - 5, Math.round(PW * (1 - S.p.dashCd / (DASH_T + DASH_CD))), 2);
    }
  } else {
    // title idle: unicorn prancing on snow
    drawPlat({ x: -10, y: 140, w: 340 });
    sprite(UNI_TOP, UNI_PAL, 150, 113);
    sprite(UNI_LEGS[Math.floor(performance.now() / 72) % 4], UNI_PAL, 150, 125);
  }
  drawFlakes(dt);
  ctx.restore();
  if (S && S.flashT > 0 && state === 'dying') {
    ctx.fillStyle = 'rgba(232,52,60,' + (S.flashT * 0.25) + ')'; ctx.fillRect(0, 0, W, H);
  }
}

// only touch the DOM when a value actually changed (avoids per-frame layout work)
const hudLast = {};
function setHud(id, v, html) { if (hudLast[id] === v) return; hudLast[id] = v; $(id)[html ? 'innerHTML' : 'textContent'] = v; }
function hud() {
  if (!S) { setHud('best', best); return; }
  setHud('score', Math.floor(S.score));
  setHud('best', Math.max(best, Math.floor(S.score)));
  setHud('gifts', S.gifts);
  setHud('spd', (S.spd / BASE_SPD).toFixed(1));
  if (hudLast.livesN !== S.lives) {
    hudLast.livesN = S.lives;
    setHud('lives', Array.from({ length: LIVES }, (_, i) => `<span class="${i < S.lives ? '' : 'gone'}">♥</span>`).join(' '), true);
  }
}

// ---------- loop ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (state === 'play') { if (!paused) update(dt); }
  else if (state === 'dying') {
    S.dieT -= dt; S.shake = Math.max(0, S.shake - dt * 15); S.flashT = Math.max(0, S.flashT - dt);
    updParts(dt, 0);
    if (S.dieT <= 0) afterDeath();
  } else if (S) S.lifeT -= dt;
  if (S) Sound.setIntensity(S.spd / BASE_SPD);
  draw(dt); hud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
})();

// Christmas Unicorn Attack — synthesized chiptune music + 8-bit SFX (Web Audio API, no audio files)
// Music: original arrangement of "We Wish You a Merry Christmas" (traditional, public domain).
(() => {
const MUSIC_KEY = 'xmasUnicornMusic', SFX_KEY = 'xmasUnicornSfx';
const MUSIC_VOL = 0.35, SFX_VOL = 0.6, WHOOSH_LEN = 0.65;
let ctx = null, master, musicBus, sfxBus, noiseBuf;
let musicOn = localStorage.getItem(MUSIC_KEY) !== '0';
let sfxOn = localStorage.getItem(SFX_KEY) !== '0';

// ---------- context / unlock ----------
function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? MUSIC_VOL : 0; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? SFX_VOL : 0; sfxBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); // iOS unlock
  }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume();
}
for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, unlock, true);
document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : ctx.resume(); });

// ---------- synth helpers ----------
const hz = m => 440 * 2 ** ((m - 69) / 12);
function env(g, t, vol, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
function tone(type, f0, f1, dur, vol, t, bus = sfxBus) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, vol, dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02); return o;
}
function noise(dur, vol, type, f0, f1, t, bus = sfxBus, q = 1) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); env(g, t, vol, dur);
  s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
// noise with multi-point filter sweep, swell envelope, optional stereo pan sweep
function sweepNoise(t, dur, type, q, pts, vol, peak, pan) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(pts[0][0], t);
  for (const [fr, x] of pts.slice(1)) f.frequency.exponentialRampToValueAtTime(fr, t + dur * x);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * peak); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let n = s.connect(f).connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.setValueAtTime(-pan, t); p.pan.linearRampToValueAtTime(pan, t + dur); n = n.connect(p); }
  n.connect(sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
function bell(t, f, vol) {
  [[1, 1], [2.76, 0.5], [5.4, 0.25]].forEach(([r, a]) => tone('sine', f * r, f * r, 0.35, vol * a, t));
  noise(0.03, vol * 0.6, 'highpass', 7000, 9000, t);
}
// N2 realistic-ish whinny; returns end time
function neigh(t, len, p) {
  const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(1.0, t + 0.05);
  out.gain.setValueAtTime(1.0, t + len * 0.75); out.gain.exponentialRampToValueAtTime(0.0001, t + len); out.connect(sfxBus);
  const pulse = ctx.createGain(); pulse.gain.value = 0.55; pulse.connect(out);
  const lfo = ctx.createOscillator(); lfo.frequency.setValueAtTime(24, t); lfo.frequency.exponentialRampToValueAtTime(7, t + len);
  const ld = ctx.createGain(); ld.gain.value = 0.45; lfo.connect(ld).connect(pulse.gain);
  const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 900; f1.Q.value = 3;
  const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 2600; f2.Q.value = 4;
  const f2g = ctx.createGain(); f2g.gain.value = 0.6; f1.connect(pulse); f2.connect(f2g).connect(pulse);
  for (const det of [-12, 9]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; const f = o.frequency;
    f.setValueAtTime(1150 * p, t); f.linearRampToValueAtTime(1350 * p, t + 0.1 * len); f.exponentialRampToValueAtTime(480 * p, t + len);
    const v = ctx.createOscillator(); v.frequency.value = 9; const vd = ctx.createGain(); vd.gain.value = 40 * p; v.connect(vd).connect(f);
    v.start(t); v.stop(t + len + 0.05); o.connect(f1); o.connect(f2); o.start(t); o.stop(t + len + 0.05);
  }
  lfo.start(t); lfo.stop(t + len + 0.05);
  noise(len, 0.12, 'bandpass', 1800, 900, t, sfxBus, 1.5);       // breath
  noise(0.2, 0.35, 'lowpass', 800, 150, t + len + 0.04);         // snort
  return t + len + 0.25;
}
function sadJingle(t) { // wah-wah-wah-waaah
  [[67, 0.2], [66, 0.2], [65, 0.2], [64, 0.75]].forEach(([m, d], i) => {
    const o = tone('square', hz(m), hz(m), d, 0.12, t); tone('triangle', hz(m - 12), hz(m - 12), d, 0.22, t);
    if (i === 3) { const v = ctx.createOscillator(); v.frequency.value = 6; const vd = ctx.createGain(); vd.gain.value = hz(m) * 0.03; v.connect(vd).connect(o.frequency); v.start(t + 0.15); v.stop(t + d); }
    t += d + 0.04;
  });
}

// ---------- SFX ----------
const SFX = {
  jump: t => tone('square', 260, 620, 0.09, 0.15, t),
  jump2: t => { tone('square', 520, 1240, 0.1, 0.13, t); tone('square', 1568, 1568, 0.05, 0.08, t + 0.05); },
  dash: t => sweepNoise(t, WHOOSH_LEN, 'lowpass', 0.7, [[400, 0], [5000, 0.35], [600, 1]], 0.7, 0.3, 0.8), // W1 air swoosh
  gift: t => { bell(t, 2093, 0.07); bell(t + 0.06, 2637, 0.06); bell(t + 0.12, 2349, 0.05); },
  smash: t => {
    for (let i = 0; i < 6; i++) noise(0.035, 0.5 - i * 0.06, 'bandpass', 2500 - i * 300, 800, t + i * 0.022, sfxBus, 2);
    noise(0.22, 0.3, 'lowpass', 1800, 150, t); tone('square', 170, 45, 0.16, 0.18, t);
  },
  hurt: t => neigh(t, 0.9, 1),
  gameover: t => sadJingle(neigh(t, 1.4, 0.85) + 0.1),
};
function sfx(name) { if (!ctx || !sfxOn) return; SFX[name](ctx.currentTime); }

// ---------- music: We Wish You a Merry Christmas, G major, 3/4, step = eighth note ----------
// [midi, steps]; D4=62 E4=64 F#4=66 G4=67 A4=69 B4=71 C5=72. 8 bars x 6 steps = 48 steps.
const SONG = { bar: 6, bpm: 160,
  lead: [[67,2],[67,1],[69,1],[67,1],[66,1], [64,2],[64,2],[64,2], [69,2],[69,1],[71,1],[69,1],[67,1],
         [66,2],[62,2],[62,2], [71,2],[71,1],[72,1],[71,1],[69,1], [67,2],[64,2],[62,1],[62,1],
         [64,2],[69,2],[66,2], [67,4],[62,2]],
  roots: [43, 48, 45, 50, 47, 40, 48, 43] };       // G2 C3 A2 D3 B2 E2 C3 G2 (triangle bass)
const STEPS = (() => {
  const st = Array.from({ length: SONG.roots.length * SONG.bar }, () => ({})); let i = 0;
  for (const [m, d] of SONG.lead) { st[i].lead = [m, d]; i += d; }
  SONG.roots.forEach((r, b) => { for (let k = 0; k < SONG.bar / 2; k++) st[b * SONG.bar + k * 2].bass = k % 2 ? r + 7 : r; });
  return st;
})();
function note(type, m, t, dur, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = hz(m);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(vol * 0.4, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(musicBus); o.start(t); o.stop(t + dur + 0.02);
}
let playing = false, step = 0, nextT = 0, speed = 1;
setInterval(() => {                                    // lookahead scheduler
  if (!playing || !ctx || ctx.state !== 'running') return;
  if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.03;
  const sd = 30 / (SONG.bpm * Math.min(1.4, 1 + (speed - 1) * 0.3));
  while (nextT < ctx.currentTime + 0.12) {
    const e = STEPS[step];
    if (e.lead) note('square', e.lead[0], nextT, e.lead[1] * sd * 0.88, 0.13);
    if (e.bass) note('triangle', e.bass, nextT, sd * 1.6, 0.35);
    if (step % 2 === 0 || speed >= 1.5) noise(0.035, step % 2 === 0 ? 0.14 : 0.08, 'highpass', 7000, 9000, nextT, musicBus); // sleigh bells
    nextT += sd; step = (step + 1) % STEPS.length;
  }
}, 25);
function startMusic() { playing = true; step = 0; nextT = 0; }
function stopMusic() { playing = false; }
function setIntensity(ratio) { speed = ratio; }

// ---------- mute toggles ----------
function setBus(bus, on, vol) { if (ctx) bus.gain.setTargetAtTime(on ? vol : 0, ctx.currentTime, 0.015); }
function updateButtons() {
  const m = document.getElementById('btnMusic'), s = document.getElementById('btnSfx');
  if (m) { m.textContent = musicOn ? '♪ ON' : '♪ OFF'; m.classList.toggle('off', !musicOn); }
  if (s) { s.textContent = sfxOn ? 'SFX ON' : 'SFX OFF'; s.classList.toggle('off', !sfxOn); }
}
function toggleMusic() { musicOn = !musicOn; localStorage.setItem(MUSIC_KEY, musicOn ? '1' : '0'); setBus(musicBus, musicOn, MUSIC_VOL); updateButtons(); }
function toggleSfx() { sfxOn = !sfxOn; localStorage.setItem(SFX_KEY, sfxOn ? '1' : '0'); setBus(sfxBus, sfxOn, SFX_VOL); updateButtons(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', updateButtons); else updateButtons();

window.Sound = { unlock, sfx, startMusic, stopMusic, setIntensity, toggleMusic, toggleSfx,
  get musicOn() { return musicOn; }, get sfxOn() { return sfxOn; } };
})();

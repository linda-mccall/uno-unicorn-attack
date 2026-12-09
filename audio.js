// Christmas Unicorn Attack — synthesized chiptune music + 8-bit SFX (Web Audio API, no audio files)
// Music: original 16-bit-style arrangements of public-domain carols (Carol of the Bells / "Shchedryk", Jingle Bells, Deck the Halls, God Rest Ye Merry Gentlemen, We Wish You a Merry Christmas).
(() => {
const MUSIC_KEY = 'xmasUnicornMusic', SFX_KEY = 'xmasUnicornSfx', TRACK_KEY = 'xmasUnicornTrack';
const MUSIC_VOL = 0.35, SFX_VOL = 0.6, WHOOSH_LEN = 0.65;
let ctx = null, master, musicBus, sfxBus, noiseBuf, echo, leadBus, padBus;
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
    echo = ctx.createGain(); const dl = ctx.createDelay(); dl.delayTime.value = 0.27; const fb = ctx.createGain(); fb.gain.value = 0.33;
    const el = ctx.createBiquadFilter(); el.type = 'lowpass'; el.frequency.value = 2200;
    echo.connect(dl); dl.connect(el).connect(fb).connect(dl); el.connect(musicBus);   // SNES-style feedback echo
    leadBus = lpBus(2600, 0.5); padBus = lpBus(1100, 0.6);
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
function lpBus(freq, send) { // lowpass bus into music + echo send
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.connect(musicBus);
  const s = ctx.createGain(); s.gain.value = send; f.connect(s).connect(echo); return f;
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
// comic "oh nooo" groan for smashed sprouts: wobbly falling saw pair through "oh"->"uh" formants
function ohNo(t, len = 0.8, vol = 0.9) {
  const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(vol, t + 0.05);
  out.gain.setValueAtTime(vol, t + len * 0.7); out.gain.exponentialRampToValueAtTime(0.0001, t + len); out.connect(sfxBus);
  const mid = ctx.createGain();
  for (const [a, b, q, gn] of [[800, 420, 4, 2.5], [1250, 800, 5, 1.2]]) {           // formants
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + len);
    const g = ctx.createGain(); g.gain.value = gn; mid.connect(f).connect(g).connect(out);
  }
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400;
  const lg = ctx.createGain(); lg.gain.value = 0.5; mid.connect(lp).connect(lg).connect(out);    // chest body
  for (const det of [-10, 10]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; const f = o.frequency;
    f.setValueAtTime(230, t); f.exponentialRampToValueAtTime(270, t + len * 0.2);
    f.exponentialRampToValueAtTime(200, t + len * 0.5); f.exponentialRampToValueAtTime(105, t + len);
    const v = ctx.createOscillator(); v.frequency.value = 7; const vd = ctx.createGain(); vd.gain.value = 14; v.connect(vd).connect(f); // wobble
    v.start(t); v.stop(t + len + 0.05); o.connect(mid); o.start(t); o.stop(t + len + 0.05);
  }
}

// ---------- SFX ----------
const SFX = {
  jump: t => tone('square', 260, 620, 0.09, 0.15, t),
  jump2: t => { tone('square', 520, 1240, 0.1, 0.13, t); tone('square', 1568, 1568, 0.05, 0.08, t + 0.05); },
  dash: t => sweepNoise(t, WHOOSH_LEN, 'lowpass', 0.7, [[400, 0], [5000, 0.35], [600, 1]], 0.7, 0.3, 0.8), // W1 air swoosh
  gift: t => { bell(t, 2093, 0.07); bell(t + 0.06, 2637, 0.06); bell(t + 0.12, 2349, 0.05); },
  smash: t => { // crunch + comic groan, at 80% volume
    for (let i = 0; i < 4; i++) noise(0.035, (0.4 - i * 0.07) * 0.8, 'bandpass', 2500 - i * 300, 800, t + i * 0.022, sfxBus, 2);
    ohNo(t + 0.05, 0.8, 0.72);
  },
  hurt: t => neigh(t, 0.9, 1),
  gameover: t => sadJingle(neigh(t, 1.4, 0.85) + 0.1),
};
function sfx(name) { if (!ctx || !sfxOn) return; SFX[name](ctx.currentTime); }

// ---------- music: 16-bit carols, step = eighth note, [midi, steps] ----------
// bar = steps per bar (6 = 3/4, 8 = 4/4); roots = one bass root per bar (bass plays root/fifth on quarters)
const rep = (a, n) => Array(n).fill(a).flat();
const BELLS = [[70,2],[69,1],[70,1],[67,2]], BELLS_HI = [[74,2],[72,1],[74,1],[70,2]];   // Bb A Bb G ostinato, G minor
const MERRY = [[62,1],[64,1],[66,1],[67,1],[69,1],[70,1],[72,1],[74,1],[72,2],[70,2]];
const J1 = [[71,2],[71,2],[71,4],[71,2],[71,2],[71,4],[71,2],[74,2],[67,3],[69,1],[71,8]], J5 = [[72,2],[72,2],[72,3],[72,1],[72,2],[71,2],[71,2],[71,1],[71,1]];
const D1 = [[74,3],[72,1],[71,2],[69,2],[67,2],[69,2],[71,2],[67,2]], D3 = [[69,1],[71,1],[72,1],[69,1],[71,3],[69,1],[67,2],[66,2],[67,4]];
const G1 = [[64,2],[71,2],[71,2],[69,2],[67,2],[66,2],[64,2],[62,2],[64,2],[66,2],[67,2],[69,2]];
const TRACKS = [
  { id: 'carol', label: 'CAROL', bar: 6, bpm: 168,
    lead: [...rep(BELLS, 8), ...rep(BELLS_HI, 4), [79,1],[79,1],[79,2],[77,1],[75,1], [74,1],[74,1],[74,2],[72,1],[70,1],
           [72,1],[72,1],[72,2],[74,1],[72,1], [67,2],[67,2],[67,2], ...rep(MERRY, 2), ...rep(BELLS, 4)],
    roots: [43,41,39,38, 43,41,39,38, 43,41,39,38, 43,46,48,43, 38,43,38,43, 43,41,39,38] },
  { id: 'jingle', label: 'JINGLE', bar: 8, bpm: 176,
    lead: [...J1, ...J5, [71,2],[69,2],[69,2],[71,2],[69,4],[74,4], ...J1, ...J5, [74,2],[74,2],[72,2],[69,2],[67,8]],
    roots: [43,43,43,43, 48,43,45,50, 43,43,43,43, 48,43,50,43] },
  { id: 'deck', label: 'DECK', bar: 8, bpm: 150,
    lead: [...D1, ...D3, ...D1, ...D3, [69,3],[71,1],[72,2],[69,2], [71,3],[72,1],[74,2],[69,2], [71,1],[73,1],[74,2],[76,1],[78,1],[79,2],
           [78,2],[76,2],[74,4], ...D1, [76,1],[76,1],[76,1],[76,1],[74,3],[72,1], [71,2],[69,2],[67,4]],
    roots: [43,43,50,43, 43,43,50,43, 50,43,45,50, 43,43,48,43] },
  { id: 'godrest', label: 'GOD REST', bar: 8, bpm: 160,
    lead: [...G1, [71,6],[64,2], ...G1, [71,6],[71,2], [72,2],[69,2],[71,2],[72,2], [74,2],[76,2],[71,2],[69,2], [67,2],[64,2],[66,2],[67,2], [69,6],[67,2],
           [69,2],[71,2],[72,2],[71,2], [71,2],[69,2],[67,2],[66,2], [64,4],[67,2],[66,2], [64,2],[69,4],[67,2],
           [69,2],[71,2],[72,2],[74,2], [76,2],[71,2],[69,2],[67,2], [66,2],[64,4],[64,2]],
    roots: [40,48,45,47, 40,48,45,47, 45,43,48,47, 43,40,45,50, 43,47,40] },
  { id: 'wish', label: 'WE WISH', bar: 6, bpm: 160,
    lead: [[67,2],[67,1],[69,1],[67,1],[66,1], [64,2],[64,2],[64,2], [69,2],[69,1],[71,1],[69,1],[67,1],
           [66,2],[62,2],[62,2], [71,2],[71,1],[72,1],[71,1],[69,1], [67,2],[64,2],[62,1],[62,1],
           [64,2],[69,2],[66,2], [67,4],[62,2]],
    roots: [43,48,45,50,47,40,48,43] },
];
function buildSteps(tr) {
  const st = Array.from({ length: tr.roots.length * tr.bar }, () => ({})); let i = 0;
  for (const [m, d] of tr.lead) { st[i].lead = [m, d]; i += d; }
  tr.roots.forEach((r, b) => { for (let k = 0; k < tr.bar / 2; k++) st[b * tr.bar + k * 2].bass = k % 2 ? r + 7 : r; });
  return st;
}
function note(type, m, t, dur, vol, bus, att = 0.005, det = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = hz(m); o.detune.value = det;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att);
  g.gain.exponentialRampToValueAtTime(vol * 0.4, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function pad(m, t, dur) { // slow-attack saw pad
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(m);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035, t + 0.15); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(padBus); o.start(t); o.stop(t + dur + 0.05);
}
function playStep(tr, e, b, sd, t) { // b = step within bar
  if (e.lead) { const [m, d] = e.lead, len = d * sd * 0.95;
    note('sawtooth', m, t, len, 0.07, leadBus, 0.015, -7); note('sawtooth', m, t, len, 0.07, leadBus, 0.015, 7); // detuned saw pair
    note('sine', m + 12, t, Math.min(len, 0.25), 0.05, leadBus); }                                                  // octave sparkle
  if (e.bass) { note('triangle', e.bass, t, sd * 1.8, 0.3, musicBus); note('sine', e.bass - 12, t, sd * 1.8, 0.25, musicBus); }
  if (b === 0) { tone('sine', 130, 40, 0.18, 0.5, t, musicBus); pad(e.bass + 24, t, sd * tr.bar); pad(e.bass + 31, t, sd * tr.bar); } // kick + root/fifth pad
  if (tr.bar === 8 ? b === 4 : b === 2 || b === 4) noise(0.12, 0.14, 'bandpass', 1800, 900, t, musicBus, 0.8);      // snare
  if (b % 2 === 1 || speed >= 1.5) noise(0.05, 0.06, 'highpass', 6000, 8000, t, musicBus);                            // sleigh-bell hats
}
let trackIdx = Math.max(0, TRACKS.findIndex(tr => tr.id === localStorage.getItem(TRACK_KEY)));
let steps = buildSteps(TRACKS[trackIdx]);
let playing = false, step = 0, nextT = 0, speed = 1;
setInterval(() => {                                    // lookahead scheduler
  if (!playing || !ctx || ctx.state !== 'running') return;
  if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.03;
  const tr = TRACKS[trackIdx], sd = 30 / (tr.bpm * Math.min(1.4, 1 + (speed - 1) * 0.3));
  while (nextT < ctx.currentTime + 0.12) { playStep(tr, steps[step], step % tr.bar, sd, nextT); nextT += sd; step = (step + 1) % steps.length; }
}, 25);
function startMusic() { playing = true; step = 0; nextT = 0; }
function stopMusic() { playing = false; }
function setIntensity(ratio) { speed = ratio; }
function nextTrack() {
  trackIdx = (trackIdx + 1) % TRACKS.length; localStorage.setItem(TRACK_KEY, TRACKS[trackIdx].id);
  steps = buildSteps(TRACKS[trackIdx]); step = 0; nextT = 0; updateButtons();
}

// ---------- mute toggles ----------
function setBus(bus, on, vol) { if (ctx) bus.gain.setTargetAtTime(on ? vol : 0, ctx.currentTime, 0.015); }
function updateButtons() {
  const m = document.getElementById('btnMusic'), s = document.getElementById('btnSfx');
  if (m) { m.textContent = musicOn ? '♪ ON' : '♪ OFF'; m.classList.toggle('off', !musicOn); }
  if (s) { s.textContent = sfxOn ? 'SFX ON' : 'SFX OFF'; s.classList.toggle('off', !sfxOn); }
  const tk = document.getElementById('btnTrack'); if (tk) tk.textContent = '♫ ' + TRACKS[trackIdx].label;
}
function toggleMusic() { musicOn = !musicOn; localStorage.setItem(MUSIC_KEY, musicOn ? '1' : '0'); setBus(musicBus, musicOn, MUSIC_VOL); updateButtons(); }
function toggleSfx() { sfxOn = !sfxOn; localStorage.setItem(SFX_KEY, sfxOn ? '1' : '0'); setBus(sfxBus, sfxOn, SFX_VOL); updateButtons(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', updateButtons); else updateButtons();

window.Sound = { unlock, sfx, startMusic, stopMusic, setIntensity, toggleMusic, toggleSfx, nextTrack,
  get musicOn() { return musicOn; }, get sfxOn() { return sfxOn; } };
})();

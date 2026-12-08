// Leaderboard + analytics API for Christmas Unicorn Attack (served at /api/** via Hosting rewrite)
const crypto = require('node:crypto');
const { onRequest } = require('firebase-functions/v2/https');
const { setGlobalOptions } = require('firebase-functions/v2');
const logger = require('firebase-functions/logger');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');

setGlobalOptions({ region: 'us-central1', maxInstances: 5, memory: '256MiB' }); // cost cap
initializeApp();
const db = getFirestore();

// ---------- config ----------
const DAY = 24 * 3600 * 1000;
const MAX_SCORE = 10000000;
const MAX_RUNTIME = 4 * 3600;            // seconds
const NAME_RE = /^[A-Za-z0-9 _-]{3,12}$/;
const TOKEN_RE = /^[a-f0-9]{32}$/;       // random per-device id, only its hash is stored
const RUDE_PARTS = ['fuck', 'shit', 'cunt', 'nigg', 'fagg', 'nazi', 'rape', 'cock', 'dick', 'puss', 'whore',
  'slut', 'bitch', 'twat', 'wank', 'porn', 'penis', 'vagin', 'jizz', 'kkk'];      // banned anywhere in the name
const RUDE_WORDS = new Set(['ass', 'fuk', 'fuc', 'fuq', 'sex', 'fag', 'cum', 'tit', 'dik', 'poo', 'wtf',
  'piss', 'hitler']);                                                            // banned as a whole word
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
const statsRef = db.doc('stats/global');

// ---------- helpers ----------
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };
const later = ms => Timestamp.fromMillis(Date.now() + ms);
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const sha256hex = s => crypto.createHash('sha256').update(s).digest('hex');
const cleanName = raw => String(raw ?? '').trim().replace(/\s+/g, ' ');

function isRude(name) {
  const s = name.toLowerCase().replace(/[013457@$]/g, c => LEET[c]);
  const letters = s.replace(/[^a-z]/g, '');
  return RUDE_PARTS.some(w => letters.includes(w)) || s.split(/[ _-]+/).some(w => RUDE_WORDS.has(w));
}

// Fixed 60 s window per (hashed IP, bucket); raw IP is never stored
async function limited(req, bucket, max) {
  const fwd = req.get('x-forwarded-for');
  const ip = (fwd ? fwd.split(',')[0] : req.ip || '').trim();
  const day = new Date().toISOString().slice(0, 10);
  const key = crypto.createHash('sha256').update(`${ip}|${bucket}|${day}`).digest('hex');
  const ref = db.collection('limits').doc(key);
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const now = Date.now();
    const d = snap.exists ? snap.data() : null;
    if (!d || now - d.windowStart >= 60000) {
      tx.set(ref, { count: 1, windowStart: now, expireAt: later(DAY) });
      return false;
    }
    tx.update(ref, { count: d.count + 1 });
    return d.count + 1 > max;
  });
}

// ---------- handlers ----------
async function startRun() {
  const ref = db.collection('runs').doc();
  await ref.set({ startedAt: Timestamp.now(), ended: false, submitted: false, expireAt: later(7 * DAY) });
  await statsRef.set({ plays: FieldValue.increment(1) }, { merge: true });
  return [201, { runId: ref.id }];
}

async function endRun(id, body) {
  const { score, gifts, runTime } = body || {};
  if (!isInt(score, 0, MAX_SCORE)) fail(400, 'invalid score');
  if (!isInt(gifts, 0, Number.MAX_SAFE_INTEGER)) fail(400, 'invalid gifts');
  if (typeof runTime !== 'number' || !(runTime > 0) || runTime > MAX_RUNTIME) fail(400, 'invalid runTime');
  const ref = db.collection('runs').doc(id);
  const valid = await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) fail(404, 'run not found');
    const run = snap.data();
    if (run.ended) fail(409, 'run already ended');
    const elapsed = (Date.now() - run.startedAt.toMillis()) / 1000;
    // ~57 pts/s distance + ~108 pts/s sprout smashes at most; presents +100 each
    const ok = runTime <= elapsed + 10
      && gifts <= 6 * runTime + 5
      && score <= 170 * runTime + 100 * gifts + 500;
    if (!ok) { tx.update(ref, { ended: true, valid: false }); return false; }
    tx.update(ref, { ended: true, valid: true, score, gifts, runTime });
    tx.set(statsRef, { games: FieldValue.increment(1), scoreSum: FieldValue.increment(score) }, { merge: true });
    return true;
  });
  if (!valid) fail(422, 'implausible run');
  return [200, { ok: true }];
}

// Cheap sync validation, done before the rate limiter so bad input costs no writes
function parseSubmit(body) {
  const { runId, token } = body || {};
  const name = cleanName(body && body.name);
  if (typeof runId !== 'string' || !runId || runId.includes('/')) fail(400, 'invalid runId');
  if (!NAME_RE.test(name) || isRude(name)) fail(400, 'invalid name');
  if (typeof token !== 'string' || !TOKEN_RE.test(token)) fail(400, 'invalid token');
  return { runId, name, key: 'n:' + name.toLowerCase(), tokenHash: sha256hex(token) };   // 'n:' avoids reserved __x__ ids
}

// One doc per case-insensitive name keeping only its best score; the first device to use a name owns it
async function submitScore(p) {
  const runRef = db.collection('runs').doc(p.runId);
  const playerRef = db.collection('players').doc(p.key);
  const { score, best, improved } = await db.runTransaction(async tx => {
    const [runSnap, playerSnap] = await Promise.all([tx.get(runRef), tx.get(playerRef)]);
    if (!runSnap.exists) fail(404, 'run not found');
    const run = runSnap.data();
    if (!run.ended || run.valid !== true) fail(409, 'run not eligible');
    if (run.submitted) fail(409, 'score already submitted');
    const player = playerSnap.exists ? playerSnap.data() : null;
    if (player && player.tokenHash !== p.tokenHash) fail(409, 'name taken');   // before any write: run stays submittable
    // score comes from the server-validated run, never the request body
    const better = !player || run.score > player.score;
    if (better) {
      tx.set(playerRef, { name: p.name, tokenHash: p.tokenHash, score: run.score, gifts: run.gifts, runId: p.runId, updatedAt: Timestamp.now() });
    } else if (player.name !== p.name) {
      tx.update(playerRef, { name: p.name });
    }
    tx.update(runRef, { submitted: true });
    return { best: better ? run.score : player.score, improved: better, score: run.score };
  });
  return [201, { ok: true, score, best, improved, ...(await board(p.name)) }];
}

// Top n players plus the named player's own best and rank (null if unknown)
async function board(name, n = 10) {
  const players = db.collection('players');
  const snap = await players.orderBy('score', 'desc').limit(n).get();
  const scores = snap.docs.map(d => { const s = d.data(); return { name: s.name, score: s.score, gifts: s.gifts }; });
  let me = null;
  if (name) {
    const doc = await players.doc('n:' + name.toLowerCase()).get();
    if (doc.exists) {
      const { name: shown, score } = doc.data();
      const above = (await players.where('score', '>', score).count().get()).data().count;
      me = { name: shown, score, rank: above + 1 };
    }
  }
  return { scores, me };
}

async function topScores(query) {
  const n = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 10));
  return [200, await board(cleanName(query.name) || null, n)];
}

async function stats() {
  const snap = await statsRef.get();
  const { plays = 0, games = 0, scoreSum = 0 } = snap.exists ? snap.data() : {};
  return [200, { plays, games, avgScore: games ? Math.round(scoreSum / games) : 0 }];
}

// ---------- router ----------
async function route(req, res) {
  const path = req.path.replace(/^\/api(?=\/|$)/, '').replace(/\/+$/, '') || '/';
  const m = req.method;
  const only = (method, fn) => (m === method ? fn() : fail(405, 'method not allowed'));
  let mm;
  if (path === '/health') return only('GET', () => [200, { ok: true }]);
  if (path === '/runs') {
    return only('POST', async () => ((await limited(req, 'runs', 30)) ? fail(429, 'too many requests') : startRun()));
  }
  if ((mm = path.match(/^\/runs\/([A-Za-z0-9]+)\/end$/))) return only('POST', () => endRun(mm[1], req.body));
  if (path === '/scores') {
    return only('POST', async () => {
      const p = parseSubmit(req.body);
      return (await limited(req, 'scores', 10)) ? fail(429, 'too many requests') : submitScore(p);
    });
  }
  if (path === '/scores/top') {
    // a personal rank must not be served stale from the Hosting CDN
    res.set('Cache-Control', req.query.name ? 'no-store' : 'public, max-age=30');
    return only('GET', () => topScores(req.query));
  }
  if (path === '/stats') {
    res.set('Cache-Control', 'public, max-age=30');
    return only('GET', stats);
  }
  fail(404, 'not found');
}

exports.api = onRequest(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const [status, body] = await route(req, res);
    res.status(status).json(body);
  } catch (err) {
    if (err instanceof HttpError) {
      res.set('Cache-Control', 'no-store');
      res.status(err.status).json({ error: err.message });
      return;
    }
    logger.error('api error', err);
    res.set('Cache-Control', 'no-store');
    res.status(500).json({ error: 'internal error' });
  }
});

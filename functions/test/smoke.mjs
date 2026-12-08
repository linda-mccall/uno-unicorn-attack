// Smoke test for Hosting + API, run inside `firebase emulators:exec` (see functions/package.json)
import assert from 'node:assert/strict';

const BASE = 'http://127.0.0.1:5050';

// ---------- helpers ----------
async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html or empty */ }
  return { status: res.status, json, text, headers: res.headers };
}
const newRun = async () => {
  const r = await call('POST', '/api/runs');
  assert.equal(r.status, 201, `start run: ${r.text}`);
  assert.ok(r.json.runId);
  return r.json.runId;
};
const finishedRun = async (score, gifts = 0, runTime = 1) => {
  const id = await newRun();
  const e = await call('POST', `/api/runs/${id}/end`, { score, gifts, runTime });
  assert.equal(e.status, 200, `end run: ${e.text}`);
  return id;
};
const tokA = 'a'.repeat(32), tokB = 'b'.repeat(32);
let n = 0;
const ok = msg => console.log(`ok ${++n} - ${msg}`);

// ---------- checks ----------
let r = await call('GET', '/');
assert.equal(r.status, 200);
assert.match(r.text, /og:title/);
ok('GET / serves index.html with og tags');

r = await call('GET', '/api/health');
assert.deepEqual(r.json, { ok: true });
ok('health');

const good = await newRun();
r = await call('POST', `/api/runs/${good}/end`, { score: 120, gifts: 1, runTime: 1 });
assert.equal(r.status, 200, r.text);
r = await call('POST', `/api/runs/${good}/end`, { score: 120, gifts: 1, runTime: 1 });
assert.equal(r.status, 409, r.text);
ok('run start/end, double end rejected');

const cheat = await newRun();
r = await call('POST', `/api/runs/${cheat}/end`, { score: 999999, gifts: 0, runTime: 1 });
assert.equal(r.status, 422, r.text);
r = await call('POST', '/api/scores', { runId: cheat, name: 'Cheater', token: tokA });
assert.equal(r.status, 409, r.text);
ok('implausible score rejected (422) and cannot submit');

r = await call('POST', '/api/runs/missingRun123/end', { score: 1, gifts: 0, runTime: 1 });
assert.equal(r.status, 404, r.text);
r = await call('POST', `/api/runs/${good}/end`, { score: -1, gifts: 0, runTime: 1 });
assert.equal(r.status, 400, r.text);
ok('end validation: missing run 404, bad body 400');

r = await call('POST', '/api/scores', { runId: good, name: 'Bob', token: tokA });
assert.equal(r.status, 201, r.text);
assert.equal(r.json.score, 120);
assert.equal(r.json.improved, true);
assert.ok(r.json.me.rank >= 1, r.text);
assert.ok(r.json.scores.some(s => s.name === 'Bob'), r.text);
r = await call('POST', '/api/scores', { runId: good, name: 'Bob', token: tokA });
assert.equal(r.status, 409, r.text);
ok('score submit returns board + rank, double submit rejected');

const other = await finishedRun(50);
for (const body of [
  { name: 'ab', token: tokA }, { name: 'x'.repeat(13), token: tokA }, { name: '<b>hi', token: tokA },
  { name: 'Fuck You', token: tokA }, { name: 'ass', token: tokA }, { name: 'Valid' }, { name: 'Valid', token: 'zz' },
]) {
  r = await call('POST', '/api/scores', { runId: other, ...body });
  assert.equal(r.status, 400, `${JSON.stringify(body)}: ${r.text}`);
}
ok('name/token validation: 3-12 chars, no markup, no profanity, token required');

r = await call('POST', '/api/scores', { runId: other, name: 'BOB', token: tokB });
assert.equal(r.status, 409, r.text);
assert.equal(r.json.error, 'name taken');
r = await call('POST', '/api/scores', { runId: other, name: 'Alice 2', token: tokB });
assert.equal(r.status, 201, r.text);
ok('name owned by another device -> 409 name taken, run still submittable');

r = await call('POST', '/api/scores', { runId: await finishedRun(60), name: 'bob', token: tokA });
assert.equal(r.status, 201, r.text);
assert.equal(r.json.improved, false);
assert.equal(r.json.best, 120);
r = await call('POST', '/api/scores', { runId: await finishedRun(300, 2, 3), name: 'Bob', token: tokA });
assert.equal(r.status, 201, r.text);
assert.equal(r.json.improved, true);
r = await call('GET', '/api/scores/top?limit=50');
assert.equal(r.status, 200, r.text);
const bobs = r.json.scores.filter(s => s.name.toLowerCase() === 'bob');
assert.equal(bobs.length, 1, r.text);
assert.equal(bobs[0].score, 300);
ok('one entry per case-insensitive name, keeps best score');

r = await call('GET', '/api/scores/top?limit=1&name=alice%202');
assert.equal(r.status, 200, r.text);
assert.equal(r.json.scores.length, 1);
assert.deepEqual(r.json.me, { name: 'Alice 2', score: 50, rank: 2 });
assert.match(r.headers.get('cache-control') || '', /no-store/);
r = await call('GET', '/api/scores/top?name=nobody');
assert.equal(r.json.me, null);
ok('top scores with own rank (me), no-store when named');

r = await call('GET', '/api/stats');
assert.equal(r.status, 200, r.text);
assert.ok(r.json.plays >= 3, r.text);
assert.ok(r.json.games >= 2, r.text);
assert.equal(typeof r.json.avgScore, 'number');
ok('stats');

r = await call('GET', '/api/nope');
assert.equal(r.status, 404, r.text);
r = await call('GET', '/api/runs');
assert.equal(r.status, 405, r.text);
ok('unknown route 404, wrong method 405');

console.log(`all ${n} checks passed`);

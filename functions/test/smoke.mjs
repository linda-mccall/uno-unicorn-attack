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
  return { status: res.status, json, text };
}
const newRun = async () => {
  const r = await call('POST', '/api/runs');
  assert.equal(r.status, 201, `start run: ${r.text}`);
  assert.ok(r.json.runId);
  return r.json.runId;
};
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
r = await call('POST', '/api/scores', { runId: cheat, name: 'XYZ' });
assert.equal(r.status, 409, r.text);
ok('implausible score rejected (422) and cannot submit');

r = await call('POST', '/api/runs/missingRun123/end', { score: 1, gifts: 0, runTime: 1 });
assert.equal(r.status, 404, r.text);
r = await call('POST', `/api/runs/${good}/end`, { score: -1, gifts: 0, runTime: 1 });
assert.equal(r.status, 400, r.text);
ok('end validation: missing run 404, bad body 400');

r = await call('POST', '/api/scores', { runId: good, name: 'abc' });
assert.equal(r.status, 201, r.text);
assert.equal(r.json.score, 120);
r = await call('POST', '/api/scores', { runId: good, name: 'abc' });
assert.equal(r.status, 409, r.text);
const other = await newRun();
r = await call('POST', `/api/runs/${other}/end`, { score: 50, gifts: 0, runTime: 1 });
assert.equal(r.status, 200, r.text);
r = await call('POST', '/api/scores', { runId: other, name: 'ass' });
assert.equal(r.status, 400, r.text);
r = await call('POST', '/api/scores', { runId: other, name: 'AB1' });
assert.equal(r.status, 400, r.text);
ok('score submit + 3-letter name validation');

r = await call('GET', '/api/scores/top?limit=5');
assert.equal(r.status, 200, r.text);
assert.ok(r.json.scores.some(s => s.name === 'ABC' && s.score === 120), r.text);
ok('top scores');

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

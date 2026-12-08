// Network calls to the game API (run tracking, score submit, leaderboard); calls are chained so submit never races endRun, silent offline or as file://
(() => {
const ON = location.protocol.startsWith('http');
let runId = null, started = null, ended = null;
// resolves { status, ...json }; status 0 = offline
const call = (method, path, body) => fetch('/api' + path, {
  method, headers: body ? { 'Content-Type': 'application/json' } : {},
  body: body ? JSON.stringify(body) : undefined, keepalive: method === 'POST',
}).then(async r => ({ status: r.status, ...(await r.json().catch(() => ({}))) }))
  .catch(() => ({ status: 0, error: 'offline' }));

// random per-device id that owns the names this browser submits (only its hash is stored server-side)
function token() {
  let t = localStorage.getItem('xmasUnicornToken');
  if (!/^[a-f0-9]{32}$/.test(t || '')) {
    t = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('xmasUnicornToken', t);
  }
  return t;
}

window.Net = {
  on: ON,
  startRun() {
    runId = null; ended = null;
    started = ON ? call('POST', '/runs').then(d => { if (d.runId) runId = d.runId; }) : null;
  },
  endRun(score, gifts, runTime) {
    if (!started) return;
    ended = started.then(() => (runId
      ? call('POST', `/runs/${runId}/end`, { score, gifts, runTime: Math.round(runTime * 10) / 10 })
      : { status: 0, error: 'no run' }));
  },
  // resolves { status, error?, score, best, improved, scores, me }
  async submit(name) {
    if (!ended) return { status: 0, error: 'offline' };
    const e = await ended;
    if (e.status !== 200) return { status: e.status || 0, error: e.status === 422 ? 'implausible run' : 'offline' };
    return call('POST', '/scores', { runId, name, token: token() });
  },
  // resolves { status, scores, me }
  top(name) {
    return ON ? call('GET', '/scores/top?limit=10' + (name ? '&name=' + encodeURIComponent(name) : '')) : Promise.resolve({ status: 0 });
  },
  get runId() { return runId; },
};
})();

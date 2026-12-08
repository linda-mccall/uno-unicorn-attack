// Network calls to the game API (run tracking for analytics + leaderboard); silent no-op offline or as file://
(() => {
const ON = location.protocol.startsWith('http');
let runId = null;
const post = (path, body) => fetch('/api' + path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body || {}), keepalive: true,
}).then(r => (r.ok ? r.json() : null)).catch(() => null);

window.Net = {
  startRun() { runId = null; if (ON) post('/runs').then(d => { if (d) runId = d.runId; }); },
  endRun(score, gifts, runTime) { if (ON && runId) post(`/runs/${runId}/end`, { score, gifts, runTime: Math.round(runTime * 10) / 10 }); },
  get runId() { return runId; },   // item 3 uses this to POST /api/scores
};
})();

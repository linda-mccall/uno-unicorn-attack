// Leaderboard UI: top 10 boards on the title and game over screens, name entry, auto-save of personal highs
(() => {
const $ = id => document.getElementById(id);
const NAME_KEY = 'xmasUnicornName';
const NAME_RE = /^[A-Za-z0-9 _-]{3,12}$/;   // same rule as the server
const saved = () => localStorage.getItem(NAME_KEY) || '';
let myBest = null;   // server best for the saved name, null until known

// ---------- rendering (textContent only: names are user input) ----------
function row(rank, name, score, me) {
  const li = document.createElement('li');
  if (me) li.className = 'me';
  const a = document.createElement('span'), b = document.createElement('span');
  a.textContent = rank + '. ' + name;
  b.textContent = score;
  li.append(a, b);
  return li;
}
const note = text => Object.assign(document.createElement('li'), { textContent: text });
function render(el, data) {
  const h = document.createElement('h2');
  h.textContent = 'TOP 10';
  const ol = document.createElement('ol');
  const mine = saved().toLowerCase();
  if (!data || (data.status !== 200 && data.status !== 201)) ol.append(note('BOARD OFFLINE'));
  else if (data.loading) ol.append(note('LOADING…'));
  else if (!data.scores || !data.scores.length) ol.append(note('NO SCORES YET'));
  else {
    data.scores.forEach((s, i) => ol.append(row(i + 1, s.name, s.score, !!mine && s.name.toLowerCase() === mine)));
    const me = data.me;
    if (me && me.rank > data.scores.length) {
      ol.append(Object.assign(note('…'), { className: 'gap' }));
      ol.append(row('#' + me.rank, me.name, me.score, true));
    }
  }
  el.replaceChildren(h, ol);
}
function load(el) {
  render(el, { status: 200, loading: true });
  const name = saved();
  return Net.top(name).then(res => {
    if (res.me && name && res.me.name.toLowerCase() === name.toLowerCase()) myBest = res.me.score;
    render(el, res);
  });
}

// ---------- name entry ----------
const msg = t => { $('lbMsg').textContent = t; };
const showForm = on => $('nameForm').classList.toggle('hidden', !on);
function send(name) {
  if (!NAME_RE.test(name)) { msg('3-12 LETTERS/NUMBERS'); return; }
  msg('SAVING…');
  Net.submit(name).then(res => {
    if (res.status === 201) {
      localStorage.setItem(NAME_KEY, (res.me && res.me.name) || name);
      myBest = res.best;
      showForm(false);
      $('lbChange').classList.remove('hidden');
      msg(res.improved ? 'SAVED! RANK #' + (res.me ? res.me.rank : '?') : 'YOUR BEST: ' + res.best);
      render($('boardOver'), res);
      $('nameInput').blur();
      return;
    }
    const e = res.error || '';
    if (res.status === 409 && e === 'name taken') msg('NAME TAKEN - TRY ANOTHER'), showForm(true);
    else if (res.status === 409 && e === 'score already submitted') msg('ALREADY SAVED');
    else if (res.status === 409 || res.status === 422) msg('SCORE NOT ACCEPTED'), showForm(false);
    else if (res.status === 400) msg('NAME NOT ALLOWED'), showForm(true);
    else if (res.status === 429) msg('TOO MANY TRIES - WAIT A MINUTE');
    else msg('OFFLINE'), showForm(false);
    if (saved()) $('lbChange').classList.remove('hidden');
    load($('boardOver'));
  });
}

// ---------- init ----------
if (!Net.on) {
  document.querySelectorAll('.board, #lbPanel').forEach(el => el.classList.add('hidden'));
} else {
  load($('boardTitle'));
  $('lbPanel').addEventListener('pointerdown', e => e.stopPropagation());   // don't trigger the stage's jump
  $('nameForm').addEventListener('submit', e => {
    e.preventDefault();
    send($('nameInput').value.trim().replace(/\s+/g, ' '));
  });
  $('lbChange').addEventListener('click', () => {
    $('lbChange').classList.add('hidden');
    $('nameInput').value = saved();
    msg('');
    showForm(true);
    $('nameInput').focus();
  });
}

window.Board = {
  // called by game.js; a saved name auto-saves only personal highs (the server keeps the best anyway)
  gameOver(score) {
    if (!Net.on) return;
    msg('');
    $('lbChange').classList.add('hidden');
    $('nameInput').value = '';
    const name = saved();
    if (name && (myBest === null || score > myBest)) {
      showForm(false);
      render($('boardOver'), { status: 200, loading: true });
      send(name);
    } else if (name) {
      showForm(false);
      msg('YOUR BEST: ' + myBest);
      $('lbChange').classList.remove('hidden');
      load($('boardOver'));
    } else {
      showForm(true);   // no autofocus: Space must still restart, no mobile keyboard pop-up
      load($('boardOver'));
    }
  },
};
})();

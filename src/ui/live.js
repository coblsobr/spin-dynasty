// Live game: the whole game is simulated up front, then played back as highlights in about a minute.
import { go, actions, modal, teamBadge, stamp, $, $$, icon, decHtml } from './core.js';
import { store } from '../store.js';
import { posLabel, rosterOf } from '../db.js';
import { userGameThisWeek, playWeek, syncDifficulty, ROUND_NAMES } from '../sim/league.js';
import { scanGames, watchedLive } from '../achievements.js';
import { announce } from './achievements.js';
import { simulateGame, statLine } from '../sim/engine.js';
import { esc, accent, onColor } from '../util.js';
import { sfx, buzz, confetti, keepAwake } from '../fx.js';

let el = null;
let raf = 0;
let st = null;

const L = () => store.run.league;

function key(lg) {
  return lg.phase === 'regular' ? `w${lg.week}` : `p${lg.playoffs.round}`;
}

export function render(root) {
  el = root;
  const run = store.run;
  const lg = run && run.league;
  if (lg && syncDifficulty(lg)) store.saveRun();
  const g = lg && userGameThisWeek(lg);
  if (!g) return go('season');
  keepAwake(true);
  // Reuse a pending result so leaving mid-game can't re-roll it.
  let res = run.pending && run.pending.key === key(lg) ? run.pending.res : null;
  if (!res) {
    res = simulateGame(g.home, g.away, { playoff: g.playoff, neutral: g.neutral });
    run.pending = { key: key(lg), res };
    store.saveRun();
  }
  const H = g.home, A = g.away;
  const userSide = H.id === 0 ? 0 : 1;
  const label = g.playoff ? ROUND_NAMES[g.round] : `Week ${lg.week + 1}`;
  const nm = (t) => (t.user ? esc(t.short || t.name) : esc(t.short));
  const sub = (t) => (t.user ? 'You' : decHtml(t.dec));
  el.classList.add('live');
  el.innerHTML = `
    <div class="scoreboard">
      <div class="sb-top"><button class="iconbtn sm" data-act="leave">${icon('back')}</button><span class="sb-round">${label}</span><span class="pill" id="speedpill">LIVE</span></div>
      <div class="sb">
        <div class="sb-team" id="tm0">${teamBadge(H)}<div class="nm">${nm(H)}</div><small>${sub(H)}<i class="pd"></i></small></div>
        <span class="sb-score" id="s0">0</span>
        <div class="sb-mid"><div class="sb-clock" id="clk">15:00</div><div class="sb-q" id="qtr">1ST</div></div>
        <span class="sb-score" id="s1">0</span>
        <div class="sb-team" id="tm1">${teamBadge(A)}<div class="nm">${nm(A)}</div><small>${sub(A)}<i class="pd"></i></small></div>
      </div>
      <div class="sb-dd" id="dd">&nbsp;</div>
      <div class="field" id="field">
        <div class="ez" style="background:${H.c1};color:${onColor(H.c1)}">${esc(H.abbr)}</div><div></div>
        <div class="ez r" style="background:${A.c1};color:${onColor(A.c1)}">${esc(A.abbr)}</div>
        ${[10, 20, 30, 40, 50, 60, 70, 80, 90].map((y) => `<span class="yard" style="left:${fx(y)}%"></span>`).join('')}
        <span class="los" id="los"></span><span class="fd" id="fdm"></span><span class="ball" id="ball"></span>
      </div>
      <div class="progress" id="prog"></div>
    </div>
    <div class="feed" id="feed"></div>
    <div class="live-ctl" id="ctl">
      <div class="speed" id="speed"><button data-act="spd" data-v="1" class="on">1×</button><button data-act="spd" data-v="2">2×</button><button data-act="spd" data-v="4">4×</button></div>
      <button class="btn ghost grow" data-act="skip">Skip to final ${icon('skip')}</button>
    </div>`;

  st = {
    res, g, H, A, userSide, lg,
    i: 0, gameT: 0, mul: 1, last: performance.now(), done: false, applied: false,
    total: Math.max(res.length, 3600),
    perSec: 3600 / (store.settings.speed || 60), // game seconds per real second
    prevEv: res.events[0], score: [0, 0],
  };
  actions(el, {
    spd: (b) => {
      st.mul = +b.dataset.v;
      $$('#speed button', el).forEach((x) => x.classList.toggle('on', x === b));
      sfx.tap();
    },
    skip: () => finish(true),
    leave: () => finish(true),
  });
  sfx.whistle();
  raf = requestAnimationFrame(loop);
}

export function onBack() {
  if (st && !st.done) finish(true);
  return true;
}

export function destroy() {
  cancelAnimationFrame(raf);
  keepAwake(false);
  document.querySelectorAll('.flash').forEach((x) => x.remove());
  el = null;
}

function fx(abs) { return 8.33 + (abs / 100) * 83.34; }

function loop(t) {
  if (!el || !st) return;
  const dt = Math.min(0.1, (t - st.last) / 1000);
  st.last = t;
  st.gameT += dt * st.perSec * st.mul;
  const ev = st.res.events;
  let n = 0;
  while (st.i < ev.length && ev[st.i].t <= st.gameT) {
    apply(ev[st.i], n < 3);
    st.i++;
    n++;
  }
  clockTick();
  $('#prog', el).style.width = `${Math.min(100, (st.gameT / st.total) * 100)}%`;
  if (st.i >= ev.length) return finish(false);
  raf = requestAnimationFrame(loop);
}

function qLabel(q) { return q <= 4 ? ['1ST', '2ND', '3RD', '4TH'][q - 1] : q === 5 ? 'OT' : `${q - 4}OT`; }
function mmss(c) { c = Math.max(0, Math.round(c)); return `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; }

function clockTick() {
  const ev = st.res.events;
  const prev = st.prevEv;
  const next = ev[st.i];
  let c = prev.c - (st.gameT - prev.t);
  const floor = next && next.q === prev.q ? next.c : 0;
  if (c < floor) c = floor;
  $('#clk', el).textContent = mmss(c);
  $('#qtr', el).textContent = qLabel(prev.q);
}

function spot(b) {
  if (b === 50) return '50';
  return b < 50 ? `${st.H.abbr} ${b}` : `${st.A.abbr} ${100 - b}`;
}
const dn = (d) => ['1st', '2nd', '3rd', '4th'][Math.min(4, Math.max(1, d)) - 1];

function apply(e, animate) {
  st.prevEv = e;
  // field
  const ball = $('#ball', el);
  ball.style.left = fx(e.b) + '%';
  $('#los', el).style.left = fx(e.b) + '%';
  const fdAbs = e.p === 0 ? Math.min(100, e.b + e.tg) : Math.max(0, e.b - e.tg);
  $('#fdm', el).style.left = fx(fdAbs) + '%';
  $('#tm0', el).classList.toggle('has', e.p === 0);
  $('#tm1', el).classList.toggle('has', e.p === 1);
  $('#dd', el).textContent = e.k === 'period' || e.k === 'final' ? ' ' : `${(e.p === 0 ? st.H : st.A).abbr} ball · ${dn(e.d)} & ${e.tg >= 100 - (e.p === 0 ? e.b : 100 - e.b) ? 'Goal' : e.tg} · ${spot(e.b)}`;
  // score
  for (const i of [0, 1]) {
    if (e.s[i] !== st.score[i]) {
      const sEl = $('#s' + i, el);
      sEl.textContent = e.s[i];
      sEl.classList.remove('bump');
      void sEl.offsetWidth;
      sEl.classList.add('bump');
    }
  }
  st.score = [...e.s];
  if (!e.k) return;
  // highlight card
  const team = e.side === 0 ? st.H : e.side === 1 ? st.A : null;
  const col = team ? accent(team.c1, team.c2) : '#888';
  const mine = e.side === st.userSide;
  const card = document.createElement('div');
  card.className = `ev ${e.k} ${mine && ['td', 'fg', 'to', 'sack', 'big', 'safety'].includes(e.k) ? 'mine' : ''}`;
  card.style.setProperty('--ec', col);
  if (e.k === 'period' || e.k === 'final') card.innerHTML = `<span class="x">${esc(e.x)}</span>`;
  else card.innerHTML = `<span class="t">${qLabel(e.q)}<br>${mmss(e.c)}</span><span class="x">${esc(e.x)}</span><span class="sc">${e.s[0]}-${e.s[1]}</span>`;
  if (!animate) card.style.animation = 'none';
  const feed = $('#feed', el);
  feed.prepend(card);
  while (feed.children.length > 60) feed.lastChild.remove();
  if (!animate) return;
  if (e.k === 'td') {
    flash('Touchdown', team);
    mine || st.userSide === undefined ? sfx.td() : sfx.bad();
    buzz(mine ? 40 : 10);
  } else if (e.k === 'fg') { mine ? sfx.score() : sfx.tick(0.6); }
  else if (e.k === 'safety') { flash('Safety', team); sfx.score(); }
  else if (e.k === 'to') { if (mine) { flash('Turnover', team); sfx.score(); buzz(25); } else sfx.bad(); }
  else if (e.k === 'period' && /HALFTIME|OVERTIME/.test(e.x)) sfx.whistle();
}

function flash(text, team) {
  const c = team ? team.c1 : '#333';
  document.querySelectorAll('.flash').forEach((x) => x.remove());
  const f = document.createElement('div');
  f.className = 'flash';
  f.innerHTML = `<span style="background:${c};color:#fbf6ea">${esc(text)}</span>`;
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1300);
}

function finish(skipped) {
  if (!st || st.done) return;
  st.done = true;
  cancelAnimationFrame(raf);
  const ev = st.res.events;
  if (skipped) {
    // fast-forward: render the remaining highlights without animation
    while (st.i < ev.length) { apply(ev[st.i], false); st.i++; }
    st.gameT = st.total;
  }
  $('#clk', el).textContent = '0:00';
  $('#qtr', el).textContent = st.res.ot ? 'FINAL/OT' : 'FINAL';
  $('#prog', el).style.width = '100%';
  $('#ctl', el).innerHTML = `<button class="btn primary grow" data-act="cont" id="contbtn">Continue</button>`;
  // apply the result to the league
  const lg = L();
  const entry = playWeek(lg, st.res);
  const got = scanGames(lg);
  if (!skipped) got.push(...watchedLive());
  delete store.run.pending;
  store.saveRun();
  if (got.length) setTimeout(() => announce(got), skipped ? 1500 : 2100);
  st.entry = entry;
  const r = entry ? entry.res : 'T';
  setTimeout(() => {
    if (!el) return;
    if (r === 'W') { sfx.win(); buzz(40); } else if (r === 'L') { sfx.lose(); buzz(20); }
    stamp(r === 'W' ? 'WIN' : r === 'L' ? 'LOSS' : 'TIE', r);
    const titleWin = entry && entry.round === 3 && r === 'W';
    if (titleWin) setTimeout(() => confetti(), 600);
    setTimeout(() => el && showFinal(entry), 1250);
  }, skipped ? 150 : 700);
  $('#contbtn', el).addEventListener('click', () => leave());
}

function leave() {
  const lg = L();
  if (lg.phase === 'done' && st.entry && st.entry.round === 3) return go('recap');
  go('season', { after: st.entry });
}

function showFinal(entry) {
  if (!entry) return leave();
  const me = L().teams[0];
  const opp = L().teams[entry.opp];
  const lines = rosterOf(me.lineup).filter((p) => p.g !== 'OL').map((p) => `<div class="boxrow"><span class="bp">${posLabel(p.g)}</span><span class="bn">${esc(p.name)}</span><span class="bl">${entry.box[p.id] ? statLine(p, entry.box[p.id]) : '—'}</span></div>`).join('');
  const pog = entry.pog;
  const m = modal(`
    <div class="result-head">
      <div class="wl ${entry.res}">${entry.res === 'W' ? (entry.round === 3 ? 'Champions!' : 'Victory') : entry.res === 'L' ? 'Defeat' : 'Tie'}</div>
      <div class="final-score">${teamBadge(me)}<span>${entry.us}</span><span class="vs">–</span><span>${entry.them}</span>${teamBadge(opp)}</div>
      <div class="dim small mt">${entry.round !== undefined ? ROUND_NAMES[entry.round] : `Week ${entry.wk}`} · ${entry.home ? 'vs' : '@'} ${opp.dec}s ${esc(opp.name)}${entry.ot ? ' · OT' : ''}</div>
    </div>
    ${pog ? `<div class="pog"><span class="pog-ic">${icon('star')}</span><div class="grow"><div class="lab">PLAYER OF THE GAME</div><div class="who">${esc(pog.name)} <span class="dim small">${posLabel(pog.g)} · ${pog.team === 0 ? esc(me.abbr) : esc(opp.abbr)}</span></div><div class="line">${statLine(pog, pog.s)}</div></div></div>` : ''}
    <div class="section-title">Team stats</div>
    <div class="tstats"><span class="l">${entry.ts.yds}</span><span class="m">Total yds</span><span class="r">${entry.tsOpp.yds}</span>
      <span class="l">${entry.ts.pYds}</span><span class="m">Passing</span><span class="r">${entry.tsOpp.pYds}</span>
      <span class="l">${entry.ts.rYds}</span><span class="m">Rushing</span><span class="r">${entry.tsOpp.rYds}</span>
      <span class="l">${entry.ts.to}</span><span class="m">Turnovers</span><span class="r">${entry.tsOpp.to}</span></div>
    <div class="section-title">Your players</div>${lines}
    <button class="btn primary block mt" data-ok>Continue</button>`, { dismissable: true });
  m.el.querySelector('[data-ok]').onclick = () => { m.close(true); leave(); };
}

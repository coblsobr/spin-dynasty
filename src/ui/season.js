// Season hub: next game, schedule, standings, stats, leaders, bracket.
import { go, actions, modal, sheet, toast, teamBadge, ovrBadge, rankChip, countTo, stamp, $, $$, icon, decHtml } from './core.js';
import { store } from '../store.js';
import { GROUPS, GROUP_NAME, teamInfo, posLabel, rosterOf } from '../db.js';
import { playWeek, syncDifficulty, standings, record, userGameThisWeek, userHasBye, userAlive, userSeed, userFinish, leaders, ROUND_NAMES, seedOrder, confName, divName, DIV_NAMES } from '../sim/league.js';
import { statLine } from '../sim/engine.js';
import { esc, sleep, accent, ord } from '../util.js';
import { sfx, buzz, confetti } from '../fx.js';
import { scanGames, scanDraft } from '../achievements.js';
import { announce } from './achievements.js';

let el = null;
let tab = 'schedule';
let simming = false;

const L = () => store.run.league;
const T = (id) => L().teams[id];

function recStr(r) { return `${r.w}-${r.l}${r.t ? '-' + r.t : ''}`; }
const isDivGame = (opp) => !!(L().fmt && opp.div && opp.conf === T(0).conf && opp.div === T(0).div);

function teamLine(t) {
  if (t.user) return esc(t.name);
  return `${t.dec}s ${esc(t.name)}`;
}

export function render(root, params = {}) {
  el = root;
  simming = false;
  const run = store.run;
  if (!run || !run.league) return go('home');
  if (run.phase === 'recap') return go('recap');
  if (syncDifficulty(L())) store.saveRun();
  if (L().phase === 'playoffs' && tab === 'schedule' && params.intro !== true) tab = 'bracket';
  actions(el, {
    home: () => !simming && go('home'),
    roster: () => rosterSheet(),
    tab: (b) => { tab = b.dataset.t; drawTab(); sfx.tap(); },
    watch: () => !simming && go('live'),
    sim: () => simOne(),
    simall: () => simToPlayoffs(),
    advance: () => advanceRound(),
    finish: () => finishSeason(),
    recap: () => go('recap'),
    game: (b) => gameSheet(+b.dataset.i),
  });
  draw();
  // Credit anything not yet counted (e.g. a season started before achievements existed).
  const got = [...scanDraft(run), ...scanGames(L())];
  if (got.length) { store.saveRun(); announce(got); }
  if (params.after) afterGame(params.after);
}

export function onBack() {
  if (simming) return true;
  go('home');
  return true;
}
export function destroy() { el = null; simming = true; lockScroll(false); }

/** While simming to the playoffs the page can't be scrolled by hand. */
function lockScroll(on) { document.documentElement.classList.toggle('noscroll', on); }

function draw() {
  const lg = L();
  const me = T(0);
  const r = record(lg, 0);
  const seed = userSeed(lg);
  const confRank = standings(lg, me.conf).findIndex((x) => x.id === 0) + 1;
  const divRank = lg.fmt ? standings(lg, me.conf, me.div).findIndex((x) => x.id === 0) + 1 : 0;
  const phaseTxt = lg.phase === 'regular' ? `Week ${Math.min(17, lg.week + 1)} of 17` : lg.phase === 'playoffs' ? `Playoffs · ${ROUND_NAMES[lg.playoffs.round]}` : 'Season complete';
  el.innerHTML = `
    <div class="topbar">
      <button class="iconbtn" data-act="home">${icon('back')}</button>
      <div class="grow"><div class="title">${esc(me.name)}</div></div>
      <button class="iconbtn" data-act="roster" aria-label="Roster">${icon('roster')}</button>
    </div>
    <div class="content">
      <div class="hero">
        ${teamBadge(me, 'lg')}
        <div class="grow">
          <div class="rec" id="rec">${recStr(r)}</div>
          <div class="meta">${phaseTxt} · ${seed ? `#${seed} seed` : lg.fmt ? `${ord(divRank)} in ${esc(divName(me))}` : `${ord(confRank)} in conf.`} · OVR ${me.r.ovr}</div>
        </div>
      </div>
      <div id="next"></div>
      ${tickerHtml()}
      <div class="tabs" id="tabs">
        ${lg.playoffs ? `<button class="tab" data-act="tab" data-t="bracket">Bracket</button>` : ''}
        <button class="tab" data-act="tab" data-t="schedule">Games</button>
        <button class="tab" data-act="tab" data-t="standings">Standings</button>
        <button class="tab" data-act="tab" data-t="stats">Stats</button>
        <button class="tab" data-act="tab" data-t="leaders">Leaders</button>
      </div>
      <div id="tabbody"></div>
    </div>`;
  drawNext();
  drawTab();
}

function tickerHtml() {
  const lg = L();
  let games = [];
  if (lg.phase === 'playoffs' || lg.phase === 'done') {
    const po = lg.playoffs;
    const last = Math.max(...po.games.map((g) => g.round), -1);
    games = po.games.filter((g) => g.round === last);
  } else if (lg.results.length) games = lg.results[lg.results.length - 1];
  if (!games.length) return '';
  const items = games.map((g) => {
    const h = T(g.h), a = T(g.a);
    const hw = g.hs >= g.as;
    const nm = (t) => (t.user ? t.abbr : `'${String(t.dec).slice(2)} ${t.abbr}`);
    return `<span>${hw ? '' : '<b>'}${esc(nm(a))} ${g.as}${hw ? '' : '</b>'} @ ${hw ? '<b>' : ''}${esc(nm(h))} ${g.hs}${hw ? '</b>' : ''}${g.ot ? ' OT' : ''}</span>`;
  });
  return `<div class="ticker"><div class="ticker-inner" style="--dur:${Math.max(12, items.length * 2.6)}s">${items.join('')}</div></div>`;
}

function drawNext() {
  const lg = L();
  const box = $('#next', el);
  const me = T(0);
  if (lg.phase === 'done') {
    const f = userFinish(lg);
    box.innerHTML = `<div class="nextgame" style="--oc:${me.c1}"><div class="wk">Season complete</div><div class="opp">${esc(f.text)}</div>
      <div class="mt"><button class="btn primary block shine" data-act="recap">Season recap</button></div></div>`;
    return;
  }
  if (lg.phase === 'playoffs' && !userAlive(lg)) {
    const f = userFinish(lg);
    box.innerHTML = `<div class="nextgame" style="--oc:#333"><div class="wk">${f.code === 'missed' ? 'Regular season over' : 'Eliminated'}</div><div class="opp">${esc(f.text)}</div>
      <p class="dim small">${f.code === 'missed' ? 'The playoff picture is set without you.' : 'Your run is over.'} Sim the rest of the playoffs to crown a champion.</p>
      <button class="btn ghost block" data-act="finish">Finish season ${icon('ff')}</button></div>`;
    return;
  }
  if (userHasBye(lg)) {
    box.innerHTML = `<div class="nextgame" style="--oc:${me.c1}"><div class="wk">Wild Card weekend</div><div class="opp">First-round bye</div>
      <p class="dim small">You earned the #1 seed. Rest up while the Wild Card round plays out.</p>
      <button class="btn primary block" data-act="advance">Advance to Divisional ${icon('ff')}</button></div>`;
    return;
  }
  const g = userGameThisWeek(lg);
  if (!g) { box.innerHTML = ''; return; }
  const home = g.home.id === 0;
  const opp = home ? g.away : g.home;
  const oppRec = record(lg, opp.id);
  const label = g.playoff ? ROUND_NAMES[g.round] : `Week ${lg.week + 1}`;
  const bar = (a, b) => {
    const tot = a + b;
    return `<div class="bar2"><i style="left:0;width:${(a / tot) * 100}%;background:${accent(me.c1, me.c2)}"></i><i style="right:0;width:${(b / tot) * 100 - 1}%;background:${accent(opp.c1, opp.c2)}"></i></div>`;
  };
  box.innerHTML = `
    <div class="nextgame" style="--oc:${opp.c1}">
      <div class="wk">${label}${g.playoff ? '' : ` · ${home ? 'Home' : 'Away'}`}${isDivGame(opp) && !g.playoff ? ' · Division' : ''}${g.neutral ? ' · Neutral site' : ''}</div>
      <div class="matchup">
        ${teamBadge(opp, 'lg')}
        <div class="grow"><div class="opp">${home ? 'vs' : '@'} ${decHtml(opp.dec)} ${esc(opp.name)}</div><div class="dim small" style="font-weight:700">${recStr(oppRec)} · OVR ${opp.r.ovr}</div></div>
      </div>
      <div class="cmp">
        <div class="cmp-row"><span class="lbl">OFFENSE</span><span>${me.r.off}</span>${bar(me.r.off, opp.r.off)}<span style="text-align:right">${opp.r.off}</span></div>
        <div class="cmp-row"><span class="lbl">DEFENSE</span><span>${me.r.def}</span>${bar(me.r.def, opp.r.def)}<span style="text-align:right">${opp.r.def}</span></div>
      </div>
      <div class="btnrow mt">
        <button class="btn primary shine" data-act="watch">${icon('play')} Watch live</button>
        <button class="btn ghost" data-act="sim">Sim game</button>
      </div>
      ${lg.phase === 'regular' ? `<button class="btn ghost block sm mt" data-act="simall" id="simall">Sim to playoffs ${icon('ff')}</button>` : ''}
    </div>`;
}

function drawTab() {
  const lg = L();
  $$('.tab', el).forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  const body = $('#tabbody', el);
  if (tab === 'bracket' && lg.playoffs) body.innerHTML = bracketHtml();
  else if (tab === 'standings') body.innerHTML = standingsHtml();
  else if (tab === 'stats') body.innerHTML = statsHtml();
  else if (tab === 'leaders') body.innerHTML = leadersHtml();
  else body.innerHTML = scheduleHtml();
}

function scheduleHtml() {
  const lg = L();
  const rows = [];
  lg.weeks.forEach((wk, i) => {
    const g = wk.find((x) => x[0] === 0 || x[1] === 0);
    const home = g[0] === 0;
    const opp = T(home ? g[1] : g[0]);
    const logI = lg.log.findIndex((e) => e.wk === i + 1);
    const e = lg.log[logI];
    rows.push(`<div class="srow ${i === lg.week && lg.phase === 'regular' ? 'next' : ''}" ${e ? `data-act="game" data-i="${logI}"` : ''}>
      <span class="wkn">${i + 1}</span>${teamBadge(opp, 'sm')}
      <div class="oname">${home ? 'vs' : '@'} ${esc(opp.name)}<small>${opp.dec}s · OVR ${opp.r.ovr}${isDivGame(opp) ? ' · Division' : ''}</small></div>
      <span class="res ${e ? e.res : ''}" id="res${i}">${e ? `${e.res} ${e.us}-${e.them}${e.ot ? ' OT' : ''}` : '<span class="dim" style="font-size:14px">—</span>'}</span></div>`);
  });
  lg.log.forEach((e, i) => {
    if (e.round === undefined) return;
    const opp = T(e.opp);
    rows.push(`<div class="srow" data-act="game" data-i="${i}"><span class="wkn" style="color:var(--gold)">${['WC', 'DIV', 'CONF', 'FINAL'][e.round]}</span>${teamBadge(opp, 'sm')}
      <div class="oname">${e.home ? 'vs' : '@'} ${esc(opp.name)}<small>${opp.dec}s · ${ROUND_NAMES[e.round]}</small></div>
      <span class="res ${e.res}">${e.res} ${e.us}-${e.them}${e.ot ? ' OT' : ''}</span></div>`);
  });
  return `<div class="sched">${rows.join('')}</div>`;
}

function standingsHtml() {
  const lg = L();
  const me = T(0);
  const confs = [me.conf, me.conf === 'AFC' ? 'NFC' : 'AFC'];
  const nm = (t) => (t.user ? esc(t.name) : `${t.dec}s ${esc(t.short)}`);
  if (!lg.fmt) {
    // a season started before divisions existed
    return confs.map((conf) => {
      const rows = standings(lg, conf);
      return `<div class="section-title">${confName(conf)}</div><table class="st"><tr><th>#</th><th>Team</th><th class="n">W-L</th><th class="n">PF</th><th class="n">PA</th></tr>
      ${rows.map((r, i) => `<tr class="${r.id === 0 ? 'me' : ''} ${i === 6 ? 'cut' : ''}"><td>${i + 1}</td><td><div class="tname">${teamBadge(T(r.id), 'sm')}<span>${nm(T(r.id))}</span></div></td><td class="n">${recStr(r)}</td><td class="n">${r.pf}</td><td class="n">${r.pa}</td></tr>`).join('')}</table>`;
    }).join('') + '<p class="tiny dim">Top 7 in each conference make the playoffs. #1 seed gets a bye.</p>';
  }
  const started = lg.results.length > 0;
  const out = [];
  for (const conf of confs) {
    const order = lg.playoffs ? lg.playoffs.seeds[conf] : seedOrder(lg, conf).slice(0, 7);
    out.push(`<div class="section-title">${confName(conf)} Conference</div>`);
    const divs = conf === me.conf ? [me.div, ...DIV_NAMES.filter((d) => d !== me.div)] : DIV_NAMES;
    for (const d of divs) {
      const rows = standings(lg, conf, d);
      out.push(`<table class="st div"><tr><th>${confName(conf)} ${d}</th><th class="n">W-L</th><th class="n">DIV</th><th class="n">PF</th><th class="n">PA</th></tr>
        ${rows.map((r) => {
          const t = T(r.id);
          const sd = started ? order.indexOf(r.id) + 1 : 0;
          return `<tr class="${r.id === 0 ? 'me' : ''}"><td><div class="tname">${teamBadge(t, 'sm')}<span>${nm(t)}</span>${sd ? `<b class="sd ${sd <= 4 ? 'dw' : ''}">${sd}</b>` : ''}</div></td><td class="n">${recStr(r)}</td><td class="n">${r.dw}-${r.dl}${r.dt ? '-' + r.dt : ''}</td><td class="n">${r.pf}</td><td class="n">${r.pa}</td></tr>`;
        }).join('')}</table>`);
    }
  }
  return out.join('') + `<p class="tiny dim">${lg.playoffs ? 'Tags are playoff seeds.' : 'Tags show the playoff seed if the season ended today.'} The four division winners are seeds 1–4 (the #1 seed gets a bye); the next three best records are wild cards, 5–7. Ties go to head-to-head, then division record, conference record and point differential.</p>`;
}

function statsHtml() {
  const lg = L();
  const me = T(0);
  const rows = rosterOf(me.lineup).map((p) => {
    const s = lg.stats[p.id];
    const ps = lg.pstats && lg.pstats[p.id];
    return `<div class="boxrow"><span class="bp">${posLabel(p.g)}</span><span class="bn">${esc(p.name)}</span><span class="bl">${s ? statLine(p, s) : '—'}${ps && ps.gp ? `<br><span style="color:var(--gold)">Playoffs: ${statLine(p, ps)}</span>` : ''}</span></div>`;
  }).join('');
  const ts = lg.teamStats[0];
  const gp = Math.max(1, lg.results.length);
  return `<div class="section-title">Your players · regular season</div>${rows}
    <div class="section-title">Team</div>
    <div class="ratings"><div class="rbox"><b>${(ts.pf / gp).toFixed(1)}</b><span>PTS/G</span></div><div class="rbox"><b>${(ts.pa / gp).toFixed(1)}</b><span>OPP PTS/G</span></div><div class="rbox"><b>${Math.round(ts.yds / gp)}</b><span>YDS/G</span></div><div class="rbox"><b>${Math.round(ts.ydsA / gp)}</b><span>OPP YDS/G</span></div></div>`;
}

function leadersHtml() {
  const lg = L();
  const cats = [['pYds', 'Passing yards', ['QB']], ['pTD', 'Passing TD', ['QB']], ['rYds', 'Rushing yards'], ['recYds', 'Receiving yards'], ['sck', 'Sacks'], ['dInt', 'Interceptions'], ['tkl', 'Tackles']];
  return cats.map(([f, label, gs]) => {
    const list = leaders(lg, f, 5, gs);
    if (!list.length) return '';
    return `<div class="lead-block"><div class="section-title">${label}</div>${list.map((x, i) => {
      const t = T(x.team);
      return `<div class="lead-row ${x.team === 0 ? 'me' : ''}"><span class="dim" style="width:14px">${i + 1}</span>${teamBadge(t, 'sm')}<span class="grow">${esc(x.p.name)}<br><span class="tiny dim">${t.user ? esc(t.name) : `${t.dec}s ${esc(t.short)}`}</span></span><span class="v">${x.v.toLocaleString()}</span></div>`;
    }).join('')}</div>`;
  }).join('') || '<p class="dim center mt">No games played yet.</p>';
}

function bracketHtml() {
  const lg = L();
  const po = lg.playoffs;
  const seedOf = (id) => {
    for (const c of ['AFC', 'NFC']) { const i = po.seeds[c].indexOf(id); if (i >= 0) return i + 1; }
    return '';
  };
  const gameRow = (g) => {
    const H = T(g.h), A = T(g.a);
    const done = g.hs !== undefined;
    const hw = done && g.hs > g.as, aw = done && g.as > g.hs;
    const nm = (t) => (t.user ? esc(t.name) : `${t.dec}s ${esc(t.short)}`);
    return `<div class="bgame ${g.h === 0 || g.a === 0 ? 'me' : ''}">
      <span class="bt ${done && !aw ? 'lose' : ''}"><span class="seed">${seedOf(g.a)}</span>${teamBadge(A, 'sm')}${nm(A)}</span><span class="bs">${done ? g.as : ''}</span>
      <span class="bt ${done && !hw ? 'lose' : ''}"><span class="seed">${seedOf(g.h)}</span>${teamBadge(H, 'sm')}${nm(H)}</span><span class="bs">${done ? g.hs + (g.ot ? ' OT' : '') : ''}</span></div>`;
  };
  const out = [];
  for (let r = 0; r <= 3; r++) {
    const games = [...po.games.filter((g) => g.round === r), ...(po.round === r ? po.pending : [])];
    if (!games.length) continue;
    out.push(`<div class="round-h">${ROUND_NAMES[r]}</div>`);
    if (r === 3) out.push(`<div class="bracket">${games.map(gameRow).join('')}</div>`);
    else {
      for (const c of [T(0).conf, T(0).conf === 'AFC' ? 'NFC' : 'AFC']) {
        const cg = games.filter((g) => g.conf === c);
        if (cg.length) out.push(`<div class="round-c">${confName(c)}</div><div class="bracket">${cg.map(gameRow).join('')}</div>`);
      }
    }
    if (r === 0) {
      const byes = ['AFC', 'NFC'].map((c) => [c, T(po.seeds[c][0])]);
      out.push(`<p class="tiny dim">Byes: ${byes.map(([c, t]) => `${t.user ? esc(t.name) : `${t.dec}s ${esc(t.short)}`} (${confName(c)})`).join(' · ')}</p>`);
    }
  }
  if (po.champion !== null && po.champion !== undefined) {
    const c = T(po.champion);
    out.unshift(`<div class="card center mt champ-card"><div class="champ-ic">${icon('trophy')}</div><div class="display" style="font-size:24px">${c.user ? esc(c.name) : `${c.dec}s ${esc(c.name)}`}</div><div class="dim small">Champions</div></div>`);
  }
  return out.join('');
}

// ---------------------------------------------------------------- actions
function save() {
  const got = scanGames(L());
  store.saveRun();
  announce(got);
}

function simOne() {
  if (simming) return;
  const lg = L();
  const wasRegular = lg.phase === 'regular';
  const entry = playWeek(lg);
  save();
  sfx.tap();
  if (entry) resultModal(entry, () => afterPhaseCheck(wasRegular));
  else { draw(); afterPhaseCheck(wasRegular); }
}

export function afterGame(entry) {
  // called after watching a game live
  afterPhaseCheck(entry.round === undefined);
}

function afterPhaseCheck(wasRegular) {
  const lg = L();
  draw();
  if (wasRegular && lg.phase === 'playoffs') playoffPicture();
  else if (lg.phase === 'done') { /* recap button shown */ }
}

// Sim to playoffs: the screen becomes just your 17 games, filling in week by week (no buttons, no scrolling).
function simRows() {
  const lg = L();
  return lg.weeks.map((wk, i) => {
    const g = wk.find((x) => x[0] === 0 || x[1] === 0);
    const home = g[0] === 0;
    const opp = T(home ? g[1] : g[0]);
    const e = lg.log.find((x) => x.wk === i + 1);
    return `<div class="srow ${i === lg.week ? 'next' : ''}" id="srow${i}"><span class="wkn">${i + 1}</span>${teamBadge(opp, 'sm')}
      <div class="oname">${home ? 'vs' : '@'} ${opp.dec}s ${esc(opp.short)}</div>
      <span class="res ${e ? e.res : ''}" id="sres${i}">${e ? `${e.res} ${e.us}-${e.them}${e.ot ? ' OT' : ''}` : ''}</span></div>`;
  }).join('');
}

function drawSimView() {
  const lg = L();
  const me = T(0);
  el.innerHTML = `
    <div class="topbar"><div class="grow"><div class="title">${esc(me.name)}</div></div></div>
    <div class="simview">
      <div class="hero">
        ${teamBadge(me, 'lg')}
        <div class="grow"><div class="rec" id="rec">${recStr(record(lg, 0))}</div><div class="meta" id="simmeta">Simulating to the playoffs</div></div>
      </div>
      <div class="simbar"><i id="simprog" style="width:${(lg.week / lg.weeks.length) * 100}%"></i></div>
      <div class="sched simlist" id="simlist">${simRows()}</div>
    </div>`;
  fitSim();
}

/** Size the rows so all 17 weeks fit on screen. */
function fitSim() {
  const list = $('#simlist', el);
  if (!list) return;
  const n = L().weeks.length;
  const room = window.innerHeight - list.getBoundingClientRect().top - 12;
  const rh = Math.max(22, Math.min(46, Math.floor(room / n)));
  list.style.setProperty('--rh', rh + 'px');
}

async function simToPlayoffs() {
  if (simming) return;
  if (L().phase !== 'regular') return;
  simming = true;
  window.scrollTo(0, 0);
  lockScroll(true);
  drawSimView();
  const total = L().weeks.length;
  while (L().phase === 'regular' && el) {
    const i = L().week;
    $('#simmeta', el).textContent = `Simulating week ${i + 1} of ${total}`;
    const entry = playWeek(L());
    save();
    const cell = $('#sres' + i, el);
    if (cell && entry) {
      cell.className = `res ${entry.res} flip`;
      cell.textContent = `${entry.res} ${entry.us}-${entry.them}${entry.ot ? ' OT' : ''}`;
      $('#srow' + i, el).classList.remove('next');
      const nx = $('#srow' + (i + 1), el);
      if (nx) {
        nx.classList.add('next');
        // only matters on very short screens, where the rows can't all fit
        const r = nx.getBoundingClientRect();
        if (r.bottom > window.innerHeight) window.scrollBy(0, r.bottom - window.innerHeight + 8);
      }
      entry.res === 'W' ? sfx.score() : sfx.bad();
      buzz(6);
      $('#rec', el).textContent = recStr(record(L(), 0));
      $('#simprog', el).style.width = `${((i + 1) / total) * 100}%`;
    }
    await sleep(350);
  }
  if (!el) return;
  $('#simmeta', el).textContent = 'Regular season complete';
  await sleep(810);
  if (!el) return;
  simming = false;
  lockScroll(false);
  draw();
  playoffPicture();
}

function advanceRound() {
  if (simming) return;
  playWeek(L());
  save();
  sfx.whistle();
  tab = 'bracket';
  draw();
}

async function finishSeason() {
  if (simming) return;
  simming = true;
  while (L().phase === 'playoffs') playWeek(L());
  save();
  simming = false;
  go('recap');
}

function playoffPicture() {
  const lg = L();
  const seed = userSeed(lg);
  const r = record(lg, 0);
  if (seed) {
    sfx.win();
    if (seed === 1) confetti();
    const m = modal(`<div class="center">
      <div class="display" style="font-size:15px;letter-spacing:.16em;color:var(--gold)">Playoff bound</div>
      <div class="display" style="font-size:64px;line-height:1;margin:6px 0">#${seed} SEED</div>
      <div class="dim" style="font-weight:700">${recStr(r)} · ${lg.fmt ? (seed <= 4 ? `${esc(divName(T(0)))} champions` : `${esc(confName(T(0).conf))} wild card`) : esc(confName(T(0).conf))}${seed === 1 ? ' · First-round bye' : ''}</div>
      ${r.w === 17 ? '<div class="perfect-ribbon">17-0 · PERFECT REGULAR SEASON</div>' : ''}
    </div><button class="btn primary block mt" data-ok>Let's go</button>`);
    m.el.querySelector('[data-ok]').onclick = () => m.close();
  } else {
    sfx.lose();
    const m = modal(`<div class="center"><div class="display" style="font-size:15px;letter-spacing:.16em;color:var(--red)">Season over</div>
      <div class="display" style="font-size:44px;line-height:1;margin:6px 0">Missed the playoffs</div>
      <div class="dim" style="font-weight:700">${recStr(r)}</div></div>
      <button class="btn ghost block mt" data-ok>OK</button>`);
    m.el.querySelector('[data-ok]').onclick = () => m.close();
  }
  tab = 'bracket';
  draw();
}

export function resultModal(entry, then) {
  const lg = L();
  const opp = T(entry.opp);
  const me = T(0);
  entry.res === 'W' ? sfx.win() : entry.res === 'L' ? sfx.lose() : sfx.score();
  buzz(entry.res === 'W' ? 30 : 15);
  const pog = entry.pog;
  const top = rosterOf(me.lineup).filter((p) => entry.box[p.id] && statLine(p, entry.box[p.id]) !== '—' && p.g !== 'OL').slice(0, 5);
  const m = modal(`
    <div class="result-head">
      <div class="dim tiny" style="letter-spacing:.14em;font-weight:800">${entry.round !== undefined ? ROUND_NAMES[entry.round].toUpperCase() : `WEEK ${entry.wk}`}</div>
      <div class="wl ${entry.res}">${entry.res === 'W' ? 'Victory' : entry.res === 'L' ? 'Defeat' : 'Tie'}</div>
      <div class="final-score">${teamBadge(me, 'md')}<span>${entry.us}</span><span class="vs">–</span><span>${entry.them}</span>${teamBadge(opp, 'md')}</div>
      <div class="dim small mt">${entry.home ? 'vs' : '@'} ${opp.dec}s ${esc(opp.name)}${entry.ot ? ' · OT' : ''}</div>
    </div>
    ${pog ? `<div class="pog"><span class="pog-ic">${icon('star')}</span><div class="grow"><div class="lab">PLAYER OF THE GAME</div><div class="who">${esc(pog.name)} <span class="dim small">${posLabel(pog.g)} · ${pog.team === 0 ? esc(me.abbr) : esc(opp.abbr)}</span></div><div class="line">${statLine(pog, pog.s)}</div></div></div>` : ''}
    <div class="mt">${top.map((p) => `<div class="boxrow"><span class="bp">${posLabel(p.g)}</span><span class="bn">${esc(p.name)}</span><span class="bl">${statLine(p, entry.box[p.id])}</span></div>`).join('')}</div>
    <button class="btn primary block mt" data-ok>Continue</button>`, { onClose: () => then && then() });
  m.el.querySelector('[data-ok]').onclick = () => m.close();
}

function gameSheet(i) {
  const lg = L();
  const e = lg.log[i];
  if (!e) return;
  const me = T(0), opp = T(e.opp);
  const lines = rosterOf(me.lineup).map((p) => `<div class="boxrow"><span class="bp">${posLabel(p.g)}</span><span class="bn">${esc(p.name)}</span><span class="bl">${e.box[p.id] ? statLine(p, e.box[p.id]) : '—'}</span></div>`).join('');
  sheet(`<div class="result-head"><div class="wl ${e.res}">${e.res === 'W' ? 'Win' : e.res === 'L' ? 'Loss' : 'Tie'} ${e.us}–${e.them}${e.ot ? ' (OT)' : ''}</div>
    <div class="dim small mt">${e.round !== undefined ? ROUND_NAMES[e.round] : `Week ${e.wk}`} · ${e.home ? 'vs' : '@'} ${opp.dec}s ${esc(opp.name)}</div></div>
    ${e.pog ? `<div class="pog"><span class="pog-ic">${icon('star')}</span><div class="grow"><div class="lab">PLAYER OF THE GAME</div><div class="who">${esc(e.pog.name)}</div><div class="line">${statLine(e.pog, e.pog.s)}</div></div></div>` : ''}
    <div class="section-title">Team stats</div>
    <div class="tstats"><span class="l">${e.ts.yds}</span><span class="m">Total yds</span><span class="r">${e.tsOpp.yds}</span>
    <span class="l">${e.ts.pYds}</span><span class="m">Passing</span><span class="r">${e.tsOpp.pYds}</span>
    <span class="l">${e.ts.rYds}</span><span class="m">Rushing</span><span class="r">${e.tsOpp.rYds}</span>
    <span class="l">${e.ts.to}</span><span class="m">Turnovers</span><span class="r">${e.tsOpp.to}</span></div>
    <div class="section-title">Your players</div>${lines}`);
}

function rosterSheet() {
  const me = T(0);
  const lg = L();
  sheet(`<h3 class="m-title">${esc(me.name)}</h3>
    <div class="ratings mt"><div class="rbox"><b style="color:var(--gold)">${me.r.ovr}</b><span>OVR</span></div><div class="rbox"><b>${me.r.off}</b><span>OFF</span></div><div class="rbox"><b>${me.r.def}</b><span>DEF</span></div><div class="rbox"><b>${me.r.st}</b><span>K</span></div></div>
    <div class="mt">${rosterOf(me.lineup).map((p) => {
      const t = teamInfo(p.from);
      return `<div class="prow" style="--tc:${t.c1};--tc2:${t.c2}">${ovrBadge(p.ovr)}<div class="prow-main"><div class="prow-name">${esc(p.name)}</div><div class="prow-meta">${p.sub} · ${t.label}</div><div class="prow-meta">${lg.stats[p.id] ? statLine(p, lg.stats[p.id]) : ''}</div></div>${rankChip(p)}<span class="pos">${posLabel(p.g)}</span></div>`;
    }).join('')}</div>`);
}

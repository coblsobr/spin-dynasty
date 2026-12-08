// End of season: crown awards, save the season to history, celebrate.
import { go, actions, teamBadge, ovrBadge, rankChip, $, icon } from './core.js';
import { store } from '../store.js';
import { GROUPS, teamInfo, yearsLabel } from '../db.js';
import { record, userFinish, userSeed, computeAwards, ROUND_NAMES, DIFFICULTY_NAME } from '../sim/league.js';
import { statLine } from '../sim/engine.js';
import { esc, accent } from '../util.js';
import { sfx, buzz, confetti } from '../fx.js';

function pack(a, lg) {
  if (!a) return null;
  const t = lg.teams[a.team];
  return {
    id: a.id, name: a.name, g: a.g, mine: a.team === 0, line: statLine(a, a.s),
    team: t.user ? t.name : `${t.dec}s ${t.name}`, abbr: t.abbr, c1: t.c1, c2: t.c2,
  };
}

/** Build the permanent record of a finished season. */
export function buildSummary(run) {
  const lg = run.league;
  const me = lg.teams[0];
  const r = record(lg, 0);
  const f = userFinish(lg);
  const aw = computeAwards(lg);
  const games = lg.log.map((e) => {
    const o = lg.teams[e.opp];
    return { wk: e.wk, round: e.round, opp: { name: o.name, dec: o.dec, abbr: o.abbr, c1: o.c1, c2: o.c2 }, home: e.home, us: e.us, them: e.them, ot: e.ot, res: e.res, pog: e.pog ? { name: e.pog.name, mine: e.pog.team === 0 } : null };
  });
  const playoffWins = lg.log.filter((e) => e.round !== undefined && e.res === 'W').length;
  const perfect = f.code === 'champion' && r.l === 0 && r.t === 0;
  const champT = lg.playoffs && lg.teams[lg.playoffs.champion];
  return {
    id: run.id,
    n: run.n,
    date: Date.now(),
    difficulty: lg.difficulty,
    team: { ...run.team },
    ovr: me.r.ovr, off: me.r.off, def: me.r.def, st: me.r.st,
    conf: me.conf,
    roster: GROUPS.map((g) => {
      const p = me.lineup[g];
      return { id: p.id, pid: p.pid, name: p.name, g, sub: p.sub, ovr: p.ovr, from: p.from, y0: p.y0, y1: p.y1 };
    }),
    rec: { w: r.w, l: r.l, t: r.t },
    pf: r.pf, pa: r.pa,
    seed: userSeed(lg),
    finish: f.code, finishText: f.text,
    playoffWins,
    perfect,
    games,
    stats: Object.fromEntries(GROUPS.map((g) => [me.lineup[g].id, lg.stats[me.lineup[g].id] || null])),
    pstats: Object.fromEntries(GROUPS.map((g) => [me.lineup[g].id, (lg.pstats && lg.pstats[me.lineup[g].id]) || null])),
    awards: { mvp: pack(aw.mvp, lg), opoy: pack(aw.opoy, lg), dpoy: pack(aw.dpoy, lg), finalMvp: pack(aw.finalMvp, lg) },
    allPro: GROUPS.filter((g) => aw.allPro[g] && aw.allPro[g].team === 0),
    champion: champT ? { name: champT.user ? champT.name : `${champT.dec}s ${champT.name}`, mine: champT.user } : null,
  };
}

function commit(run) {
  if (run.saved) return store.history.find((s) => s.id === run.id);
  const s = buildSummary(run);
  store.history.push(s);
  store.saveHistory();
  const m = store.meta;
  m.drafted ||= {}; m.rings ||= {}; m.names ||= {};
  for (const p of s.roster) {
    m.drafted[p.pid] = (m.drafted[p.pid] || 0) + 1;
    m.names[p.pid] = p.name;
    if (s.finish === 'champion') m.rings[p.pid] = (m.rings[p.pid] || 0) + 1;
  }
  store.saveMeta();
  run.saved = true;
  run.phase = 'recap';
  store.saveRun();
  return s;
}

export function render(el) {
  const run = store.run;
  if (!run || !run.league || run.league.phase !== 'done') return go(run ? 'season' : 'home');
  const first = !run.saved;
  const s = commit(run);
  el.innerHTML = `
    <div class="topbar"><button class="iconbtn" data-act="home">${icon('back')}</button><div class="title">Season #${s.n} recap</div></div>
    <div class="content">${seasonHtml(s)}</div>
    <div class="dock show"><button class="btn primary shine" data-act="again">Draft again</button></div>`;
  actions(el, {
    home: () => go('home'),
    again: () => { store.clearRun(); go('draft', { fresh: true }); },
    hof: () => go('hof'),
  });
  if (first) {
    if (s.finish === 'champion') {
      sfx.win();
      buzz(60);
      confetti(undefined, 5000);
      setTimeout(() => confetti(['#f2b530', '#fbf6ea', '#17150f', s.team.c1]), 1400);
    } else sfx.whistle();
  }
}

export function onBack() { go('home'); return true; }

/** Shared by the recap and the history detail page. */
export function seasonHtml(s) {
  const champ = s.finish === 'champion';
  const allW = s.rec.w + s.playoffWins;
  const recStr = `${s.rec.w}-${s.rec.l}${s.rec.t ? '-' + s.rec.t : ''}`;
  const award = (icon, label, a) => (a ? `<div class="award ${a.mine ? 'mine' : ''}"><span class="ai">${icon}</span><div class="grow"><div class="an">${label}${a.mine ? ' · Yours' : ''}</div><div class="aw">${esc(a.name)} <span class="dim small">${a.g}</span></div><div class="al">${esc(a.team)}${a.line && a.line !== '—' ? ` · ${esc(a.line)}` : ''}</div></div></div>` : '');
  const po = s.games.filter((g) => g.round !== undefined);
  return `
    <div class="banner ${champ ? 'champ' : ''}" style="--c1:${s.team.c1};--c2:${s.team.c2}">
      ${champ ? `<div class="trophy">${icon('trophy')}</div>` : ''}
      <div class="row" style="justify-content:center;margin-bottom:8px">${teamBadge(s.team, 'lg')}</div>
      <div class="big">${champ ? 'Champions' : esc(s.finishText)}</div>
      <div class="sub">${esc(s.team.name)} · ${recStr}${s.seed ? ` · #${s.seed} seed` : ''}</div>
      ${s.perfect ? `<div class="perfect-ribbon">PERFECT SEASON · ${allW}-0</div>` : ''}
    </div>
    <div class="ratings mt">
      <div class="rbox"><b>${recStr}</b><span>RECORD</span></div>
      <div class="rbox"><b>${s.pf}</b><span>POINTS</span></div>
      <div class="rbox"><b>${s.pa}</b><span>ALLOWED</span></div>
      <div class="rbox"><b style="color:var(--gold)">${s.ovr}</b><span>OVR</span></div>
    </div>
    ${!champ && s.champion ? `<p class="center dim small mt">Champion: <b style="color:var(--text)">${esc(s.champion.name)}</b></p>` : ''}
    <div class="section-title">Awards</div>
    ${award(icon('crown'), 'Most Valuable Player', s.awards.mvp)}
    ${award(icon('bolt'), 'Offensive Player of the Year', s.awards.opoy)}
    ${award(icon('shield'), 'Defensive Player of the Year', s.awards.dpoy)}
    ${award(icon('trophy'), 'Championship Game MVP', s.awards.finalMvp)}
    ${s.allPro.length ? `<div class="section-title">All-Pro selections</div><div class="chips">${s.allPro.map((g) => { const p = s.roster.find((x) => x.g === g); return `<span class="pill gold">${icon('star')} ${g} · ${esc(p.name)}</span>`; }).join('')}</div>` : ''}
    ${po.length ? `<div class="section-title">Playoff run</div>${po.map((g) => `<div class="srow"><span class="wkn" style="color:var(--gold)">${['WC', 'DIV', 'CONF', 'FINAL'][g.round]}</span>${teamBadge(g.opp, 'sm')}<div class="oname">${g.home ? 'vs' : '@'} ${g.opp.dec}s ${esc(g.opp.name)}<small>${ROUND_NAMES[g.round]}</small></div><span class="res ${g.res}">${g.res} ${g.us}-${g.them}${g.ot ? ' OT' : ''}</span></div>`).join('')}` : ''}
    <div class="section-title">Your roster</div>
    ${s.roster.map((p) => {
      const t = teamInfo(p.from);
      const st = s.stats[p.id];
      return `<div class="prow" style="--tc:${t ? t.c1 : '#888'};--tc2:${t ? t.c2 : '#ccc'}">${ovrBadge(p.ovr)}<div class="prow-main"><div class="prow-name">${esc(p.name)} ${s.allPro.includes(p.g) ? '<span class="pill gold">All-Pro</span>' : ''}</div><div class="prow-meta">${p.sub} · ${t ? esc(t.label) : ''}</div><div class="prow-meta">${st ? esc(statLine(p, st)) : ''}</div></div>${rankChip(p)}<span class="pos">${p.g}</span></div>`;
    }).join('')}
    <div class="section-title">Regular season</div>
    <div class="sched">${s.games.filter((g) => g.round === undefined).map((g) => `<div class="srow"><span class="wkn">${g.wk}</span>${teamBadge(g.opp, 'sm')}<div class="oname">${g.home ? 'vs' : '@'} ${esc(g.opp.name)}<small>${g.opp.dec}s${g.pog && g.pog.mine ? ` · ${icon('star')} ${esc(g.pog.name)}` : ''}</small></div><span class="res ${g.res}">${g.res} ${g.us}-${g.them}${g.ot ? ' OT' : ''}</span></div>`).join('')}</div>
    <p class="tiny dim center mt">Season #${s.n} · ${DIFFICULTY_NAME[s.difficulty] || 'Pro'} · ${new Date(s.date).toLocaleDateString()}</p>`;
}

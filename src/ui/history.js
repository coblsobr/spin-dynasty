// Hall of Fame, season history, season detail and the record book.
import { go, actions, teamBadge, emptyState, icon } from './core.js';
import { store } from '../store.js';
import { teamInfo, posLabel } from '../db.js';
import { seasonHtml } from './recap.js';
import { esc, fmt } from '../util.js';

const recStr = (s) => `${s.rec.w}-${s.rec.l}${s.rec.t ? '-' + s.rec.t : ''}`;

function hofCard(s) {
  const stars = [...s.roster].sort((a, b) => b.ovr - a.ovr).slice(0, 4);
  return `<button class="hof-card ${s.perfect ? 'perfect' : ''}" data-act="open" data-id="${s.id}" style="--c1:${s.team.c1}">
    <div class="hc-top">${teamBadge(s.team, 'md')}<div class="grow"><div class="hc-name">${esc(s.team.name)}</div><div class="hc-sub">Season #${s.n} · OVR ${s.ovr}${s.awards.mvp && s.awards.mvp.mine ? ` · MVP ${esc(s.awards.mvp.name)}` : ''}</div></div>
    <div class="hc-rec">${recStr(s)}<small>${s.perfect ? 'PERFECT' : 'CHAMPS'}</small></div></div>
    <div class="hc-body">${stars.map((p) => `<span class="pill">${posLabel(p.g)} · ${esc(p.name)}</span>`).join('')}${s.awards.finalMvp && s.awards.finalMvp.mine ? `<span class="pill gold">${icon('trophy')} MVP ${esc(s.awards.finalMvp.name)}</span>` : ''}</div>
  </button>`;
}

export const hof = {
  render(el) {
    const champs = store.history.filter((s) => s.finish === 'champion').reverse();
    const perfect = champs.filter((s) => s.perfect);
    const rest = champs.filter((s) => !s.perfect);
    el.innerHTML = `<div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">Hall of Fame</div><span class="sub">${champs.length} ${icon('trophy')}</span></div>
      <div class="content">
        ${champs.length ? '' : emptyState(icon('trophy'), 'No championships yet.<br>Win a title and your team is enshrined here forever.')}
        ${perfect.length ? `<div class="section-title" style="color:var(--gold)">Perfect seasons</div>${perfect.map(hofCard).join('')}` : ''}
        ${rest.length ? `<div class="section-title">Champions</div>${rest.map(hofCard).join('')}` : ''}
      </div>`;
    actions(el, { back: () => go('home'), open: (b) => go('season-detail', { id: b.dataset.id, from: 'hof' }) });
  },
};

export const history = {
  render(el) {
    const list = [...store.history].reverse();
    el.innerHTML = `<div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">History</div><span class="sub">${list.length} seasons</span></div>
      <div class="content">
        ${list.length ? '' : emptyState(icon('calendar'), 'No completed seasons yet.')}
        ${list.map((s) => `<button class="hrow" data-act="open" data-id="${s.id}">${teamBadge(s.team, 'sm')}<div class="grow"><div class="hn">#${s.n} ${esc(s.team.name)}</div><div class="hs">${esc(s.finishText)} · OVR ${s.ovr}</div></div><div class="hr" style="color:${s.finish === 'champion' ? 'var(--gold)' : 'inherit'}">${recStr(s)}${s.finish === 'champion' ? ` ${icon('trophy')}` : ''}</div></button>`).join('')}
      </div>`;
    actions(el, { back: () => go('home'), open: (b) => go('season-detail', { id: b.dataset.id, from: 'history' }) });
  },
};

export const detail = {
  from: 'history',
  render(el, p) {
    const s = store.history.find((x) => x.id === p.id);
    detail.from = p.from || 'history';
    if (!s) return go('history');
    el.innerHTML = `<div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">Season #${s.n}</div></div><div class="content">${seasonHtml(s)}</div>`;
    actions(el, { back: () => go(detail.from) });
  },
  onBack() { go(detail.from); return true; },
};

// ---------------------------------------------------------------- records
function topN(rows, n = 5) { return rows.sort((a, b) => b.v - a.v).slice(0, n); }

function playerSeasonRecords(H, field, n = 5, minG) {
  const rows = [];
  for (const s of H) {
    for (const p of s.roster) {
      if (minG && !minG.includes(p.g)) continue;
      const st = s.stats[p.id];
      if (!st || !st[field]) continue;
      rows.push({ v: st[field], name: p.name, sub: `#${s.n} ${s.team.name} · ${teamInfo(p.from) ? teamInfo(p.from).label : ''}` });
    }
  }
  return topN(rows, n);
}

function list(title, rows, unit = '') {
  if (!rows.length) return '';
  return `<div class="rec-cat card"><h4>${title}</h4>${rows.map((r, i) => `<div class="rec-item ${i === 0 ? 'first' : ''}"><span class="rk">${i + 1}</span><div class="rn"><b>${esc(r.name)}</b><span>${esc(r.sub)}</span></div><span class="rv">${typeof r.v === 'number' ? fmt(r.v) : r.v}${unit}</span></div>`).join('')}</div>`;
}

export const records = {
  render(el) {
    const H = store.history;
    const M = store.meta;
    if (!H.length) {
      el.innerHTML = `<div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">Record Book</div></div><div class="content">${emptyState(icon('ledger'), 'Finish a season to start your record book.')}</div>`;
      actions(el, { back: () => go('home') });
      return;
    }
    let w = 0, l = 0, t = 0, pw = 0, pl = 0, apps = 0, titleApps = 0, titles = 0, perfect = 0, mvps = 0;
    for (const s of H) {
      w += s.rec.w; l += s.rec.l; t += s.rec.t;
      for (const g of s.games) if (g.round !== undefined) { if (g.res === 'W') pw++; else pl++; }
      if (s.seed) apps++;
      if (s.games.some((g) => g.round === 3)) titleApps++;
      if (s.finish === 'champion') titles++;
      if (s.perfect) perfect++;
      if (s.awards.mvp && s.awards.mvp.mine) mvps++;
    }
    const teamRows = (fn, sub = (s) => `#${s.n} · ${recStr(s)}`) => topN(H.map((s) => ({ v: fn(s), name: s.team.name, sub: sub(s) })));
    const drafted = Object.entries(M.drafted || {}).map(([pid, n]) => ({ v: n, name: (M.names || {})[pid] || pid, sub: `${(M.rings || {})[pid] || 0} ring${((M.rings || {})[pid] || 0) === 1 ? '' : 's'}` }));
    const rings = Object.entries(M.rings || {}).map(([pid, n]) => ({ v: n, name: (M.names || {})[pid] || pid, sub: `Drafted ${(M.drafted || {})[pid] || 0}×` }));
    const awardsWon = [];
    for (const s of H) for (const [k, lbl] of [['mvp', 'MVP'], ['opoy', 'OPOY'], ['dpoy', 'DPOY'], ['finalMvp', 'Title Game MVP']]) {
      const a = s.awards[k];
      if (a && a.mine) awardsWon.push({ v: lbl, name: a.name, sub: `#${s.n} ${s.team.name}` });
    }
    el.innerHTML = `<div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">Record Book</div></div>
      <div class="content">
        <div class="section-title">Franchise</div>
        <div class="ratings">
          <div class="rbox"><b>${H.length}</b><span>SEASONS</span></div>
          <div class="rbox"><b style="color:var(--gold)">${titles}</b><span>TITLES</span></div>
          <div class="rbox"><b style="color:var(--green)">${perfect}</b><span>PERFECT</span></div>
          <div class="rbox"><b>${mvps}</b><span>MVPS</span></div>
        </div>
        <div class="ratings mt">
          <div class="rbox"><b>${w}-${l}${t ? '-' + t : ''}</b><span>REG SEASON</span></div>
          <div class="rbox"><b>${((w + t / 2) / Math.max(1, w + l + t) * 100).toFixed(1)}%</b><span>WIN PCT</span></div>
          <div class="rbox"><b>${pw}-${pl}</b><span>PLAYOFFS</span></div>
          <div class="rbox"><b>${apps}</b><span>PLAYOFF APPS</span></div>
        </div>
        <div class="section-title">Single season · players</div>
        ${list('Passing yards', playerSeasonRecords(H, 'pYds', 5, ['QB']))}
        ${list('Passing touchdowns', playerSeasonRecords(H, 'pTD', 5, ['QB']))}
        ${list('Rushing yards', playerSeasonRecords(H, 'rYds'))}
        ${list('Rushing touchdowns', playerSeasonRecords(H, 'rTD'))}
        ${list('Receiving yards', playerSeasonRecords(H, 'recYds'))}
        ${list('Receptions', playerSeasonRecords(H, 'rec'))}
        ${list('Receiving touchdowns', playerSeasonRecords(H, 'recTD'))}
        ${list('Sacks', playerSeasonRecords(H, 'sck'))}
        ${list('Interceptions', playerSeasonRecords(H, 'dInt'))}
        ${list('Tackles', playerSeasonRecords(H, 'tkl'))}
        ${list('Field goals', playerSeasonRecords(H, 'fgm'))}
        ${list('Return touchdowns', playerSeasonRecords(H, 'retTD'))}
        <div class="section-title">Single season · teams</div>
        ${list('Most wins', teamRows((s) => s.rec.w + s.playoffWins, (s) => `#${s.n} · ${recStr(s)} + ${s.playoffWins} playoff`))}
        ${list('Most points', teamRows((s) => s.pf))}
        ${list('Fewest points allowed', topN(H.map((s) => ({ v: -s.pa, name: s.team.name, sub: `#${s.n} · ${recStr(s)}` }))).map((r) => ({ ...r, v: -r.v })))}
        ${list('Best point differential', teamRows((s) => s.pf - s.pa))}
        ${list('Highest rated roster', teamRows((s) => s.ovr))}
        <div class="section-title">Legends</div>
        ${list('Ring leaders', topN(rings, 10), ' rings')}
        ${list('Most drafted', topN(drafted, 10), '×')}
        ${awardsWon.length ? `<div class="rec-cat card"><h4>Awards won by your players</h4>${awardsWon.reverse().slice(0, 25).map((a) => `<div class="rec-item"><div class="rn"><b>${esc(a.name)}</b><span>${esc(a.sub)}</span></div><span class="pill gold">${a.v}</span></div>`).join('')}</div>` : ''}
      </div>`;
    actions(el, { back: () => go('home') });
  },
};

// League: 32 teams (you + 31 historic team-decades), 17-week schedule, standings, playoffs, awards.
import { TEAM_KEYS, ALL_FRANCHISES, FRANCHISES, teamInfo, bestLineup, ALL_GROUPS, DEF_GROUPS, playersFor, franchiseKeys, spinKey, rosterOf } from '../db.js';
import { teamRatings } from './ratings.js';
import { simulateGame, blankStats, STAT_FIELDS, impact } from './engine.js';
import { shuffle, pick, clamp } from '../util.js';

// Change to every computer team's ratings. Rookie opponents play 6 points below their ratings and Pro 4, so an
// average fan (who knows the stars but not every player) can climb; Legend (1 below) makes a good drafter struggle
// and G.O.A.T. (1.5 above) is hard for anyone. Each title unlocks the next level, and each level up also takes away
// one scout and one re-spin.
export const DIFFICULTY = { rookie: -6, pro: -4, legend: -1, goat: 1.5 };
export const LEVELS = ['rookie', 'pro', 'legend', 'goat'];
/** Scouts and re-spins per draft (the same number of each): 3 on Rookie down to none on G.O.A.T. */
export const LEVEL_AIDS = { rookie: 3, pro: 2, legend: 1, goat: 0 };

/** Levels you may play: Rookie, plus one more for each level you've won a title on (old saves count as Pro). */
export function unlockedLevels(history) {
  let top = 0;
  for (const s of history) {
    if (s.finish === 'champion') top = Math.max(top, LEVELS.indexOf(s.difficulty || 'pro') + 1);
  }
  return LEVELS.slice(0, Math.min(LEVELS.length, top + 1));
}
export const DIFFICULTY_NAME = { rookie: 'Rookie', pro: 'Pro', legend: 'Legend', goat: 'G.O.A.T.' };
export const ROUND_NAMES = ['Wild Card', 'Divisional', 'Conference Championship', 'Championship Game'];

// ---------------------------------------------------------------- league format
// Laid out like the real league today: two conferences of four divisions of four teams, the same
// 17-game schedule formula and the same playoff format. The conference names are the game's own.
export const CONF_NAME = { AFC: 'Liberty', NFC: 'Heritage' };
export const DIV_NAMES = ['East', 'North', 'South', 'West'];
export const DIVISIONS = {
  AFC: { East: ['BUF', 'MIA', 'NE', 'NYJ'], North: ['BAL', 'CIN', 'CLE', 'PIT'], South: ['HOU', 'IND', 'JAX', 'TEN'], West: ['DEN', 'KC', 'LAC', 'LV'] },
  NFC: { East: ['DAL', 'NYG', 'PHI', 'WAS'], North: ['CHI', 'DET', 'GB', 'MIN'], South: ['ATL', 'CAR', 'NO', 'TB'], West: ['ARI', 'LAR', 'SEA', 'SF'] },
};
/** franchise code -> { conf, div } */
export const DIV_OF = {};
for (const [conf, ds] of Object.entries(DIVISIONS)) for (const [div, frs] of Object.entries(ds)) for (const fr of frs) DIV_OF[fr] = { conf, div };
export const confName = (c) => CONF_NAME[c] || c;
/** "Heritage North" for a team (or "Heritage" for a team from an old save, which has no division). */
export const divName = (t) => (t.div ? `${confName(t.conf)} ${t.div}` : confName(t.conf));
export const ROUND_SHORT = ['WC', 'DIV', 'CONF', 'TITLE'];

export function makeUserTeam(meta, lineup) {
  // Your players get their own ids so their stats never merge with the same
  // player on a computer team (e.g. you drafted Peyton from the 2010s Broncos and they're in the league too).
  lineup = Object.fromEntries(Object.entries(lineup).map(([g, p]) => [g, p && { ...p, id: p.id.endsWith('#u') ? p.id : p.id + '#u' }]));
  return {
    id: 0,
    user: true,
    name: meta.name,
    short: meta.short || meta.name.split(' ').slice(-1)[0],
    abbr: meta.abbr,
    c1: meta.c1,
    c2: meta.c2,
    label: meta.name,
    lineup,
    r: teamRatings(lineup),
  };
}

export function cpuTeam(id, key, adj) {
  const t = teamInfo(key);
  const lineup = bestLineup(key);
  return {
    id,
    key,
    name: t.name,
    short: t.short,
    abbr: t.abbr,
    dec: t.dec,
    c1: t.c1,
    c2: t.c2,
    conf: t.conf,
    div: DIV_OF[t.fr] ? DIV_OF[t.fr].div : undefined,
    label: t.label,
    lineup,
    r: teamRatings(lineup, adj),
  };
}

/**
 * The real 17-game formula. Every team plays: its 3 division rivals twice (6), all 4 teams of one other
 * division in its conference (4) and of one division in the other conference (4), the same-place finisher
 * of the conference's two remaining divisions (2), and one same-place finisher from another division in the
 * other conference (1). "Last season's finish" is each team's rating rank in its division.
 * Built as 17 rounds in which all 32 teams play; the last week is all division games.
 */
export function nflSchedule(teams) {
  const D = {};
  for (const t of teams) ((D[t.conf] ||= {})[t.div] ||= []).push(t.id);
  for (const c in D) for (const d in D[c]) D[c][d] = shuffle(D[c][d]).sort((a, b) => teams[b].r.ovr - teams[a].r.ovr);
  const A = 'AFC', B = 'NFC';
  const divs = (c) => DIV_NAMES.map((d) => D[c][d]);
  // 1. division: each rival home and away
  const K4 = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
  const divRounds = [];
  for (const rev of [false, true]) {
    for (const m of K4) {
      const wk = [];
      for (const c of [A, B]) for (const dv of divs(c)) for (const [i, j] of m) wk.push(rev ? [dv[j], dv[i]] : [dv[i], dv[j]]);
      divRounds.push(wk);
    }
  }
  // 2 + 3. a whole division: 4 rounds, two home and two away for everyone
  const full = (X, Y) => [0, 1, 2, 3].map((r) => X.map((x, i) => {
    const j = (i + r) % 4;
    return (i + j) % 2 ? [Y[j], x] : [x, Y[j]];
  }));
  const pairUp = () => { const o = shuffle([0, 1, 2, 3]); return [[o[0], o[1]], [o[2], o[3]]]; };
  const intraPairs = { [A]: pairUp(), [B]: pairUp() };
  const intra = [[], [], [], []];
  for (const c of [A, B]) for (const [x, y] of intraPairs[c]) full(divs(c)[x], divs(c)[y]).forEach((wk, w) => intra[w].push(...wk));
  const p = shuffle([0, 1, 2, 3]);
  const inter = [[], [], [], []];
  for (let i = 0; i < 4; i++) full(divs(A)[i], divs(B)[p[i]]).forEach((wk, w) => inter[w].push(...wk));
  // 4. same-place finishers of the other two divisions in the conference
  const place = [[], []];
  for (const c of [A, B]) {
    const [[d1, d2], [d3, d4]] = intraPairs[c];
    const dv = divs(c);
    for (let k = 0; k < 4; k++) {
      place[0].push([dv[d1][k], dv[d3][k]], [dv[d2][k], dv[d4][k]]);
      place[1].push([dv[d4][k], dv[d1][k]], [dv[d3][k], dv[d2][k]]);
    }
  }
  // 5. the 17th game: a same-place finisher from a different division of the other conference
  let q;
  do q = shuffle([0, 1, 2, 3]); while (q.some((v, i) => v === p[i]));
  const homeA = Math.random() < 0.5;
  const extra = [];
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 4; k++) {
      const a = divs(A)[i][k], b = divs(B)[q[i]][k];
      extra.push(homeA ? [a, b] : [b, a]);
    }
  }
  return arrangeWeeks([...divRounds, ...intra, ...inter, ...place, extra], teams.length);
}

/**
 * Put the 17 rounds in order and choose who hosts, without changing anyone's home-game count or the
 * home-and-away split against division rivals: no team plays more than 3 straight at home or on the
 * road (and 3 rarely), a division rematch is never the very next week, and the last week is all division
 * games. Rounds: 0-5 division (r and r+3 are the same pairings), 6-9 and 10-13 the whole-division blocks,
 * 14-15 same-place games, 16 the 17th game.
 */
function arrangeWeeks(all, n) {
  const R = all.length;
  const V = all.map((wk) => { const v = new Array(n); for (const [h, a] of wk) { v[h] = 1; v[a] = -1; } return v; });
  const twin = (r) => (r < 6 ? (r + 3) % 6 : -1);
  const flip = new Array(R).fill(1);
  let order = shuffle([...Array(R).keys()].filter((r) => r !== 3)).concat(3);
  // in a whole-division block every round is home for one side, away for the other: flip two opposite rounds
  const x0 = all[6][0][0], y0 = all[10][0][0];
  const block = (r) => (r >= 6 && r <= 9 ? [6, 7, 8, 9] : r >= 10 && r <= 13 ? [10, 11, 12, 13] : null);
  const cost = () => {
    let c = 0;
    for (let t = 0; t < n; t++) {
      let run = 0, prev = 0;
      for (const r of order) {
        const v = V[r][t] * flip[r];
        run = v === prev ? run + 1 : 1;
        prev = v;
        if (run === 3) c += 1;
        else if (run > 3) c += 25;
      }
    }
    for (let w = 1; w < R; w++) if (twin(order[w]) === order[w - 1]) c += 1000;
    if (order[R - 1] >= 6) c += 1000;
    return c;
  };
  let best = cost();
  for (let it = 0; it < 4000 && best > 0; it++) {
    const undo = [];
    const m = Math.random();
    if (m < 0.55) {
      const i = Math.floor(Math.random() * R), j = Math.floor(Math.random() * R);
      [order[i], order[j]] = [order[j], order[i]];
      undo.push(() => { [order[i], order[j]] = [order[j], order[i]]; });
    } else {
      const r = Math.floor(Math.random() * R);
      let rs;
      if (r < 6) rs = [r, twin(r)];
      else if (r >= 14 && r <= 15) rs = [14, 15];
      else if (r === 16) rs = [16];
      else {
        const b = block(r), ref = r <= 9 ? x0 : y0;
        const other = b.filter((q) => V[q][ref] * flip[q] !== V[r][ref] * flip[r]);
        rs = [r, other[Math.floor(Math.random() * other.length)]];
      }
      for (const q of rs) flip[q] = -flip[q];
      undo.push(() => { for (const q of rs) flip[q] = -flip[q]; });
    }
    const c = cost();
    if (c <= best) best = c;
    else for (const u of undo) u();
  }
  return order.map((r) => (flip[r] === 1 ? all[r] : all[r].map(([h, a]) => [a, h])));
}

export function createLeague(userTeam, settings) {
  const adj = DIFFICULTY[settings.difficulty] ?? 0;
  // Your team takes your home city's place in its division (that franchise isn't in the league as an opponent).
  const city = DIV_OF[settings.city] ? settings.city : pick(ALL_FRANCHISES);
  const teams = [userTeam];
  Object.assign(userTeam, { conf: DIV_OF[city].conf, div: DIV_OF[city].div, city });
  // Opponents' decades are weighted like spins, so recent eras show up more often.
  for (const fr of shuffle(ALL_FRANCHISES.filter((f) => f !== city))) teams.push(cpuTeam(teams.length, spinKey(franchiseKeys(fr)), adj));
  return {
    fmt: 'nfl',
    teams,
    weeks: nflSchedule(teams),
    results: [],
    week: 0,
    stats: {},
    teamStats: teams.map(() => ({ pf: 0, pa: 0, yds: 0, ydsA: 0, to: 0, toF: 0 })),
    log: [], // your games: {wk, round?, opp, home, us, them, ot, res, pog, lines}
    phase: 'regular',
    playoffs: null,
    difficulty: settings.difficulty,
    adj,
  };
}

/**
 * A season started before its level's strength changed plays its remaining games at the level's current strength
 * (opponents' ratings are worked out once, when the season starts). True if anything changed.
 */
export function syncDifficulty(league) {
  const adj = DIFFICULTY[league.difficulty] ?? 0;
  if (league.adj === adj) return false;
  for (const t of league.teams) if (!t.user) t.r = teamRatings(t.lineup, adj);
  league.adj = adj;
  return true;
}

function addStats(league, box, playoff) {
  const target = playoff ? (league.pstats ||= {}) : league.stats;
  for (const [pid, s] of Object.entries(box.players)) {
    const t = (target[pid] ||= blankStats());
    for (const f of STAT_FIELDS) {
      if (f === 'fgLong' || f === 'rLong' || f === 'recLong') t[f] = Math.max(t[f], s[f]);
      else t[f] += s[f];
    }
  }
}

export function userGameThisWeek(league) {
  if (league.phase === 'regular') {
    const wk = league.weeks[league.week];
    if (!wk) return null;
    const g = wk.find((x) => x[0] === 0 || x[1] === 0);
    return { home: league.teams[g[0]], away: league.teams[g[1]], playoff: false };
  }
  if (league.phase === 'playoffs') {
    const po = league.playoffs;
    const g = po.pending.find((x) => x.h === 0 || x.a === 0);
    if (!g) return null;
    return { home: league.teams[g.h], away: league.teams[g.a], playoff: true, round: po.round, neutral: po.round === 3 };
  }
  return null;
}

function recordUserGame(league, game, res, extra) {
  const uHome = game.home.id === 0;
  const opp = uHome ? game.away : game.home;
  const us = res.score[uHome ? 0 : 1], them = res.score[uHome ? 1 : 0];
  // player of the game for each side + your players' lines
  const box = res.box.players;
  const all = [];
  for (const t of [game.home, game.away]) for (const p of rosterOf(t.lineup)) all.push({ p, team: t.id });
  all.sort((a, b) => impact(b.p, box[b.p.id]) - impact(a.p, box[a.p.id]));
  const pog = all[0] ? { id: all[0].p.id, name: all[0].p.name, g: all[0].p.g, team: all[0].team, s: box[all[0].p.id] } : null;
  const entry = {
    wk: extra.wk,
    round: extra.round,
    opp: opp.id,
    home: uHome,
    us,
    them,
    ot: res.ot,
    res: us > them ? 'W' : us < them ? 'L' : 'T',
    // biggest lead you held / biggest deficit you faced
    up: res.maxLead ? res.maxLead[uHome ? 0 : 1] : undefined,
    down: res.maxLead ? res.maxLead[uHome ? 1 : 0] : undefined,
    pog,
    box: Object.fromEntries(rosterOf((uHome ? game.home : game.away).lineup).map((p) => [p.id, box[p.id]])),
    ts: res.box.teams[uHome ? 0 : 1],
    tsOpp: res.box.teams[uHome ? 1 : 0],
  };
  league.log.push(entry);
  return entry;
}

function applyResult(league, h, a, res, playoff) {
  const ts = league.teamStats;
  if (!playoff) {
    ts[h].pf += res.score[0]; ts[h].pa += res.score[1];
    ts[a].pf += res.score[1]; ts[a].pa += res.score[0];
    ts[h].yds += res.box.teams[0].yds; ts[h].ydsA += res.box.teams[1].yds;
    ts[a].yds += res.box.teams[1].yds; ts[a].ydsA += res.box.teams[0].yds;
  }
  addStats(league, res.box, playoff);
}

/** Simulate the whole current week. If `userResult` is given it is used for your game. */
export function playWeek(league, userResult) {
  if (league.phase === 'regular') {
    const wk = league.weeks[league.week];
    const out = [];
    let userEntry = null;
    for (const [h, a] of wk) {
      const isUser = h === 0 || a === 0;
      const res = isUser && userResult ? userResult : simulateGame(league.teams[h], league.teams[a], { text: false });
      applyResult(league, h, a, res, false);
      out.push({ h, a, hs: res.score[0], as: res.score[1], ot: res.ot });
      if (isUser) userEntry = recordUserGame(league, { home: league.teams[h], away: league.teams[a] }, res, { wk: league.week + 1 });
    }
    league.results.push(out);
    league.week++;
    if (league.week >= league.weeks.length) startPlayoffs(league);
    return userEntry;
  }
  if (league.phase === 'playoffs') return playPlayoffRound(league, userResult);
  return null;
}

const pctOf = (w, l, t) => (w + t * 0.5) / Math.max(1, w + l + t);

/** Every team's record, with division / conference records and results against each opponent. */
function tallies(league) {
  const rows = league.teams.map((t) => ({
    id: t.id, conf: t.conf, div: t.div, w: 0, l: 0, t: 0, pf: league.teamStats[t.id].pf, pa: league.teamStats[t.id].pa,
    dw: 0, dl: 0, dt: 0, cw: 0, cl: 0, ct: 0, vs: {}, streak: '',
  }));
  const add = (r, o, k, sameDiv, sameConf) => {
    const s = (r.vs[o.id] ||= [0, 0, 0]);
    s[k]++;
    r[['w', 'l', 't'][k]]++;
    if (sameDiv) r[['dw', 'dl', 'dt'][k]]++;
    if (sameConf) r[['cw', 'cl', 'ct'][k]]++;
  };
  for (const wk of league.results) {
    for (const g of wk) {
      const H = rows[g.h], A = rows[g.a];
      const sameConf = H.conf === A.conf, sameDiv = sameConf && !!H.div && H.div === A.div;
      const k = g.hs > g.as ? 0 : g.hs < g.as ? 1 : 2;
      add(H, A, k, sameDiv, sameConf);
      add(A, H, k === 2 ? 2 : 1 - k, sameDiv, sameConf);
    }
  }
  for (const r of rows) { r.pct = pctOf(r.w, r.l, r.t); r.dpct = pctOf(r.dw, r.dl, r.dt); r.cpct = pctOf(r.cw, r.cl, r.ct); }
  return rows;
}

/**
 * Order teams the way the league does: win percentage, then for teams level on that, head-to-head among
 * them, division record (within a division), conference record, point differential, points scored.
 */
function rankRows(rows, inDivision) {
  rows.sort((a, b) => b.pct - a.pct);
  const out = [];
  for (let i = 0; i < rows.length;) {
    let j = i;
    while (j < rows.length && rows[j].pct === rows[i].pct) j++;
    const grp = rows.slice(i, j);
    if (grp.length > 1) {
      for (const r of grp) {
        let w = 0, l = 0, t = 0;
        for (const o of grp) if (r.vs[o.id]) { w += r.vs[o.id][0]; l += r.vs[o.id][1]; t += r.vs[o.id][2]; }
        r.h2h = w + l + t ? pctOf(w, l, t) : 0.5;
      }
      grp.sort((a, b) => b.h2h - a.h2h || (inDivision ? b.dpct - a.dpct : 0) || b.cpct - a.cpct || (b.pf - b.pa) - (a.pf - a.pa) || b.pf - a.pf || a.id - b.id);
    }
    out.push(...grp);
    i = j;
  }
  return out;
}

export function standings(league, conf, div) {
  const rows = tallies(league);
  let list = conf ? rows.filter((r) => r.conf === conf) : rows;
  if (!league.fmt) return list.sort((a, b) => b.pct - a.pct || (b.pf - b.pa) - (a.pf - a.pa) || b.pf - a.pf);
  if (div) list = list.filter((r) => r.div === div);
  return rankRows(list, !!div);
}

/** A conference in seed order: the four division winners (1-4), then everyone else (5-7 are the wild cards). */
export function seedOrder(league, conf) {
  if (!league.fmt) return standings(league, conf).map((r) => r.id);
  const winners = rankRows(DIV_NAMES.map((d) => standings(league, conf, d)[0]), false);
  const won = new Set(winners.map((r) => r.id));
  return [...winners, ...standings(league, conf).filter((r) => !won.has(r.id))].map((r) => r.id);
}

export function record(league, id = 0) {
  const r = standings(league).find((x) => x.id === id);
  return r;
}

function startPlayoffs(league) {
  const seeds = {};
  for (const conf of ['AFC', 'NFC']) seeds[conf] = seedOrder(league, conf).slice(0, 7);
  league.phase = 'playoffs';
  league.playoffs = { seeds, round: 0, games: [], pending: [], alive: { AFC: [...seeds.AFC], NFC: [...seeds.NFC] }, champion: null };
  setupRound(league);
}

function seedOf(po, id) {
  for (const conf of ['AFC', 'NFC']) {
    const i = po.seeds[conf].indexOf(id);
    if (i >= 0) return i + 1;
  }
  return 99;
}

function setupRound(league) {
  const po = league.playoffs;
  po.pending = [];
  if (po.round <= 2) {
    for (const conf of ['AFC', 'NFC']) {
      const alive = [...po.alive[conf]].sort((a, b) => seedOf(po, a) - seedOf(po, b));
      if (po.round === 0) {
        // 1 seed bye; 2v7, 3v6, 4v5
        po.pending.push({ conf, h: alive[1], a: alive[6] }, { conf, h: alive[2], a: alive[5] }, { conf, h: alive[3], a: alive[4] });
      } else if (po.round === 1) {
        po.pending.push({ conf, h: alive[0], a: alive[3] }, { conf, h: alive[1], a: alive[2] });
      } else {
        po.pending.push({ conf, h: alive[0], a: alive[1] });
      }
    }
  } else {
    // Championship: AFC champ vs NFC champ, neutral site (list AFC first)
    po.pending.push({ conf: 'X', h: po.alive.AFC[0], a: po.alive.NFC[0] });
  }
}

function playPlayoffRound(league, userResult) {
  const po = league.playoffs;
  let userEntry = null;
  for (const g of po.pending) {
    const isUser = g.h === 0 || g.a === 0;
    const H = league.teams[g.h], A = league.teams[g.a];
    let res = isUser && userResult ? userResult : simulateGame(H, A, { text: false, playoff: true, neutral: po.round === 3 });
    applyResult(league, g.h, g.a, res, true);
    g.hs = res.score[0];
    g.as = res.score[1];
    g.ot = res.ot;
    g.round = po.round;
    const loser = g.hs > g.as ? g.a : g.h;
    if (po.round < 3) po.alive[g.conf] = po.alive[g.conf].filter((id) => id !== loser);
    else po.champion = g.hs > g.as ? g.h : g.a;
    po.games.push(g);
    if (isUser) {
      userEntry = recordUserGame(league, { home: H, away: A }, res, { round: po.round });
      if (po.round === 3) {
        // championship game MVP: best player on the winning side
        const win = po.champion;
        const box = res.box.players;
        const wt = league.teams[win];
        let best = null, bv = -1e9;
        for (const p of rosterOf(wt.lineup)) {
          const v = impact(p, box[p.id]) * (p.g === 'QB' ? 1.15 : 1);
          if (v > bv) { bv = v; best = p; }
        }
        po.finalMvp = best ? { id: best.id, name: best.name, g: best.g, team: win, s: box[best.id] } : null;
      }
    } else if (po.round === 3) {
      const win = po.champion;
      const wt = league.teams[win];
      const box = res.box.players;
      let best = null, bv = -1e9;
      for (const p of rosterOf(wt.lineup)) { const v = impact(p, box[p.id]); if (v > bv) { bv = v; best = p; } }
      po.finalMvp = best ? { id: best.id, name: best.name, g: best.g, team: win, s: box[best.id] } : null;
    }
  }
  po.round++;
  if (po.round > 3) league.phase = 'done';
  else setupRound(league);
  return userEntry;
}

export function userHasBye(league) {
  const po = league.playoffs;
  return league.phase === 'playoffs' && po.round === 0 && (po.seeds.AFC[0] === 0 || po.seeds.NFC[0] === 0);
}

export function userAlive(league) {
  if (league.phase !== 'playoffs') return false;
  const po = league.playoffs;
  return po.alive.AFC.includes(0) || po.alive.NFC.includes(0);
}

export function userSeed(league) {
  if (!league.playoffs) return null;
  const s = seedOf(league.playoffs, 0);
  return s === 99 ? null : s;
}

/** How far you got: 'champion' | round index eliminated (0..3) | 'missed' */
export function userFinish(league) {
  const po = league.playoffs;
  if (!po) return null;
  if (seedOf(po, 0) === 99) return { code: 'missed', text: 'Missed the playoffs' };
  if (po.champion === 0) return { code: 'champion', text: 'Champions' };
  const lost = po.games.find((g) => (g.h === 0 || g.a === 0) && ((g.h === 0 && g.hs < g.as) || (g.a === 0 && g.as < g.hs)));
  if (lost) return { code: 'r' + lost.round, round: lost.round, text: lost.round === 3 ? 'Lost the Championship Game' : `Lost in the ${ROUND_NAMES[lost.round]}` };
  return { code: 'alive', text: 'Still alive' };
}

// ------------------------------------------------------------------ awards
function teamWins(league) {
  const m = {};
  for (const r of standings(league)) m[r.id] = r;
  return m;
}

function allPlayers(league) {
  const out = [];
  for (const t of league.teams) for (const p of rosterOf(t.lineup)) out.push({ p, team: t.id });
  return out;
}

const offScore = (s) => s.pYds / 25 + s.pTD * 4 - s.pInt * 2 + s.rYds / 10 + s.rTD * 6 + s.recYds / 10 + s.recTD * 6;
const defScore = (s) => s.tkl * 0.6 + s.sck * 5 + s.dInt * 6 + s.dTD * 8 + s.ff * 3.5;

export function computeAwards(league) {
  const W = teamWins(league);
  const S = league.stats;
  const pool = allPlayers(league).map((x) => ({ ...x, s: S[x.p.id] || blankStats() }));
  const posMul = { QB: 1.0, RB: 0.92, WR: 0.8, TE: 0.72, DE: 0.62, DT: 0.6, LB: 0.58, CB: 0.6, S: 0.58, DL: 0.62, DB: 0.6, OL: 0, ST: 0 };
  const by = (fn) => pool.map((x) => ({ ...x, v: fn(x) })).sort((a, b) => b.v - a.v);
  const mvpList = by((x) => (offScore(x.s) + (DEF_GROUPS.includes(x.p.g) ? defScore(x.s) * 2.2 : 0)) * (posMul[x.p.g] ?? 0) + W[x.team].w * 9);
  const opoyList = by((x) => (['QB', 'RB', 'WR', 'TE'].includes(x.p.g) ? offScore(x.s) * (x.p.g === 'QB' ? 0.78 : 1) : -1));
  const dpoyList = by((x) => (DEF_GROUPS.includes(x.p.g) ? defScore(x.s) + x.p.ovr * 0.15 : -1));
  const pack = (x) => ({ id: x.p.id, name: x.p.name, g: x.p.g, sub: x.p.sub, team: x.team, s: x.s, from: x.p.from });
  const mvp = pack(mvpList[0]);
  const opoy = pack(opoyList[0].id === mvp.id ? opoyList[0] : opoyList[0]);
  const dpoy = pack(dpoyList[0]);

  // All-Pro: best per group (a season from an older version has DL and DB instead of DE/DT and CB/S)
  const allPro = {};
  for (const g of ALL_GROUPS) {
    const cands = pool.filter((x) => x.p.g === g);
    let fn;
    if (['QB', 'RB', 'WR', 'TE'].includes(g)) fn = (x) => offScore(x.s) + x.p.ovr * 0.3;
    else if (DEF_GROUPS.includes(g)) fn = (x) => defScore(x.s) + x.p.ovr * 0.4;
    else if (g === 'OL') fn = (x) => x.p.ovr * 2 + (league.teamStats[x.team].yds / 300) + W[x.team].w;
    else fn = (x) => x.p.ovr + x.s.fgm * 0.4 + x.s.retTD * 4 + (x.s.punts ? (x.s.puntYds / x.s.punts - 42) : 0);
    cands.sort((a, b) => fn(b) - fn(a));
    if (cands[0]) allPro[g] = pack(cands[0]);
  }
  return { mvp, opoy, dpoy, allPro, finalMvp: league.playoffs && league.playoffs.finalMvp };
}

export function leaders(league, field, n = 5, filterG) {
  const S = league.stats;
  return allPlayers(league)
    .filter((x) => !filterG || filterG.includes(x.p.g))
    .map((x) => ({ ...x, v: (S[x.p.id] || {})[field] || 0 }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, n);
}

export function strengthLabel(ovr) {
  return ovr >= 93 ? 'Juggernaut' : ovr >= 89 ? 'Contender' : ovr >= 85 ? 'Playoff team' : ovr >= 81 ? 'Bubble' : 'Rebuilding';
}

export { clamp };

// League: 32 teams (you + 31 historic team-decades), 17-week schedule, standings, playoffs, awards.
import { TEAM_KEYS, ALL_FRANCHISES, FRANCHISES, teamInfo, bestLineup, GROUPS, playersFor, franchiseKeys, spinKey } from '../db.js';
import { teamRatings } from './ratings.js';
import { simulateGame, blankStats, STAT_FIELDS, impact } from './engine.js';
import { shuffle, pick, clamp } from '../util.js';

// Boost to every computer team's ratings. Rookie is the way in (a sensible draft wins a title ~15% of the time);
// each title unlocks the next level, and they get steep: on G.O.A.T. even a perfect draft wins ~1% of the time.
export const DIFFICULTY = { rookie: -2.5, pro: 1, legend: 3, goat: 5.5 };
export const LEVELS = ['rookie', 'pro', 'legend', 'goat'];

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
    label: t.label,
    lineup,
    r: teamRatings(lineup, adj),
  };
}

/** Round-robin "circle" method -> 31 rounds; we use 17 of them. */
function roundRobin(n) {
  const ids = [...Array(n).keys()];
  const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const games = [];
    for (let i = 0; i < n / 2; i++) {
      const a = ids[i], b = ids[n - 1 - i];
      games.push((r + i) % 2 ? [a, b] : [b, a]);
    }
    rounds.push(games);
    ids.splice(1, 0, ids.pop());
  }
  return rounds;
}

export function createLeague(userTeam, settings) {
  const adj = DIFFICULTY[settings.difficulty] ?? 0;
  const frs = shuffle([...ALL_FRANCHISES]);
  const replaced = frs.pop(); // your team takes this franchise's conference slot
  const teams = [userTeam];
  userTeam.conf = FRANCHISES[replaced].conf;
  // Opponents' decades are weighted like spins, so recent eras show up more often.
  for (const fr of frs) teams.push(cpuTeam(teams.length, spinKey(franchiseKeys(fr)), adj));
  // Schedule: shuffle ids so the round-robin pairings are random, pick 17 rounds.
  const order = shuffle([...Array(32).keys()]);
  const rr = roundRobin(32).map((g) => g.map(([a, b]) => [order[a], order[b]]));
  const weeks = shuffle(rr).slice(0, 17);
  // Balance user's home/away: alternate.
  let home = Math.random() < 0.5;
  for (const wk of weeks) {
    for (const g of wk) {
      if (g[0] === 0 || g[1] === 0) {
        const opp = g[0] === 0 ? g[1] : g[0];
        g[0] = home ? 0 : opp;
        g[1] = home ? opp : 0;
        home = !home;
      }
    }
  }
  return {
    teams,
    weeks,
    results: [],
    week: 0,
    stats: {},
    teamStats: teams.map(() => ({ pf: 0, pa: 0, yds: 0, ydsA: 0, to: 0, toF: 0 })),
    log: [], // your games: {wk, round?, opp, home, us, them, ot, res, pog, lines}
    phase: 'regular',
    playoffs: null,
    difficulty: settings.difficulty,
  };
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
  for (const t of [game.home, game.away]) for (const g of GROUPS) if (t.lineup[g]) all.push({ p: t.lineup[g], team: t.id });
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
    box: Object.fromEntries(GROUPS.filter((g) => game.home.id === 0 ? game.home.lineup[g] : game.away.lineup[g]).map((g) => {
      const p = (uHome ? game.home : game.away).lineup[g];
      return [p.id, box[p.id]];
    })),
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

export function standings(league, conf) {
  const rows = league.teams.map((t) => ({ id: t.id, w: 0, l: 0, t: 0, pf: league.teamStats[t.id].pf, pa: league.teamStats[t.id].pa, conf: t.conf, streak: '' }));
  for (const wk of league.results) {
    for (const g of wk) {
      const H = rows[g.h], A = rows[g.a];
      if (g.hs > g.as) { H.w++; A.l++; } else if (g.hs < g.as) { A.w++; H.l++; } else { H.t++; A.t++; }
    }
  }
  for (const r of rows) r.pct = (r.w + r.t * 0.5) / Math.max(1, r.w + r.l + r.t);
  const list = conf ? rows.filter((r) => r.conf === conf) : rows;
  return list.sort((a, b) => b.pct - a.pct || (b.pf - b.pa) - (a.pf - a.pa) || b.pf - a.pf);
}

export function record(league, id = 0) {
  const r = standings(league).find((x) => x.id === id);
  return r;
}

function startPlayoffs(league) {
  const seeds = {};
  for (const conf of ['AFC', 'NFC']) seeds[conf] = standings(league, conf).slice(0, 7).map((r) => r.id);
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
        for (const gg of GROUPS) {
          const p = wt.lineup[gg];
          if (!p) continue;
          const v = impact(p, box[p.id]) * (gg === 'QB' ? 1.15 : 1);
          if (v > bv) { bv = v; best = p; }
        }
        po.finalMvp = best ? { id: best.id, name: best.name, g: best.g, team: win, s: box[best.id] } : null;
      }
    } else if (po.round === 3) {
      const win = po.champion;
      const wt = league.teams[win];
      const box = res.box.players;
      let best = null, bv = -1e9;
      for (const gg of GROUPS) { const p = wt.lineup[gg]; if (p) { const v = impact(p, box[p.id]); if (v > bv) { bv = v; best = p; } } }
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
  for (const t of league.teams) for (const g of GROUPS) if (t.lineup[g]) out.push({ p: t.lineup[g], team: t.id });
  return out;
}

const offScore = (s) => s.pYds / 25 + s.pTD * 4 - s.pInt * 2 + s.rYds / 10 + s.rTD * 6 + s.recYds / 10 + s.recTD * 6;
const defScore = (s) => s.tkl * 0.6 + s.sck * 5 + s.dInt * 6 + s.dTD * 8 + s.ff * 3.5;

export function computeAwards(league) {
  const W = teamWins(league);
  const S = league.stats;
  const pool = allPlayers(league).map((x) => ({ ...x, s: S[x.p.id] || blankStats() }));
  const posMul = { QB: 1.0, RB: 0.92, WR: 0.8, TE: 0.72, DL: 0.62, LB: 0.58, DB: 0.6, OL: 0, ST: 0 };
  const by = (fn) => pool.map((x) => ({ ...x, v: fn(x) })).sort((a, b) => b.v - a.v);
  const mvpList = by((x) => (offScore(x.s) + (['DL', 'LB', 'DB'].includes(x.p.g) ? defScore(x.s) * 2.2 : 0)) * (posMul[x.p.g] ?? 0) + W[x.team].w * 9);
  const opoyList = by((x) => (['QB', 'RB', 'WR', 'TE'].includes(x.p.g) ? offScore(x.s) * (x.p.g === 'QB' ? 0.78 : 1) : -1));
  const dpoyList = by((x) => (['DL', 'LB', 'DB'].includes(x.p.g) ? defScore(x.s) + x.p.ovr * 0.15 : -1));
  const pack = (x) => ({ id: x.p.id, name: x.p.name, g: x.p.g, sub: x.p.sub, team: x.team, s: x.s, from: x.p.from });
  const mvp = pack(mvpList[0]);
  const opoy = pack(opoyList[0].id === mvp.id ? opoyList[0] : opoyList[0]);
  const dpoy = pack(dpoyList[0]);

  // All-Pro: best per group
  const allPro = {};
  for (const g of GROUPS) {
    const cands = pool.filter((x) => x.p.g === g);
    let fn;
    if (['QB', 'RB', 'WR', 'TE'].includes(g)) fn = (x) => offScore(x.s) + x.p.ovr * 0.3;
    else if (['DL', 'LB', 'DB'].includes(g)) fn = (x) => defScore(x.s) + x.p.ovr * 0.4;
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
  return ovr >= 92 ? 'Juggernaut' : ovr >= 88 ? 'Contender' : ovr >= 84 ? 'Playoff team' : ovr >= 80 ? 'Bubble' : 'Rebuilding';
}

export { clamp };

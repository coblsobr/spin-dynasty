// Achievements: earned in games, seasons and drafts. Each one counts how many times you've done it
// (store.meta.ach = { id: times }). The checks are plain functions of a game entry, a finished season
// summary or a drafted lineup, so finished seasons from before achievements existed are credited too.
import { store } from './store.js';
import { SLOTS } from './db.js';
import { lineupOvr } from './sim/ratings.js';

export const SECTIONS = [
  ['game', 'Games'],
  ['player', 'Big days'],
  ['season', 'Seasons'],
  ['draft', 'Drafts'],
];

export const ACH = [
  // ---- single games
  { id: 'comeback', sec: 'game', icon: 'bolt', name: 'Comeback Kids', desc: 'Win after trailing by 21 or more' },
  { id: 'rally', sec: 'game', icon: 'bolt', name: 'Rally', desc: 'Win after trailing by 14 or more' },
  { id: 'otwin', sec: 'game', icon: 'clock', name: 'Sudden Death', desc: 'Win in overtime' },
  { id: 'tie', sec: 'game', icon: 'equal', name: 'Kiss Your Sister', desc: 'Finish a game tied' },
  { id: 'squeaker', sec: 'game', icon: 'check', name: 'By a Hair', desc: 'Win by exactly one point' },
  { id: 'shutout', sec: 'game', icon: 'shield', name: 'Shutout', desc: "Win without allowing a point" },
  { id: 'rout', sec: 'game', icon: 'flame', name: 'Mercy Rule', desc: 'Win by 35 or more' },
  { id: 'fifty', sec: 'game', icon: 'flame', name: 'Half a Hundred', desc: 'Score 50 or more points' },
  { id: 'giant', sec: 'game', icon: 'star', name: 'Giant Killer', desc: 'Beat a team rated 5+ higher than you' },
  { id: 'collapse', sec: 'game', icon: 'slump', name: 'Choke Job', desc: 'Lose after leading by 21 or more', bad: true },
  { id: 'blanked', sec: 'game', icon: 'zero', name: 'Blanked', desc: 'Get shut out', bad: true },
  // ---- one player's big day
  { id: 'airraid', sec: 'player', icon: 'ball', name: 'Air Raid', desc: 'Your QB throws 5+ touchdowns in a game' },
  { id: 'ground', sec: 'player', icon: 'ball', name: 'Ground and Pound', desc: 'A player runs for 200+ yards in a game' },
  { id: 'deep', sec: 'player', icon: 'ball', name: 'Deep Threat', desc: 'A player catches 200+ yards in a game' },
  { id: 'housecall', sec: 'player', icon: 'bolt', name: 'House Call', desc: 'Your defense or return man scores a touchdown' },
  { id: 'fivek', sec: 'player', icon: 'star', name: '5,000-Yard Club', desc: 'Your QB passes for 5,000 yards in a season' },
  { id: 'twok', sec: 'player', icon: 'star', name: '2K Club', desc: 'A player runs for 2,000 yards in a season' },
  { id: 'mvp', sec: 'player', icon: 'crown', name: 'MVP', desc: 'One of your players is named MVP' },
  { id: 'sweep', sec: 'player', icon: 'crown', name: 'Trophy Case', desc: 'Your players win MVP, OPOY and DPOY in one season' },
  { id: 'allpro', sec: 'player', icon: 'star', name: 'All-Pro Factory', desc: '4 or more of your players make All-Pro' },
  // ---- whole seasons
  { id: 'perfect', sec: 'season', icon: 'trophy', name: 'Perfect Season', desc: 'Win every game, title included' },
  { id: 'unbeaten', sec: 'season', icon: 'check', name: '17-0', desc: 'Win every regular-season game' },
  { id: 'winless', sec: 'season', icon: 'zero', name: '0-17', desc: 'Lose every regular-season game', bad: true },
  { id: 'champ', sec: 'season', icon: 'trophy', name: 'Champions', desc: 'Win the Championship Game' },
  { id: 'champ_rookie', sec: 'season', icon: 'trophy', name: 'Rookie Champion', desc: 'Win a title on Rookie' },
  { id: 'champ_pro', sec: 'season', icon: 'trophy', name: 'Pro Champion', desc: 'Win a title on Pro' },
  { id: 'champ_legend', sec: 'season', icon: 'trophy', name: 'Legend Champion', desc: 'Win a title on Legend' },
  { id: 'champ_goat', sec: 'season', icon: 'crown', name: 'G.O.A.T. Champion', desc: 'Win a title on G.O.A.T.' },
  { id: 'cinderella', sec: 'season', icon: 'star', name: 'Cinderella', desc: 'Win the title as a wild card (5, 6 or 7 seed)' },
  { id: 'underdog', sec: 'season', icon: 'star', name: 'Against All Odds', desc: 'Win the title with a team rated 88 or lower' },
  { id: 'divchamp', sec: 'season', icon: 'shield', name: 'Division Champs', desc: 'Win your division' },
  { id: 'divsweep', sec: 'season', icon: 'check', name: 'Division Sweep', desc: 'Win all 6 division games' },
  { id: 'topseed', sec: 'season', icon: 'check', name: 'Top Seed', desc: 'Earn the #1 seed and a bye' },
  { id: 'soclose', sec: 'season', icon: 'slump', name: 'So Close', desc: 'Lose the Championship Game', bad: true },
  { id: 'missed', sec: 'season', icon: 'calendar', name: 'Wait Till Next Year', desc: 'Miss the playoffs', bad: true },
  // ---- drafts
  { id: 'juggernaut', sec: 'draft', icon: 'bolt', name: 'Juggernaut', desc: 'Draft a team rated 93 or higher' },
  { id: 'allstars', sec: 'draft', icon: 'star', name: 'No Weak Links', desc: 'Every player you draft is rated 89+' },
  { id: 'timetravel', sec: 'draft', icon: 'respin', name: 'Time Traveler', desc: 'Draft players from all six decades' },
  { id: 'hometown', sec: 'draft', icon: 'roster', name: 'Hometown Crew', desc: 'Draft 3 players from the same franchise' },
  { id: 'blind', sec: 'draft', icon: 'scout', name: 'Blind Faith', desc: 'Finish a draft without using a scout' },
];
export const BY_ID = Object.fromEntries(ACH.map((a) => [a.id, a]));

// ------------------------------------------------------------------ checks
/** Achievements from one of your games. `me`/`opp` are the teams (with .r.ovr and .lineup). */
export function gameAch(e, me, opp) {
  const out = [];
  const W = e.res === 'W', L = e.res === 'L';
  const margin = e.us - e.them;
  if (W && e.down >= 21) out.push('comeback');
  if (W && e.down >= 14) out.push('rally');
  if (W && e.ot) out.push('otwin');
  if (e.res === 'T') out.push('tie');
  if (W && margin === 1) out.push('squeaker');
  if (W && e.them === 0) out.push('shutout');
  if (W && margin >= 35) out.push('rout');
  if (e.us >= 50) out.push('fifty');
  if (W && me && opp && opp.r.ovr - me.r.ovr >= 5) out.push('giant');
  if (L && e.up >= 21) out.push('collapse');
  if (e.us === 0) out.push('blanked');
  if (me && e.box) {
    const lines = Object.values(me.lineup).filter(Boolean).map((p) => [p, e.box[p.id]]).filter(([, s]) => s);
    if (lines.some(([p, s]) => p.g === 'QB' && s.pTD >= 5)) out.push('airraid');
    if (lines.some(([, s]) => s.rYds >= 200)) out.push('ground');
    if (lines.some(([, s]) => s.recYds >= 200)) out.push('deep');
    if (lines.some(([, s]) => s.dTD > 0 || s.retTD > 0)) out.push('housecall');
  }
  return out;
}

/** Game achievements that can be read from a saved season's game list (no box scores or lead swings). */
function summaryGameAch(g) {
  return gameAch({ ...g, down: 0, up: 0, box: null }, null, null);
}

/** Achievements from a finished season summary (see recap.buildSummary). */
export function seasonAch(s) {
  const out = [];
  const champ = s.finish === 'champion';
  if (s.perfect) out.push('perfect');
  if (s.rec.w === 17) out.push('unbeaten');
  if (s.rec.l === 17) out.push('winless');
  if (champ) {
    out.push('champ', 'champ_' + (s.difficulty || 'pro'));
    if (s.seed >= 5) out.push('cinderella');
    if (s.ovr <= 88) out.push('underdog');
  }
  if (s.divWin) out.push('divchamp');
  if (s.divRec && s.divRec.w === 6) out.push('divsweep');
  if (s.seed === 1) out.push('topseed');
  if (s.finish === 'r3') out.push('soclose');
  if (s.finish === 'missed') out.push('missed');
  const st = Object.values(s.stats || {}).filter(Boolean);
  const qb = s.roster.find((p) => p.g === 'QB');
  const qs = qb && s.stats && s.stats[qb.id];
  if (qs && qs.pYds >= 5000) out.push('fivek');
  if (st.some((x) => x.rYds >= 2000)) out.push('twok');
  const aw = s.awards || {};
  if (aw.mvp && aw.mvp.mine) out.push('mvp');
  if (aw.mvp && aw.mvp.mine && aw.opoy && aw.opoy.mine && aw.dpoy && aw.dpoy.mine) out.push('sweep');
  if ((s.allPro || []).length >= 4) out.push('allpro');
  return out;
}

/**
 * Achievements from a completed draft: `slots` is the roster by spot, `scoutsLeft` how many scouts went unused out of
 * the `scoutsGiven` the level gave (a level with none can't earn Blind Faith).
 */
export function draftAch(slots, scoutsLeft, scoutsGiven = 3) {
  const out = [];
  const ps = Object.values(slots).filter(Boolean);
  if (SLOTS.some((s) => !slots[s])) return out;
  if (lineupOvr(slots) >= 93) out.push('juggernaut');
  if (ps.every((p) => p.ovr >= 89)) out.push('allstars');
  const decades = new Set(ps.map((p) => String(p.from).slice(-4)));
  if (decades.size >= 6) out.push('timetravel');
  const fr = {};
  for (const p of ps) { const f = String(p.from).slice(0, -4); fr[f] = (fr[f] || 0) + 1; }
  if (Object.values(fr).some((n) => n >= 3)) out.push('hometown');
  if (scoutsLeft !== undefined && scoutsGiven > 0 && scoutsLeft >= scoutsGiven) out.push('blind');
  return out;
}

// ------------------------------------------------------------------ counting
function counts() {
  return (store.meta.ach ||= {});
}

/** Count earned achievements; returns the ids (for the "unlocked" banner). */
export function grant(ids) {
  if (!ids.length) return ids;
  const c = counts();
  for (const id of ids) c[id] = (c[id] || 0) + 1;
  store.meta.achNew = [...new Set([...(store.meta.achNew || []), ...ids])];
  store.saveMeta();
  return ids;
}

export function timesEarned(id) {
  return counts()[id] || 0;
}

export function progress() {
  const c = counts();
  const earned = ACH.filter((a) => c[a.id]).length;
  const total = ACH.reduce((n, a) => n + (c[a.id] || 0), 0);
  return { earned, of: ACH.length, total };
}

/**
 * Credit any of your games in the current season that haven't been checked yet (each entry is marked,
 * so a game is never counted twice). Returns the newly earned ids.
 */
export function scanGames(league) {
  if (!league) return [];
  const me = league.teams[0];
  const got = [];
  for (const e of league.log) {
    if (e.ach) continue;
    e.ach = gameAch(e, me, league.teams[e.opp]);
    got.push(...e.ach);
  }
  return got.length ? grant(got) : got;
}

/** Draft achievements for the current run (once). */
export function scanDraft(run) {
  if (!run || run.achDraft || !run.draft) return [];
  run.achDraft = true;
  const d = run.draft;
  // a dev-mode draft saw every rating, so it doesn't count as drafting blind
  return grant(draftAch(d.slots, d.dev ? undefined : d.scouts, d.scoutsMax ?? 3));
}

/** One-time credit for seasons finished before achievements existed. */
export function migrate() {
  const m = store.meta;
  if (m.achV) return;
  m.ach ||= {};
  const c = m.ach;
  const add = (ids) => { for (const id of ids) c[id] = (c[id] || 0) + 1; };
  for (const s of store.history) {
    add(seasonAch(s));
    for (const g of s.games || []) add(summaryGameAch(g));
    if (s.roster) add(draftAch(s.roster.map((p) => ({ ...p, from: p.from })), undefined));
  }
  m.achV = 1;
  // A season already saved to history was just credited above: don't count it again.
  const run = store.run;
  if (run && run.saved) {
    run.achDraft = true;
    if (run.league) for (const e of run.league.log) e.ach ||= [];
    store.saveRun();
  }
  store.saveMeta();
}

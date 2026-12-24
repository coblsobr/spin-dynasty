// Achievements: earned in games, seasons and drafts. Each one counts how many times you've done it
// (store.meta.ach = { id: times }). The checks are plain functions of a game entry, a finished season
// summary or a drafted lineup, so finished seasons from before achievements existed are credited too.
// Milestones (a career total, a number of titles) are earned once.
import { store } from './store.js';
import { SLOTS, rankOf } from './db.js';
import { lineupOvr, teamRatings } from './sim/ratings.js';
import { gameMarks } from './sim/summary.js';

export const SECTIONS = [
  ['theme', 'Themes'],
  ['game', 'Games'],
  ['player', 'Big days'],
  ['season', 'Seasons'],
  ['stats', 'Big seasons'],
  ['title', 'Championships'],
  ['draft', 'Drafts'],
  ['career', 'Career'],
  ['days', 'Game days'],
  ['collect', 'Collecting'],
];

// Kept short on purpose: one achievement per idea, the hard or the funny version of it. Each unlocks something for
// your player card: a title (t), an emblem (e) or a background (s), drawn in src/cards; the biggest unlock two or
// three. `bad` ones are for things that go wrong. The Themes section unlocks the game's other looks (src/themes.js):
// `need` is how many times the thing has to be done, shown as a progress bar.
const list = [];
let section = '';
const A = (id, icon, name, desc, { t, e, s, bad } = {}) =>
  list.push({ id, sec: section, icon, name, desc, ...(t && { title: t }), ...(e && { emblem: e }), ...(s && { style: s }), ...(bad && { bad }) });
const T = (theme, icon, name, need, desc) => list.push({ id: 't_' + theme, sec: 'theme', icon, name, desc, theme, need });

// Each asks for something different, so no single game or season unlocks a pile of them (tools/theme_test.mjs plays
// careers to check). Half reward years of play, half are one hard feat.
T('snow', 'shield', 'Frozen Solid', 1, 'Win a playoff game where neither team scores more than 17');
T('groovy', 'respin', 'Far Out', 1, 'Win a title with 3 or more players from the 1970s');
T('tailgate', 'calendar', 'Season Tickets', 6, 'Win a game on 6 different Sundays');
T('comic', 'flame', 'Ka-Boom!', 1, 'Your RB, WR and TE each break a play of 50+ yards in one game');
T('waxpack', 'roster', 'Complete the Set', 50, 'Draft 50 different players from the all-time top 10 at their position');
T('pocket', 'play', 'Glued to the Screen', 30, 'Watch 30 games live from kickoff to the final whistle');
T('retropc', 'check', 'No Error Messages', 5, 'Go 5 games in a row without a turnover in one season');
T('varsity', 'roster', 'Hometown Heroes', 3, "Win 3 titles with a player from your home city's team");
T('leather', 'ball', 'Cloud of Dust', 10, 'Win 10 games without throwing a touchdown pass');
T('chalk', 'scout', 'By the Book', 3, 'Win 3 titles on Legend without using a scout or a re-spin');
T('synthwave', 'bolt', 'Never Look Back', 1, 'Win a title on Pro or harder without ever trailing in the playoffs');
T('haunted', 'star', 'Back from the Dead', 1, 'Win a title after losing 2 games in a row that season');
T('arcade', 'flame', 'High Score', 25, 'Score 50 or more points in 25 different games');
T('jumbotron', 'ledger', 'Every Which Way', 250, 'Win by 250 different final scores');
T('gold', 'crown', 'Bronze Bust', 3, 'Win 3 titles on G.O.A.T.');

section = 'game';
A('comeback', 'bolt', 'Comeback Kids', 'Win after trailing by 21 or more', { t: 'Never Out of It', e: 'phoenix', s: 'flames' });
A('otwin', 'clock', 'Sudden Death', 'Win in overtime', { s: 'lights' });
A('shootout', 'bolt', 'Shootout', 'Win a game where both teams score 35 or more', { e: 'popcorn' });
A('rout50', 'flame', 'Call Off the Dogs', 'Win by 50 or more', { e: 'monster', s: 'lava' });
A('sixty', 'flame', 'Broken Scoreboard', 'Score 60 or more points', { s: 'neon' });
A('shutout', 'shield', 'Shutout', 'Win without allowing a point', { s: 'brick' });
A('allkicks', 'check', 'Three at a Time', 'Win without scoring a touchdown', { t: 'Three at a Time' });
A('giant', 'star', 'Giant Killer', 'Beat a team rated 5+ higher than you', { t: 'Giant Killer', e: 'dino' });
A('answer', 'star', 'The Answer', 'Win with exactly 42 points', { t: 'The Answer Is 42', s: 'stars' });
A('mirror', 'star', 'Mirror Image', 'Win by a score that mirrors itself, like 31-13', { s: 'chrome' });
A('tie', 'equal', 'Kiss Your Sister', 'Finish a game tied', { s: 'split' });
A('collapse', 'slump', 'Choke Job', 'Lose after leading by 21 or more', { t: 'Choke Artist', e: 'clown', bad: true });
A('blanked', 'zero', 'Blanked', 'Get shut out', { e: 'ghost', bad: true });

section = 'player';
A('airraid', 'ball', 'Air Raid', 'Your QB throws 5+ touchdowns in a game', { e: 'rocket' });
A('ground', 'ball', 'Ground and Pound', 'A player runs for 200+ yards in a game', { e: 'truck' });
A('fourtd', 'star', 'Feed Me', 'One player runs or catches 4+ touchdowns in a game', { e: 'hotdog' });
A('housecall', 'bolt', 'House Call', 'Your defense scores a touchdown', { s: 'endzone' });
A('sacks3', 'shield', 'Sack Lunch', 'One player gets 3+ sacks in a game', { t: 'Sack Lunch' });
A('int3', 'shield', 'No Fly Zone', 'One player gets 3+ interceptions in a game', { t: 'No Fly Zone' });
A('fg60', 'check', 'Say When', 'Make a field goal of 60+ yards', { s: 'turf' });
A('picks4', 'slump', 'Wrong Jersey', 'Your QB throws 4+ interceptions in a game', { t: 'Wrong Jersey', bad: true });

section = 'season';
A('perfect', 'trophy', 'Perfect Season', 'Win every game, title included', { t: 'Perfect', e: 'gem', s: 'diamond' });
A('unbeaten', 'check', '17-0', 'Win every regular-season game', { t: '17 and 0' });
A('divsweep', 'check', 'Division Sweep', 'Win all 6 division games', { e: 'broom' });
A('roadperfect', 'shield', 'Road Kings', 'Win every road game in a regular season', { s: 'road' });
A('cardiac', 'clock', 'Cardiac Kids', 'Win 4 games by 3 points or less in one season', { e: 'heart' });
A('slowstart', 'star', 'Relax', 'Make the playoffs after losing your first 2 games', { t: 'R-E-L-A-X' });
A('sneakin', 'check', 'Through the Back Door', 'Make the playoffs with 9 wins or fewer', { e: 'ninja' });
A('average', 'equal', 'Perfectly Average', 'Finish the regular season with exactly 8 wins', { t: 'Perfectly Average' });
A('soclose', 'slump', 'So Close', 'Lose the Championship Game', { s: 'storm', bad: true });
A('winless', 'zero', '0-17', 'Lose every regular-season game', { t: 'Tanking', e: 'tproll', bad: true });

section = 'stats';
A('fivek', 'star', '5,000-Yard Club', 'Your QB passes for 5,000 yards in a season', { s: 'aurora' });
A('twok', 'star', '2K Club', 'A player runs for 2,000 yards in a season', { e: 'train' });
A('sack17', 'shield', 'Nightmare Fuel', 'A player gets 17+ sacks in a season', { t: 'Nightmare Fuel', e: 'skull', s: 'haunted' });
A('pf650', 'flame', 'Pinball', 'Score 650+ points in a regular season', { s: 'bulbs' });
A('pa200', 'shield', 'Lockdown', 'Allow 200 or fewer points in a regular season', { s: 'stealth' });
A('mvp', 'crown', 'MVP', 'One of your players is named MVP', { e: 'star' });
A('sweep', 'crown', 'Trophy Case', 'Your players win MVP, OPOY and DPOY in one season', { t: 'Trophy Hog' });
A('allpro6', 'star', 'Everybody Eats', '6 or more of your players make All-Pro', { t: 'Everybody Eats' });

section = 'title';
A('champ_rookie', 'trophy', 'Rookie Champion', 'Win a title on Rookie', { e: 'sprout' });
A('champ_pro', 'trophy', 'Pro Champion', 'Win a title on Pro', { s: 'bronze' });
A('champ_legend', 'trophy', 'Legend Champion', 'Win a title on Legend', { t: 'Living Legend', e: 'crown', s: 'velvet' });
A('champ_goat', 'crown', 'G.O.A.T. Champion', 'Win a title on G.O.A.T.', { t: 'The G.O.A.T.', e: 'goat', s: 'gold' });
A('cinderella', 'star', 'Cinderella', 'Win the title as a wild card (5, 6 or 7 seed)', { t: 'Cinderella Story', e: 'pumpkin' });
A('underdog', 'star', 'Against All Odds', 'Win the title with a team rated 88 or lower', { t: 'Underdog', e: 'dog' });
A('titleot', 'clock', 'One for the Ages', 'Win the Championship Game in overtime', { s: 'holo' });
A('c283', 'bolt', '28-3', 'Win the Championship Game after trailing by 10 or more', { t: '28 to 3', s: 'scoreboard' });
A('threepeat', 'trophy', 'Three-Peat', 'Win titles in three seasons in a row', { t: 'Three-Peat', s: 'belt' });
A('titles10', 'trophy', 'Dynasty', 'Win 10 titles', { t: 'Dynasty', e: 'trophy' });
A('titles25', 'trophy', 'Need a Bigger Case', 'Win 25 titles', { e: 'chest', s: 'hoard' });
A('titlecities', 'trophy', 'Everybody Wants You', 'Win titles for 3 different home cities', { t: 'Gun for Hire' });

section = 'draft';
A('super95', 'bolt', 'Super Team', 'Draft a team rated 95 or higher', { t: 'Super Team', s: 'rainbow' });
A('topten', 'star', 'Who\'s Who', 'Draft 4 players ranked in the all-time top 10 at their position', { e: 'unicorn' });
A('blind', 'scout', 'Blind Faith', 'Finish a draft without using a scout', { e: 'glasses' });
A('timetravel', 'respin', 'Time Traveler', 'Draft players from all six decades', { t: 'Time Traveler', e: 'alien' });
A('hometown', 'roster', 'Hometown Crew', 'Draft 3 players from the same franchise', { s: 'jersey' });
A('defense', 'shield', 'Defense Wins Championships', 'Draft a defense rated 5+ higher than your offense', { t: 'Defense Wins Championships' });
A('fullback', 'ball', 'Fullback Dive', 'Draft a fullback', { t: 'Fullback Appreciation Society' });

section = 'career';
A('seasons10', 'calendar', 'Veteran', 'Finish 10 seasons', { s: 'lockers' });
A('seasons100', 'calendar', 'Fourth and Forever', 'Finish 100 seasons', { t: 'Fourth & Forever', s: 'sunset' });
A('drafted300', 'roster', 'Walking Encyclopedia', 'Draft 300 different players', { t: 'Walking Encyclopedia' });
A('fr32', 'roster', 'Shopping Around', 'Draft someone from all 32 franchises', { s: 'tag' });
A('tworings', 'crown', 'Ring Bearer', 'Win 2 titles with the same player', { e: 'ring' });

section = 'days';
A('late', 'clock', 'Past Your Bedtime', 'Finish a game between midnight and 5am', { t: 'Night Owl', e: 'moon' });
A('halloween', 'calendar', 'Trick Play', 'Win a game on Halloween', { s: 'leaves' });
A('turkeyday', 'calendar', 'Turkey Day', 'Win a game on Thanksgiving', { s: 'tartan' });
A('xmas', 'calendar', 'Holiday Special', 'Win a game on December 24 or 25', { e: 'tree' });
A('bigsunday', 'calendar', 'The Big One', 'Win a game on the second Sunday of February', { s: 'confetti' });

section = 'collect';
A('get50', 'medal', 'Captain', 'Earn 50 different achievements', { s: 'fireworks' });
A('getall', 'medal', 'Completionist', 'Earn every other achievement', { t: 'Completionist', e: 'statue' });

export const ACH = list;
export const BY_ID = Object.fromEntries(ACH.map((a) => [a.id, a]));

// Milestones: earned once, not counted again. Every other achievement counts how many times you've done it.
const ONCE = new Set(['threepeat', 'titles10', 'titles25', 'titlecities',
  ...ACH.filter((a) => ['theme', 'career', 'collect'].includes(a.sec)).map((a) => a.id)]);
export const isOnce = (id) => ONCE.has(id);

// The achievements from before 1.4 that are still here: seasons already played were credited with these, so only the
// rest are looked for when a save that old is opened.
const V1 = new Set(('comeback otwin tie shutout giant collapse blanked airraid ground housecall fivek twok mvp sweep perfect unbeaten winless '
  + 'champ_rookie champ_pro champ_legend champ_goat cinderella underdog divsweep soclose timetravel hometown blind').split(' '));

// ------------------------------------------------------------------ checks
/** Achievements from one of your games. `me`/`opp` are the teams (with .r.ovr and .lineup). */
export function gameAch(e, me, opp) {
  const out = [];
  const on = (ok, id) => { if (ok) out.push(id); };
  const W = e.res === 'W', L = e.res === 'L';
  const { us, them } = e;
  const margin = us - them;
  on(W && e.down >= 21, 'comeback');
  on(W && e.round === 3 && e.down >= 10, 'c283');
  on(W && e.ot, 'otwin');
  on(e.res === 'T', 'tie');
  on(W && them === 0, 'shutout');
  on(W && margin >= 50, 'rout50');
  on(us >= 60, 'sixty');
  on(W && us >= 35 && them >= 35, 'shootout');
  on(L && e.up >= 21, 'collapse');
  on(us === 0, 'blanked');
  // scores
  on(W && us === 42, 'answer');
  on(W && them >= 10 && us !== them && String(us) === String(them).split('').reverse().join(''), 'mirror');
  if (me && opp && me.r && opp.r) on(W && opp.r.ovr - me.r.ovr >= 5, 'giant');
  // needs box scores
  if (me && me.lineup && e.box) {
    const lines = Object.values(me.lineup).filter(Boolean).map((p) => [p, e.box[p.id]]).filter(([, s]) => s);
    const any = (f) => lines.some(([p, s]) => f(s, p));
    const at = (g) => lines.filter(([p]) => p.g === g).map(([, s]) => s);
    const run = (s) => s.rTD + s.recTD;
    const tds = lines.reduce((n, [, s]) => n + run(s) + s.dTD + s.retTD, 0);
    const fgs = lines.reduce((n, [, s]) => n + s.fgm, 0);
    on(W && !tds && fgs > 0 && us - fgs * 3 < 6, 'allkicks');
    const qb = at('QB')[0];
    if (qb) {
      on(qb.pTD >= 5, 'airraid');
      on(qb.pInt >= 4, 'picks4');
    }
    on(any((s) => s.rYds >= 200), 'ground');
    on(any((s) => run(s) >= 4), 'fourtd');
    on(['RB', 'WR', 'TE'].every((g) => at(g).some((s) => Math.max(s.rLong || 0, s.recLong || 0) >= 50)), 't_comic');
    on(any((s) => s.dTD > 0 || s.retTD > 0), 'housecall');
    on(any((s) => s.sck >= 3), 'sacks3');
    on(any((s) => s.dInt >= 3), 'int3');
    on(any((s) => s.fgLong >= 60), 'fg60');
  }
  return out;
}

/** Achievements for when a game was played (your phone's clock), checked as the game ends. */
export function dayAch(e, now = new Date()) {
  const out = [];
  const day = now.getDay(), hour = now.getHours(), date = now.getDate(), month = now.getMonth() + 1;
  if (hour < 5) out.push('late');
  if (e.res !== 'W') return out;
  if (month === 11 && day === 4 && date >= 22 && date <= 28) out.push('turkeyday');
  if (month === 12 && (date === 24 || date === 25)) out.push('xmas');
  if (month === 10 && date === 31) out.push('halloween');
  if (month === 2 && day === 0 && date >= 8 && date <= 14) out.push('bigsunday');
  return out;
}

/** Game achievements that can be read from a saved season's game list (no box scores or lead swings). */
function summaryGameAch(g) {
  return gameAch({ ...g, down: undefined, up: undefined, box: null, ts: null }, null, null);
}

/** The longest run of a result ('W' or 'L') in a list of games. */
function longest(games, res) {
  let n = 0, best = 0;
  for (const g of games) { n = g.res === res ? n + 1 : 0; best = Math.max(best, n); }
  return best;
}

/** Achievements from a finished season summary (see recap.buildSummary). */
export function seasonAch(s) {
  const out = [];
  const on = (ok, id) => { if (ok) out.push(id); };
  const champ = s.finish === 'champion';
  const games = s.games || [];
  const reg = games.filter((g) => g.round === undefined || g.round === null);
  const w = s.rec.w, l = s.rec.l;
  const all = (list, res) => list.length > 0 && list.every((g) => g.res === res);
  on(s.perfect, 'perfect');
  on(w === 17, 'unbeaten');
  on(l === 17, 'winless');
  on(w === 8, 'average');
  on(s.divRec && s.divRec.w === 6, 'divsweep');
  on(s.seed && w <= 9, 'sneakin');
  on(s.finish === 'r3', 'soclose');
  if (reg.length >= 16) {
    on(all(reg.slice(0, 2), 'L') && s.finish !== 'missed', 'slowstart');
    on(all(reg.filter((g) => !g.home), 'W'), 'roadperfect');
  }
  on(games.filter((g) => g.res === 'W' && g.us - g.them <= 3).length >= 4, 'cardiac');
  if (champ) {
    out.push('champ_' + (s.difficulty || 'pro'));
    on(s.seed >= 5, 'cinderella');
    on(s.ovr <= 88, 'underdog');
    on(games.some((g) => g.round === 3 && g.ot), 'titleot');
  }
  // player totals
  const st = Object.values(s.stats || {}).filter(Boolean);
  const any = (f) => st.some(f);
  const qb = s.roster.find((p) => p.g === 'QB');
  const qs = qb && s.stats && s.stats[qb.id];
  on(qs && qs.pYds >= 5000, 'fivek');
  on(any((x) => x.rYds >= 2000), 'twok');
  on(any((x) => x.sck >= 17), 'sack17');
  if (reg.length >= 16) {
    on(s.pf >= 650, 'pf650');
    on(s.pa <= 200, 'pa200');
  }
  const aw = s.awards || {};
  const mine = (a) => !!(a && a.mine);
  on(mine(aw.mvp), 'mvp');
  on(mine(aw.mvp) && mine(aw.opoy) && mine(aw.dpoy), 'sweep');
  on((s.allPro || []).length >= 6, 'allpro6');
  return out;
}

/**
 * Achievements from a completed draft: `slots` is the roster by spot, `scoutsLeft` how many scouts went unused out of
 * the `scoutsGiven` the level gave (a level with none can't earn Blind Faith).
 */
export function draftAch(slots, scoutsLeft, scoutsGiven = 3) {
  const out = [];
  const on = (ok, id) => { if (ok) out.push(id); };
  if (SLOTS.some((s) => !slots[s])) return out;
  const ps = Object.values(slots).filter(Boolean);
  const ovr = lineupOvr(slots);
  const r = teamRatings(slots);
  on(ovr >= 95, 'super95');
  on(ps.filter((p) => { const k = rankOf(p); return k && k.rank <= 10; }).length >= 4, 'topten');
  const dec = ps.map((p) => +String(p.from).slice(-4));
  const fr = ps.map((p) => String(p.from).slice(0, -4).trim());
  const most = (list) => { const c = {}; for (const x of list) c[x] = (c[x] || 0) + 1; return Math.max(...Object.values(c)); };
  on(new Set(dec).size >= 6, 'timetravel');
  on(most(fr) >= 3, 'hometown');
  on(ps.some((p) => p.sub === 'FB'), 'fullback');
  on(r.def - r.off >= 5, 'defense');
  on(scoutsLeft !== undefined && scoutsGiven > 0 && scoutsLeft >= scoutsGiven, 'blind');
  return out;
}

/** The roster of a saved season by spot, for draftAch. */
const bySlot = (roster) => Object.fromEntries(roster.map((p) => [p.g, p]));

/** Milestones reached over every season you've finished. */
export function careerAch(history, meta) {
  const out = [];
  const on = (ok, id) => { if (ok) out.push(id); };
  const n = history.length;
  on(n >= 10, 'seasons10');
  on(n >= 100, 'seasons100');
  on(Object.keys(meta.drafted || {}).length >= 300, 'drafted300');
  on(Object.values(meta.rings || {}).some((x) => x >= 2), 'tworings');
  on(new Set(history.flatMap((s) => s.roster.map((p) => String(p.from).slice(0, -4).trim()))).size >= 32, 'fr32');
  const titles = history.filter((s) => s.finish === 'champion');
  on(titles.length >= 10, 'titles10');
  on(titles.length >= 25, 'titles25');
  on(new Set(titles.map((s) => s.city).filter(Boolean)).size >= 3, 'titlecities');
  let run = 0, best = 0;
  for (const s of history) { run = s.finish === 'champion' ? run + 1 : 0; best = Math.max(best, run); }
  on(best >= 3, 'threepeat');
  return out;
}

// ------------------------------------------------------------------ themes
const RANKED = new Map(); // player card -> is it in the all-time top 10 at its position
function topTen(p) {
  const k = `${p.pid}|${p.from}|${p.g}`;
  if (!RANKED.has(k)) { const r = rankOf(p); RANKED.set(k, !!r && r.rank <= 10); }
  return RANKED.get(k);
}
const decadeOf = (p) => +String(p.from).slice(-4);
const teamOf = (p) => String(p.from).slice(0, -4).trim();

/** The most games in a row without a turnover (`nt`) in one season. */
function cleanRun(games) {
  let n = 0, best = 0;
  for (const g of games) { n = g.nt ? n + 1 : 0; best = Math.max(best, n); }
  return best;
}

/**
 * How far along each theme's task is: { theme: times done }. Worked out from the seasons you've finished and the one
 * under way (`log`), plus two running tallies (`tally`: games watched live, Sundays you won on).
 */
export function themeCounts(history, log = [], tally = {}) {
  const games = [...history.flatMap((s) => s.games || []), ...log.map(gameMarks)];
  const wins = games.filter((g) => g.res === 'W');
  const titles = history.filter((s) => s.finish === 'champion');
  const skid = (s) => longest((s.games || []).filter((g) => g.round === undefined || g.round === null), 'L');
  return {
    snow: wins.filter((g) => g.round !== undefined && g.round !== null && g.us <= 17 && g.them <= 17).length,
    groovy: titles.filter((s) => s.roster.filter((p) => decadeOf(p) === 1970).length >= 3).length,
    tailgate: (tally.sundays || []).length,
    waxpack: new Set(history.flatMap((s) => s.roster.filter(topTen).map((p) => p.pid))).size,
    pocket: tally.live || 0,
    retropc: Math.max(cleanRun(log.map(gameMarks)), ...history.map((s) => cleanRun(s.games || []))),
    varsity: titles.filter((s) => s.city && s.roster.some((p) => teamOf(p) === s.city)).length,
    leather: wins.filter((g) => g.np).length,
    chalk: titles.filter((s) => s.difficulty === 'legend' && s.unaided).length,
    synthwave: titles.filter((s) => s.difficulty !== 'rookie' && s.ahead).length,
    haunted: titles.filter((s) => skid(s) >= 2).length,
    arcade: games.filter((g) => g.us >= 50).length,
    jumbotron: new Set(wins.map((g) => `${g.us}-${g.them}`)).size,
    gold: titles.filter((s) => s.difficulty === 'goat').length,
  };
}

/** Your progress on every theme's task: { theme: { have, need } }. */
export function themeProgress() {
  const run = store.run;
  // the season under way counts too, until it's in the history
  const log = run && run.league && !store.history.some((s) => s.id === run.id) ? run.league.log : [];
  const c = themeCounts(store.history, log, store.meta.tally);
  return Object.fromEntries(ACH.filter((a) => a.theme).map((a) => {
    const have = timesEarned(a.id) ? a.need : Math.min(a.need, c[a.theme] || 0);
    return [a.theme, { have, need: a.need }];
  }));
}

/** The theme achievements reached so far. */
function themeAch() {
  const p = themeProgress();
  return ACH.filter((a) => a.theme && p[a.theme].have >= a.need).map((a) => a.id);
}

/** Count a game watched live to the end; returns what it earned. */
export function watchedLive() {
  const t = (store.meta.tally ||= {});
  t.live = (t.live || 0) + 1;
  store.saveMeta();
  return grant(themeAch());
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

// ------------------------------------------------------------------ counting
function counts() {
  return (store.meta.ach ||= {});
}

/** The Collecting ones: how many different achievements you have. */
function collectAch() {
  const c = counts();
  const left = ACH.filter((a) => a.sec !== 'collect' && !c[a.id]).length;
  const n = ACH.filter((a) => a.sec !== 'collect').length - left;
  return [...(n >= 50 ? ['get50'] : []), ...(left ? [] : ['getall'])];
}

/** Add to the counts (milestones only once); returns the ids that counted. */
function credit(ids) {
  const c = counts();
  const got = [];
  const add = (id) => {
    if (!BY_ID[id] || (ONCE.has(id) && c[id])) return;
    c[id] = (c[id] || 0) + 1;
    got.push(id);
  };
  ids.forEach(add);
  if (got.length) collectAch().forEach(add);
  return got;
}

/** Does this achievement unlock something for the player card? */
const onCard = (id) => !!(BY_ID[id] && (BY_ID[id].title || BY_ID[id].emblem || BY_ID[id].style));

/** Count earned achievements; returns the ids that counted (for the "unlocked" banner). */
export function grant(ids) {
  const fresh = new Set(ids.filter((id) => !timesEarned(id)));
  const got = credit(ids);
  if (!got.length) return got;
  for (const id of got) if (ONCE.has(id)) fresh.add(id);
  store.meta.achNew = [...new Set([...(store.meta.achNew || []), ...got])];
  // titles, emblems and backgrounds unlocked for the first time, marked New in the card editor until seen
  store.meta.cardNew = [...new Set([...(store.meta.cardNew || []), ...[...fresh].filter(onCard)])];
  newThemes(fresh);
  store.saveMeta();
  return got;
}

/** Themes just unlocked, marked New in the theme picker until it's opened. */
function newThemes(ids) {
  const t = [...ids].map((id) => BY_ID[id].theme).filter(Boolean);
  if (t.length) store.meta.themeNew = [...new Set([...(store.meta.themeNew || []), ...t])];
}

/** Milestones and themes reached so far that haven't been credited yet: call after a season is saved. */
export function grantCareer() {
  return grant([...careerAch(store.history, store.meta), ...themeAch()]);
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
    const now = new Date();
    e.ach = [...gameAch(e, me, league.teams[e.opp]), ...dayAch(e, now)];
    got.push(...e.ach);
    if (e.res === 'W' && now.getDay() === 0) {
      const t = (store.meta.tally ||= {});
      if (!(t.sundays ||= []).includes(dayKey(now))) { t.sundays.push(dayKey(now)); store.saveMeta(); }
    }
  }
  return grant([...got, ...themeAch()]);
}

/** Draft achievements for the current run (once). */
export function scanDraft(run) {
  if (!run || run.achDraft || !run.draft) return [];
  run.achDraft = true;
  const d = run.draft;
  // a dev-mode draft saw every rating, so it doesn't count as drafting blind
  return grant(draftAch(d.slots, d.dev ? undefined : d.scouts, d.scoutsMax ?? 3));
}

/**
 * One-time credit for what was played before the achievements existed: everything for a save from before there were
 * any (achV unset), or just the ones added in 1.4 for a save that already counted the first forty (achV 1). Themes
 * (1.5, achV 3) are credited from every season in the history. 1.6 (achV 4) cut the list from 193 to 85: counts of the
 * ones that are gone stay in the save but aren't used.
 */
export function migrate() {
  const m = store.meta;
  const from = m.achV || 0;
  if (from >= 4) return;
  m.achNew = (m.achNew || []).filter((id) => BY_ID[id]);
  m.cardNew = (m.cardNew || []).filter(onCard);
  if (from >= 2) {
    const got = credit([...(from === 2 ? themeAch() : []), ...collectAch()]);
    if (got.length) {
      m.achNew = [...new Set([...m.achNew, ...got])];
      newThemes(got);
    }
    m.achV = 4;
    store.saveMeta();
    return;
  }
  const run = store.run;
  const league = run && run.league;
  const before = new Set(ACH.filter((a) => timesEarned(a.id)).map((a) => a.id));
  const add = (ids) => credit(from ? ids.filter((id) => !V1.has(id)) : ids);
  const live = (e) => gameAch(e, league.teams[0], league.teams[e.opp]);
  for (const s of store.history) {
    add(seasonAch(s));
    // the season still open on its recap has full box scores
    if (run && run.saved && league && run.id === s.id) for (const e of league.log) { add(live(e)); e.ach ||= []; }
    else for (const g of s.games || []) add(summaryGameAch(g));
    if (s.roster) add(draftAch(bySlot(s.roster), undefined));
  }
  if (run && run.saved) run.achDraft = true;
  else if (run && from) {
    // a season in progress: what has been counted already gets the new ones; the rest is scanned as usual
    if (league) for (const e of league.log) if (e.ach) add(live(e));
    if (run.achDraft && run.draft) add(draftAch(run.draft.slots, undefined));
  }
  if (run) store.saveRun();
  credit([...careerAch(store.history, m), ...themeAch()]);
  const fresh = ACH.filter((a) => timesEarned(a.id) && !before.has(a.id)).map((a) => a.id);
  if (from && fresh.length) m.achNew = [...new Set([...(m.achNew || []), ...fresh])];
  newThemes(fresh);
  m.achV = 4;
  store.saveMeta();
}

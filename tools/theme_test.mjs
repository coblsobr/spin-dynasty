// How long each theme takes to unlock: plays whole careers with the game's own rules and reports the season each
// theme comes in, and the most one season ever unlocked. "Season Tickets" and "Glued to the Screen" depend on the
// calendar and on watching games, so they aren't here.
// node tools/theme_test.mjs [careers] [seasons] [fan|good] [rookie|pro|legend|goat|climb]
import fs from 'fs';
globalThis.window = globalThis;
(0, eval)(fs.readFileSync(new URL('../web/js/data.js', import.meta.url), 'utf8'));
const db = await import('../src/db.js');
const { createLeague, makeUserTeam, playWeek } = await import('../src/sim/league.js');
const { ACH, gameAch, themeCounts } = await import('../src/achievements.js');
const { buildSummary } = await import('../src/sim/summary.js');

const [C, N, who, level] = [+(process.argv[2] || 4), +(process.argv[3] || 60), process.argv[4] || 'good', process.argv[5] || 'climb'];
const sigma = who === 'fan' ? 7 : 3; // how far off their guesses at a player's rating are (half that for stars)
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
function draft() {
  const lineup = {}, used = new Set(), seen = new Set();
  while (Object.keys(lineup).length < db.SLOTS.length) {
    const key = db.spinKey(db.TEAM_KEYS.filter((k) => !seen.has(k))); seen.add(key);
    let best = null;
    for (const g of db.GROUPS) if (db.SLOTS.includes(g) && !lineup[g]) for (const p of db.playersFor(key, g)) {
      if (used.has(p.pid)) continue;
      const v = p.ovr + gauss() * sigma * (p.ovr >= 92 ? 0.5 : 1);
      if (!best || v > best.v) best = { p, v };
    }
    if (best) { lineup[best.p.g] = best.p; used.add(best.p.pid); }
  }
  return lineup;
}
const LEVELS = ['rookie', 'pro', 'legend', 'goat'];
const T = ACH.filter((a) => a.theme && !['tailgate', 'pocket'].includes(a.theme));
const cities = Object.keys(db.FRANCHISES);
const when = Object.fromEntries(T.map((a) => [a.theme, []]));
const total = {}; let pile = 0;
for (let c = 0; c < C; c++) {
  const history = [], got = {}; let lv = 0;
  for (let i = 0; i < N; i++) {
    const diff = level === 'climb' ? LEVELS[lv] : level;
    const run = { id: 'x' + i, n: i, team: { name: 'T', abbr: 'TST', c1: '#ff0', c2: '#000' }, draft: { scouts: 1, scoutsMax: Math.random() < 0.5 ? 1 : 2, respins: 1 } };
    const lg = run.league = createLeague(makeUserTeam(run.team, draft()), { difficulty: diff, city: cities[c % 32] });
    while (lg.phase !== 'done') playWeek(lg);
    const s = buildSummary(run);
    history.push(s);
    if (s.finish === 'champion' && lv < 3) lv++;
    const n = themeCounts(history);
    n.comic = lg.log.some((e) => gameAch(e, lg.teams[0], lg.teams[e.opp]).includes('t_comic')) ? 1 : 0;
    let now = 0;
    for (const a of T) if (!got[a.theme] && (n[a.theme] || 0) >= a.need) { got[a.theme] = i + 1; when[a.theme].push(i + 1); now++; }
    pile = Math.max(pile, now);
    for (const k of [10, 25, 50, 100]) if (i + 1 === k) (total[k] ||= []).push(Object.keys(got).length);
  }
}
console.log(`${C} careers of ${N} seasons, ${who} drafter, ${level}`);
for (const a of T) {
  const w = when[a.theme].sort((x, y) => x - y);
  console.log(`${a.theme.padEnd(10)} unlocked in ${String(w.length).padStart(3)}/${C}  ${w.length ? `earliest ${w[0]}, median ${w[Math.floor(w.length / 2)]}` : ''}`);
}
console.log('themes unlocked after', Object.entries(total).map(([k, v]) => `${k} seasons: ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)}`).join(', '), `of ${T.length}; most in one season: ${pile}`);

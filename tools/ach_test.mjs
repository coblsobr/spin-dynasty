// How often each achievement is earned: simulate N seasons with greedy or random drafts.
// node tools/ach_test.mjs [N] [difficulty] [greedy|random]
import fs from 'fs';
const src = fs.readFileSync(new URL('../web/js/data.js', import.meta.url), 'utf8');
globalThis.window = globalThis;
(0, eval)(src);
const db = await import('../src/db.js');
const { createLeague, makeUserTeam, playWeek } = await import('../src/sim/league.js');
const { ACH, gameAch, seasonAch, draftAch, careerAch, isOnce } = await import('../src/achievements.js');
const { buildSummary } = await import('../src/sim/summary.js');

const N = +(process.argv[2] || 300);
const diff = process.argv[3] || 'rookie';
const strat = process.argv[4] || 'greedy';
function draft() {
  const lineup = {}; const used = new Set(); const seen = new Set();
  while (Object.keys(lineup).length < db.SLOTS.length) {
    const key = db.spinKey(db.TEAM_KEYS.filter((k) => !seen.has(k))); seen.add(key);
    let best = null;
    for (const g of db.GROUPS) { if (!db.SLOTS.some((s) => db.slotGroup(s) === g && !lineup[s])) continue; for (const p of db.playersFor(key, g)) { if (used.has(p.pid)) continue; const v = p.ovr - (strat === 'random' ? Math.random() * 30 : 0); if (!best || v > best.v) best = { p, v }; } }
    if (best) { lineup[db.SLOTS.find((s) => db.slotGroup(s) === best.p.g && !lineup[s])] = best.p; used.add(best.p.pid); }
  }
  return lineup;
}
const c = {}; let games = 0;
const history = [], meta = { drafted: {}, rings: {} }, first = {}; // one long career, for the milestones
const cities = Object.keys(db.FRANCHISES);
for (let i = 0; i < N; i++) {
  const lineup = draft();
  for (const id of draftAch(lineup, Math.random() < 0.1 ? 3 : 0, 3, cities[i % 32])) c[id] = (c[id] || 0) + 1;
  const run = { id: 'x' + i, n: i, team: { name: 'Test', abbr: 'TST', c1: '#ff0', c2: '#000' } };
  const lg = createLeague(makeUserTeam(run.team, lineup), { difficulty: diff, city: cities[i % 32] });
  run.league = lg;
  while (lg.phase !== 'done') playWeek(lg);
  for (const e of lg.log) { games++; for (const id of gameAch(e, lg.teams[0], lg.teams[e.opp])) c[id] = (c[id] || 0) + 1; }
  const s = buildSummary(run);
  for (const id of seasonAch(s)) c[id] = (c[id] || 0) + 1;
  if (i < 250) {
    history.push(s);
    for (const p of s.roster) { meta.drafted[p.pid] = (meta.drafted[p.pid] || 0) + 1; if (s.finish === 'champion') meta.rings[p.pid] = (meta.rings[p.pid] || 0) + 1; }
    for (const id of careerAch(history, meta)) first[id] ??= i + 1;
  }
}
console.log(`N=${N} seasons (${games} games) diff=${diff} strat=${strat}`);
for (const a of ACH) {
  if (['theme', 'days', 'collect'].includes(a.sec)) continue; // see theme_test.mjs; the clock; how many others you have
  const n = c[a.id] || 0;
  const per = isOnce(a.id) ? (first[a.id] ? `by season ${first[a.id]}` : 'not in 250 seasons')
    : ['game', 'score', 'player'].includes(a.sec) ? `${(n / games * 100).toFixed(2)}% of games` : `${(n / N * 100).toFixed(1)}% of seasons`;
  console.log(`${a.id.padEnd(13)} ${String(isOnce(a.id) ? '' : n).padStart(5)}  ${per}`);
}

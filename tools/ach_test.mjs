// How often each achievement is earned: simulate N seasons with greedy or random drafts.
// node tools/ach_test.mjs [N] [difficulty] [greedy|random]
import fs from 'fs';
const src = fs.readFileSync(new URL('../web/js/data.js', import.meta.url), 'utf8');
globalThis.window = globalThis;
(0, eval)(src);
const db = await import('../src/db.js');
const { createLeague, makeUserTeam, playWeek } = await import('../src/sim/league.js');
const { ACH, gameAch, seasonAch, draftAch } = await import('../src/achievements.js');
const { buildSummary } = await import('../src/sim/summary.js');

const N = +(process.argv[2] || 300);
const diff = process.argv[3] || 'rookie';
const strat = process.argv[4] || 'greedy';
function draft() {
  const lineup = {}; const used = new Set(); const seen = new Set();
  while (Object.keys(lineup).length < db.GROUPS.length) {
    const key = db.spinKey(db.TEAM_KEYS.filter((k) => !seen.has(k))); seen.add(key);
    let best = null;
    for (const g of db.GROUPS) { if (lineup[g]) continue; for (const p of db.playersFor(key, g)) { if (used.has(p.id)) continue; const v = p.ovr - (strat === 'random' ? Math.random() * 30 : 0); if (!best || v > best.v) best = { p, v }; } }
    if (best) { lineup[best.p.g] = best.p; used.add(best.p.id); }
  }
  return lineup;
}
const c = {}; let games = 0;
for (let i = 0; i < N; i++) {
  const lineup = draft();
  for (const id of draftAch(db.GROUPS.map((g) => lineup[g]), Math.random() < 0.1 ? 3 : 0)) c[id] = (c[id] || 0) + 1;
  const run = { id: 'x' + i, n: i, team: { name: 'Test', abbr: 'TST', c1: '#ff0', c2: '#000' } };
  const lg = createLeague(makeUserTeam(run.team, lineup), { difficulty: diff });
  run.league = lg;
  while (lg.phase !== 'done') playWeek(lg);
  for (const e of lg.log) { games++; for (const id of gameAch(e, lg.teams[0], lg.teams[e.opp])) c[id] = (c[id] || 0) + 1; }
  if (buildSummary) for (const id of seasonAch(buildSummary(run))) c[id] = (c[id] || 0) + 1;
}
console.log(`N=${N} seasons (${games} games) diff=${diff} strat=${strat}`);
for (const a of ACH) {
  const n = c[a.id] || 0;
  const per = a.sec === 'game' || ['airraid', 'ground', 'deep', 'housecall'].includes(a.id) ? `${(n / games * 100).toFixed(2)}% of games` : `${(n / N * 100).toFixed(1)}% of seasons`;
  console.log(`${a.id.padEnd(13)} ${String(n).padStart(5)}  ${per}`);
}

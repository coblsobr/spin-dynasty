// Dev tool: simulate finished seasons and print localStorage JSON (sd.history + sd.meta),
// used to fill the Hall of Fame / Record Book for screenshots.  node tools/seed_history.mjs > seed.json
import fs from 'fs';
const mem = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
(0, eval)(fs.readFileSync(new URL('../web/js/data.js', import.meta.url), 'utf8'));
const db = await import('../src/db.js');
const { createLeague, makeUserTeam, playWeek, userFinish, record } = await import('../src/sim/league.js');
const { buildSummary } = await import('../src/sim/summary.js');

function draft() {
  const lineup = {}; const used = new Set(); const seen = new Set();
  while (Object.keys(lineup).length < db.SLOTS.length) {
    let key; do { key = db.TEAM_KEYS[Math.floor(Math.random() * db.TEAM_KEYS.length)]; } while (seen.has(key)); seen.add(key);
    let best = null;
    for (const g of db.GROUPS) { if (!db.SLOTS.some((s) => db.slotGroup(s) === g && !lineup[s])) continue; for (const p of db.playersFor(key, g)) { if (used.has(p.pid)) continue; if (!best || p.ovr > best.ovr) best = p; } }
    if (best) { lineup[db.SLOTS.find((s) => db.slotGroup(s) === best.g && !lineup[s])] = best; used.add(best.pid); }
  }
  return lineup;
}
const TEAMS = [
  ['Iron Maulers', 'IRM', '#17150f', '#d23a2c'], ['Golden Era Comets', 'GEC', '#1f4e9c', '#f2b530'], ['Midnight Stallions', 'MST', '#6b3fa0', '#f2b530'],
  ['Retro Hounds', 'RHD', '#e8692a', '#17150f'], ['Vintage Monarchs', 'VMN', '#7a1f2b', '#d9b26a'], ['Neon Rockets', 'NRK', '#0f6e74', '#e8692a'],
];
const want = [['perfect', 'rookie'], ['champion', 'rookie'], ['champion', 'pro'], ['r2', 'pro'], ['missed', 'pro'], ['r1', 'legend']];
const history = []; const meta = { runs: 0, drafted: {}, rings: {}, names: {} };
for (const [goal, diff] of want) {
  for (let tries = 0; tries < 2000; tries++) {
    const [name, abbr, c1, c2] = TEAMS[history.length];
    const team = { name, short: name.split(' ').slice(-1)[0], abbr, c1, c2 };
    const lg = createLeague(makeUserTeam(team, draft()), { difficulty: diff });
    while (lg.phase !== 'done') playWeek(lg);
    const f = userFinish(lg); const r = record(lg, 0);
    const ok = goal === 'perfect' ? f.code === 'champion' && r.l === 0 && r.t === 0 : goal === 'champion' ? f.code === 'champion' && r.l > 0 : f.code === goal;
    if (!ok) continue;
    meta.runs++;
    const s = buildSummary({ id: 'seed' + meta.runs, n: meta.runs, team, league: lg });
    s.date = Date.now() - (want.length - meta.runs) * 86400000;
    history.push(s);
    for (const p of s.roster) { meta.drafted[p.pid] = (meta.drafted[p.pid] || 0) + 1; meta.names[p.pid] = p.name; if (s.finish === 'champion') meta.rings[p.pid] = (meta.rings[p.pid] || 0) + 1; }
    break;
  }
}
process.stdout.write(JSON.stringify({ 'sd.history': history, 'sd.meta': meta }));

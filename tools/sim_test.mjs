// Headless balance test: greedy-draft random teams and simulate full seasons.
import fs from 'fs';
const src = fs.readFileSync(new URL('../web/js/data.js', import.meta.url), 'utf8');
globalThis.window = globalThis;
(0, eval)(src);
const db = await import('../src/db.js');
const { createLeague, makeUserTeam, playWeek, record, userFinish, computeAwards, userGameThisWeek, DIFFICULTY } = await import('../src/sim/league.js');
if (process.env.ADJ) DIFFICULTY[process.argv[3] || 'pro'] = +process.env.ADJ;
const { simulateGame } = await import('../src/sim/engine.js');
const { lineupOvr } = await import('../src/sim/ratings.js');

const N = +(process.argv[2] || 200);
const diff = process.argv[3] || 'pro';
const strat = process.argv[4] || 'greedy';
function draft() {
  const lineup = {}; const used = new Set(); const seen = new Set();
  while (Object.keys(lineup).length < db.SLOTS.length) {
    const key = db.spinKey(db.TEAM_KEYS.filter((k) => !seen.has(k))); seen.add(key);
    let best = null;
    for (const g of db.GROUPS) { if (!db.SLOTS.some((s) => db.slotGroup(s) === g && !lineup[s])) continue; for (const p of db.playersFor(key, g)) { if (used.has(p.pid)) continue; const v = strat === 'blind' ? Math.random() : p.ovr - (strat === 'random' ? Math.random() * 30 : 0); if (!best || v > best.v) best = { p, v }; } }
    if (best) { lineup[db.SLOTS.find((s) => db.slotGroup(s) === best.p.g && !lineup[s])] = best.p; used.add(best.p.pid); }
  }
  return lineup;
}
let wins = 0, games = 0, titles = 0, perfect = 0, missed = 0, ovrs = 0, pts = 0, ptsA = 0; const recs = {};
const finishes = {};
let sample;
for (let i = 0; i < N; i++) {
  const lineup = draft();
  ovrs += lineupOvr(lineup);
  const lg = createLeague(makeUserTeam({ name: 'Test Dynasty', abbr: 'TST', c1: '#ff0', c2: '#000' }, lineup), { difficulty: diff });
  while (lg.phase !== 'done') playWeek(lg);
  const r = record(lg, 0);
  wins += r.w; games += r.w + r.l + r.t; pts += r.pf; ptsA += r.pa;
  recs[r.w] = (recs[r.w] || 0) + 1;
  const f = userFinish(lg); finishes[f.code] = (finishes[f.code] || 0) + 1;
  if (f.code === 'champion') { titles++; if (r.w === 17) perfect++; }
  if (i === 0) sample = { lg, aw: computeAwards(lg) };
}
console.log(`diff=${diff} strat=${strat} N=${N} avgOVR=${(ovrs / N).toFixed(1)} win%=${(wins / games * 100).toFixed(1)} ppg=${(pts / games).toFixed(1)} papg=${(ptsA / games).toFixed(1)} titles=${(titles / N * 100).toFixed(1)}% perfect=${(perfect / N * 100).toFixed(1)}%`);
console.log('wins dist', JSON.stringify(recs)); console.log('finish', JSON.stringify(finishes));
// league-wide scoring + stat sanity from the sample
const { lg, aw } = sample;
let tp = 0, tg = 0; for (const wk of lg.results) for (const g of wk) { tp += g.hs + g.as; tg += 2; }
console.log('league ppg', (tp / tg).toFixed(1));
const u = lg.teams[0];
for (const g of db.SLOTS) { const p = u.lineup[g]; const s = lg.stats[p.id]; console.log(g, p.name, p.ovr, JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k, v]) => v)))); }
console.log('MVP', aw.mvp.name, aw.mvp.g, 'OPOY', aw.opoy.name, 'DPOY', aw.dpoy.name, 'FinalMVP', aw.finalMvp && aw.finalMvp.name);
// one game with text
const g = simulateGame(lg.teams[1], lg.teams[2]);
console.log('events', g.events.length, 'highlights', g.events.filter(e => e.k).length, 'len', g.length, 'score', g.score.join('-'));
for (const e of g.events.filter(e => e.k).slice(0, 14)) console.log(` Q${e.q} ${Math.floor(e.c/60)}:${String(e.c%60).padStart(2,'0')} [${e.k}] ${e.x} (${e.s.join('-')})`);

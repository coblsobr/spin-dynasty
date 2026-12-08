import fs from 'fs';
globalThis.window = globalThis; (0, eval)(fs.readFileSync(new URL('../web/js/data.js', import.meta.url), 'utf8'));
const db = await import('../src/db.js');
const { cpuTeam } = await import('../src/sim/league.js');
const { simulateGame } = await import('../src/sim/engine.js');
const N = +(process.argv[2] || 2000);
const acc = { pts: 0, td: 0, fg: 0, fga: 0, punts: 0, yds: 0, pYds: 0, rYds: 0, to: 0, sacks: 0, plays: 0, ot: 0, ties: 0, krtd: 0, fd: 0 };
let fav = 0, favW = 0; const diffs = {};
for (let i = 0; i < N; i++) {
  const a = cpuTeam(1, db.TEAM_KEYS[Math.floor(Math.random() * db.TEAM_KEYS.length)], 0);
  const b = cpuTeam(2, db.TEAM_KEYS[Math.floor(Math.random() * db.TEAM_KEYS.length)], 0);
  const g = simulateGame(a, b, { text: false });
  for (const t of [0, 1]) { const ts = g.box.teams[t]; acc.pts += g.score[t]; acc.yds += ts.yds; acc.pYds += ts.pYds; acc.rYds += ts.rYds; acc.to += ts.to; acc.sacks += ts.sacks; acc.plays += ts.plays; acc.fd += ts.fd; }
  for (const e of g.events) { if (e.k === 'td') acc.td++; if (e.k === 'fg') acc.fg++; }
  for (const s of Object.values(g.box.players)) { acc.fga += s.fga; acc.punts += s.punts; acc.krtd += s.retTD; }
  if (g.ot) acc.ot++; if (g.score[0] === g.score[1]) acc.ties++;
  const d = Math.round((a.r.ovr - b.r.ovr) / 2) * 2; const w = g.score[0] > g.score[1] ? 1 : g.score[0] < g.score[1] ? 0 : 0.5;
  diffs[d] ||= [0, 0]; diffs[d][0] += w; diffs[d][1]++;
}
const per = (k) => (acc[k] / (2 * N)).toFixed(2);
console.log(`per team-game: pts ${per('pts')} TD ${per('td')} FG ${per('fg')} yds ${per('yds')} pass ${per('pYds')} rush ${per('rYds')} TO ${per('to')} sacks ${per('sacks')} plays ${per('plays')} 1stD ${per('fd')} | OT ${(acc.ot / N * 100).toFixed(1)}% ties ${(acc.ties / N * 100).toFixed(1)}%`);
console.log('home win% by ovr diff (home-away):', Object.entries(diffs).sort((a, b) => +a[0] - +b[0]).filter(([, v]) => v[1] > 30).map(([d, v]) => `${d}:${(v[0] / v[1] * 100).toFixed(0)}`).join(' '));

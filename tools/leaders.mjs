import fs from 'fs';
globalThis.window = globalThis; (0, eval)(fs.readFileSync(new URL('../web/js/data.js', import.meta.url), 'utf8'));
const db = await import('../src/db.js');
const { createLeague, makeUserTeam, playWeek, leaders } = await import('../src/sim/league.js');
const N = +(process.argv[2] || 40);
const cats = ['pYds', 'pTD', 'pInt', 'rYds', 'rTD', 'recYds', 'rec', 'recTD', 'sck', 'dInt', 'tkl', 'fgm', 'retTD'];
const acc = Object.fromEntries(cats.map((c) => [c, []]));
for (let i = 0; i < N; i++) {
  const lineup = db.bestLineup(db.TEAM_KEYS[Math.floor(Math.random() * db.TEAM_KEYS.length)]); // ids suffixed by makeUserTeam
  const lg = createLeague(makeUserTeam({ name: 'X', abbr: 'XXX', c1: '#fff', c2: '#000' }, lineup), { difficulty: 'pro' });
  while (lg.phase === 'regular') playWeek(lg);
  for (const c of cats) acc[c].push(leaders(lg, c, 1)[0]?.v || 0);
}
for (const c of cats) { const a = acc[c].sort((x, y) => x - y); console.log(c.padEnd(7), 'league leader median', a[Math.floor(a.length / 2)], ' max', a[a.length - 1]); }

// Does the era of a player's stint matter? Same lineup, swap one player between two stints, compare seasons.
//   node tools/stint_test.mjs [N] [difficulty] [GROUP] [stintA] [stintB] [baseTeam]
//   e.g. node tools/stint_test.mjs 300 pro QB "Aaron Rodgers@GB2010" "Aaron Rodgers@PIT2020" SEA2010
import fs from 'fs';
const src = fs.readFileSync(new URL('../web/js/data.js', import.meta.url), 'utf8');
globalThis.window = globalThis;
(0, eval)(src);
const db = await import('../src/db.js');
const { createLeague, makeUserTeam, playWeek, record, userFinish } = await import('../src/sim/league.js');

const [N = 300, diff = 'pro', G = 'QB', A = 'Aaron Rodgers@GB2010', B = 'Aaron Rodgers@PIT2020', BASE = 'SEA2010'] = process.argv.slice(2);
const find = (spec) => {
  const [name, key] = spec.split('@');
  const p = db.playersFor(key, G).find((x) => x.name === name)
    || window.SD_DATA.teams[key].p[G].filter((r) => r[0] === name).map(([n, sub, ovr, y0, y1, pid]) => ({ id: `${pid}@${key}`, pid: 'p' + pid, name: n, sub, ovr, y0, y1, g: G, from: key }))[0];
  if (!p) throw new Error('not found: ' + spec);
  return p;
};
const base = db.bestLineup(BASE);
for (const spec of [A, B]) {
  const p = find(spec);
  const lineup = { ...base, [G]: p };
  let w = 0, gms = 0, titles = 0, playoffs = 0;
  const st = { pYds: 0, pTD: 0, pInt: 0, rYds: 0, recYds: 0, tkl: 0, sck: 0, dInt: 0 };
  for (let i = 0; i < +N; i++) {
    const lg = createLeague(makeUserTeam({ name: 'T', abbr: 'TST', c1: '#ff0', c2: '#000' }, lineup), { difficulty: diff });
    while (lg.phase !== 'done') playWeek(lg);
    const r = record(lg, 0);
    w += r.w; gms += r.w + r.l + r.t;
    const f = userFinish(lg).code;
    if (f === 'champion') titles++;
    if (f !== 'missed') playoffs++;
    const s = lg.stats[lg.teams[0].lineup[G].id] || {};
    for (const k of Object.keys(st)) st[k] += s[k] || 0;
  }
  const per = Object.fromEntries(Object.entries(st).filter(([, v]) => v).map(([k, v]) => [k, Math.round(v / N)]));
  console.log(`${spec.padEnd(28)} ovr ${p.ovr}  ${p.y0}-${p.y1}  win% ${(w / gms * 100).toFixed(1)}  playoffs ${(playoffs / N * 100).toFixed(0)}%  titles ${(titles / N * 100).toFixed(1)}%  per season ${JSON.stringify(per)}`);
}

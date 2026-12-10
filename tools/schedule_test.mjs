// Checks the league format: every schedule follows the 17-game formula, and playoff seeds go to
// division winners first. node tools/schedule_test.mjs [N]
import fs from 'fs';
const src = fs.readFileSync(new URL('../web/js/data.js', import.meta.url), 'utf8');
globalThis.window = globalThis;
(0, eval)(src);
const db = await import('../src/db.js');
const { createLeague, makeUserTeam, playWeek, standings, seedOrder, DIV_NAMES } = await import('../src/sim/league.js');

const N = +(process.argv[2] || 200);
const fail = (msg) => { console.error('FAIL', msg); process.exit(1); };
function lineup() {
  const out = {};
  const k = db.TEAM_KEYS[Math.floor(Math.random() * db.TEAM_KEYS.length)];
  for (const g of db.GROUPS) out[g] = db.bestLineup(k)[g];
  return out;
}
const cities = db.ALL_FRANCHISES;
const homes = {};
let streak = 0;
for (let n = 0; n < N; n++) {
  const city = cities[n % cities.length];
  const lg = createLeague(makeUserTeam({ name: 'Test Team', abbr: 'TST', c1: '#ff0', c2: '#000' }, lineup()), { difficulty: 'pro', city });
  const T = lg.teams;
  if (T.length !== 32) fail('teams ' + T.length);
  if (T[0].conf !== db.FRANCHISES[city].conf) fail('user conf');
  if (T.some((t) => t.id && t.key && db.teamInfo(t.key).fr === city)) fail('home city also an opponent');
  for (const c of ['AFC', 'NFC']) for (const d of DIV_NAMES) if (T.filter((t) => t.conf === c && t.div === d).length !== 4) fail(`division size ${c} ${d}`);
  if (lg.weeks.length !== 17) fail('weeks');
  const opp = T.map(() => ({})), home = T.map(() => 0);
  lg.weeks.forEach((wk, w) => {
    const seen = new Set();
    for (const [h, a] of wk) {
      if (h === a || seen.has(h) || seen.has(a)) fail(`week ${w + 1}: team twice`);
      seen.add(h); seen.add(a);
      opp[h][a] = (opp[h][a] || 0) + 1; opp[a][h] = (opp[a][h] || 0) + 1;
      home[h]++;
    }
    if (seen.size !== 32) fail(`week ${w + 1}: ${seen.size} teams`);
  });
  const last = lg.weeks[16];
  if (!last.every(([h, a]) => T[h].conf === T[a].conf && T[h].div === T[a].div)) fail('last week not all division games');
  for (const t of T) {
    const o = opp[t.id];
    const games = Object.values(o).reduce((x, y) => x + y, 0);
    if (games !== 17) fail(`${t.id} plays ${games}`);
    const rivals = T.filter((x) => x.id !== t.id && x.conf === t.conf && x.div === t.div);
    if (!rivals.every((r) => o[r.id] === 2)) fail('division rivals not twice');
    if (Object.keys(o).length !== 14) fail('distinct opponents ' + Object.keys(o).length);
    const sameConf = Object.keys(o).filter((id) => T[id].conf === t.conf).length;
    if (sameConf !== 3 + 4 + 2) fail('conference opponents ' + sameConf);
    if (home[t.id] < 8 || home[t.id] > 9) fail('home games ' + home[t.id]);
    homes[home[t.id]] = (homes[home[t.id]] || 0) + 1;
    // the 4-game blocks: whole divisions
    const byDiv = {};
    for (const id of Object.keys(o)) { const x = T[id]; if (x.conf === t.conf && x.div === t.div) continue; const k = x.conf + x.div; byDiv[k] = (byDiv[k] || 0) + 1; }
    const counts = Object.values(byDiv).sort();
    if (JSON.stringify(counts) !== JSON.stringify([1, 1, 1, 4, 4])) fail('division blocks ' + JSON.stringify(byDiv));
  }
  // one home and one away against each division rival; never more than 3 straight at home or on the road
  for (const t of T) for (const r of T) {
    if (r.id === t.id || r.conf !== t.conf || r.div !== t.div) continue;
    const hosted = lg.weeks.flat().filter(([h, a]) => h === t.id && a === r.id).length;
    if (hosted !== 1) fail('division home/away split');
  }
  for (const t of T) {
    let run = 0, prev = 0;
    for (const wk of lg.weeks) {
      const v = wk.some(([h]) => h === t.id) ? 1 : -1;
      run = v === prev ? run + 1 : 1; prev = v;
      if (run > 3) fail('4 straight ' + (v > 0 ? 'home' : 'road'));
      streak = Math.max(streak, run);
    }
  }
  // a rematch is never the very next week
  for (let w = 1; w < 17; w++) for (const [h, a] of lg.weeks[w]) if (lg.weeks[w - 1].some(([x, y]) => (x === h && y === a) || (x === a && y === h))) fail('back-to-back rematch');
  if (n < 40) {
    while (lg.phase === 'regular') playWeek(lg);
    for (const c of ['AFC', 'NFC']) {
      const seeds = lg.playoffs.seeds[c];
      const winners = DIV_NAMES.map((d) => standings(lg, c, d)[0].id);
      if (!seeds.slice(0, 4).every((id) => winners.includes(id))) fail('seeds 1-4 are not the division winners');
      if (seeds.slice(4).some((id) => winners.includes(id))) fail('division winner as wild card');
      const order = seedOrder(lg, c);
      if (JSON.stringify(order.slice(0, 7)) !== JSON.stringify(seeds)) fail('seed order');
      const wc = standings(lg, c).filter((r) => !winners.includes(r.id));
      if (wc.slice(0, 3).map((r) => r.id).join() !== seeds.slice(4).join()) fail('wild cards are not the best non-winners');
    }
  }
}
console.log(`ok: ${N} leagues, every team 17 games / 14 opponents / division rivals twice / 8-9 home games ${JSON.stringify(homes)} / longest home or road run ${streak}`);

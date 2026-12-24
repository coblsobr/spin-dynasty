// The permanent record of a finished season (saved to history). No DOM: also used by the headless tests.
import { ALL_GROUPS, ALL_SLOTS, slotGroup, rosterOf } from '../db.js';
import { record, userFinish, userSeed, computeAwards } from './league.js';
import { statLine } from './engine.js';

function pack(a, lg) {
  if (!a) return null;
  const t = lg.teams[a.team];
  return {
    id: a.id, name: a.name, g: a.g, mine: a.team === 0, line: statLine(a, a.s),
    team: t.user ? t.name : `${t.dec}s ${t.name}`, abbr: t.abbr, c1: t.c1, c2: t.c2,
  };
}

/** One of your games as the themes' tasks see it: `np` = you threw no touchdown passes, `nt` = no turnovers. */
export const gameMarks = (e) => ({
  round: e.round, us: e.us, them: e.them, res: e.res,
  ...(e.box && !Object.values(e.box).some((s) => s && s.pTD > 0) && { np: true }),
  ...(e.ts && !e.ts.to && { nt: true }),
});

/** Build the permanent record of a finished season. */
export function buildSummary(run) {
  const lg = run.league;
  const me = lg.teams[0];
  const r = record(lg, 0);
  const f = userFinish(lg);
  const aw = computeAwards(lg);
  const games = lg.log.map((e) => {
    const o = lg.teams[e.opp];
    return { ...gameMarks(e), wk: e.wk, opp: { name: o.name, dec: o.dec, abbr: o.abbr, c1: o.c1, c2: o.c2 }, home: e.home, ot: e.ot, pog: e.pog ? { name: e.pog.name, mine: e.pog.team === 0 } : null };
  });
  // for the themes: never behind in the playoffs; a draft with no scouts or re-spins used
  const po = lg.log.filter((e) => e.round !== undefined && e.round !== null);
  const ahead = po.length > 0 && po.every((e) => e.down === 0);
  const d = run.draft;
  const unaided = !!d && !d.dev && d.scoutsMax !== undefined && d.scouts >= d.scoutsMax && d.respins >= d.scoutsMax;
  const playoffWins = lg.log.filter((e) => e.round !== undefined && e.res === 'W').length;
  const perfect = f.code === 'champion' && r.l === 0 && r.t === 0;
  const champT = lg.playoffs && lg.teams[lg.playoffs.champion];
  const mine = rosterOf(me.lineup);
  return {
    id: run.id,
    n: run.n,
    date: Date.now(),
    difficulty: lg.difficulty,
    team: { ...run.team },
    ovr: me.r.ovr, off: me.r.off, def: me.r.def, st: me.r.st,
    conf: me.conf,
    city: me.city || null,
    div: lg.fmt ? me.div : null,
    divWin: !!(lg.fmt && userSeed(lg) && userSeed(lg) <= 4),
    divRec: lg.fmt ? { w: r.dw, l: r.dl, t: r.dt } : null,
    roster: ALL_SLOTS.filter((s) => me.lineup[s]).map((s) => {
      const p = me.lineup[s];
      return { id: p.id, pid: p.pid, name: p.name, g: slotGroup(s), sub: p.sub, ovr: p.ovr, from: p.from, y0: p.y0, y1: p.y1 };
    }),
    rec: { w: r.w, l: r.l, t: r.t },
    pf: r.pf, pa: r.pa,
    seed: userSeed(lg),
    finish: f.code, finishText: f.text,
    playoffWins,
    perfect,
    ...(ahead && { ahead }), ...(unaided && { unaided }),
    games,
    stats: Object.fromEntries(mine.map((p) => [p.id, lg.stats[p.id] || null])),
    pstats: Object.fromEntries(mine.map((p) => [p.id, (lg.pstats && lg.pstats[p.id]) || null])),
    awards: { mvp: pack(aw.mvp, lg), opoy: pack(aw.opoy, lg), dpoy: pack(aw.dpoy, lg), finalMvp: pack(aw.finalMvp, lg) },
    allPro: ALL_GROUPS.filter((g) => aw.allPro[g] && aw.allPro[g].team === 0),
    allProIds: ALL_GROUPS.filter((g) => aw.allPro[g] && aw.allPro[g].team === 0).map((g) => aw.allPro[g].id),
    champion: champT ? { name: champT.user ? champT.name : `${champT.dec}s ${champT.name}`, mine: champT.user } : null,
  };
}


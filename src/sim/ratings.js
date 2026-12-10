// Team ratings derived from a lineup: QB, RB, WR, TE, OL on offense, DE, DT, LB, CB, S on defense and a kicker (ST).
// Seasons started on older versions keep their lineups (a second RB and WR, one DL and one DB) and are rated the
// way they were when they started.

/** What each spot is worth to the team overall: offense and defense count about the same. */
export const OVR_WEIGHTS = { QB: 0.17, RB: 0.08, WR: 0.1, TE: 0.06, OL: 0.1, DE: 0.09, DT: 0.08, LB: 0.1, CB: 0.09, S: 0.09, ST: 0.04 };
const OLD_WEIGHTS = { QB: 0.19, RB: 0.06, RB2: 0.04, WR: 0.08, WR2: 0.06, TE: 0.06, OL: 0.12, DL: 0.13, LB: 0.11, DB: 0.11, ST: 0.04 };

const FILL = 70; // rating of an empty slot
const isOld = (lineup) => !!(lineup.DL || lineup.DB || lineup.RB2 || lineup.WR2);
const weightsOf = (lineup) => (isOld(lineup) ? OLD_WEIGHTS : OVR_WEIGHTS);

/**
 * Per-spot ratings, the position-group ratings the game engine uses, offense / defense / kicking and the team
 * overall. The engine reads r.DL and r.DB (front and secondary) from every lineup; today's lineups also carry
 * r.PR (pass rush), r.RD (run defense up front), r.COV (coverage), r.BALL (ball skills) and r.DEEP (deep help).
 */
export function teamRatings(lineup, adj = 0) {
  const r = {};
  const old = isOld(lineup);
  const W = weightsOf(lineup);
  const slot = {};
  for (const s of Object.keys(W)) slot[s] = lineup[s] ? lineup[s].ovr : null;
  if (old) {
    // a lineup from before the second back and receiver: the missing spots count as the first one
    if (slot.RB2 == null) slot.RB2 = slot.RB;
    if (slot.WR2 == null) slot.WR2 = slot.WR;
  }
  for (const s of Object.keys(W)) slot[s] = (slot[s] == null ? FILL : slot[s]) + adj;
  Object.assign(r, slot);
  if (old) {
    r.RB = slot.RB * 0.62 + slot.RB2 * 0.38;
    r.WR = slot.WR * 0.55 + slot.WR2 * 0.45;
  } else {
    r.DL = slot.DE * 0.5 + slot.DT * 0.5;
    r.DB = slot.CB * 0.55 + slot.S * 0.45;
    r.PR = slot.DE * 0.67 + slot.DT * 0.33;
    r.RD = slot.DT * 0.6 + slot.DE * 0.4;
    r.COV = slot.CB * 0.6 + slot.S * 0.4;
    r.BALL = slot.CB * 0.5 + slot.S * 0.5;
    r.DEEP = slot.S * 0.6 + slot.CB * 0.4;
  }
  const st = lineup.ST;
  r.kick = st && st.sub === 'K' ? st.ovr + adj : 73 + adj;
  r.punt = st && st.sub === 'P' ? st.ovr + adj : 72 + adj;
  r.ret = st && st.sub === 'KR' ? st.ovr + adj : 70 + adj;
  r.off = Math.round((r.QB * 0.36 + r.RB * 0.15 + r.WR * 0.2 + r.TE * 0.11 + r.OL * 0.18));
  r.def = Math.round(old ? r.DL * 0.36 + r.LB * 0.3 + r.DB * 0.34 : r.DE * 0.22 + r.DT * 0.18 + r.LB * 0.22 + r.CB * 0.21 + r.S * 0.17);
  r.st = st ? st.ovr + adj : FILL;
  let o = 0;
  for (const [s, w] of Object.entries(W)) o += slot[s] * w;
  r.ovr = Math.round(o);
  return r;
}

/** Team overall of a (possibly partial) roster: the weighted average of the spots filled so far. */
export function lineupOvr(lineup) {
  let o = 0, w = 0;
  for (const [s, wt] of Object.entries(weightsOf(lineup))) {
    if (lineup[s]) {
      o += lineup[s].ovr * wt;
      w += wt;
    }
  }
  return w ? Math.round(o / w) : 0;
}

// Team ratings derived from a lineup: QB, two RBs, two WRs, TE, OL, DL, LB, DB and a kicker (ST).
import { SLOTS } from '../db.js';

export const OVR_WEIGHTS = { QB: 0.19, RB: 0.06, RB2: 0.04, WR: 0.08, WR2: 0.06, TE: 0.06, OL: 0.12, DL: 0.13, LB: 0.11, DB: 0.11, ST: 0.04 };

const FILL = 70; // rating of an empty slot

/**
 * Per-spot ratings (r.RB2, r.WR2, ...), position-group ratings the game engine uses (r.RB and r.WR blend both
 * players), offense/defense/kicking and the team overall. A lineup from before the second back and receiver
 * plays exactly as it used to: its missing spots count as the first one.
 */
export function teamRatings(lineup, adj = 0) {
  const r = {};
  const slot = {};
  for (const s of SLOTS) slot[s] = lineup[s] ? lineup[s].ovr : null;
  if (slot.RB2 == null) slot.RB2 = slot.RB;
  if (slot.WR2 == null) slot.WR2 = slot.WR;
  for (const s of SLOTS) slot[s] = (slot[s] == null ? FILL : slot[s]) + adj;
  Object.assign(r, slot);
  r.RB = slot.RB * 0.62 + slot.RB2 * 0.38;
  r.WR = slot.WR * 0.55 + slot.WR2 * 0.45;
  const st = lineup.ST;
  r.kick = st && st.sub === 'K' ? st.ovr + adj : 73 + adj;
  r.punt = st && st.sub === 'P' ? st.ovr + adj : 72 + adj;
  r.ret = st && st.sub === 'KR' ? st.ovr + adj : 70 + adj;
  r.off = Math.round((r.QB * 0.36 + r.RB * 0.15 + r.WR * 0.2 + r.TE * 0.11 + r.OL * 0.18));
  r.def = Math.round((r.DL * 0.36 + r.LB * 0.3 + r.DB * 0.34));
  r.st = st ? st.ovr + adj : FILL;
  let o = 0;
  for (const [s, w] of Object.entries(OVR_WEIGHTS)) o += slot[s] * w;
  r.ovr = Math.round(o);
  return r;
}

/** Team overall of a (possibly partial) roster: the weighted average of the spots filled so far. */
export function lineupOvr(lineup) {
  let o = 0, w = 0;
  for (const [s, wt] of Object.entries(OVR_WEIGHTS)) {
    if (lineup[s]) {
      o += lineup[s].ovr * wt;
      w += wt;
    }
  }
  return w ? Math.round(o / w) : 0;
}

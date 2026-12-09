// Team ratings derived from a 7-man lineup (QB RB WR TE LB DB ST).
export const OVR_WEIGHTS = { QB: 0.24, RB: 0.11, WR: 0.15, TE: 0.08, LB: 0.18, DB: 0.19, ST: 0.05 };

const FILL = 70; // rating of an empty slot
// Linemen aren't drafted: every team plays behind an even, league-average line (plus the difficulty boost).
const LINE = 86;

export function teamRatings(lineup, adj = 0) {
  const r = {};
  for (const g of Object.keys(OVR_WEIGHTS)) r[g] = (lineup[g] ? lineup[g].ovr : FILL) + adj;
  r.OL = LINE + adj;
  r.DL = LINE + adj;
  const st = lineup.ST;
  r.kick = st && st.sub === 'K' ? st.ovr + adj : 73 + adj;
  r.punt = st && st.sub === 'P' ? st.ovr + adj : 72 + adj;
  r.ret = st && st.sub === 'KR' ? st.ovr + adj : 70 + adj;
  r.off = Math.round((r.QB * 0.36 + r.RB * 0.15 + r.WR * 0.2 + r.TE * 0.11 + r.OL * 0.18));
  r.def = Math.round((r.DL * 0.36 + r.LB * 0.3 + r.DB * 0.34));
  r.st = st ? st.ovr + adj : FILL;
  let o = 0;
  for (const [g, w] of Object.entries(OVR_WEIGHTS)) o += r[g] * w;
  r.ovr = Math.round(o);
  return r;
}

export function lineupOvr(lineup) {
  let o = 0, w = 0;
  for (const [g, wt] of Object.entries(OVR_WEIGHTS)) {
    if (lineup[g]) {
      o += lineup[g].ovr * wt;
      w += wt;
    }
  }
  return w ? Math.round(o / w) : 0;
}

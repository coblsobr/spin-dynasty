// Team ratings derived from a 9-man lineup.
export const OVR_WEIGHTS = { QB: 0.2, RB: 0.09, WR: 0.12, TE: 0.07, OL: 0.12, DL: 0.13, LB: 0.11, DB: 0.12, ST: 0.04 };

const FILL = 70; // rating of an empty slot

export function teamRatings(lineup, adj = 0) {
  const r = {};
  for (const g of Object.keys(OVR_WEIGHTS)) r[g] = (lineup[g] ? lineup[g].ovr : FILL) + adj;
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

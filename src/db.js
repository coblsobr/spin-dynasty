// Access to the generated player database (web/js/data.js -> window.SD_DATA).
const D = (typeof window !== 'undefined' ? window : globalThis).SD_DATA;

// Eleven position groups: QB RB WR TE OL | DE DT LB CB S | ST (kickers only, shown as K).
export const GROUPS = D.groups;
/** How a position group is shown: special teams is kickers only, so it reads K. */
export const posLabel = (g) => (g === 'ST' ? 'K' : g);
/** Roster spots: five on offense, five on defense and a kicker, one player at every position. */
export const SLOTS = ['QB', 'RB', 'WR', 'TE', 'OL', 'DE', 'DT', 'LB', 'CB', 'S', 'ST'];
/**
 * Every spot a saved lineup can hold, in roster order. Seasons started on older versions keep their own shape:
 * a second back and receiver (RB2, WR2), and the defensive line and secondary as one spot each (DL, DB).
 */
export const ALL_SLOTS = ['QB', 'RB', 'RB2', 'WR', 'WR2', 'TE', 'OL', 'DL', 'DE', 'DT', 'LB', 'DB', 'CB', 'S', 'ST'];
/** Groups a saved season can hold players at: today's plus the old DL and DB. */
export const ALL_GROUPS = [...GROUPS, 'DL', 'DB'];
export const DEF_GROUPS = ['DE', 'DT', 'LB', 'CB', 'S', 'DL', 'DB'];
export const slotGroup = (s) => (s.endsWith('2') ? s.slice(0, -1) : s);
/** The players of a lineup in roster order. */
export const rosterOf = (lineup) => ALL_SLOTS.map((s) => lineup[s]).filter(Boolean);
/** Where a player from the old DL / DB groups plays today: DE or DT, CB or S. */
export const splitGroup = (p) => (p.g === 'DL' ? (p.sub === 'DE' ? 'DE' : 'DT') : p.g === 'DB' ? (p.sub === 'CB' ? 'CB' : 'S') : p.g);
/** Players offered per position on a spin. */
export const PER_GROUP = 3;
export const GROUP_NAME = {
  QB: 'Quarterback', RB: 'Running Back', WR: 'Wide Receiver', TE: 'Tight End', OL: 'Offensive Line',
  DE: 'Defensive End', DT: 'Defensive Tackle', LB: 'Linebacker', CB: 'Cornerback', S: 'Safety', ST: 'Kicker',
  DL: 'Defensive Line', DB: 'Defensive Back',
};
export const FRANCHISES = D.franchises;
/** The game covers the 1970s to today. Older team-decades stay in the data file only so old saved seasons still display. */
export const FIRST_DECADE = 1970;
export const TEAM_KEYS = Object.keys(D.teams).filter((k) => D.teams[k].d >= FIRST_DECADE);

const cache = new Map();

export function decLabel(dec) {
  return `${dec}s`;
}

export function teamInfo(key) {
  if (cache.has(key)) return cache.get(key);
  const t = D.teams[key];
  if (!t) return null;
  const info = {
    key,
    fr: t.f,
    dec: t.d,
    city: t.c,
    abbr: t.a || t.f,
    c1: t.c1,
    c2: t.c2,
    conf: D.franchises[t.f].conf,
    // Teams are identified by city + decade only (and their colours).
    name: t.c,
    short: t.c,
    label: `${t.d}s ${t.c}`,
  };
  cache.set(key, info);
  return info;
}

/** A team-decade's rows at a group, best first (special teams: kickers only, no punters or returners). */
function rowsAt(t, g) {
  const rows = t.p[g] || [];
  return g === 'ST' ? rows.filter((r) => r[1] === 'K') : rows;
}

/** Up to PER_GROUP players at a position group for a team-decade, best first. */
export function playersFor(key, g) {
  const t = D.teams[key];
  if (!t || !t.p[g]) return [];
  return rowsAt(t, g).slice(0, PER_GROUP).map(([name, sub, ovr, y0, y1, pid]) => ({
    id: `${pid}@${key}`, pid: 'p' + pid, name, sub, ovr, y0, y1, g, from: key,
  }));
}

/** The best player at every spot: computer-controlled team-decades. */
export function bestLineup(key) {
  const out = {};
  for (const s of SLOTS) out[s] = playersFor(key, s)[0] || null;
  return out;
}

export function yearsLabel(p) {
  if (!p.y0) return '';
  const a = String(p.y0), b = String(p.y1);
  if (p.y0 === p.y1) return a;
  return `${a}–${b.slice(2)}`;
}

export function franchiseKeysForDecade(dec) {
  return TEAM_KEYS.filter((k) => D.teams[k].d === dec);
}

export function decadesFor(fr) {
  return TEAM_KEYS.filter((k) => D.teams[k].f === fr).map((k) => D.teams[k].d);
}

export const ALL_DECADES = [...new Set(TEAM_KEYS.map((k) => D.teams[k].d))].sort();

/** How often each decade comes up, in percent: on a spin, and for the league's other 31 teams. */
export const SPIN_WEIGHTS = { 2020: 20, 2010: 20, 2000: 20, 1990: 15, 1980: 15, 1970: 10 };
export const SPIN_DECADES = ALL_DECADES.filter((d) => SPIN_WEIGHTS[d] > 0);

/** A random decade, weighted by SPIN_WEIGHTS. */
export function spinDecade(rand = Math.random) {
  let r = rand() * SPIN_DECADES.reduce((a, d) => a + SPIN_WEIGHTS[d], 0);
  for (const d of SPIN_DECADES) { r -= SPIN_WEIGHTS[d]; if (r < 0) return d; }
  return SPIN_DECADES[SPIN_DECADES.length - 1];
}

/** A random team-decade from keys: the decade is weighted by SPIN_WEIGHTS, then a franchise is picked within it. */
export function spinKey(keys, rand = Math.random) {
  const byDec = {};
  for (const k of keys) if (SPIN_WEIGHTS[D.teams[k].d] > 0) (byDec[D.teams[k].d] ||= []).push(k);
  const decs = Object.keys(byDec).map(Number);
  if (!decs.length) return keys[Math.floor(rand() * keys.length)];
  let r = rand() * decs.reduce((a, d) => a + SPIN_WEIGHTS[d], 0);
  let dec = decs[decs.length - 1];
  for (const d of decs) { r -= SPIN_WEIGHTS[d]; if (r < 0) { dec = d; break; } }
  const pool = byDec[dec];
  return pool[Math.floor(rand() * pool.length)];
}
export const ALL_FRANCHISES = Object.keys(D.franchises);

/** A franchise's team-decades in the game. */
export function franchiseKeys(fr) {
  return TEAM_KEYS.filter((k) => D.teams[k].f === fr);
}

// ---------------------------------------------------------------- position ranks
// Every player in the game is ranked at his position by his best rating (ties share a rank). A card's rank counts
// everyone rated above that card, the player's own better stints included, so only a 99 card reads #1.
const RANKS = (() => {
  const best = {};
  for (const g of GROUPS) best[g] = new Map();
  for (const k of TEAM_KEYS) {
    const t = D.teams[k];
    for (const g of GROUPS) {
      for (const row of rowsAt(t, g)) {
        const m = best[g], pid = 'p' + row[5];
        if (!m.has(pid) || m.get(pid) < row[2]) m.set(pid, row[2]);
      }
    }
  }
  const out = {};
  for (const g of GROUPS) out[g] = { best: best[g], sorted: [...best[g].values()].sort((a, b) => b - a) };
  return out;
})();

/** { rank, of } for a player at his position, e.g. { rank: 12, of: 548 }. */
export function rankOf(p) {
  const R = p && RANKS[splitGroup(p)];
  if (!R) return null;
  const arr = R.sorted;
  // number of players rated strictly higher (binary search on a descending list)
  let lo = 0, hi = arr.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (arr[mid] > p.ovr) lo = mid + 1; else hi = mid; }
  return { rank: lo + 1, of: arr.length };
}

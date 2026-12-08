// Small shared helpers.
export const rand = () => Math.random();
export const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const chance = (p) => Math.random() < p;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** pick from [[item, weight], ...] */
export function pickW(pairs) {
  let tot = 0;
  for (const [, w] of pairs) tot += w;
  let r = Math.random() * tot;
  for (const [it, w] of pairs) {
    r -= w;
    if (r <= 0) return it;
  }
  return pairs[pairs.length - 1][0];
}
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ord = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
export const fmt = (n) => Number(n || 0).toLocaleString('en-US');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function lastName(name) {
  const parts = String(name).split(' ');
  if (parts.length < 2) return name;
  const suf = /^(Jr\.?|Sr\.?|II|III|IV|V)$/i;
  let i = parts.length - 1;
  if (suf.test(parts[i]) && i > 1) i--;
  return parts.slice(i).join(' ');
}
/** Readable text colour (black/white) over a hex background. */
export function onColor(hex) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#17150f' : '#fbf6ea';
}
/** A version of the colour that stays visible on the light paper background. */
export function visible(hex) {
  const h = hex.replace('#', '');
  let r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const l = (r * 299 + g * 587 + b * 114) / 1000;
  if (l <= 185) return hex;
  const f = 140 / l;
  r = Math.round(r * f); g = Math.round(g * f); b = Math.round(b * f);
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function lum(hex) {
  const h = hex.replace('#', '');
  return (parseInt(h.slice(0, 2), 16) * 299 + parseInt(h.slice(2, 4), 16) * 587 + parseInt(h.slice(4, 6), 16) * 114) / 1000;
}
/** The team colour that reads best on the paper UI (the primary, unless it is too pale). */
export function accent(c1, c2) {
  if (lum(c1) > 185 && c2 && lum(c2) <= 185) return c2;
  return visible(c1);
}

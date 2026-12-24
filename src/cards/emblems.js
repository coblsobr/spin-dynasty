// The emblems for player cards: each is a small picture in a 64×64 box, drawn from a few
// outlined shapes so they read at any size and on any background.

const K = '#1a1a26';
const W = '#ffffff';
const CR = '#f8ecd0';
const Y = '#ffc93c';
const O = '#ff8a3c';
const R = '#e2402f';
const P = '#f07fb2';
const PU = '#8b5cd6';
const B = '#3d7de0';
const LB = '#a5dbfa';
const T = '#2fb5a5';
const G = '#58b957';
const DG = '#2c7a3f';
const BR = '#a8683a';
const DB = '#6f4223';
const GY = '#aab3c2';
const DY = '#5b647a';
const SK = '#f3c79b';

/** A filled, outlined shape. */
const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
/** The same without its outline (for details inside a shape). */
const f = (d, fill) => `<path d="${d}" fill="${fill}" stroke="none"/>`;
const c = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const dot = (x, y, r, fill = K) => c(x, y, r, fill, 'stroke="none"');
const e = (x, y, rx, ry, fill, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const r = (x, y, w, h, rx, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${more}/>`;
/** A plain line. */
const l = (d, color = K, w = 2.6) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
/** A thick line with an outline of its own. */
const tube = (d, color, w) => l(d, K, w + 5) + l(d, color, w);
const turn = (deg, s, x = 32, y = 32) => `<g transform="rotate(${deg} ${x} ${y})">${s}</g>`;
const flip = (s) => `<g transform="matrix(-1 0 0 1 64 0)">${s}</g>`;
const star = (x, y, r1, fill, n = 5, r2 = r1 * 0.45, more = '') => {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const q = i % 2 ? r2 : r1;
    d += `${i ? 'L' : 'M'}${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`;
  }
  return p(`${d}z`, fill, more);
};
const FLAME = 'M34 5c2 11 17 16 17 33 0 12-8 21-19 21S13 50 13 38c0-9 6-13 8-21 4 3 6 7 6 11 6-6 9-14 7-23z';

export const EMBLEMS = {
  // everyone has the first three; the rest are unlocked by achievements
  football: turn(-38, p('M3 32C11 14 21 12 32 12s21 2 29 20c-8 18-18 20-29 20S11 50 3 32z', BR) + l('M14 17c5 8 5 22 0 30M50 17c-5 8-5 22 0 30', W, 4) + l('M22 32h20', W, 3) + l('M25 27v10M32 27v10M39 27v10', W, 3)),
  helmet: p('M7 34C7 16 21 6 35 7c14 1 22 11 22 22l-19 3c-3 1-4 4-3 7l2 9c-4 5-10 8-16 8C12 56 7 46 7 34z', R) + f('M28 8.200c7 4 11 11 12 23l6-1C45 19 42 11 36 8.300z', W) + tube('M39 35h20l-3 17H41M38 43.500h19', GY, 2.6) + c(26, 38, 4.6, K),
  whistle: l('M13 18c-6-4-6-12 1-13s10 6 6 12', GY, 3.4) + p('M5 18h38c10 2 17 10 17 20a18 18 0 0 1-36 0c0-2 0-4 1-6H5z', Y) + r(5, 18, 9, 14, 1, O) + c(42, 38, 8, K) + dot(42, 40, 4, W) + l('M27 18v8', K, 4),
  phoenix: p('M32 40l-9 21 9-7 9 7z', R) + p('M29 22C22 12 10 14 2 4c0 23 8 39 28 40h4C54 43 62 27 62 4c-8 10-20 8-27 18z', O) + f('M30 28C22 23 15 22 9 16c3 14 9 22 21 24h4c12-2 18-10 21-24-6 6-13 7-21 12z', Y) + p('M32 7c5 0 7 4 6 9-1 9 3 12 3 20 0 7-4 11-9 11s-9-4-9-11c0-8 4-11 3-20-1-5 1-9 6-9z', R) + p('M30 14l2 7 2-7z', Y, 'stroke-width="1.6"') + dot(29.5, 13, 1.5) + dot(34.5, 13, 1.5),
  monster: p('M14 17L8 3l14 7zM50 17l6-14-14 7z', Y) + p('M32 8c16 0 24 10 24 24 0 9 3 16 2 26l-8-5-6 5-6-5-6 5-6-5-6 5-6-5-8 5C5 48 8 41 8 32 8 18 16 8 32 8z', PU) + c(32, 25, 10, W) + dot(32, 26, 5) + dot(34, 24, 1.7, W) + p('M17 39h30c-1 8-7 11-15 11s-14-3-15-11z', K) + p('M21 39l3 5 3-5zM37 39l3 5 3-5z', W, 'stroke-width="1.2"'),
  popcorn: [[16, 22, 7], [48, 22, 7], [24, 13, 8], [40, 13, 8], [32, 9, 7], [32, 21, 9]].map(([x, y, q]) => c(x, y, q, '#fff3c4')).join('') + p('M11 26h42l-6 35H17z', W) + f('M12.6 27.300h7l3.6 32.400h-5zM28.5 27.300h7l-1 32.400h-5zM44.4 27.300h7l-5.6 32.400h-5z', R) + l('M27 10c1 2 3 2 4 1M38 17c2 0 3-1 3-3', O, 2),
  dino: p('M3 52c3-13 11-19 23-19 8 0 12-5 12-13v-7c0-6 5-8 11-8s12 3 12 8-4 7-9 7h-3v8c0 11-4 17-9 20v10h-8v-7H22v7h-8v-7c-4 0-8 0-11 1z', T) + dot(49, 12, 2) + [[20, 41], [30, 41], [40, 33]].map(([x, y]) => dot(x, y, 2.5, '#8fe0d5')).join(''),
  clown: c(10, 27, 9, R) + c(54, 27, 9, R) + c(13, 16, 8, O) + c(51, 16, 8, O) + c(32, 34, 22, W) + p('M32 2l9 14H23z', B) + dot(23, 29, 3) + dot(41, 29, 3) + l('M23 21v4M41 21v4', B, 3) + p('M17 40c5 16 25 16 30 0-8 5-22 5-30 0z', R) + c(32, 35, 6, R),
  ghost: p('M10 57V29C10 15 19 6 32 6s22 9 22 23v28l-7-6-7 6-8-6-8 6-7-6z', W) + e(24, 27, 4, 6, K) + e(41, 27, 4, 6, K) + e(32.5, 41, 5, 6, K) + dot(17, 35, 3, P) + dot(48, 35, 3, P),
  rocket: turn(42, p('M23 44h18l-4 18-5-6-5 6z', O) + p('M20 30L9 44v10l12-8zM44 30l11 14v10l-12-8z', R) + p('M32 2c10 8 14 18 13 30l-4 15H23l-4-15C18 20 22 10 32 2z', W) + p('M32 2c5 4 8 8 10 13H22c2-5 5-9 10-13z', R) + c(32, 26, 6, LB)),
  truck: r(2, 14, 37, 32, 3, R) + p('M39 23h12l10 12v11H39z', B) + p('M44 28h6l6 7H44z', LB) + c(14, 48, 7, DY) + c(14, 48, 2.5, W) + c(49, 48, 7, DY) + c(49, 48, 2.5, W) + l('M8 23h24M8 31h24', W, 3),
  hotdog: turn(-32, r(5, 17, 54, 30, 15, '#e0a458') + r(1, 25, 62, 14, 7, '#c9482f') + l('M9 32c4-6 7 6 11.5 0s7 6 11.5 0 7 6 11.5 0 7 6 11.5 0', Y, 3.8)),
  train: c(15, 6, 5, W) + c(24, 4, 4, W) + p('M9 46L1 58h12z', Y) + r(12, 13, 9, 15, 0, DY) + p('M8 9h17l-3 7H11z', DY) + r(7, 25, 34, 22, 4, R) + r(36, 11, 22, 36, 2, B) + r(41, 17, 12, 12, 1, LB) + r(33, 7, 28, 6, 2, Y) + c(12, 35, 4, Y) + r(5, 45, 55, 6, 1, GY) + c(17, 53, 7.5, DY) + c(34, 53, 7.5, DY) + c(51, 53, 7.5, DY) + dot(17, 53, 2.4, W) + dot(34, 53, 2.4, W) + dot(51, 53, 2.4, W),
  skull: p('M32 5C17 5 8 15 8 28c0 8 4 13 10 15v11c0 3 2 4 4 4h20c2 0 4-1 4-4V43c6-2 10-7 10-15C56 15 47 5 32 5z', W) + e(22, 29, 6.5, 7.5, K) + e(42, 29, 6.5, 7.5, K) + f('M32 36l4 8h-8z', K) + l('M27 50v8M32 50v8M37 50v8', K, 2.2),
  star: star(32, 34, 29, Y, 5, 13) + star(32, 34, 15, '#ffe48f', 5, 7, 'stroke="none"'),
  gem: p('M15 11h34l12 16-29 31L3 27z', LB) + f('M22 27h20l-10 29z', W) + l('M3 27h58M15 11l7 16 10 30 10-30 7-16M22 27l10-16 10 16', K, 2.2),
  broom: turn(35, tube('M32 2v32', BR, 4) + p('M22 34h20l7 25H15z', Y) + r(20, 31, 24, 7, 3, R) + l('M25 42l-3 15M32 42v15M39 42l3 15', O, 2.2)),
  ninja: p('M50 23l12-7-2 9 3 7-13-3z', R) + c(30, 33, 24, '#33334a') + p('M8 26h44v13H8z', SK) + p('M7 18c14-4 32-4 46 0v8H7z', R) + l('M15 28l8 3M45 28l-8 3', K, 3) + dot(21, 34, 3) + dot(39, 34, 3),
  heart: p('M32 58C13 43 4 34 4 22 4 12 11 6 19 6c6 0 10 3 13 9 3-6 7-9 13-9 8 0 15 6 15 16 0 12-9 21-28 36z', R) + l('M12 22c0-5 3-8 7-8', '#ffb3a8', 4),
  tproll: p('M43 17h14v38l-5-3-5 3-4-3z', W) + p('M7 16v31c0 5 8 9 19 9s19-4 19-9V16z', W) + e(26, 16, 19, 9, W) + e(26, 16, 7, 3.4, BR) + l('M11 36c4 3 9 4 15 4s11-1 15-4', GY, 2).replace('/>', ' stroke-dasharray="3 4"/>'),
  ring: c(32, 42, 16, 'none', 'stroke-width="11"') + c(32, 42, 16, 'none', `stroke="${Y}" stroke-width="5.6"`) + p('M17 6h30l9 13-9 13H17L8 19z', Y) + p('M23 11h18l6 8-6 8H23l-6-8z', LB) + l('M23 11l4 8-4 8M41 11l-4 8 4 8M17 19h30', B, 1.8) + star(53, 8, 6, W, 4, 2, 'stroke-width="1.6"'),
  sprout: p('M8 56c4-10 14-13 24-13s20 3 24 13z', BR) + tube('M32 46V28', G, 3) + p('M32 30C31 16 20 9 6 10c0 13 11 22 26 20z', G) + p('M32 28c0-12 10-19 25-18 0 12-10 20-25 18z', '#7ed07a'),
  crown: p('M8 47L5 19l14 12L32 9l13 22 14-12-3 28z', Y) + r(7, 45, 50, 10, 3, O) + c(32, 50, 3, R) + c(18, 50, 2.5, B) + c(46, 50, 2.5, B) + c(5, 18, 3.5, R) + c(32, 9, 3.5, R) + c(59, 18, 3.5, R),
  goat: p('M24 20C13 19 8 10 11 2c4 7 11 8 18 13z', Y) + flip(p('M24 20C13 19 8 10 11 2c4 7 11 8 18 13z', Y)) + p('M18 25L2 24c1 9 8 13 16 10z', CR) + flip(p('M18 25L2 24c1 9 8 13 16 10z', CR)) + p('M25 50h14l-7 13z', GY) + p('M18 19c5-6 23-6 28 0 3 10 1 20-3 28-2 6-6 9-11 9s-9-3-11-9c-4-8-6-18-3-28z', W) + p('M26 13c3-4 9-4 12 0l-2 9-4-4-4 4z', GY) + r(20.5, 28, 8, 5, 2.5, Y, 'stroke-width="2"') + r(35.5, 28, 8, 5, 2.5, Y, 'stroke-width="2"') + dot(24.5, 30.5, 1.6) + dot(39.5, 30.5, 1.6) + e(32, 47, 7, 5, P) + dot(29.5, 46, 1.2) + dot(34.5, 46, 1.2),
  pumpkin: tube('M32 14c0-5 2-8 6-9', DG, 4) + e(15, 36, 12, 19, O) + e(49, 36, 12, 19, O) + e(32, 36, 15, 21, '#ffa056') + f('M17 27l10 6H16zM47 27l-10 6h11z', K) + f('M14 42l6 3 4-3 5 4 3-3 3 3 5-4 4 3 6-3c-4 12-32 12-36 0z', K),
  dog: p('M32 7c14 0 20 9 20 23 0 16-8 27-20 27S12 46 12 30C12 16 18 7 32 7z', '#d9a066') + f('M40 13c8 3 11 9 10.6 17-7 4-13 1-14-6-.4-5 1-9 3.4-11z', BR) + p('M19 10C7 9 2 24 6 40c7 2 11-3 12-12z', DB) + flip(p('M19 10C7 9 2 24 6 40c7 2 11-3 12-12z', DB)) + p('M28 50h8v5a4 4 0 0 1-8 0z', P) + e(32, 43, 12, 9, CR) + p('M26 36h12l-6 7z', K) + l('M32 42v5c-3 3-6 3-8 1M32 47c3 3 6 3 8 1', K, 2.2) + dot(23, 28, 3) + dot(42, 28, 3),
  trophy: `<path d="M14 13H5c0 13 5 18 14 19M50 13h9c0 13-5 18-14 19" fill="none" stroke="${K}" stroke-width="9"/><path d="M14 13H5c0 13 5 18 14 19M50 13h9c0 13-5 18-14 19" fill="none" stroke="${Y}" stroke-width="4"/>` + p('M26 38h12v10H26z', O) + p('M13 6h38c0 20-5 35-19 35S13 26 13 6z', Y) + r(17, 47, 30, 11, 3, DB) + star(32, 21, 8, W, 5, 3.6, 'stroke="none"'),
  chest: p('M11 27l5-18h32l5 18z', DB) + c(21, 26, 6.5, Y) + c(34, 23, 6.5, Y) + c(45, 27, 6, Y) + star(29, 17, 6, LB, 4, 3) + r(8, 30, 48, 24, 4, BR) + r(8, 36, 48, 5, 0, Y) + r(27, 33, 10, 13, 3, Y) + dot(32, 39, 2),
  unicorn: p('M40 16L52 2l-4 19z', Y) + p('M30 9c-14 0-22 12-22 26 0 10 2 17 5 23h28c0-6-2-9-1-13 6 3 13 2 17-3 3-4 1-8-2-11-6-6-7-20-25-22z', W) + p('M34 11C20 4 6 14 6 30c0 12 4 22 9 28 2-6 2-11 0-16 5 0 7-4 5-10 6 0 8-5 6-10 5 0 8-5 8-11z', P) + l('M12 26c0 8 1 14 3 20', PU, 3.4) + dot(42, 27, 3) + dot(53, 38, 1.7),
  alien: p('M32 4C15 4 7 15 7 27c0 15 14 32 25 32s25-17 25-32C57 15 49 4 32 4z', G) + p('M13 25c8-2 14 4 14 13-9 1-14-4-14-13zM51 25c-8-2-14 4-14 13 9 1 14-4 14-13z', K) + dot(19, 30, 2.2, W) + dot(43, 30, 2.2, W) + l('M28 48c3 2 5 2 8 0'),
  glasses: c(18, 34, 14, LB) + c(46, 34, 14, LB) + l('M32 32c-1-2 1-2 0 0M4 30L2 22M60 30l2-8', K, 4) + dot(21, 36, 6) + dot(43, 36, 6) + dot(23, 33.5, 2, W) + dot(45, 33.5, 2, W) + l('M10 27c2-3 4-4 7-4M38 27c2-3 4-4 7-4', W, 2.6),
  moon: p('M38 6A27 27 0 1 0 58 40 23 23 0 0 1 38 6z', Y) + dot(22, 34, 4, O) + dot(33, 47, 3, O) + dot(18, 22, 2.5, O) + l('M44 9h10L44 21h10', K, 7) + l('M44 9h10L44 21h10', W, 3) + l('M53 26h7l-7 8h7', K, 6) + l('M53 26h7l-7 8h7', W, 2.5),
  tree: r(27, 50, 10, 11, 1, BR) + p('M32 28l24 24H8z', DG) + p('M32 18l19 20H13z', G) + p('M32 8l14 16H18z', '#7ed07a') + star(32, 9, 8, Y) + dot(24, 45, 3, R) + dot(40, 46, 3, Y) + dot(33, 34, 3, R) + dot(26, 24, 2, Y) + dot(38, 33, 2.5, LB),
  statue: r(10, 50, 44, 10, 2, GY) + r(17, 43, 30, 8, 1, '#ccd3de') + p('M15 44c0-9 6-11 12-12v-4c-4-3-6-7-6-12C21 8 26 4 32 4s11 4 11 12c0 5-2 9-6 12v4c6 1 12 3 12 12z', '#c98f43') + f('M22.3 13C23 7.5 27 5.3 32 5.300S41 7.5 41.7 13c-6-3-13-3-19.4 0z', '#8f5f24') + l('M27 18h2M35 18h2M29 24c2 1 4 1 6 0', K, 2.6) + l('M25 38l7 5 7-5', '#8f5f24', 2.4),
};

/** An emblem as a complete SVG (as text). */
export function emblemSvg(id) {
  const art = EMBLEMS[id];
  if (!art) return null;
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><g stroke="${K}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${art}</g></svg>`;
}

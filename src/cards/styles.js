// The backgrounds for player cards, as CSS `background` values made of gradients and small
// repeating drawings. `move` names an animation (see the player card section of app.css).

/** A drawing used as one layer: `size` is how big it is on the card, `rest` its position and repeat. */
const art = (w, h, body, rest = `0 0/${w}px ${h}px`) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${body}</svg>`)}") ${rest}`;
/** A drawing of the whole card (340×92), stretched to cover it. */
const scene = (body) => art(340, 92, body, 'center/cover no-repeat');

/** Pseudo-random numbers that are the same every time, for scattering things. */
const scatter = (n, seed, fn) => {
  let a = seed;
  const rnd = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  return Array.from({ length: n }, (_, i) => fn(rnd, i)).join('');
};
const n1 = (v) => v.toFixed(1);

const sheen = 'linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0) 45%,rgba(0,0,0,.22))';
const shineBand = 'linear-gradient(105deg,transparent 42%,rgba(255,255,255,.75) 50%,transparent 58%) 0 0/300% 100%';
const coin = (x, y, r = 13) =>
  `<g stroke="#8a5a0c" stroke-width="1.6"><circle cx="${x}" cy="${y}" r="${r}" fill="#f7c638"/><circle cx="${x}" cy="${y}" r="${r * 0.68}" fill="#ffdf73"/></g><path d="M${x - r * 0.25} ${y - r * 0.35}h${r * 0.5}M${x} ${y - r * 0.35}v${r * 0.7}" stroke="#b67c14" stroke-width="2" fill="none"/>`;
const burst = (x, y, r, color) =>
  `<g stroke="${color}" stroke-width="2.2" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return `<path d="M${n1(x + r * 0.35 * Math.cos(a))} ${n1(y + r * 0.35 * Math.sin(a))}L${n1(x + r * Math.cos(a))} ${n1(y + r * Math.sin(a))}"/>`;
  }).join('')}</g>`;
const leaf = (x, y, deg, s, color) =>
  `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${s})"><path d="M0 0C14-22 44-24 64 0 44 24 14 22 0 0z" fill="${color}"/><path d="M2 0h56M14 0l10-11M14 0l10 11M28 0l10-11M28 0l10 11M42 0l8-7M42 0l8 7" stroke="rgba(0,0,0,.28)" stroke-width="1.8" fill="none"/></g>`;
const bat = (x, y, s) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0-3l-2-4-2 4c-6-5-14-5-20 0 6 0 8 3 9 8 3-3 6-3 8 0 2-2 5-1 7 4 2-5 5-6 7-4 2-3 5-3 8 0 1-5 3-8 9-8-6-5-14-5-20 0l-2-4z" fill="#120a20"/>`;
const bulb = (x, y) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#ffd34d" opacity=".35"/><circle cx="${x}" cy="${y}" r="3" fill="#fff3bf"/>`;
const flameRow = (y, h, color, seed) => {
  let d = `M-10 100V${y}`;
  scatter(17, seed, (rnd, i) => {
    const x = -10 + i * 22;
    const top = y - h * (0.45 + rnd() * 0.55);
    d += `C${x + 3} ${n1(y - h * 0.3)} ${x + 12} ${n1(y - h * 0.2)} ${n1(x + 9)} ${n1(top)}C${x + 20} ${n1(top + h * 0.3)} ${x + 14} ${y} ${x + 22} ${y}`;
    return '';
  });
  return `<path d="${d}V100z" fill="${color}"/>`;
};

export const STYLES = {
  // everyone has these, and their home city's colors (cityBg)
  field: { name: 'Fifty-yard line', bg: scene(`<rect width="340" height="92" fill="#2f7d3b"/>${[0, 68, 136, 204, 272].map((x) => `<rect x="${x}" width="34" height="92" fill="#378c45"/>`).join('')}<g stroke="#fff" stroke-opacity=".85" stroke-width="2.4"><path d="M34 0v92M102 0v92M170 0v92M238 0v92M306 0v92M0 3h340M0 89h340"/></g><g stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-dasharray="1.6 5.2"><path d="M0 34h340M0 58h340" stroke-width="5"/></g><g fill="#fff" fill-opacity=".85" font-family="Arial,sans-serif" font-weight="700" font-size="15" text-anchor="middle"><text x="102" y="81" letter-spacing="7">40</text><text x="170" y="81" letter-spacing="7">50</text><text x="238" y="81" letter-spacing="7">40</text><text x="306" y="81" letter-spacing="7">30</text></g>`) },
  navy: { name: 'Navy', bg: `radial-gradient(circle at 80% 20%,#3a5aa8,transparent 65%),#1b2a57` },
  cream: { name: 'Cream', bg: `linear-gradient(135deg,rgba(255,255,255,.3),rgba(190,140,70,.28)),#dcc493` },
  felt: { name: 'Green felt', bg: `radial-gradient(circle at 25% 0,rgba(255,255,255,.14),transparent 60%),${art(6, 6, '<path d="M0 3h3M3 0v3" stroke="#000" stroke-opacity=".12"/>')},#23573f` },
  flames: { name: 'Hot rod', bg: scene(`<rect width="340" height="92" fill="#17131a"/>${flameRow(92, 78, '#c3261b', 7)}${flameRow(96, 60, '#f0701f', 23)}${flameRow(98, 38, '#ffcf3d', 41)}`) },
  split: { name: 'Two sides', bg: 'linear-gradient(112deg,#17171d 50%,#f3f1ea 50.4%)' },
  brick: { name: 'Brick wall', bg: `${sheen},${art(64, 32, '<rect width="64" height="32" fill="#d9c7b4"/><g fill="#a6402c"><rect x="1" y="1" width="30" height="14"/><rect x="-15" y="17" width="30" height="14"/><rect x="49" y="17" width="30" height="14"/></g><rect x="33" y="1" width="30" height="14" fill="#b54c35"/><rect x="17" y="17" width="30" height="14" fill="#953826"/>')},#a6402c` },
  lava: { name: 'Lava', move: 'lava', bg: `${art(120, 92, '<g fill="#1c1010" stroke="#ff9a2b" stroke-width="1"><path d="M4 6l30-8 16 20-14 22L2 34zM42 44l18-24 32 4 6 26-28 18zM100 26l-6-28 32-2v40zM-4 42l34 4 8 26-22 24H-6zM44 76l24-6 22 12-4 16H36zM98 56l26-14v44l-24 4z"/></g>')},linear-gradient(90deg,#ff3d00,#ffc400,#ff6a00,#ff3d00,#ffc400,#ff6a00) 0 0/300% 100%` },
  road: { name: 'Open road', bg: scene(`<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#f79a3e"/><stop offset="1" stop-color="#ffd98a"/></linearGradient></defs><rect width="340" height="92" fill="url(#g)"/><path d="M0 48l34-22 30 16 40-28 44 30 30-14 38 20 40-32 38 26 46-18v40H0z" fill="#8c4a63"/><path d="M0 46h340v46H0z" fill="#c98b4b"/><path d="M196 46h16l128 46H60z" fill="#3b3d46"/><path d="M196 46h2L68 92h-8zM210 46h2l128 46h-10z" fill="#fff"/><path d="M203.4 49h1.200l.8 6h-2.800zM202 60h4l1.5 9h-7zM199.5 75h9l3 17h-15z" fill="#ffcf33"/>`) },
  neon: { name: 'Neon', bg: `linear-gradient(180deg,rgba(18,8,40,0) 40%,#120828),${art(28, 28, '<path d="M0 0h28v28" fill="none" stroke="#ff3bd4" stroke-width="2"/><path d="M14 0v28M0 14h28" stroke="#27e4ff" stroke-width=".8"/>')},#120828` },
  lights: { name: 'Friday night lights', bg: `radial-gradient(circle at 14% 24%,rgba(255,255,255,.95),rgba(190,220,255,.45) 9%,transparent 34%),radial-gradient(circle at 86% 24%,rgba(255,255,255,.95),rgba(190,220,255,.45) 9%,transparent 34%),${scene(`<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#070c22"/><stop offset="1" stop-color="#1d3c74"/></linearGradient></defs><rect width="340" height="92" fill="url(#g)"/>${[48, 292].map((x) => `<path d="M${x} 34v50" stroke="#5a6a8c" stroke-width="4"/><rect x="${x - 24}" y="10" width="48" height="25" rx="2" fill="#33405f"/>${[0, 1, 2, 3].map((i) => [0, 1].map((j) => `<circle cx="${x - 17 + i * 11.4}" cy="${16.5 + j * 12}" r="4.6" fill="#fff"/>`).join('')).join('')}`).join('')}<path d="M0 76h340v16H0z" fill="#2f7d3b"/><path d="M0 76h340" stroke="#fff" stroke-width="1.6"/>`)}` },
  storm: { name: 'Thunderstorm', bg: scene(`<rect width="340" height="92" fill="#2b3550"/><path d="M0 0h340v34c-20 16-44 2-60 8s-44 14-66 0-46 12-74 2-40 10-66 0-50 8-74-6z" fill="#4a5779"/><path d="M0 0h340v18c-30 14-60 0-84 6s-56 8-80-2-60 12-92 0-54 6-84-2z" fill="#66749a"/><path d="M232 34l-26 30h16l-10 28 36-38h-17l15-20zM74 40L58 60h10l-8 22 26-28H75l10-14z" fill="#ffe066"/><g stroke="#8fb6ff" stroke-opacity=".5" stroke-width="2">${scatter(34, 5, (r) => { const x = r() * 340; const y = 40 + r() * 46; return `<path d="M${n1(x)} ${n1(y)}l-4 11"/>`; })}</g>`) },
  stars: { name: 'Deep space', bg: `radial-gradient(circle at 78% 30%,rgba(214,90,200,.6),transparent 42%),radial-gradient(circle at 20% 90%,rgba(60,120,255,.55),transparent 45%),${scene(`<rect width="340" height="92" fill="#0c0d22"/>${scatter(90, 3, (r) => `<circle cx="${n1(r() * 340)}" cy="${n1(r() * 92)}" r="${n1(0.4 + r() * 1.3)}" fill="#fff" opacity="${n1(0.4 + r() * 0.6)}"/>`)}`)}` },
  chrome: { name: 'Mirror', bg: 'linear-gradient(180deg,#e9f4ff 0,#8fb6d9 34%,#5e86ad 48%,#1f2c3d 50%,#58657a 64%,#c9d3df 100%)' },
  turf: { name: 'Fresh turf', bg: scene(`<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#1c5a2a"/><stop offset="1" stop-color="#4fae4c"/></linearGradient></defs><rect width="340" height="92" fill="url(#g)"/>${scatter(330, 11, (r, i) => { const x = r() * 340; const y = 8 + r() * 90; const h = 6 + (y / 92) * 12; return `<path d="M${n1(x)} ${n1(y)}q${n1(r() * 4 - 2)} ${n1(-h * 0.6)} ${n1(r() * 8 - 4)} ${n1(-h)}" stroke="${y > 64 && y < 82 ? ['#fff', '#eef6ea', '#dfeedd'][i % 3] : ['#2f8437', '#6cc75c', '#3f9a42', '#1f6a2c'][i % 4]}" stroke-width="${n1(1.2 + (y / 92) * 1.2)}" fill="none" stroke-linecap="round"/>`; })}`) },
  aurora: { name: 'Northern lights', move: 'aurora', bg: `${scene(`<path d="M0 92V74l40-20 34 18 46-32 40 28 38-18 46 26 40-22 56 24v14z" fill="#081226"/>`)},linear-gradient(180deg,rgba(6,14,38,.75),transparent 40%),linear-gradient(100deg,#0b2a4a,#27e08f,#1b6fb0,#a25bf0,#0b2a4a,#27e08f,#1b6fb0,#a25bf0) 0 0/300% 100%` },
  endzone: { name: 'End zone', bg: scene(`<rect width="340" height="92" fill="#b3201c"/><g stroke="#fff" stroke-opacity=".9" stroke-width="11">${Array.from({ length: 15 }, (_, i) => `<path d="M${-40 + i * 30} 100L${20 + i * 30} -8"/>`).join('')}</g><rect width="340" height="8" fill="#fff"/><rect y="84" width="340" height="8" fill="#fff"/><g><path d="M300 22h16l4 58h-24z" fill="#ff7a1c" stroke="#8a3606" stroke-width="2"/><path d="M299 38h18M298 52h20" stroke="#fff" stroke-width="4"/></g>`) },
  haunted: { name: 'Haunted house', bg: scene(`<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#2a1550"/><stop offset="1" stop-color="#8c3b7f"/></linearGradient></defs><rect width="340" height="92" fill="url(#g)"/><circle cx="262" cy="30" r="20" fill="#fbe9b0"/>${bat(228, 20, 0.8)}${bat(292, 46, 0.7)}${bat(190, 38, 0.55)}${bat(130, 16, 0.6)}<path d="M0 92V76c30-10 60 4 90-4s50 6 80 0 40 4 58 0V52l-6 2 14-16 14 16-6-2v14h12V44l-7 2 17-20 17 20-7-2v24h10V56l-5 1 12-13 12 13-5-1v14c14-4 34 2 34 4v18z" fill="#150b26"/><path d="M234 58h5v7h-5zM261 52h6v8h-6zM290 62h5v6h-5z" fill="#ffcf4d"/>`) },
  bulbs: { name: 'Marquee', move: 'chase', bg: `${art(20, 92, bulb(10, 7) + bulb(10, 85))},linear-gradient(90deg,rgba(0,0,0,.25),transparent 20% 80%,rgba(0,0,0,.25)),repeating-linear-gradient(90deg,#8e1420 0 16px,#a81d2b 16px 32px)` },
  stealth: { name: 'Carbon fiber', bg: `${sheen},${art(16, 16, '<rect width="16" height="16" fill="#1b1d22"/><path d="M0 0h8v8H0zM8 8h8v8H8z" fill="#33363e"/><path d="M0 0h8v3H0zM8 8h8v3H8z" fill="#4a4e58"/>')},#1b1d22` },
  jersey: { name: 'Home jersey', bg: `linear-gradient(90deg,transparent 78%,#fff 78% 81%,#ffc93c 81% 87%,#fff 87% 90%,transparent 90%),${art(9, 9, '<circle cx="2.2" cy="2.2" r="1.4" fill="#5e0f14"/><circle cx="6.7" cy="6.7" r="1.4" fill="#5e0f14"/>')},linear-gradient(180deg,#c4202a,#961820)` },
  diamond: { name: 'Diamond', move: 'shine', bg: `${shineBand},${art(60, 52, '<path d="M0 0h30L15 26z" fill="#e8fbff"/><path d="M30 0h30L45 26z" fill="#bfeaf8"/><path d="M15 26L30 0l15 26z" fill="#93d3ee"/><path d="M0 0l15 26L0 52z" fill="#a9dff3"/><path d="M60 0L45 26l15 26z" fill="#d7f5fd"/><path d="M0 52l15-26 15 26z" fill="#cdf0fb"/><path d="M15 26h30L30 52z" fill="#f4feff"/><path d="M30 52l15-26 15 26z" fill="#7cc4e6"/>')},#bfeaf8` },
  confetti: { name: 'Confetti', bg: scene(`<rect width="340" height="92" fill="#fff6e6"/>${scatter(80, 21, (r, i) => { const x = n1(r() * 340); const y = n1(r() * 92); return `<rect x="${x}" y="${y}" width="${n1(4 + r() * 6)}" height="${n1(3 + r() * 3)}" transform="rotate(${n1(r() * 360)} ${x} ${y})" fill="${['#e2402f', '#ffc12e', '#3d7de0', '#58b957', '#8b5cd6', '#f07fb2'][i % 6]}"/>`; })}`) },
  bronze: { name: 'Bronze', move: 'shine', bg: `${shineBand},linear-gradient(180deg,#f3c39a,#b9713c 40%,#7d4420 62%,#d3905a)` },
  velvet: { name: 'Royal velvet', bg: `${art(40, 40, '<path d="M0 0l20 20L0 40M40 0L20 20l20 20" stroke="#2e0b4a" stroke-width="3" fill="none"/><path d="M2 0l20 20L2 40M42 0L22 20l20 20" stroke="#a45fe0" stroke-opacity=".5" fill="none"/><circle cx="20" cy="20" r="3.2" fill="#f4c542"/><circle cx="0" cy="0" r="3.2" fill="#f4c542"/><circle cx="40" cy="0" r="3.2" fill="#f4c542"/><circle cx="0" cy="40" r="3.2" fill="#f4c542"/><circle cx="40" cy="40" r="3.2" fill="#f4c542"/>')},#5f1f94` },
  gold: { name: 'Solid gold', move: 'shine', bg: `${shineBand},repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0 1px,transparent 1px 3px),linear-gradient(180deg,#fff0a8,#f0b92c 38%,#b97a10 60%,#f7d25c)` },
  fireworks: { name: 'Fireworks', bg: scene(`<rect width="340" height="92" fill="#10132e"/>${burst(60, 34, 28, '#ff5d5d')}${burst(150, 56, 24, '#5dc8ff')}${burst(232, 30, 30, '#ffd34d')}${burst(302, 60, 24, '#b07bff')}${burst(108, 14, 13, '#7dffa9')}${burst(192, 14, 11, '#ff9de0')}`) },
  holo: { name: 'Hologram', move: 'holo', bg: `repeating-linear-gradient(115deg,rgba(255,255,255,.28) 0 2px,transparent 2px 9px),linear-gradient(115deg,#ff8ad4,#ffd76b,#7dffb0,#6bd3ff,#b58bff,#ff8ad4,#ffd76b,#7dffb0) 0 0/300% 100%` },
  scoreboard: { name: 'Scoreboard', bg: scene(`<rect width="340" height="92" fill="#0d1210"/>${(() => { const D = { 2: ['111', '001', '111', '100', '111'], 8: ['111', '101', '111', '101', '111'], 3: ['111', '001', '111', '001', '111'] }; let out = ''; const put = (d, x0, y0, col) => D[d].forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '1') for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) out += `<circle cx="${x0 + x * 13 + a * 6.5}" cy="${y0 + y * 13 + b * 6.5}" r="2.6" fill="${col}"/>`; })); put(2, 192, 16, '#ff9a26'); put(8, 235, 16, '#ff9a26'); put(3, 292, 16, '#ff4b33'); return out; })()}`) + ',' + art(6.5, 6.5, '<circle cx="3" cy="3" r="2" fill="#26302b"/>') + ',#0d1210' },
  belt: { name: 'Title belt', bg: scene(`<rect width="340" height="92" fill="#1a1a1f"/><path d="M0 8h340M0 84h340" stroke="#6b6b74" stroke-width="1.5" stroke-dasharray="6 5"/><g stroke="#8a5a0c" stroke-width="2"><path d="M128 6h84l26 14v52l-26 14h-84l-26-14V20z" fill="#e9b52e"/><path d="M134 14h72l22 11v42l-22 11h-72l-22-11V25z" fill="#ffd968"/><rect x="24" y="20" width="52" height="52" rx="8" fill="#e9b52e"/><rect x="264" y="20" width="52" height="52" rx="8" fill="#e9b52e"/></g><path d="M170 20l8 17 18 2-13 13 3 18-16-9-16 9 3-18-13-13 18-2z" fill="#c98a16"/><path d="M50 30l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1zM290 30l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#c98a16"/>`) },
  hoard: { name: "The dragon's hoard", move: 'shine', bg: `${shineBand},${scene(`<rect width="340" height="92" fill="#4a1420"/>${scatter(120, 13, (r) => coin(r() * 340, 26 + r() * 70, 8 + r() * 4))}${[[60, 40, '#e2402f'], [128, 62, '#4fc3f7'], [206, 44, '#58d68d'], [262, 66, '#b07bff'], [312, 38, '#e2402f'], [22, 72, '#58d68d']].map(([x, y, col]) => `<path d="M${+x - 9} ${y}l5-6h9l5 6-9.5 11z" fill="${col}" stroke="#fff" stroke-width="1.2"/>`).join('')}`)}` },
  rainbow: { name: 'Retro rainbow', bg: scene(`<rect width="340" height="92" fill="#2a2140"/><g fill="none" stroke-width="11">${['#e2402f', '#ff8a3c', '#ffc93c', '#58b957', '#3d7de0', '#8b5cd6'].map((col, i) => `<path d="M-10 ${20 + i * 11}H150c50 0 60 ${70 - i * 0} 110 70h90" transform="translate(0 ${-6})" stroke="${col}"/>`).join('')}</g>`) },
  tag: { name: 'Clearance rack', bg: `${art(96, 64, (() => { const t = (x, y, s) => `<g transform="translate(${x} ${y}) rotate(-18)"><path d="M0 11L11 0h31v22H11z" fill="#fff"/><circle cx="10" cy="11" r="3" fill="#e2231a"/><text x="28" y="16" font-family="Arial,sans-serif" font-weight="700" font-size="13" fill="#e2231a" text-anchor="middle">${s}</text></g>`; return t(2, 14, '50%') + t(50, 46, '99¢'); })())},#ffd21f` },
  lockers: { name: 'Locker room', bg: `${art(48, 92, '<rect width="48" height="92" fill="#1c3a63"/><rect x="2" y="2" width="44" height="88" rx="2" fill="#2f6aa8"/><rect x="2" y="2" width="4" height="88" fill="#5b95cf"/><path d="M13 12h22M13 18h22M13 24h22M13 74h22M13 80h22" stroke="#173356" stroke-width="2.6"/><rect x="35" y="42" width="5" height="14" rx="1" fill="#d8dee8"/>')}` },
  sunset: { name: 'Late kickoff', bg: scene('<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#3b1c5a"/><stop offset=".45" stop-color="#d1436a"/><stop offset=".8" stop-color="#ffb14a"/></linearGradient></defs><rect width="340" height="92" fill="url(#g)"/><circle cx="256" cy="62" r="24" fill="#ffe9a3"/><path d="M0 70c30-16 80-22 120-22v44H0zM340 62c-14-2-26 6-40 18h40z" fill="#241132"/><path d="M0 78h340v14H0z" fill="#160a22"/><path d="M256 80V58M232 58h48M232 58V14M280 58V14" stroke="#160a22" stroke-width="4.5" fill="none"/>') },
  tartan: { name: 'Tartan', bg: 'repeating-linear-gradient(90deg,transparent 0 10px,rgba(10,30,60,.55) 10px 26px,transparent 26px 34px,rgba(255,225,120,.8) 34px 36px,transparent 36px 46px),repeating-linear-gradient(0deg,transparent 0 10px,rgba(10,30,60,.55) 10px 26px,transparent 26px 34px,rgba(255,225,120,.8) 34px 36px,transparent 36px 46px),#b5202c' },
  leaves: { name: 'Fall leaves', bg: scene(`<rect width="340" height="92" fill="#3a1d12"/>${scatter(22, 17, (r, i) => leaf(r() * 340, r() * 92, r() * 360, 0.7 + r() * 0.6, ['#c8501f', '#e58a2a', '#9c2f1b', '#e9b93c'][i % 4]))}`) },
};

/** "Home colors": your home city's jersey stripes. */
export const cityBg = (c1, c2) =>
  `linear-gradient(180deg,rgba(255,255,255,.16),transparent 45%,rgba(0,0,0,.25)),linear-gradient(112deg,transparent 66%,#fff 66.2% 67.6%,${c2} 67.8% 77%,#fff 77.2% 78.6%,transparent 78.8%),${c1}`;

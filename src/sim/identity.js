// Your team's name and colours: a fresh random pick every season.
import { pick } from '../util.js';

export const PALETTES = [
  ['#d23a2c', '#f2b530'], ['#1f4e9c', '#f2b530'], ['#1e7a4c', '#fbf6ea'], ['#17150f', '#d23a2c'],
  ['#6b3fa0', '#f2b530'], ['#e8692a', '#17150f'], ['#0f6e74', '#e8692a'], ['#7a1f2b', '#d9b26a'],
  ['#2a5ca8', '#e9e2cf'], ['#f2b530', '#17150f'], ['#3d6b3a', '#e9c46a'], ['#8a8f98', '#1f4e9c'],
];
const A = ['Thunder', 'Throwback', 'Time Machine', 'Golden Era', 'Decade', 'Midnight', 'Iron', 'Neon', 'Vintage', 'Prime Time', 'Retro', 'Dynasty', 'Legacy', 'Hall Pass', 'Mixtape'];
const B = ['Maulers', 'Legends', 'Kings', 'Bandits', 'Outlaws', 'Comets', 'Ghosts', 'Wolves', 'Rockets', 'Gunslingers', 'Express', 'Monarchs', 'Stallions', 'Hounds', 'Generals'];

export function abbrFrom(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'DYN';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.map((w) => w[0]).join('').slice(0, 3).toUpperCase().padEnd(3, words[words.length - 1][1]?.toUpperCase() || 'X');
}

/** A random team: { name, short, abbr, c1, c2 }. `avoid` is last season's name, so it changes every time. */
export function randomTeam(avoid) {
  let name;
  do name = `${pick(A)} ${pick(B)}`; while (name === avoid);
  const [c1, c2] = pick(PALETTES);
  const words = name.split(' ');
  return { name, short: words[words.length - 1], abbr: abbrFrom(name), c1, c2 };
}

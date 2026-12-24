// The game's looks. Every one but the original is unlocked by a hard achievement (section "theme" in
// achievements.js). A theme changes colours, fonts and shapes only (web/css/themes.css): nothing moves.
import { store } from './store.js';
import { timesEarned } from './achievements.js';

export const DEFAULT_THEME = 'original';

/**
 * id, name, a few words about it, and what the picker's swatch is drawn with: page colour, title colour, accent and
 * title font. `bar` is the colour behind the phone's status bar. Listed from the lightest page to the darkest.
 */
export const THEMES = [
  { id: 'original', name: 'Original', note: 'Newsprint and glossy buttons', bg: '#ece3cf', fg: '#a86f06', accent: '#d23a2c', font: "'Roboto Condensed'" },
  { id: 'snow', name: 'Snow Game', note: 'Flurries and frozen turf', bg: '#dbe8f3', fg: '#123a63', accent: '#e8622a', font: "'Theme Snow'" },
  { id: 'groovy', name: 'Groovy', note: '1970s stripes and shag', bg: '#f4e4c1', fg: '#6b3417', accent: '#d9622b', font: "'Theme Groovy'" },
  { id: 'tailgate', name: 'Tailgate', note: 'Checkered cloth, ketchup and mustard', bg: '#f3d3cb', fg: '#a3121f', accent: '#f0b21d', font: "'Theme Tailgate'" },
  { id: 'comic', name: 'Comic Book', note: 'Halftones and thick ink', bg: '#ffd92e', fg: '#e3202a', accent: '#1d6fe0', font: "'Theme Comic'" },
  { id: 'waxpack', name: 'Wax Pack', note: '1980s trading cards', bg: '#cbbfa9', fg: '#1b5fae', accent: '#d81f6d', font: "'Theme Waxpack'" },
  { id: 'pocket', name: 'Handheld', note: 'Four shades of green', bg: '#9bbc0f', fg: '#0f380f', accent: '#306230', font: "'Theme Pocket'" },
  { id: 'retropc', name: 'Retro PC', note: '1990s desktop', bg: '#008080', fg: '#ffffff', accent: '#c0c0c0', font: "'Theme Pixel'" },
  { id: 'varsity', name: 'Varsity', note: 'Wool, leather and felt letters', bg: '#741b29', fg: '#fbf1dc', accent: '#f0b323', font: "'Theme Varsity'" },
  { id: 'leather', name: 'Leatherhead', note: '1920s pigskin and stitching', bg: '#4a2c17', fg: '#f3dfba', accent: '#c9532c', font: "'Theme Leather'" },
  { id: 'chalk', name: 'Chalk Talk', note: 'Xs and Os on the board', bg: '#28392f', fg: '#f3f2ea', accent: '#f3d36b', font: "'Theme Chalk'" },
  { id: 'synthwave', name: 'Synthwave', note: '1980s neon sunset', bg: '#1a0a35', fg: '#ff6ec7', accent: '#ffd23f', font: "'Theme Synthwave'" },
  { id: 'haunted', name: 'Haunted', note: 'Midnight kickoff', bg: '#1a0d26', fg: '#9be564', accent: '#f2711c', font: "'Theme Haunted'" },
  { id: 'arcade', name: 'Arcade', note: 'Quarters, pixels and scanlines', bg: '#07060f', fg: '#ff4fb8', accent: '#3ef0f0', font: "'Theme Arcade'" },
  { id: 'jumbotron', name: 'Jumbotron', note: 'Ten thousand little bulbs', bg: '#0b0b0c', fg: '#ffb52e', accent: '#ff5a4a', font: "'Theme Jumbotron'" },
  { id: 'gold', name: 'Hall of Fame', note: 'Black marble and gold', bg: '#0d0d10', fg: '#e6c766', accent: '#b8923a', font: "'Theme Gold'" },
];
export const THEME = Object.fromEntries(THEMES.map((t) => [t.id, t]));

/** The achievement that unlocks a theme. */
export const themeAchId = (id) => 't_' + id;
/** Unlocked by playing (or free). */
export const themeEarned = (id) => id === DEFAULT_THEME || timesEarned(themeAchId(id)) > 0;
/** Can be used now: unlocked, or dev mode is on. */
export const themeOpen = (id) => themeEarned(id) || !!store.settings.dev;

/** The theme in use. One that isn't open any more (dev mode off, history erased) goes back to the original. */
export function currentTheme() {
  const id = store.settings.theme;
  return THEME[id] && themeOpen(id) ? THEME[id] : THEME[DEFAULT_THEME];
}

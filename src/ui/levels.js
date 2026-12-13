// Difficulty: chosen before your first draft, then kept. Asked again only when a title unlocks a new level;
// otherwise changed from Settings.
import { sheet, toast, icon } from './core.js';
import { store } from '../store.js';
import { DIFFICULTY_NAME, LEVELS, LEVEL_AIDS, unlockedLevels } from '../sim/league.js';
import { sfx, buzz } from '../fx.js';
import { chooseCity, homeCity, cityInfo, cityBadge } from './city.js';
import { esc } from '../util.js';

export const LEVEL_NOTE = {
  rookie: 'Opponents well below their best',
  pro: 'Opponents below their best',
  legend: 'Opponents close to their best',
  goat: 'Opponents boosted above their best',
};
/** "3 scouts · 3 re-spins" for a level. */
export const aidsNote = (v) => { const n = LEVEL_AIDS[v]; return n ? `${n} scout${n === 1 ? '' : 's'} · ${n} re-spin${n === 1 ? '' : 's'}` : 'No scouts or re-spins'; };

/** Levels you can pick: the ones your titles have unlocked, or all of them in dev mode. */
const openLevels = () => (store.settings.dev ? LEVELS : unlockedLevels(store.history));

/** The level to use when none was chosen (old saves): the last one played, if it's still open. */
export function defaultLevel() {
  const open = openLevels();
  return open.includes(store.meta.level) ? store.meta.level : open[open.length - 1] || 'rookie';
}

/** The highest level open to you. */
const topLevel = () => { const open = unlockedLevels(store.history); return open[open.length - 1]; };

/**
 * Before a draft: your home city and difficulty, asked only the first time. After that the draft starts right
 * away on your level, unless a title has unlocked a new one since you last chose: then you're asked again.
 * Resolves to the level id, or null if dismissed.
 */
export async function chooseLevel() {
  if (!homeCity() && !(await chooseCity({ first: true }))) return null;
  const top = topLevel();
  const chosen = !!store.meta.level && openLevels().includes(store.meta.level);
  // Saves from before this rule have already chosen many times: start counting from today's top level.
  if (chosen && !store.meta.levelSeen) { store.meta.levelSeen = top; store.saveMeta(); }
  const fresh = LEVELS.indexOf(top) > LEVELS.indexOf(store.meta.levelSeen || 'rookie') ? top : null;
  if (chosen && !fresh) return store.meta.level;
  const r = await levelSheet({ fresh, city: true });
  if (r === 'city') {
    await chooseCity();
    return chooseLevel();
  }
  return r;
}

/** Settings: change the difficulty for your next draft. Resolves to the level, or null. */
export const changeLevel = () => levelSheet({ city: false });

function levelSheet({ fresh = null, city = true } = {}) {
  const c = cityInfo(homeCity());
  const open = openLevels();
  const last = defaultLevel();
  return new Promise((resolve) => {
    let done = false;
    const s = sheet(`
      <h3 class="m-title">${fresh ? `${DIFFICULTY_NAME[fresh]} unlocked` : 'Choose difficulty'}</h3>
      ${city && c ? `<button class="lv-city" data-city>${cityBadge(c, 'md')}<div class="grow"><b>${esc(c.city)}</b><span>Home city · ${esc(c.divName)}</span></div><span class="pill">Change</span></button>` : ''}
      <p class="dim small" style="margin:12px 0 8px">${fresh ? `Your title opened a new level. Pick the one to play from now on; you can change it any time in Settings.` : 'Win a title to unlock the next level. You can change this any time in Settings.'}</p>
      <div class="lvlist">${LEVELS.map((v, i) => {
        const ok = open.includes(v);
        return `<button class="lvrow ${ok ? '' : 'locked'} ${v === last ? 'last' : ''}" data-v="${v}">
          <span class="lv-ic lv-${v}">${icon(ok ? (v === 'goat' ? 'crown' : 'trophy') : 'lock')}</span>
          <div class="grow"><b>${DIFFICULTY_NAME[v]}</b><span>${ok ? LEVEL_NOTE[v] : `Win a title on ${DIFFICULTY_NAME[LEVELS[i - 1]]} to unlock`}</span><span class="lv-aids">${aidsNote(v)}</span></div>
          ${v === fresh ? '<span class="pill gold">New</span>' : v === last && ok ? `<span class="pill">${store.meta.levelSeen ? 'Current' : 'Last played'}</span>` : ''}
        </button>`;
      }).join('')}</div>`, { onClose: () => { if (!done) { done = true; resolve(null); } } });
    s.el.querySelector('[data-city]')?.addEventListener('click', () => {
      sfx.tap();
      done = true;
      resolve('city');
      s.close(true);
    });
    s.el.querySelectorAll('.lvrow').forEach((b) => b.addEventListener('click', () => {
      const v = b.dataset.v;
      if (!open.includes(v)) {
        toast(`Win a title on ${DIFFICULTY_NAME[LEVELS[LEVELS.indexOf(v) - 1]]} to unlock ${DIFFICULTY_NAME[v]}`);
        buzz(10);
        return;
      }
      sfx.tap();
      store.meta.level = v;
      store.meta.levelSeen = topLevel();
      store.saveMeta();
      done = true;
      resolve(v);
      s.close(true);
    }));
  });
}

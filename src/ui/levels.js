// Difficulty picker, shown before every draft.
import { sheet, toast, icon } from './core.js';
import { store } from '../store.js';
import { DIFFICULTY_NAME, LEVELS, unlockedLevels } from '../sim/league.js';
import { sfx, buzz } from '../fx.js';
import { chooseCity, homeCity, cityInfo, cityBadge } from './city.js';
import { esc } from '../util.js';

export const LEVEL_NOTE = {
  rookie: 'Opponents play below their best',
  pro: 'Opponents at full strength',
  legend: 'Opponents boosted',
  goat: 'Opponents at their all-time peak',
};

/** The level to use when none was chosen (old saves): the last one played, if it's still open. */
export function defaultLevel() {
  const open = unlockedLevels(store.history);
  return open.includes(store.meta.level) ? store.meta.level : open[open.length - 1] || 'rookie';
}

/**
 * Before a draft: your home city (asked for the first time) and a difficulty.
 * Resolves to the level id, or null if dismissed.
 */
export async function chooseLevel() {
  if (!homeCity() && !(await chooseCity({ first: true }))) return null;
  const r = await levelSheet();
  if (r === 'city') {
    await chooseCity();
    return chooseLevel();
  }
  return r;
}

function levelSheet() {
  const c = cityInfo(homeCity());
  const open = unlockedLevels(store.history);
  const last = defaultLevel();
  return new Promise((resolve) => {
    let done = false;
    const s = sheet(`
      <h3 class="m-title">Choose difficulty</h3>
      <button class="lv-city" data-city>${cityBadge(c, 'md')}<div class="grow"><b>${esc(c.city)}</b><span>Home city · ${esc(c.divName)}</span></div><span class="pill">Change</span></button>
      <p class="dim small" style="margin:12px 0 8px">Win a title to unlock the next level.</p>
      <div class="lvlist">${LEVELS.map((v, i) => {
        const ok = open.includes(v);
        return `<button class="lvrow ${ok ? '' : 'locked'} ${v === last ? 'last' : ''}" data-v="${v}">
          <span class="lv-ic lv-${v}">${icon(ok ? (v === 'goat' ? 'crown' : 'trophy') : 'lock')}</span>
          <div class="grow"><b>${DIFFICULTY_NAME[v]}</b><span>${ok ? LEVEL_NOTE[v] : `Win a title on ${DIFFICULTY_NAME[LEVELS[i - 1]]} to unlock`}</span></div>
          ${v === last && ok ? '<span class="pill">Last played</span>' : ''}
        </button>`;
      }).join('')}</div>`, { onClose: () => { if (!done) { done = true; resolve(null); } } });
    s.el.querySelector('[data-city]').addEventListener('click', () => {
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
      store.saveMeta();
      done = true;
      resolve(v);
      s.close(true);
    }));
  });
}

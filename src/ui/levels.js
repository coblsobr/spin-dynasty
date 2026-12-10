// Difficulty picker, shown before every draft.
import { sheet, toast, icon } from './core.js';
import { store } from '../store.js';
import { DIFFICULTY_NAME, LEVELS, unlockedLevels } from '../sim/league.js';
import { sfx, buzz } from '../fx.js';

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

/** Ask for a difficulty. Resolves to the level id, or null if the sheet was dismissed. */
export function chooseLevel() {
  const open = unlockedLevels(store.history);
  const last = defaultLevel();
  return new Promise((resolve) => {
    let done = false;
    const s = sheet(`
      <h3 class="m-title">Choose difficulty</h3>
      <p class="dim small" style="margin:4px 0 12px">Win a title to unlock the next level.</p>
      <div class="lvlist">${LEVELS.map((v, i) => {
        const ok = open.includes(v);
        return `<button class="lvrow ${ok ? '' : 'locked'} ${v === last ? 'last' : ''}" data-v="${v}">
          <span class="lv-ic lv-${v}">${icon(ok ? (v === 'goat' ? 'crown' : 'trophy') : 'lock')}</span>
          <div class="grow"><b>${DIFFICULTY_NAME[v]}</b><span>${ok ? LEVEL_NOTE[v] : `Win a title on ${DIFFICULTY_NAME[LEVELS[i - 1]]} to unlock`}</span></div>
          ${v === last && ok ? '<span class="pill">Last played</span>' : ''}
        </button>`;
      }).join('')}</div>`, { onClose: () => { if (!done) { done = true; resolve(null); } } });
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

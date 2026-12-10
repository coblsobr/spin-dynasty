// Home city: your team takes that city's place in its division. Chosen before your first draft,
// changeable from the pre-draft sheet or Settings (takes effect from the next draft).
import { sheet, icon } from './core.js';
import { store } from '../store.js';
import { franchiseKeys, teamInfo } from '../db.js';
import { DIVISIONS, DIV_NAMES, DIV_OF, confName } from '../sim/league.js';
import { esc, onColor } from '../util.js';
import { sfx } from '../fx.js';

/** City name, code and today's colours for a franchise, plus its division. */
export function cityInfo(fr) {
  if (!DIV_OF[fr]) return null;
  const keys = franchiseKeys(fr);
  const t = teamInfo(keys[keys.length - 1]);
  return { fr, city: t.city, abbr: t.abbr, c1: t.c1, c2: t.c2, conf: DIV_OF[fr].conf, div: DIV_OF[fr].div, divName: `${confName(DIV_OF[fr].conf)} ${DIV_OF[fr].div}` };
}

export const homeCity = () => (DIV_OF[store.meta.city] ? store.meta.city : null);

export function cityBadge(c, size = 'sm') {
  return `<span class="tbadge ${size}" style="--c1:${c.c1};--c2:${c.c2};color:${onColor(c.c1)}"><span>${esc(c.abbr)}</span></span>`;
}

/** Ask for a home city. Resolves to the franchise code, or null if dismissed. */
export function chooseCity({ first = false, later = false } = {}) {
  const cur = homeCity();
  return new Promise((resolve) => {
    let done = false;
    const groups = Object.keys(DIVISIONS).map((conf) => DIV_NAMES.map((d) => `
      <div class="city-div">${confName(conf)} ${d}</div>
      <div class="city-grid">${DIVISIONS[conf][d].map((fr) => {
        const c = cityInfo(fr);
        return `<button class="city-btn ${fr === cur ? 'on' : ''}" data-fr="${fr}">${cityBadge(c)}<span>${esc(c.city)}</span>${fr === cur ? icon('check') : ''}</button>`;
      }).join('')}</div>`).join('')).join('');
    const s = sheet(`
      <h3 class="m-title">${first ? 'Pick your home city' : 'Home city'}</h3>
      <p class="dim small" style="margin:4px 0 4px;line-height:1.4">Your team plays in that city's division and takes its place in the league. You can still draft its players. ${later ? 'Your season in progress finishes as it is; the city applies from your next draft.' : first ? 'Change it any time in Settings.' : 'Takes effect from your next draft.'}</p>
      ${groups}`, { cls: 'city-sheet', onClose: () => { if (!done) { done = true; resolve(null); } } });
    s.el.querySelectorAll('.city-btn').forEach((b) => b.addEventListener('click', () => {
      sfx.tap();
      store.meta.city = b.dataset.fr;
      store.saveMeta();
      done = true;
      resolve(b.dataset.fr);
      s.close();
    }));
  });
}

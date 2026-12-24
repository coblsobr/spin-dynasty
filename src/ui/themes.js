// The theme picker: a panel pinned to the bottom of the screen, so the page above it restyles as you tap. It looks the
// same in every theme (each swatch is drawn in its own theme's colours and font), and nothing in it moves. A locked
// theme says what unlocks it and how far along you are.
import { h, icon, applyTheme, pushOverlay, $, $$ } from './core.js';
import { store } from '../store.js';
import { THEMES, DEFAULT_THEME, currentTheme, themeOpen, themeEarned, themeAchId } from '../themes.js';
import { BY_ID, themeProgress } from '../achievements.js';
import { esc } from '../util.js';
import { sfx, buzz } from '../fx.js';

/** A sample of a theme in its own colours and title font. */
export const swatchHtml = (t) =>
  `<span class="th-swatch" style="background:${t.bg};color:${t.fg};font-family:${esc(t.font)}" aria-hidden="true">4th<i style="background:${t.accent}"></i></span>`;

export const themeCount = () => ({ have: THEMES.filter((t) => themeEarned(t.id)).length, of: THEMES.length });

function rowHtml(t, p, fresh) {
  const open = themeOpen(t.id), earned = themeEarned(t.id);
  const task = t.id === DEFAULT_THEME ? null : BY_ID[themeAchId(t.id)];
  const on = currentTheme().id === t.id;
  const bar = !earned && p && p.need > 1
    ? `<span class="th-prog"><i><b style="width:${(p.have / p.need) * 100}%"></b></i>${p.have}/${p.need}</span>` : '';
  return `<button class="th-row ${on ? 'on' : ''} ${open ? '' : 'locked'}" role="radio" aria-checked="${on}" aria-disabled="${!open}" data-id="${t.id}">
    ${swatchHtml(t)}
    <span class="th-text"><b>${esc(t.name)}${fresh.has(t.id) ? '<em>New</em>' : ''}</b>
      <span>${esc(earned ? t.note : task.desc)}</span>${bar}</span>
    <span class="th-mark">${open ? icon('check') : icon('lock')}</span>
  </button>`;
}

/** Open the picker. `onClose` runs when it's dismissed (not when the screen under it changes). */
export function themeSheet({ onClose } = {}) {
  const fresh = new Set(store.meta.themeNew || []);
  if (fresh.size) { store.meta.themeNew = []; store.saveMeta(); }
  const progress = themeProgress();
  const n = themeCount();
  const el = h(`<div class="th-sheet" role="dialog" aria-label="Themes">
    <div class="th-head"><div><b>Themes</b><span>${n.have} of ${n.of} unlocked${store.settings.dev ? ' · dev mode: all open' : ''}</span></div><button class="th-done">Done</button></div>
    <div class="th-list" role="radiogroup" aria-label="Theme">${THEMES.map((t) => rowHtml(t, progress[t.id], fresh)).join('')}</div>
  </div>`);
  document.body.appendChild(el);
  const list = $('.th-list', el);
  const o = pushOverlay(el, (instant) => {
    document.documentElement.style.removeProperty('--th-room');
    if (onClose && !instant) onClose();
  });
  // leave room to scroll the page clear of the panel, and start at the one in use (or the newest)
  document.documentElement.style.setProperty('--th-room', `${el.offsetHeight}px`);
  const first = $(`[data-id="${[...fresh][0] || currentTheme().id}"]`, el);
  list.scrollTop = Math.max(0, first.offsetTop - list.offsetTop - (list.clientHeight - first.offsetHeight) / 2);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));

  $('.th-done', el).addEventListener('click', () => { sfx.tap(); o.close(); });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('.th-row');
    if (!b) return;
    sfx.unlock();
    if (b.classList.contains('locked')) {
      sfx.bad();
      buzz(8);
      b.classList.remove('nope');
      void b.offsetWidth; // restart the shake
      b.classList.add('nope');
      return;
    }
    store.settings.theme = b.dataset.id;
    store.saveSettings();
    applyTheme();
    sfx.tap();
    buzz(6);
    for (const x of $$('.th-row', el)) {
      x.classList.toggle('on', x === b);
      x.setAttribute('aria-checked', String(x === b));
    }
  });
  return o;
}

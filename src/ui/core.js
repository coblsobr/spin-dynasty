// Router, DOM helpers, sheets/modals, toasts and shared UI components.
import { esc, onColor } from '../util.js';
import { sfx } from '../fx.js';
import { yearsLabel, teamInfo, rankOf, posLabel } from '../db.js';
import { store } from '../store.js';
import { icon } from './icons.js';
import { currentTheme, DEFAULT_THEME } from '../themes.js';
export { icon };

const screens = {};
let root = null;
let current = null;
let currentName = null;
const overlays = [];

export function register(name, mod) { screens[name] = mod; }

export function mount(el) {
  root = el;
  // Screens redraw parts of themselves, so the sound button is (re)added whenever the screen changes.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; addSoundButtons(); });
  }).observe(root, { childList: true, subtree: true });
}

// ------------------------------------------------------------------ sound button + theme
function soundHtml(cls = '') {
  const on = !!store.settings.sound;
  return `<button class="iconbtn sound-btn ${cls}" data-sound aria-label="${on ? 'Mute' : 'Unmute'}" aria-pressed="${!on}">${icon(on ? 'sound' : 'mute')}</button>`;
}

/** A mute button at the top of every screen: the nav bar, the live scoreboard, or the corner of the home screen. */
function addSoundButtons() {
  const el = root && root.firstElementChild;
  if (!el) return;
  const bar = el.querySelector('.topbar');
  if (bar && !bar.querySelector('[data-sound]')) bar.insertAdjacentHTML('beforeend', soundHtml());
  const sb = el.querySelector('.sb-top');
  if (sb && !sb.querySelector('[data-sound]')) sb.insertAdjacentHTML('beforeend', soundHtml('sm'));
  if (el.classList.contains('home') && !el.querySelector(':scope > [data-sound]')) el.insertAdjacentHTML('afterbegin', soundHtml('home-sound'));
}

export function setSound(on) {
  store.settings.sound = !!on;
  store.saveSettings();
  for (const b of document.querySelectorAll('[data-sound]')) {
    b.innerHTML = icon(on ? 'sound' : 'mute');
    b.setAttribute('aria-label', on ? 'Mute' : 'Unmute');
    b.setAttribute('aria-pressed', String(!on));
  }
  for (const t of document.querySelectorAll('.toggle[data-k="sound"]')) t.classList.toggle('on', !!on);
}

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-sound]');
  if (!b) return;
  ev.stopPropagation();
  setSound(!store.settings.sound);
  if (store.settings.sound) { sfx.unlock(); sfx.tap(); }
  toast(store.settings.sound ? 'Sound on' : 'Sound off');
}, true);

/** Put on the theme from settings. Dark mode is the original theme's; the others have their own look. */
export function applyTheme() {
  const t = currentTheme();
  if (store.settings.theme && store.settings.theme !== t.id) { store.settings.theme = t.id; store.saveSettings(); }
  const root = document.documentElement;
  const original = t.id === DEFAULT_THEME;
  root.classList.toggle('dark', original && !!store.settings.dark);
  if (original) { delete root.dataset.theme; delete root.dataset.flat; } else { root.dataset.theme = t.id; root.dataset.flat = ''; }
  // the strips behind the phone's status and navigation bars: the app paints them, a browser uses theme-color
  const page = original && store.settings.dark ? '#1b1813' : t.bg;
  document.querySelector('meta[name="theme-color"]').content = original ? '#17150f' : page;
  try {
    const b = window.AndroidBridge;
    if (b && b.setBars) b.setBars(page, onColor(page) !== '#17150f');
  } catch (e) { /* an app from before 1.5 */ }
}

let beforeGo = null;
/** hook(name, params) -> true to cancel the navigation (used to apply a downloaded update between screens). */
export function setBeforeGo(hook) { beforeGo = hook; }
export const overlayOpen = () => overlays.length > 0;

export function go(name, params = {}) {
  if (beforeGo && beforeGo(name, params)) return;
  if (current && current.destroy) current.destroy();
  closeAllOverlays();
  const el = document.createElement('div');
  el.className = 'screen enter';
  el.dataset.screen = name;
  root.replaceChildren(el);
  currentName = name;
  current = screens[name];
  current.render(el, params);
  addSoundButtons();
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('enter')));
  window.scrollTo(0, 0);
}

export const screenName = () => currentName;

/** Android back button. Return true when handled in-app. */
export function handleBack() {
  if (overlays.length) {
    const top = overlays[overlays.length - 1];
    if (top.dismissable !== false) top.close();
    return true;
  }
  if (current && current.onBack) return current.onBack() !== false;
  if (currentName !== 'home') {
    go('home');
    return true;
  }
  return false;
}

export function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export const $ = (sel, r = document) => r.querySelector(sel);
export const $$ = (sel, r = document) => [...r.querySelectorAll(sel)];

/** Delegate clicks on [data-act] to handlers[act](el, ev). */
export function actions(el, handlers) {
  el.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-act]');
    if (!t || !el.contains(t) || t.disabled) return;
    const fn = handlers[t.dataset.act];
    if (fn) {
      sfx.unlock();
      fn(t, ev);
    }
  });
}

// ------------------------------------------------------------------ overlays
function closeAllOverlays() {
  while (overlays.length) overlays[overlays.length - 1].close(true);
}

/** Make an element that's already on the page close with the back button, like a sheet. It hides without `open`. */
export function pushOverlay(el, onClose) {
  const o = {
    el,
    close(instant) {
      const i = overlays.indexOf(o);
      if (i < 0) return;
      overlays.splice(i, 1);
      el.classList.remove('open');
      setTimeout(() => el.remove(), instant ? 0 : 280);
      if (onClose) onClose(!!instant);
    },
  };
  overlays.push(o);
  return o;
}

/** Bottom sheet. Returns {el, close}. */
export function sheet(html, { onClose, dismissable = true, cls = '' } = {}) {
  const wrap = h(`<div class="overlay"><div class="scrim"></div><div class="sheet ${cls}"><div class="grab"></div>${html}</div></div>`);
  document.body.appendChild(wrap);
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  const o = {
    el: wrap.querySelector('.sheet'),
    dismissable,
    close(instant) {
      const i = overlays.indexOf(o);
      if (i >= 0) overlays.splice(i, 1);
      if (instant) wrap.remove();
      else {
        wrap.classList.remove('open');
        setTimeout(() => wrap.remove(), 320);
      }
      if (onClose) onClose();
    },
  };
  if (dismissable) wrap.querySelector('.scrim').addEventListener('click', () => o.close());
  overlays.push(o);
  return o;
}

/** Centered modal. */
export function modal(html, { onClose, dismissable = true, cls = '' } = {}) {
  const wrap = h(`<div class="overlay modal-wrap"><div class="scrim"></div><div class="modal ${cls}">${html}</div></div>`);
  document.body.appendChild(wrap);
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  const o = {
    el: wrap.querySelector('.modal'),
    dismissable,
    close(instant) {
      const i = overlays.indexOf(o);
      if (i >= 0) overlays.splice(i, 1);
      if (instant) wrap.remove();
      else {
        wrap.classList.remove('open');
        setTimeout(() => wrap.remove(), 260);
      }
      if (onClose) onClose();
    },
  };
  if (dismissable) wrap.querySelector('.scrim').addEventListener('click', () => o.close());
  overlays.push(o);
  return o;
}

export function confirmBox(title, body, okLabel = 'OK', cancelLabel = 'Cancel') {
  return new Promise((resolve) => {
    let done = false;
    const m = modal(`<h3 class="m-title">${esc(title)}</h3><p class="m-body">${body}</p>
      <div class="m-actions"><button class="btn ghost" data-r="0">${esc(cancelLabel)}</button><button class="btn primary" data-r="1">${esc(okLabel)}</button></div>`,
    { onClose: () => { if (!done) resolve(false); } });
    m.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (!b) return;
      done = true;
      resolve(b.dataset.r === '1');
      m.close();
    });
  });
}

export function toast(msg, ms = 1800) {
  const t = h(`<div class="toast">${msg}</div>`);
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, ms);
}

// ------------------------------------------------------------------ components
export function tier(ovr) {
  return ovr >= 95 ? 'elite' : ovr >= 90 ? 'gold' : ovr >= 84 ? 'silver' : ovr >= 78 ? 'bronze' : 'base';
}

export function ovrBadge(ovr, cls = '') {
  return `<span class="ovr ${tier(ovr)} ${cls}">${ovr}</span>`;
}

export function teamBadge(t, size = 'md') {
  const c1 = t.c1 || '#444', c2 = t.c2 || '#999';
  return `<span class="tbadge ${size}" style="--c1:${c1};--c2:${c2};color:${onColor(c1)}"><span>${esc(t.abbr || '')}</span>${t.dec ? `<em>'${String(t.dec).slice(2)}</em>` : ''}</span>`;
}

/** "1990s" that stays lowercase-s inside uppercase headings. */
export const decHtml = (dec) => `<span>${dec}<span class="lc">s</span></span>`;

export function originLabel(key) {
  const t = teamInfo(key);
  return t ? t.label : '';
}

/** Position rank chip, e.g. "#24 QB" (all players in the game at that position). */
export function rankChip(p, long = false) {
  const r = rankOf(p);
  if (!r) return '';
  const cls = r.rank <= 10 ? 'top10' : r.rank <= 50 ? 'top50' : '';
  return `<span class="rank ${cls}" title="#${r.rank} of ${r.of}"><b>#${r.rank}</b>${long ? ` <i>of ${r.of} ${posLabel(p.g)}s</i>` : ` <i>${posLabel(p.g)}</i>`}</span>`;
}

export function playerRow(p, extra = '') {
  const t = teamInfo(p.from);
  return `<div class="prow" style="--tc:${t ? t.c1 : '#888'};--tc2:${t ? t.c2 : '#ccc'}">
    ${ovrBadge(p.ovr)}
    <div class="prow-main"><div class="prow-name">${esc(p.name)}</div><div class="prow-meta">${esc(p.sub || p.g)} · ${t ? esc(t.label) : ''}${p.y0 ? ` · ${yearsLabel(p)}` : ''}</div></div>
    ${rankChip(p)}${extra}
  </div>`;
}

/** Animate a number counting up inside an element. */
export function countTo(el, to, ms = 600) {
  if (!el) return;
  const from = Number(el.dataset.v || el.textContent) || 0;
  el.dataset.v = to;
  if (from === to) { el.textContent = to; return; }
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - t0) / ms);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Move a visual clone of `fromEl` onto `toEl` (FLIP), then call done. */
export function flyTo(fromEl, toEl, done, ms = 520) {
  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();
  const c = fromEl.cloneNode(true);
  c.classList.add('flying');
  Object.assign(c.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', margin: 0, zIndex: 80 });
  document.body.appendChild(c);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const s = Math.max(0.2, Math.min(b.width / a.width, b.height / a.height));
  c.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(${(1 + s) / 2}) rotate(-4deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.2 },
  ], { duration: ms, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => {
    c.remove();
    done && done();
  };
}

export function stamp(text, cls = '') {
  const s = h(`<div class="stamp ${cls}"><span>${text}</span></div>`);
  document.body.appendChild(s);
  setTimeout(() => s.classList.add('out'), 1100);
  setTimeout(() => s.remove(), 1600);
}

export function emptyState(icon, text) {
  return `<div class="empty"><div class="empty-ico">${icon}</div><p>${text}</p></div>`;
}

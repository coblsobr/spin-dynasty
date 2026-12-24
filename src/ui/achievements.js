// Achievements screen, and the banner that drops in when you earn one.
import { go, actions, h, icon } from './core.js';
import { store } from '../store.js';
import { ACH, SECTIONS, BY_ID, timesEarned, progress, isOnce, themeProgress } from '../achievements.js';
import { cardHtml, unlocksHtml, unlockedEmblem } from './card.js';
import { esc } from '../util.js';
import { sfx, buzz } from '../fx.js';
import { THEME } from '../themes.js';
import { swatchHtml, themeSheet } from './themes.js';

// ------------------------------------------------------------------ banner
const queue = []; // { id } for a first time, { again: [ids] }, or { more: count }
let showing = false;
const FULL = 4; // first times shown one by one before the rest are summed up
// the biggest go first
const RANK = ['theme', 'title', 'career', 'season', 'stats', 'draft', 'player', 'game', 'score', 'days', 'collect'];
const rank = (id) => RANK.indexOf(BY_ID[id].sec);

/**
 * Banners for achievements just counted: one each for the ones earned for the first time, and a single one
 * for everything you've done before (a good game repeats a lot of them).
 */
export function announce(ids) {
  if (!ids || !ids.length) return;
  const batch = {};
  for (const id of ids) if (BY_ID[id]) batch[id] = (batch[id] || 0) + 1;
  const first = Object.keys(batch).filter((id) => timesEarned(id) <= batch[id]).sort((a, b) => rank(a) - rank(b));
  const again = Object.keys(batch).filter((id) => timesEarned(id) > batch[id]).sort((a, b) => rank(a) - rank(b));
  for (const id of first.slice(0, FULL)) queue.push({ id });
  if (first.length > FULL) queue.push({ more: first.length - FULL });
  if (again.length) queue.push({ again });
  if (!showing) next();
}

function bannerHtml(x) {
  if (x.id) {
    const a = BY_ID[x.id];
    if (a.theme) {
      return `<div class="ach-banner" role="status">${swatchHtml(THEME[a.theme])}
        <div class="grow"><div class="ach-k">Theme unlocked</div><div class="ach-n">${esc(THEME[a.theme].name)}</div><div class="ach-d">${esc(a.desc)}</div>
          <div class="ach-t">Tap to try it on</div></div>
      </div>`;
    }
    const em = unlockedEmblem(a);
    return `<div class="ach-banner ${a.bad ? 'bad' : ''}" role="status">
      ${em ? `<span class="ach-emblem">${em}</span>` : `<span class="ach-medal">${icon(a.icon)}</span>`}
      <div class="grow"><div class="ach-k">Achievement unlocked</div><div class="ach-n">${esc(a.name)}</div><div class="ach-d">${esc(a.desc)}</div>
        <div class="ach-t">New title: <b>${esc(a.title)}</b></div></div>
    </div>`;
  }
  const names = (x.again || []).map((id) => BY_ID[id].name);
  return `<div class="ach-banner" role="status"><span class="ach-medal">${icon('medal')}</span>
    <div class="grow">${x.more ? `<div class="ach-k">Achievements unlocked</div><div class="ach-n">And ${x.more} more</div><div class="ach-d">See them all under Achievements</div>`
    : `<div class="ach-k">Earned again</div><div class="ach-d">${esc(names.slice(0, 3).join(', '))}${names.length > 3 ? ` and ${names.length - 3} more` : ''}</div>`}</div>
  </div>`;
}

function next() {
  const x = queue.shift();
  if (!x) { showing = false; return; }
  showing = true;
  const b = h(bannerHtml(x));
  document.body.appendChild(b);
  requestAnimationFrame(() => b.classList.add('show'));
  if (!x.again) { sfx.ach(); buzz(15); }
  const close = () => {
    if (!b.isConnected) return;
    b.classList.remove('show');
    setTimeout(() => { b.remove(); next(); }, 260);
  };
  // a tap clears everything waiting too, so the banners never keep you from what's under them
  b.addEventListener('click', () => {
    queue.length = 0;
    close();
    if (x.id && BY_ID[x.id].theme) themeSheet();
  });
  setTimeout(close, x.again ? 2000 : x.id && BY_ID[x.id].theme ? 4200 : queue.length > 2 ? 1800 : 2800);
}

// ------------------------------------------------------------------ screen
function row(a, prog) {
  const p = a.theme && a.need > 1 && !timesEarned(a.id) ? prog[a.theme] : null;
  const n = timesEarned(a.id);
  const isNew = (store.meta.achNew || []).includes(a.id);
  const count = !n ? '<small>Not yet</small>' : isOnce(a.id) ? icon('check') : `<b>${n}</b><small>${n === 1 ? 'time' : 'times'}</small>`;
  return `<div class="achrow ${n ? 'got' : ''} ${a.bad ? 'bad' : ''}">
    <span class="ach-medal">${icon(n ? a.icon : 'lock')}</span>
    <div class="grow"><div class="an">${esc(a.name)}${isNew ? ' <span class="pill red new">New</span>' : ''}</div><div class="ad">${esc(a.desc)}</div>${p ? `<div class="ach-prog"><i><b style="width:${(p.have / p.need) * 100}%"></b></i>${p.have}/${p.need}</div>` : ''}${a.theme ? `<div class="unlocks">${swatchHtml(THEME[a.theme])}<span class="u-title">${esc(THEME[a.theme].name)} theme</span></div>` : unlocksHtml(a)}</div>
    <span class="ac">${count}</span>
  </div>`;
}

export function render(el) {
  const p = progress();
  const prog = themeProgress();
  el.innerHTML = `<div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">Achievements</div></div>
    <div class="content">
      <button class="pcard-btn" data-act="card" aria-label="Edit your player card">${cardHtml()}</button>
      <p class="dim small center" style="margin:8px 0 12px">Each one unlocks a title for your card. Some add an emblem, a background or a whole theme.</p>
      <div class="ach-sum">
        <div><b>${p.earned}</b><span>of ${p.of} earned</span></div>
        <div><b>${p.total}</b><span>times earned</span></div>
        <div class="ach-bar"><i style="width:${(p.earned / p.of) * 100}%"></i></div>
      </div>
      ${SECTIONS.map(([sec, label]) => {
    const list = ACH.filter((a) => a.sec === sec);
    return `<div class="section-title">${label} <span class="dim">${list.filter((a) => timesEarned(a.id)).length}/${list.length}</span></div><div class="achlist">${list.map((a) => row(a, prog)).join('')}</div>`;
  }).join('')}
    </div>`;
  actions(el, { back: () => go('home'), card: () => go('card', { from: 'achievements' }) });
  // "New" marks show once.
  if ((store.meta.achNew || []).length) {
    store.meta.achNew = [];
    store.saveMeta();
  }
}

export function onBack() { go('home'); return true; }

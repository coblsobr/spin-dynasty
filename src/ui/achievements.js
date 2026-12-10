// Achievements screen, and the banner that drops in when you earn one.
import { go, actions, h, icon } from './core.js';
import { store } from '../store.js';
import { ACH, SECTIONS, BY_ID, timesEarned, progress } from '../achievements.js';
import { esc } from '../util.js';
import { sfx, buzz } from '../fx.js';

// ------------------------------------------------------------------ banner
const queue = [];
let showing = false;

/** Show an "Achievement unlocked" banner for each id (queued, one at a time). */
export function announce(ids) {
  if (!ids || !ids.length) return;
  for (const id of ids) if (BY_ID[id] && !queue.includes(id)) queue.push(id);
  if (!showing) next();
}

function next() {
  const id = queue.shift();
  if (!id) { showing = false; return; }
  showing = true;
  const a = BY_ID[id];
  const n = timesEarned(id);
  const b = h(`<div class="ach-banner ${a.bad ? 'bad' : ''}" role="status">
    <span class="ach-medal">${icon(a.icon)}</span>
    <div class="grow"><div class="ach-k">${n > 1 ? `Achievement · ${n}×` : 'Achievement unlocked'}</div><div class="ach-n">${esc(a.name)}</div><div class="ach-d">${esc(a.desc)}</div></div>
  </div>`);
  document.body.appendChild(b);
  requestAnimationFrame(() => b.classList.add('show'));
  sfx.ach();
  buzz(15);
  const close = () => {
    if (!b.isConnected) return;
    b.classList.remove('show');
    setTimeout(() => { b.remove(); next(); }, 260);
  };
  b.addEventListener('click', close);
  setTimeout(close, queue.length > 2 ? 1400 : 2600);
}

// ------------------------------------------------------------------ screen
function row(a) {
  const n = timesEarned(a.id);
  const isNew = (store.meta.achNew || []).includes(a.id);
  return `<div class="achrow ${n ? 'got' : ''} ${a.bad ? 'bad' : ''}">
    <span class="ach-medal">${icon(n ? a.icon : 'lock')}</span>
    <div class="grow"><div class="an">${esc(a.name)}${isNew ? ' <span class="pill red new">New</span>' : ''}</div><div class="ad">${esc(a.desc)}</div></div>
    <span class="ac">${n ? `<b>${n}</b><small>${n === 1 ? 'time' : 'times'}</small>` : '<small>Not yet</small>'}</span>
  </div>`;
}

export function render(el) {
  const p = progress();
  el.innerHTML = `<div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">Achievements</div><span class="sub">${p.earned}/${p.of}</span></div>
    <div class="content">
      <div class="ach-sum">
        <div><b>${p.earned}</b><span>of ${p.of} earned</span></div>
        <div><b>${p.total}</b><span>times earned</span></div>
        <div class="ach-bar"><i style="width:${(p.earned / p.of) * 100}%"></i></div>
      </div>
      ${SECTIONS.map(([sec, label]) => `<div class="section-title">${label}</div><div class="achlist">${ACH.filter((a) => a.sec === sec).map(row).join('')}</div>`).join('')}
    </div>`;
  actions(el, { back: () => go('home') });
  // "New" marks show once.
  if ((store.meta.achNew || []).length) {
    store.meta.achNew = [];
    store.saveMeta();
  }
}

export function onBack() { go('home'); return true; }

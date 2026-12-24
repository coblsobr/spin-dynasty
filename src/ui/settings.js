import { go, actions, confirmBox, toast, icon, setSound, applyTheme } from './core.js';
import { store } from '../store.js';
import { sfx } from '../fx.js';
import { VERSION, BUILD, appVersion, source } from '../hosting.js';
import { chooseCity, homeCity, cityInfo, cityBadge } from './city.js';
import { DIFFICULTY_NAME } from '../sim/league.js';
import { defaultLevel, changeLevel, LEVEL_NOTE, aidsNote } from './levels.js';
import { esc } from '../util.js';
import { themeSheet, themeCount } from './themes.js';
import { currentTheme, DEFAULT_THEME } from '../themes.js';

const SPEED = [[90, 'Slow'], [60, 'Normal'], [30, 'Fast']];

// Dev mode is hidden: tap Haptics 4 times and then Sound 4 times (or Sound first) within a few seconds. That turns
// dev mode on (every rating shown, every difficulty and theme open) and shows its switch; the same taps again turn it off and
// hide it. Each switch flips an even number of times, so sound and haptics end up as they were.
const CODE = ['haptics', 'haptics', 'haptics', 'haptics', 'sound', 'sound', 'sound', 'sound'];
let taps = [];
function secretTap(k) {
  const now = Date.now();
  taps = [...taps.filter((t) => now - t.at < 8000), { k, at: now }].slice(-8);
  const seq = taps.map((t) => t.k).join();
  if (seq !== CODE.join() && seq !== [...CODE].reverse().join()) return false;
  taps = [];
  return true;
}

export function render(el) {
  const s = store.settings;
  const tog = (k) => `<button class="toggle ${s[k] ? 'on' : ''}" data-act="tog" data-k="${k}" aria-label="${k}"></button>`;
  const shell = appVersion();
  const n = themeCount();
  el.innerHTML = `
    <div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">Settings</div></div>
    <div class="content">
      <div class="set-row"><div class="sl"><b>Sound effects</b><span>Reel ticks, touchdowns, crowd moments</span></div>${tog('sound')}</div>
      <div class="set-row"><div class="sl"><b>Haptics</b><span>Vibrate when the reels lock</span></div>${tog('haptics')}</div>
      <button class="set-row set-link" data-act="theme"><div class="sl"><b>Theme</b><span>${n.have} of ${n.of} unlocked</span></div><span class="pill">${esc(currentTheme().name)}</span></button>
      ${currentTheme().id === DEFAULT_THEME ? `<div class="set-row"><div class="sl"><b>Dark mode</b><span>Dark backgrounds, easier on the eyes at night</span></div>${tog('dark')}</div>` : ''}
      <div class="set-row"><div class="sl"><b>Live game speed</b><span>Slow 90s · Normal 60s · Fast 30s</span></div>
        <div class="seg">${SPEED.map(([v, l]) => `<button data-act="speed" data-v="${v}" class="${s.speed === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="section-title">Your team</div>
      ${(() => { const c = cityInfo(homeCity()); return `<button class="set-row set-link" data-act="city"><div class="sl"><b>Home city</b><span>${c ? `${esc(c.city)} · ${esc(c.divName)}` : 'Not chosen yet'}</span></div>${c ? cityBadge(c) : ''}</button>`; })()}
      ${(() => { const v = defaultLevel(); return `<button class="set-row set-link" data-act="level"><div class="sl"><b>Difficulty</b><span>${esc(LEVEL_NOTE[v])} · ${aidsNote(v)}</span></div><span class="pill">${DIFFICULTY_NAME[v]}</span></button>`; })()}
      <button class="set-row set-link" data-act="card"><div class="sl"><b>Player card</b><span>Your name, title, emblem and background</span></div></button>
      ${s.devShown || s.dev ? `<div class="section-title">Developer</div>
      <div class="set-row"><div class="sl"><b>Dev mode</b><span>See every player's rating and rank in the draft, and use any difficulty or theme without unlocking it</span></div>${tog('dev')}</div>` : ''}
      <div class="section-title">Data</div>
      <button class="btn danger block sm" data-act="reset">Erase all history</button>
      <p class="tiny dim" style="margin-top:22px;line-height:1.5">Fourth &amp; Forever is an unofficial fan game, not affiliated with or endorsed by the NFL or any team. Rosters are built from the open nflverse roster data (1970–2025); player ratings are the game's own estimates. All progress is stored only on this device.</p>
      <p class="tiny dim build-line">v${VERSION} · ${BUILD}${shell ? ` · app ${shell}` : ''}${source() === 'bundled' ? ' · offline copy' : ''}</p>
    </div>`;
  actions(el, {
    back: () => go('home'),
    card: () => { sfx.tap(); go('card', { from: 'settings' }); },
    theme: () => { sfx.tap(); themeSheet({ onClose: () => go('settings') }); },
    city: async () => {
      sfx.tap();
      const before = homeCity();
      const fr = await chooseCity();
      if (!fr) return;
      go('settings');
      const run = store.run;
      if (fr !== before && run && run.league && run.phase !== 'recap') toast(`${cityInfo(fr).city} from your next draft`);
    },
    level: async () => {
      sfx.tap();
      const before = defaultLevel();
      const v = await changeLevel();
      if (!v) return;
      go('settings');
      const run = store.run;
      if (v !== before && run && run.phase !== 'recap') toast(`${DIFFICULTY_NAME[v]} from your next draft`);
    },
    tog: (b) => {
      const k = b.dataset.k;
      if (k === 'sound') {
        setSound(!s.sound);
        if (s.sound) sfx.tap();
      } else {
        s[k] = !s[k];
        b.classList.toggle('on', s[k]);
        store.saveSettings();
        if (k === 'dark') applyTheme();
        sfx.tap();
      }
      if ((k === 'sound' || k === 'haptics') && secretTap(k)) {
        const on = !(s.devShown || s.dev);
        s.devShown = on;
        s.dev = on;
        store.saveSettings();
        applyTheme(); // a theme that isn't unlocked goes back to the original
        toast(on ? 'Dev mode on: all ratings shown, every difficulty and theme open' : 'Dev mode off');
        go('settings');
        return;
      }
      if (k === 'dev') {
        s.devShown = true; // the switch stays put until the taps hide it again
        store.saveSettings();
        applyTheme();
        toast(s.dev ? 'Dev mode on: all ratings shown, every difficulty and theme open' : 'Dev mode off');
        go('settings'); // the difficulty row can change
      }
    },
    speed: (b) => {
      s.speed = +b.dataset.v;
      store.saveSettings();
      b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      sfx.tap();
    },
    reset: async () => {
      if (await confirmBox('Erase everything?', 'All seasons, Hall of Fame teams and records will be deleted. This cannot be undone.', 'Erase', 'Cancel')) {
        store.resetAll();
        applyTheme();
        toast('History erased');
        go('home');
      }
    },
  });
}

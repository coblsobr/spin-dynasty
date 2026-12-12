import { go, actions, confirmBox, toast, icon, setSound, applyTheme } from './core.js';
import { store } from '../store.js';
import { sfx } from '../fx.js';
import { VERSION, BUILD, appVersion, source } from '../hosting.js';
import { chooseCity, homeCity, cityInfo, cityBadge } from './city.js';
import { DIFFICULTY_NAME } from '../sim/league.js';
import { defaultLevel, changeLevel, LEVEL_NOTE, aidsNote } from './levels.js';
import { esc } from '../util.js';

const SPEED = [[90, 'Slow'], [60, 'Normal'], [30, 'Fast']];

export function render(el) {
  const s = store.settings;
  const tog = (k) => `<button class="toggle ${s[k] ? 'on' : ''}" data-act="tog" data-k="${k}" aria-label="${k}"></button>`;
  const shell = appVersion();
  el.innerHTML = `
    <div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">Settings</div></div>
    <div class="content">
      <div class="set-row"><div class="sl"><b>Sound effects</b><span>Reel ticks, touchdowns, crowd moments</span></div>${tog('sound')}</div>
      <div class="set-row"><div class="sl"><b>Haptics</b><span>Vibrate when the reels lock</span></div>${tog('haptics')}</div>
      <div class="set-row"><div class="sl"><b>Dark mode</b><span>Dark backgrounds, easier on the eyes at night</span></div>${tog('dark')}</div>
      <div class="set-row"><div class="sl"><b>Live game speed</b><span>Slow 90s · Normal 60s · Fast 30s</span></div>
        <div class="seg">${SPEED.map(([v, l]) => `<button data-act="speed" data-v="${v}" class="${s.speed === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="section-title">Your team</div>
      ${(() => { const c = cityInfo(homeCity()); return `<button class="set-row set-link" data-act="city"><div class="sl"><b>Home city</b><span>${c ? `${esc(c.city)} · ${esc(c.divName)}` : 'Not chosen yet'}</span></div>${c ? cityBadge(c) : ''}</button>`; })()}
      ${(() => { const v = defaultLevel(); return `<button class="set-row set-link" data-act="level"><div class="sl"><b>Difficulty</b><span>${esc(LEVEL_NOTE[v])} · ${aidsNote(v)}</span></div><span class="pill">${DIFFICULTY_NAME[v]}</span></button>`; })()}
      <div class="section-title">Developer</div>
      <div class="set-row"><div class="sl"><b>Dev mode</b><span>See every player's rating and rank in the draft, and play any difficulty without unlocking it</span></div>${tog('dev')}</div>
      <div class="section-title">Data</div>
      <button class="btn danger block sm" data-act="reset">Erase all history</button>
      <p class="tiny dim" style="margin-top:22px;line-height:1.5">Spin Dynasty is an unofficial fan game, not affiliated with or endorsed by the NFL or any team. Rosters are built from the open nflverse roster data (1970–2025); player ratings are the game's own estimates. All progress is stored only on this device.</p>
      <p class="tiny dim build-line">v${VERSION} · ${BUILD}${shell ? ` · app ${shell}` : ''}${source() === 'bundled' ? ' · offline copy' : ''}</p>
    </div>`;
  actions(el, {
    back: () => go('home'),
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
        return;
      }
      s[k] = !s[k];
      b.classList.toggle('on', s[k]);
      store.saveSettings();
      if (k === 'dark') applyTheme();
      sfx.tap();
      if (k === 'dev') {
        toast(s.dev ? 'Dev mode on: all ratings shown, every level open' : 'Dev mode off');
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

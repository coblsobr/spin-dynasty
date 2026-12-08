import { go, actions, confirmBox, toast, icon } from './core.js';
import { store } from '../store.js';
import { sfx } from '../fx.js';
import { VERSION, BUILD, source, appVersion, inApp, retryLive, checkForUpdate, applyUpdate } from '../hosting.js';

const SEG = {
  difficulty: [['rookie', 'Rookie'], ['pro', 'Pro'], ['legend', 'Legend'], ['goat', 'G.O.A.T.']],
  speed: [[45, 'Slow'], [30, 'Normal'], [15, 'Fast']],
  respins: [[0, '0'], [1, '1'], [2, '2'], [3, '3']],
  scouts: [[1, '1'], [3, '3'], [5, '5'], ['open', 'All']],
};

function appRow() {
  const src = source();
  const shell = appVersion();
  const where = {
    live: ['Auto-updates on', 'Updates install automatically: new versions load the next time you open the game.'],
    bundled: ['Offline copy', "Couldn't reach the game's website, so this is the copy built into the app. Your seasons carry over."],
    local: ['Local preview', 'Running from local files.'],
  }[src];
  const btn = src === 'live'
    ? '<button class="btn sm" data-act="update">Check for updates</button>'
    : src === 'bundled' && inApp() ? '<button class="btn sm" data-act="live">Go online</button>' : '';
  return `
      <div class="set-row"><div class="sl"><b>${where[0]}</b><span>${where[1]}</span></div>${btn}</div>
      <p class="tiny dim mono build-line">Game v${VERSION} · build ${BUILD}${shell ? ` · Android app v${shell}` : ''}</p>`;
}

export function render(el) {
  const s = store.settings;
  const seg = (k) => `<div class="seg">${SEG[k].map(([v, l]) => `<button data-act="seg" data-k="${k}" data-v="${v}" class="${String(s[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const tog = (k) => `<button class="toggle ${s[k] ? 'on' : ''}" data-act="tog" data-k="${k}" aria-label="${k}"></button>`;
  el.innerHTML = `
    <div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">Settings</div></div>
    <div class="content">
      <div class="set-row"><div class="sl"><b>Sound effects</b><span>Reel ticks, touchdowns, crowd moments</span></div>${tog('sound')}</div>
      <div class="set-row"><div class="sl"><b>Haptics</b><span>Vibrate when the reels lock</span></div>${tog('haptics')}</div>
      <div class="set-row"><div class="sl"><b>Difficulty</b><span>Opponent strength (new seasons)</span></div>${seg('difficulty')}</div>
      <div class="set-row"><div class="sl"><b>Live game speed</b><span>Slow 45s · Normal 30s · Fast 15s</span></div>${seg('speed')}</div>
      <div class="set-row"><div class="sl"><b>Re-spins per draft</b><span>Skip a bad roll (new drafts)</span></div>${seg('respins')}</div>
      <div class="set-row"><div class="sl"><b>Scouting reports</b><span>Reveal hidden ratings and ranks. All = ratings always shown</span></div>${seg('scouts')}</div>
      <div class="section-title">App</div>
      ${appRow()}
      <div class="section-title">Data</div>
      <button class="btn danger block sm" data-act="reset">Erase all history</button>
      <p class="tiny dim" style="margin-top:22px;line-height:1.5">Spin Dynasty is an unofficial fan game, not affiliated with or endorsed by the NFL or any team. Rosters are built from the open nflverse roster data (1960–2025); player ratings are the game's own estimates. All progress is stored only on this device.</p>
    </div>`;
  actions(el, {
    back: () => go('home'),
    tog: (b) => {
      s[b.dataset.k] = !s[b.dataset.k];
      b.classList.toggle('on', s[b.dataset.k]);
      store.saveSettings();
      sfx.tap();
    },
    seg: (b) => {
      const k = b.dataset.k;
      const v = SEG[k].find(([x]) => String(x) === b.dataset.v)[0];
      s[k] = v;
      store.saveSettings();
      b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      sfx.tap();
    },
    update: async (b) => {
      sfx.tap();
      b.disabled = true;
      b.textContent = 'Checking…';
      if (await checkForUpdate()) {
        toast('Update found. Restarting');
        setTimeout(applyUpdate, 700);
      } else {
        toast(navigator.onLine === false ? "You're offline" : "You're on the latest version");
        b.disabled = false;
        b.textContent = 'Check for updates';
      }
    },
    live: () => {
      sfx.tap();
      toast('Connecting…');
      retryLive();
    },
    reset: async () => {
      if (await confirmBox('Erase everything?', 'All seasons, Hall of Fame teams and records will be deleted. This cannot be undone.', 'Erase', 'Cancel')) {
        store.resetAll();
        toast('History erased');
        go('home');
      }
    },
  });
}

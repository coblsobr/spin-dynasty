// Fourth & Forever entry point.
import { register, mount, go, handleBack, setBeforeGo, screenName, overlayOpen, toast, applyTheme } from './ui/core.js';
import * as home from './ui/home.js';
import * as draft from './ui/draft.js';
import * as achievements from './ui/achievements.js';
import * as card from './ui/card.js';
import { startSeason } from './ui/draft.js';
import { migrate } from './achievements.js';
import * as season from './ui/season.js';
import * as live from './ui/live.js';
import * as recap from './ui/recap.js';
import * as settings from './ui/settings.js';
import { hof, history, detail, records } from './ui/history.js';
import { store } from './store.js';
import { sfx } from './fx.js';
import { initHosting, on, updateReady, applyUpdate, justUpdated, resumed } from './hosting.js';

register('home', home);
register('draft', draft);
register('achievements', achievements);
register('card', card);
// Old saves can be parked on the retired name-your-team screen: finish the setup and go to the season.
register('teamname', { render: () => { if (store.run && store.run.phase === 'name') startSeason(store.run); go(store.run ? 'season' : 'home'); } });
register('season', season);
register('live', live);
register('recap', recap);
register('settings', settings);
register('hof', hof);
register('history', history);
register('season-detail', detail);
register('records', records);

// Called by the Android shell on the hardware back button. true = handled.
window.SD = { onBack: () => handleBack(), resumed: () => resumed() };

document.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
document.addEventListener('contextmenu', (e) => e.preventDefault());

// A newer build downloaded in the background is applied by reloading between screens, never mid-game.
const CALM = ['home', 'settings', 'hof', 'history', 'records', 'season-detail', 'achievements', 'card'];
setBeforeGo((name) => {
  if (name === 'home' && updateReady()) {
    applyUpdate();
    return true;
  }
  return false;
});
on('update', () => {
  if (CALM.includes(screenName()) && !overlayOpen()) applyUpdate();
});
on('install', () => {
  if (screenName() === 'home') home.showInstall();
});

migrate();
applyTheme();
mount(document.getElementById('app'));
const resume = store.run && store.run.phase !== 'recap' && new URLSearchParams(location.search).get('screen');
go(resume || 'home');
initHosting();
if (justUpdated()) setTimeout(() => toast('Updated to the latest version'), 400);

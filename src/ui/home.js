import { go, actions, modal, sheet, confirmBox, toast, icon, overlayOpen } from './core.js';
import { store } from '../store.js';
import { esc } from '../util.js';
import { SLOTS } from '../db.js';
import { sfx } from '../fx.js';
import { canInstall, promptInstall } from '../hosting.js';
import { chooseLevel } from './levels.js';
import { progress } from '../achievements.js';
import { startSeason } from './draft.js';
import { homeCity, chooseCity } from './city.js';
import { cardHtml } from './card.js';
import { themeSheet, themeCount } from './themes.js';
import { currentTheme } from '../themes.js';

let cityAsked = false; // asked once per launch, until a city is picked

function runSummary(run) {
  if (!run) return '';
  if (run.phase === 'draft') {
    const n = SLOTS.filter((s) => run.draft.slots[s]).length;
    return `Draft in progress · ${n}/${SLOTS.length} picked`;
  }
  if (run.phase === 'name') return 'Draft complete · ready for kickoff';
  if (run.phase === 'season' || run.phase === 'recap') {
    const lg = run.league;
    if (!lg) return '';
    let w = 0, l = 0, t = 0;
    for (const e of lg.log) { if (e.round === undefined) { if (e.res === 'W') w++; else if (e.res === 'L') l++; else t++; } }
    const where = lg.phase === 'regular' ? `Week ${lg.week + 1}` : lg.phase === 'playoffs' ? 'Playoffs' : 'Season over';
    return `${esc(run.team.name)} · ${w}-${l}${t ? '-' + t : ''} · ${where}`;
  }
  return '';
}

const themeLine = () => { const n = themeCount(); return `${esc(currentTheme().name)} · ${n.have} of ${n.of} unlocked`; };

export function render(el) {
  const newCards = (store.meta.cardNew || []).length;
  const A = { ...progress(), fresh: (store.meta.achNew || []).length };
  const run = store.run;
  el.classList.add('home');
  el.innerHTML = `
    <button class="iconbtn home-help" data-act="how" aria-label="How to play">${icon('help')}</button>
    <div class="logo">
      <div class="l0">Est. 1970 · Gridiron Draft</div>
      <div class="l1" data-t="FOURTH"><span>FOURTH</span></div>
      <div class="l2"><span>&amp; FOREVER</span></div>
      <div class="logo-reel"><span>'7</span><span>'8</span><span>'9</span><span>'0</span></div>
      <div class="tag">Spin an era · Draft a legend · Run the table</div>
    </div>
    <button class="pcard-btn home-card" data-act="card" aria-label="Your player card">${cardHtml({ stats: true })}${newCards ? `<em class="card-new">${newCards} new</em>` : ''}</button>
    <div class="home-menu">
      ${run ? `<button class="continue-card" data-act="continue"><span class="cc-ic">${icon('play')}</span><div class="grow"><b>Continue</b><span>${runSummary(run)}</span></div></button>` : ''}
      <button class="btn primary block shine" data-act="new" style="min-height:62px;font-size:26px">${run ? 'New Draft' : 'Start Draft'}</button>
      <div class="home-grid">
        <button class="tile" data-act="hof"><span class="ti">${icon('trophy')}</span><b>Hall of Fame</b><span>Your champions</span></button>
        <button class="tile" data-act="ach" style="--tc:var(--purple)"><span class="ti">${icon('medal')}</span><b>Achievements</b><span>${A.earned} of ${A.of} earned</span>${A.fresh ? `<em class="tile-new">${A.fresh}</em>` : ''}</button>
        <button class="tile" data-act="records"><span class="ti">${icon('ledger')}</span><b>Record Book</b><span>Bests & legends</span></button>
        <button class="tile" data-act="history"><span class="ti">${icon('calendar')}</span><b>History</b><span>Every season</span></button>
        <button class="tile" data-act="themes" style="--tc:var(--gold)"><span class="ti">${icon('palette')}</span><b>Themes</b><span data-slot="themes">${themeLine()}</span>${(store.meta.themeNew || []).length ? `<em class="tile-new">${store.meta.themeNew.length}</em>` : ''}</button>
        <button class="tile" data-act="settings"><span class="ti">${icon('sliders')}</span><b>Settings</b><span>Sound, speed, home city</span></button>
      </div>
      <div data-slot="install"></div>
    </div>`;
  actions(el, {
    continue: () => resume(),
    new: async () => {
      if (store.run && store.run.phase !== 'recap') {
        const ok = await confirmBox('Start over?', 'Your current run will be abandoned.', 'New draft', 'Keep it');
        if (!ok) return;
      }
      sfx.tap();
      const level = await chooseLevel();
      if (level) go('draft', { fresh: true, level });
    },
    hof: () => go('hof'),
    ach: () => go('achievements'),
    card: () => { sfx.tap(); go('card'); },
    records: () => go('records'),
    history: () => go('history'),
    settings: () => go('settings'),
    themes: (b) => {
      sfx.tap();
      const mark = b.querySelector('.tile-new');
      if (mark) mark.remove();
      themeSheet({ onClose: () => { const s = el.querySelector('[data-slot="themes"]'); if (s) s.innerHTML = themeLine(); } });
    },
    how: () => howTo(),
  });
  if (canInstall()) showInstall();
  // No home city yet (new player, or updated from a version without one): ask right away.
  if (!homeCity() && !cityAsked) {
    cityAsked = true;
    setTimeout(async () => {
      if (!el.isConnected || overlayOpen()) return;
      const later = !!(store.run && store.run.phase === 'season');
      const fr = await chooseCity({ first: true, later });
      if (fr) toast(later ? 'Home city set for your next draft' : 'Home city set');
      go('home'); // also applies an update that arrived while the sheet was open
    }, 400);
  }
}

/** Chrome on Android/desktop offered to install the site as an app: show a home-screen button for it. */
export function showInstall() {
  const slot = document.querySelector('.home [data-slot="install"]');
  if (!slot || slot.firstChild || !canInstall()) return;
  slot.innerHTML = `<button class="btn block sm install-btn">${icon('down')}<span>Add to home screen</span></button>`;
  slot.firstChild.addEventListener('click', async () => {
    sfx.tap();
    const ok = await promptInstall();
    slot.innerHTML = '';
    if (ok) toast('Installed. Open it from your home screen');
  });
}

export function resume() {
  const run = store.run;
  if (!run) return go('home');
  if (run.phase === 'draft') go('draft');
  else if (run.phase === 'name') { startSeason(run); go('season'); }
  else if (run.phase === 'season') go('season');
  else if (run.phase === 'recap') go('recap');
}

export function howTo() {
  sheet(`
    <h3 class="m-title">How to play</h3>
    <div class="steps">
      <div class="step"><div class="n">1</div><div><b>Spin</b><p>The first time, pick your home city and a difficulty (both can be changed in Settings). Then the machine rolls a franchise and a decade — like <b>1990s Dallas</b>.</p></div></div>
      <div class="step"><div class="n">2</div><div><b>Draft one player</b><p>Pick one of the top 3 players at any position you still need. A player is rated for those years with that team: Aaron Rodgers on the 2010s Packers is far better than on the 2025 Steelers. Ratings are hidden: a <b>scout</b> shows a player's rating and all-time rank, and a <b>re-spin</b> replaces a bad roll. Rookie gives you 3 of each, every level up takes one away, and G.O.A.T. has none.</p></div></div>
      <div class="step"><div class="n">3</div><div><b>Fill 11 spots</b><p>Five on offense (QB, RB, WR, TE, offensive line), five on defense (DE, DT, LB, CB, S) and a kicker (K). Your team rating is built from your picks, and your team plays as your home city, in its colors.</p></div></div>
      <div class="step"><div class="n">4</div><div><b>Play the season</b><p>17 games against legendary team-decades, scheduled like the real league: you play in your home city's division and face your 3 rivals twice. Division winners take seeds 1–4, three wild cards per conference also get in. Each level up is a little tougher. Watch any game live (about a minute) or sim ahead, then chase the title in the playoffs.</p></div></div>
      <div class="step"><div class="n">5</div><div><b>Build your legacy</b><p>Champions go to your Hall of Fame. Every title unlocks a harder level: Rookie, Pro, Legend, G.O.A.T. Earn <b>achievements</b> for comebacks, overtime wins, perfect seasons and more; each one unlocks a title for your <b>player card</b>, and many add an emblem or a background. The hardest ones unlock <b>themes</b> that change the whole look of the game.</p></div></div>
    </div>
    <button class="btn primary block" data-close>Let's go</button>`).el.querySelector('[data-close]').addEventListener('click', (e) => {
    e.target.closest('.overlay').querySelector('.scrim').click();
  });
}

export function onBack() { return false; }

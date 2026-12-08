import { go, actions, modal, sheet, confirmBox, toast, icon } from './core.js';
import { store } from '../store.js';
import { esc } from '../util.js';
import { sfx } from '../fx.js';
import { canInstall, promptInstall } from '../hosting.js';

function lifetime() {
  const H = store.history;
  const titles = H.filter((s) => s.finish === 'champion').length;
  const perfect = H.filter((s) => s.perfect).length;
  return { seasons: H.length, titles, perfect };
}

function runSummary(run) {
  if (!run) return '';
  if (run.phase === 'draft') {
    const n = Object.values(run.draft.slots).filter(Boolean).length;
    return `Draft in progress · ${n}/9 picked`;
  }
  if (run.phase === 'name') return 'Draft complete · name your team';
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

export function render(el) {
  const L = lifetime();
  const run = store.run;
  el.classList.add('home');
  el.innerHTML = `
    <div class="logo">
      <div class="l0">Est. 1960 · Gridiron Draft</div>
      <div class="l1">SPIN</div>
      <div class="l2"><span>DYNASTY</span></div>
      <div class="logo-reel"><span>'6</span><span>'8</span><span>'9</span><span>'0</span></div>
      <div class="tag">Spin an era · Draft a legend · Run the table</div>
    </div>
    <div class="home-stats">
      <div class="hstat"><b>${L.seasons}</b><span>Seasons</span></div>
      <div class="hstat"><b style="color:var(--gold)">${L.titles}</b><span>Titles</span></div>
      <div class="hstat"><b style="color:var(--green)">${L.perfect}</b><span>Perfect</span></div>
    </div>
    <div class="home-menu">
      ${run ? `<button class="continue-card" data-act="continue"><span class="cc-ic">${icon('play')}</span><div class="grow"><b>Continue</b><span>${runSummary(run)}</span></div></button>` : ''}
      <button class="btn primary block shine" data-act="new" style="min-height:62px;font-size:26px">${run ? 'New Draft' : 'Start Draft'}</button>
      <div class="home-grid">
        <button class="tile" data-act="hof"><span class="ti">${icon('trophy')}</span><b>Hall of Fame</b><span>Your champions</span></button>
        <button class="tile" data-act="records"><span class="ti">${icon('ledger')}</span><b>Record Book</b><span>Bests & legends</span></button>
        <button class="tile" data-act="history"><span class="ti">${icon('calendar')}</span><b>History</b><span>Every season</span></button>
        <button class="tile" data-act="settings"><span class="ti">${icon('sliders')}</span><b>Settings</b><span>Sound, speed, difficulty</span></button>
      </div>
      <button class="btn ghost block sm" data-act="how" style="margin-top:4px">How to play</button>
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
      go('draft', { fresh: true });
    },
    hof: () => go('hof'),
    records: () => go('records'),
    history: () => go('history'),
    settings: () => go('settings'),
    how: () => howTo(),
  });
  if (canInstall()) showInstall();
  if (!store.seenHow) {
    store.markSeenHow();
    setTimeout(howTo, 450);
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
  else if (run.phase === 'name') go('teamname');
  else if (run.phase === 'season') go('season');
  else if (run.phase === 'recap') go('recap');
}

export function howTo() {
  sheet(`
    <h3 class="m-title">How to play</h3>
    <div class="steps">
      <div class="step"><div class="n">1</div><div><b>Spin</b><p>The machine rolls a franchise and a decade — like <b>1990s Dallas</b>.</p></div></div>
      <div class="step"><div class="n">2</div><div><b>Draft one player</b><p>Pick one of the top players from that team-decade for a position you still need. Filled positions disappear. Ratings are hidden: spend a <b>scout</b> to see a player's rating and all-time rank, or trust your gut. Out of luck? Use a re-spin.</p></div></div>
      <div class="step"><div class="n">3</div><div><b>Fill 9 spots</b><p>QB, RB, WR, TE, OL, DL, LB, DB and Special Teams. Your team rating is built from your picks.</p></div></div>
      <div class="step"><div class="n">4</div><div><b>Play the season</b><p>17 games against legendary team-decades. It's tough: most great drafts still fall short. Watch any game live (~30 seconds) or sim ahead, then chase the title in the playoffs.</p></div></div>
      <div class="step"><div class="n">5</div><div><b>Build your legacy</b><p>Champions go to your Hall of Fame. Go undefeated for a <b>perfect season</b>.</p></div></div>
    </div>
    <button class="btn primary block" data-close>Let's go</button>`).el.querySelector('[data-close]').addEventListener('click', (e) => {
    e.target.closest('.overlay').querySelector('.scrim').click();
  });
}

export function onBack() { return false; }

// Name your team, pick colours, then kick off the season.
import { go, actions, playerRow, toast, $, $$, icon } from './core.js';
import { store } from '../store.js';
import { GROUPS } from '../db.js';
import { teamRatings } from '../sim/ratings.js';
import { createLeague, makeUserTeam, strengthLabel, DIFFICULTY_NAME, LEVELS, unlockedLevels } from '../sim/league.js';

const LEVEL_NOTE = {
  rookie: 'Opponents play below their best',
  pro: 'Opponents at full strength',
  legend: 'Opponents boosted',
  goat: 'Opponents at their all-time peak',
};
import { esc, onColor, pick, shuffle } from '../util.js';
import { sfx, buzz } from '../fx.js';

const PALETTES = [
  ['#d23a2c', '#f2b530'], ['#1f4e9c', '#f2b530'], ['#1e7a4c', '#fbf6ea'], ['#17150f', '#d23a2c'],
  ['#6b3fa0', '#f2b530'], ['#e8692a', '#17150f'], ['#0f6e74', '#e8692a'], ['#7a1f2b', '#d9b26a'],
  ['#2a5ca8', '#e9e2cf'], ['#f2b530', '#17150f'], ['#3d6b3a', '#e9c46a'], ['#8a8f98', '#1f4e9c'],
];
const A = ['Thunder', 'Throwback', 'Time Machine', 'Golden Era', 'Decade', 'Midnight', 'Iron', 'Neon', 'Vintage', 'Prime Time', 'Retro', 'Dynasty', 'Legacy', 'Hall Pass', 'Mixtape'];
const B = ['Maulers', 'Legends', 'Kings', 'Bandits', 'Outlaws', 'Comets', 'Ghosts', 'Wolves', 'Rockets', 'Gunslingers', 'Express', 'Monarchs', 'Stallions', 'Hounds', 'Generals'];

function suggestions() {
  const out = new Set();
  while (out.size < 5) out.add(`${pick(A)} ${pick(B)}`);
  return [...out];
}

function abbrFrom(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'DYN';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.map((w) => w[0]).join('').slice(0, 3).toUpperCase().padEnd(3, words[words.length - 1][1]?.toUpperCase() || 'X');
}

export function render(el) {
  const run = store.run;
  if (!run || run.phase !== 'name') return go('home');
  const lineup = run.draft.slots;
  const r = teamRatings(lineup);
  const pal = run.teamDraft?.pal ?? Math.floor(Math.random() * PALETTES.length);
  let name = run.teamDraft?.name || pick(suggestions());
  let abbr = run.teamDraft?.abbr || abbrFrom(name);
  let abbrTouched = !!run.teamDraft?.abbrTouched;
  let palI = pal;
  const open = unlockedLevels(store.history);
  let level = run.teamDraft?.level || (open.includes(store.meta.level) ? store.meta.level : 'rookie');
  if (!open.includes(level)) level = 'rookie';

  el.innerHTML = `
    <div class="topbar"><button class="iconbtn" data-act="home">${icon('back')}</button><div class="title">Name your dynasty</div></div>
    <div class="content">
      <div class="card">
        <div class="preview"><span id="pv"></span><div class="grow"><div class="pname" id="pvname"></div><div class="dim small" id="pvsub"></div></div></div>
      </div>
      <div class="section-title">Team name</div>
      <input class="name-input" id="nm" maxlength="22" value="${esc(name)}" autocomplete="off" spellcheck="false">
      <div class="chips" id="sugs"></div>
      <div class="row mt"><div class="grow"><div class="section-title" style="margin:0 2px 8px">Abbreviation</div></div></div>
      <input class="name-input abbr-input" id="ab" maxlength="3" value="${esc(abbr)}" autocomplete="off" spellcheck="false">
      <div class="section-title">Colors</div>
      <div class="swatches">${PALETTES.map(([a, b], i) => `<button class="swatch ${i === palI ? 'sel' : ''}" data-act="pal" data-i="${i}" style="--c1:${a};--c2:${b}"></button>`).join('')}</div>
      <div class="section-title">Difficulty</div>
      <div class="seg levels" id="levels">${LEVELS.map((v) => `<button data-act="level" data-v="${v}" class="${v === level ? 'on' : ''} ${open.includes(v) ? '' : 'locked'}">${open.includes(v) ? '' : icon('lock')}${DIFFICULTY_NAME[v]}</button>`).join('')}</div>
      <p class="dim small level-note" id="lvnote"></p>
      <div class="section-title">Ratings</div>
      <div class="ratings">
        <div class="rbox"><b style="color:var(--gold)">${r.ovr}</b><span>OVERALL</span></div>
        <div class="rbox"><b>${r.off}</b><span>OFFENSE</span></div>
        <div class="rbox"><b>${r.def}</b><span>DEFENSE</span></div>
        <div class="rbox"><b>${r.st}</b><span>SPECIAL</span></div>
      </div>
      <p class="center dim small" style="margin:10px 0 0;font-weight:700;letter-spacing:.08em;text-transform:uppercase">${strengthLabel(r.ovr)}</p>
      <div class="section-title">Roster</div>
      ${GROUPS.map((g) => playerRow(lineup[g], `<span class="pos">${g}</span>`)).join('')}
    </div>
    <div class="dock show"><button class="btn primary shine" data-act="start">Kick off the season</button></div>`;

  const nm = $('#nm', el), ab = $('#ab', el);
  function persist() {
    run.teamDraft = { name, abbr, pal: palI, abbrTouched, level };
    store.saveRun();
  }
  function paint() {
    const [c1, c2] = PALETTES[palI];
    $('#pv', el).innerHTML = `<span class="tbadge lg" style="--c1:${c1};--c2:${c2};color:${onColor(c1)}"><span>${esc(abbr || '???')}</span></span>`;
    $('#pvname', el).textContent = name || 'Your team';
    $('#pvsub', el).textContent = `Season #${run.n} · ${DIFFICULTY_NAME[level]} difficulty`;
    const next = LEVELS[open.length];
    $('#lvnote', el).innerHTML = `${LEVEL_NOTE[level]}.${next ? ` <span class="lock-hint">${icon('lock')} Win a title on ${DIFFICULTY_NAME[LEVELS[open.length - 1]]} to unlock ${DIFFICULTY_NAME[next]}.</span>` : ''}`;
  }
  function sugs() {
    $('#sugs', el).innerHTML = suggestions().map((s) => `<button class="chip" data-act="sug">${esc(s)}</button>`).join('') + `<button class="chip dice" data-act="more" aria-label="More names">${icon('dice')}</button>`;
  }
  nm.addEventListener('input', () => {
    name = nm.value.replace(/\s+/g, ' ').slice(0, 22);
    if (!abbrTouched) { abbr = abbrFrom(name); ab.value = abbr; }
    paint();
    persist();
  });
  ab.addEventListener('input', () => {
    abbr = ab.value.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 3);
    ab.value = abbr;
    abbrTouched = true;
    paint();
    persist();
  });
  sugs();
  paint();
  actions(el, {
    home: () => go('home'),
    sug: (b) => { name = b.textContent; nm.value = name; if (!abbrTouched) { abbr = abbrFrom(name); ab.value = abbr; } paint(); persist(); sfx.tap(); },
    more: () => { sugs(); sfx.tap(); },
    level: (b) => {
      const v = b.dataset.v;
      if (!open.includes(v)) {
        const need = LEVELS[LEVELS.indexOf(v) - 1];
        toast(`Win a title on ${DIFFICULTY_NAME[need]} to unlock ${DIFFICULTY_NAME[v]}`);
        buzz(10);
        return;
      }
      level = v;
      $$('#levels button', el).forEach((x) => x.classList.toggle('on', x === b));
      paint();
      persist();
      sfx.tap();
    },
    pal: (b) => { palI = +b.dataset.i; $$('.swatch', el).forEach((s) => s.classList.toggle('sel', s === b)); paint(); persist(); sfx.tap(); buzz(5); },
    start: () => {
      name = (name || '').trim() || 'Spin Dynasty';
      abbr = (abbr || abbrFrom(name)).padEnd(3, 'X');
      const [c1, c2] = PALETTES[palI];
      const words = name.split(' ');
      run.team = { name, short: words.length > 1 ? words.slice(1).join(' ') : name, abbr, c1, c2 };
      const user = makeUserTeam(run.team, lineup);
      run.league = createLeague(user, { difficulty: level });
      store.meta.level = level;
      store.saveMeta();
      run.phase = 'season';
      delete run.teamDraft;
      store.saveRun();
      sfx.whistle();
      go('season');
    },
  });
}

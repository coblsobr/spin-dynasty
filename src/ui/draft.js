// The draft: spin franchise + decade reels, then pick one player for an open position.
import { go, actions, sheet, modal, flyTo, countTo, ovrBadge, playerRow, icon, tier, h, $, $$, decHtml } from './core.js';
import { store } from '../store.js';
import { sfx, buzz, confetti } from '../fx.js';
import { GROUPS, GROUP_NAME, SLOTS, slotGroup, splitGroup, TEAM_KEYS, teamInfo, playersFor, yearsLabel, rankOf, spinKey, spinDecade, posLabel } from '../db.js';
import { lineupOvr } from '../sim/ratings.js';
import { strengthLabel, createLeague, makeUserTeam, DIFFICULTY_NAME, DIV_OF, LEVEL_AIDS } from '../sim/league.js';
import { defaultLevel } from './levels.js';
import { homeCity, cityInfo, chooseCity } from './city.js';
import { scanDraft } from '../achievements.js';
import { announce } from './achievements.js';
import { esc, pick, uid, sleep, onColor } from '../util.js';

const ITEM = 64;
let el = null;
let busy = false;
let selected = null;

function newRun(level) {
  const aids = LEVEL_AIDS[level] ?? 1;
  store.meta.runs = (store.meta.runs || 0) + 1;
  store.saveMeta();
  store.run = {
    id: uid(),
    n: store.meta.runs,
    phase: 'draft',
    level,
    city: homeCity(),
    created: Date.now(),
    draft: {
      slots: Object.fromEntries(SLOTS.map((s) => [s, null])), respins: aids, seen: [], current: null, rolls: 0,
      // Ratings stay hidden until a player is scouted or drafted. Scouts and re-spins depend on the level:
      // 3 of each on Rookie, one fewer per level up, none on G.O.A.T.
      scouts: aids, scoutsMax: aids, scouted: [],
    },
  };
  store.saveRun();
}

const D = () => {
  const d = store.run.draft;
  // A draft started on an older version: its DL and DB picks move to DE/DT and CB/S by where they played, a
  // second back or receiver is let go (one of each now), and the new spots open up.
  for (const s of ['DL', 'DB', 'RB2', 'WR2']) {
    if (!(s in d.slots)) continue;
    const p = d.slots[s];
    delete d.slots[s];
    if (p && (s === 'DL' || s === 'DB')) { p.g = splitGroup(p); d.slots[p.g] = p; }
  }
  for (const s of SLOTS) if (!(s in d.slots)) d.slots[s] = null;
  return d;
};
const openSlots = () => SLOTS.filter((s) => !D().slots[s]);
/** Position groups with at least one open spot. */
const openGroups = () => GROUPS.filter((g) => openSlots().some((s) => slotGroup(s) === g));
const filledCount = () => SLOTS.length - openSlots().length;
/** "RB ×2 · WR · TE" for the open spots. */
const openLabel = () => openGroups().map((g) => { const n = openSlots().filter((s) => slotGroup(s) === g).length; return posLabel(g) + (n > 1 ? ` ×${n}` : ''); }).join(' · ');
const usedPids = () => new Set(Object.values(D().slots).filter(Boolean).map((p) => p.pid));
const isOpen = () => D().scouts === undefined || D().scouts < 0;
const revealed = (p) => isOpen() || store.settings.dev || (D().scouted || []).includes(p.id);

// Cards are shown in a fixed shuffled order (not best first), so the layout doesn't give away hidden ratings.
function mix(s) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return x >>> 0;
}

function optionsFor(key) {
  const used = usedPids();
  const out = [];
  for (const g of openGroups()) {
    const ps = playersFor(key, g).filter((p) => !used.has(p.pid)).sort((a, b) => mix(a.id + store.run.id) - mix(b.id + store.run.id));
    if (ps.length) out.push([g, ps]);
  }
  return out;
}

function rollKey() {
  const seen = new Set(D().seen);
  let pool = TEAM_KEYS.filter((k) => !seen.has(k));
  if (!pool.length) pool = TEAM_KEYS;
  for (let i = 0; i < 50; i++) {
    const k = spinKey(pool);
    if (optionsFor(k).length) return k;
  }
  return spinKey(pool);
}

// ---------------------------------------------------------------- render
export function render(root, params = {}) {
  el = root;
  busy = false;
  selected = null;
  if (params.fresh || !store.run || store.run.phase !== 'draft') newRun(params.level || defaultLevel());
  if (!store.run.level) { store.run.level = defaultLevel(); store.saveRun(); }
  const d = D();
  if (store.settings.dev && !d.dev) { d.dev = true; store.saveRun(); }
  const filled = filledCount();
  el.innerHTML = `
    <div class="topbar">
      <button class="iconbtn" data-act="home" aria-label="Home">${icon('back')}</button>
      <div class="grow"><div class="title">The Draft <span class="lvl-tag">${DIFFICULTY_NAME[store.run.level]}</span></div></div>
      <div class="sub" id="pickno">Pick ${Math.min(SLOTS.length, filled + 1)} / ${SLOTS.length}</div>
    </div>
    <div class="tracker" id="tracker" data-act="roster">
      ${SLOTS.map((s) => `<div class="slot" data-s="${s}" data-g="${slotGroup(s)}"><span class="sg">${posLabel(slotGroup(s))}</span><span class="so"></span></div>`).join('')}
    </div>
    <div class="tracker-meta"><span id="left"></span><span class="scouts" id="scouts"></span><span class="teamovr">Team <b id="tovr">0</b></span></div>
    <div class="machine" id="machine">
      <div class="reel-labels"><span>FRANCHISE</span><span>DECADE</span></div>
      <div class="reels">
        <div class="reel"><div class="strip" id="stripT"></div></div>
        <div class="reel"><div class="strip" id="stripD"></div></div>
        <button class="respin" data-act="respin" id="respin"></button>
        <div class="payline"></div>
      </div>
    </div>
    <div class="spin-zone" id="spinzone">
      <button class="btn primary spin-btn pulse" data-act="spin" id="spinbtn">Spin</button>
      <div class="hint" id="hint">Roll a franchise and a decade</div>
    </div>
    <div class="options" id="options"></div>
    <div class="dock" id="dock"><button class="btn ghost scoutbtn" data-act="scout" id="scoutbtn"></button><button class="btn go" data-act="draft" id="draftbtn"></button></div>`;
  updateTracker(false);
  updateScouts();
  // initial reel content
  const k0 = d.current || spinKey(TEAM_KEYS);
  setStrip('T', [teamItem(k0)], 0);
  setStrip('D', [decItem(teamInfo(k0).dec)], 0);
  if (d.current) {
    $('#machine', el).classList.add('compact');
    showOptions(d.current, false);
  } else {
    showReady();
  }
  updateRespin();
  if (!openGroups().length) setTimeout(() => el && draftComplete(), 300); // resumed right after the last pick
  window.addEventListener('resize', fitBoard);
  actions(el, {
    home: () => go('home'),
    spin: () => doSpin(false),
    respin: () => doSpin(true),
    pick: (b) => selectCard(b),
    scout: () => doScout(),
    draft: () => confirmPick(),
    roster: () => rosterSheet(),
  });
}

export function onBack() {
  if (busy) return true;
  go('home');
  return true;
}

export function destroy() {
  window.removeEventListener('resize', fitBoard);
  el = null;
}

// ---------------------------------------------------------------- reels
function teamItem(key) {
  const t = teamInfo(key);
  return `<div class="ri team" style="--c1:${t.c1};--c2:${t.c2};color:${onColor(t.c1)}"><b>${esc(t.city)}</b><small>${esc(t.abbr)}</small></div>`;
}
function decItem(dec) {
  return `<div class="ri dec"><b>${dec}s</b></div>`;
}
function setStrip(which, items, idx) {
  const s = $('#strip' + which, el);
  s.innerHTML = items.join('');
  s.style.transform = `translateY(${-(idx * ITEM + ITEM / 2)}px)`;
  s.style.filter = '';
  s.dataset.idx = idx;
}

function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function easeInOutSine(x) { return -(Math.cos(Math.PI * x) - 1) / 2; }

function animateStrip(which, items, startIdx, finalIdx, dur, pitch) {
  return new Promise((resolve) => {
    const s = $('#strip' + which, el);
    s.innerHTML = items.join('');
    const from = startIdx * ITEM, to = finalIdx * ITEM, over = 20;
    const split = 0.86;
    let lastIdx = startIdx, lastTick = 0, lastPos = from, lastT = performance.now();
    const t0 = performance.now();
    function frame(t) {
      if (!el) return resolve();
      const p = Math.min(1, (t - t0) / dur);
      let pos;
      if (p < split) pos = from + (to + over - from) * easeOutCubic(p / split);
      else pos = to + over * (1 - easeInOutSine((p - split) / (1 - split)));
      const v = Math.abs(pos - lastPos) / Math.max(1, t - lastT);
      lastPos = pos;
      lastT = t;
      s.style.transform = `translate3d(0,${-(pos + ITEM / 2)}px,0)`;
      s.style.filter = v > 0.6 ? `blur(${Math.min(2.4, (v - 0.6) * 0.9).toFixed(2)}px)` : '';
      const idx = Math.round(pos / ITEM);
      if (idx !== lastIdx && t - lastTick > 28) {
        lastIdx = idx;
        lastTick = t;
        sfx.tick(pitch);
      }
      if (p < 1) requestAnimationFrame(frame);
      else {
        s.style.filter = '';
        s.dataset.idx = finalIdx;
        resolve();
      }
    }
    requestAnimationFrame(frame);
  });
}

async function doSpin(isRespin) {
  if (busy) return;
  const d = D();
  if (isRespin) {
    if (d.respins <= 0) return;
    d.respins--;
  }
  busy = true;
  selected = null;
  hideDock();
  sfx.unlock();
  buzz(8);
  const key = rollKey();
  const t = teamInfo(key);
  // previous visible items for continuity
  const prevKey = d.current;
  d.current = key;
  d.seen.push(key);
  d.rolls++;
  store.saveRun();

  const machine = $('#machine', el);
  const opts = $('#options', el);
  opts.innerHTML = '';
  machine.classList.remove('compact', 'locked');
  $('#spinzone', el).classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  updateRespin();

  const curT = $('#stripT', el).children[+($('#stripT', el).dataset.idx || 0)];
  const curD = $('#stripD', el).children[+($('#stripD', el).dataset.idx || 0)];
  const prevTeamHtml = curT ? curT.outerHTML : teamItem(prevKey || key);
  const prevDecHtml = curD ? curD.outerHTML : decItem(t.dec);

  const NT = 34, ND = 26;
  const tItems = [teamItem(pick(TEAM_KEYS)), teamItem(pick(TEAM_KEYS)), prevTeamHtml];
  for (let i = 3; i < NT + 3; i++) tItems.push(i === NT ? teamItem(key) : teamItem(pick(TEAM_KEYS)));
  const dItems = [decItem(spinDecade()), decItem(spinDecade()), prevDecHtml];
  let lastDec = t.dec;
  for (let i = 3; i < ND + 3; i++) {
    let dec;
    do { dec = spinDecade(); } while (dec === lastDec && i !== ND);
    lastDec = dec;
    dItems.push(i === ND ? decItem(t.dec) : decItem(dec));
  }
  // wait for the expand transition a touch
  await sleep(isRespin ? 260 : 60);
  const pT = animateStrip('T', tItems, 2, NT, 1900, 1).then(() => { sfx.lock(); buzz(18); });
  const pD = animateStrip('D', dItems, 2, ND, 2650, 0.8);
  await pT;
  await pD;
  if (!el) return;
  sfx.lock();
  buzz(35);
  machine.classList.add('locked');
  await sleep(380);
  sfx.reveal();
  machine.classList.add('compact');
  // let the reels finish shrinking so the board can size its rows to the space left
  await afterTransition($('.reel', machine), 650);
  if (!el) return;
  showOptions(key, true);
  busy = false;
}

function updateRespin() {
  const b = $('#respin', el);
  if (!b) return;
  const n = D().respins;
  b.innerHTML = `${icon('respin')} Re-spin <b>${n}</b>`;
  b.disabled = n <= 0;
}

function showReady() {
  const machine = $('#machine', el);
  machine.classList.remove('compact', 'locked');
  $('#spinzone', el).classList.remove('hidden');
  $('#options', el).innerHTML = '';
  const filled = filledCount();
  const left = openSlots().length;
  $('#hint', el).textContent = filled === 0 ? 'Roll a franchise and a decade' : `${left} spot${left === 1 ? '' : 's'} left: ${openLabel()}`;
}

// ---------------------------------------------------------------- pick board
// Every open position's players in one table, sized to fit the screen above the action bar.
function afterTransition(node, max) {
  return new Promise((resolve) => {
    let done = false;
    const fin = () => {
      if (done) return;
      done = true;
      node.removeEventListener('transitionend', onEnd);
      resolve();
    };
    const onEnd = (e) => { if (e.target === node && e.propertyName === 'height') fin(); };
    node.addEventListener('transitionend', onEnd);
    setTimeout(fin, max);
  });
}

function showOptions(key, animate) {
  const t = teamInfo(key);
  $('#spinzone', el).classList.add('hidden');
  const groups = optionsFor(key);
  $('#options', el).innerHTML = groups.length ? `
    <div class="pboard ${animate ? '' : 'still'}">
      <div class="pb-hd"><span>POS</span><span>PLAYER</span><span>YEARS</span><span>OVR</span></div>
      ${groups.map(([g, ps]) => `<div class="pb-grp"><div class="pb-g" title="${GROUP_NAME[g]}">${posLabel(g)}</div><div>${ps.map(rowHtml).join('')}</div></div>`).join('')}
    </div>` : `<div class="hint mt">No ${esc(t.city)} players left for your open spots. Use a re-spin.</div>`;
  fitBoard();
  $$('.slot', el).forEach((s) => s.classList.toggle('open-pulse', !D().slots[s.dataset.s] && groups.some(([g]) => g === s.dataset.g)));
  if (!groups.length && D().respins <= 0) {
    // safety valve: give a free spin
    D().respins = 1;
    updateRespin();
  }
}

function rankMini(p) {
  const r = rankOf(p);
  if (!r) return '';
  return `<span class="rank xs ${r.rank <= 10 ? 'top10' : r.rank <= 50 ? 'top50' : ''}" title="#${r.rank} of ${r.of} ${posLabel(p.g)}s"><b>#${r.rank}</b></span>`;
}

function rowHtml(p) {
  const rev = revealed(p);
  return `<button class="pb-r" data-act="pick" data-id="${p.id}" data-g="${p.g}">
    <span class="pb-n"><b>${esc(p.name)}</b><i>${esc(p.sub)}</i>${rev ? rankMini(p) : ''}</span>
    <span class="pb-y">${yearsLabel(p)}</span>
    <span class="pb-o">${rev ? ovrBadge(p.ovr) : '<span class="ovr sealed">?</span>'}</span>
  </button>`;
}

/**
 * Row height (23-42px) for the pick board. Rows fit above the action bar when they can stay 25px or taller;
 * on a crowded first pick they fill the whole screen instead, so every option is visible before you tap
 * (the action bar then slides over the last rows, and the page scrolls only if the tapped row is under it).
 */
function fitBoard() {
  const b = el && $('.pboard', el);
  if (!b) return;
  const n = Math.max(1, b.querySelectorAll('.pb-r').length);
  let top = 0;
  for (let e = b; e; e = e.offsetParent) top += e.offsetTop;
  const head = $('.pb-hd', b).offsetHeight + b.querySelectorAll('.pb-grp').length + 2;
  const room = window.innerHeight - top - head;
  const dock = parseFloat(getComputedStyle($('#options', el)).paddingBottom) || 72; // the action bar
  let rh = Math.floor((room - dock) / n);
  if (rh < 25) rh = Math.floor((room - 8) / n);
  b.style.setProperty('--rh', Math.max(23, Math.min(42, rh)) + 'px');
}

function revealIn(b, p) {
  if (!b) return;
  b.classList.add('flipin');
  $('.pb-o', b).innerHTML = ovrBadge(p.ovr);
  const n = $('.pb-n', b);
  if (!n.querySelector('.rank')) n.insertAdjacentHTML('beforeend', rankMini(p));
}

function updateScouts() {
  const e = $('#scouts', el);
  if (!e) return;
  e.innerHTML = isOpen() ? '' : D().scoutsMax === 0 ? `${icon('scout')} No scouts` : `${icon('scout')} <b>${D().scouts}</b> scout${D().scouts === 1 ? '' : 's'}`;
  if (store.settings.dev) e.insertAdjacentHTML('beforeend', '<span class="lvl-tag dev">Dev</span>');
}

function updateDock() {
  if (!selected) return;
  const { p } = selected;
  const sb = $('#scoutbtn', el);
  const canScout = !revealed(p);
  sb.classList.toggle('hidden', !canScout || D().scoutsMax === 0);
  sb.disabled = D().scouts <= 0;
  sb.innerHTML = `${icon('scout')} Scout <small>${D().scouts} left</small>`;
  $('#draftbtn', el).innerHTML = `Draft ${esc(p.name)} <small>${posLabel(p.g)}${revealed(p) ? ` · ${p.ovr}` : ''}</small>`;
}

function doScout() {
  if (!selected || busy) return;
  const d = D();
  const { p, b } = selected;
  if (revealed(p) || d.scouts <= 0) return;
  d.scouts--;
  d.scouted = [...(d.scouted || []), p.id];
  store.saveRun();
  revealIn(b, p);
  sfx.reveal();
  buzz(15);
  updateScouts();
  updateDock();
}

const TIER_WORD = { elite: 'Elite', gold: 'Star', silver: 'Starter', bronze: 'Rotation', base: 'Depth' };

/** Full-screen reveal when you draft a player you never scouted. */
function rankPop(p) {
  return new Promise((resolve) => {
    const r = rankOf(p);
    const t = teamInfo(p.from);
    const pop = h(`<div class="rankpop"><div class="rp-card ${tier(p.ovr)}" style="--tc:${t.c1};--tc2:${t.c2}">
      <div class="rp-band" style="color:${onColor(t.c1)}">${decHtml(t.dec)} ${esc(t.city)}</div>
      <div class="rp-ovr">${p.ovr}</div>
      <div class="rp-tier">${TIER_WORD[tier(p.ovr)]}</div>
      <div class="rp-name">${esc(p.name)}</div>
      <div class="rp-meta">${esc(p.sub)} · ${yearsLabel(p)}</div>
      ${r ? `<div class="rp-rank"><b>#${r.rank}</b><span>of ${r.of} ${posLabel(p.g)}s</span></div>` : ''}
    </div></div>`);
    document.body.appendChild(pop);
    requestAnimationFrame(() => pop.classList.add('in'));
    sfx.reveal();
    buzz(p.ovr >= 90 ? 40 : 15);
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      pop.classList.remove('in');
      pop.classList.add('out');
      setTimeout(() => { pop.remove(); resolve(); }, 280);
    };
    pop.addEventListener('click', close);
    setTimeout(close, 1700);
  });
}

function selectCard(b) {
  if (busy) return;
  $$('.pb-r.sel', el).forEach((x) => x.classList.remove('sel'));
  b.classList.add('sel');
  const key = D().current;
  const p = playersFor(key, b.dataset.g).find((x) => x.id === b.dataset.id);
  selected = { p, b };
  sfx.tap();
  buzz(6);
  updateDock();
  $('#dock', el).classList.add('show');
  // keep the tapped row clear of the action bar that slides up
  const r = b.getBoundingClientRect();
  const limit = window.innerHeight - 110;
  if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit, behavior: 'smooth' });
}

function hideDock() {
  const d = el && $('#dock', el);
  if (d) d.classList.remove('show');
}

async function confirmPick() {
  if (!selected || busy) return;
  busy = true;
  const { p, b } = selected;
  selected = null;
  hideDock();
  // Commit first so closing the app during the reveal never loses the pick.
  const d = D();
  const wasSealed = !revealed(p);
  const spot = SLOTS.find((s) => slotGroup(s) === p.g && !d.slots[s]);
  d.slots[spot] = p;
  d.current = null;
  store.saveRun();
  if (wasSealed) {
    revealIn(b, p);
    await rankPop(p);
    if (!el) return;
  }
  sfx.pick();
  buzz(20);
  const slot = $(`.slot[data-s="${spot}"]`, el);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  flyTo($('.pb-o .ovr', b) || b, slot, () => {
    if (!el) return;
    updateTracker(true, spot);
    if (!openGroups().length) {
      busy = false;
      return draftComplete();
    }
    $$('.pboard', el).forEach((g) => { g.style.transition = 'opacity .25s'; g.style.opacity = '0'; });
    setTimeout(() => {
      if (!el) return;
      showReady();
      updateRespin();
      busy = false;
    }, 260);
  }, 560);
}

function updateTracker(animate, popS) {
  const d = D();
  for (const s of $$('.slot', el)) {
    const p = d.slots[s.dataset.s];
    s.classList.toggle('filled', !!p);
    s.classList.remove('open-pulse');
    if (p) {
      const t = teamInfo(p.from);
      s.style.setProperty('--sc', t ? t.c1 : '#334');
      s.querySelector('.so').textContent = p.ovr;
    }
    if (animate && s.dataset.s === popS) {
      s.classList.remove('pop');
      void s.offsetWidth;
      s.classList.add('pop');
    }
  }
  const lineup = d.slots;
  const filled = Object.values(lineup).filter(Boolean).length;
  countTo($('#tovr', el), lineupOvr(lineup), 700);
  $('#left', el).innerHTML = filled === SLOTS.length ? '<b>Roster complete</b>' : `<b>${SLOTS.length - filled}</b> to go`;
  $('#pickno', el).textContent = `Pick ${Math.min(SLOTS.length, filled + 1)} / ${SLOTS.length}`;
}

function rosterSheet() {
  const d = D();
  const rows = SLOTS.map((s) => { const g = slotGroup(s); return d.slots[s] ? playerRow(d.slots[s], `<span class="pos">${posLabel(g)}</span>`) : `<div class="prow" style="opacity:.5;border-left-style:dashed"><span class="ovr sm base">–</span><div class="prow-main"><div class="prow-name">${GROUP_NAME[g]}</div><div class="prow-meta">Open</div></div><span class="pos">${posLabel(g)}</span></div>`; }).join('');
  sheet(`<h3 class="m-title">Your roster</h3><div class="mt">${rows}</div>`);
}

/** Your team plays as your home city, in its colours, and the season is set up right away. */
export function startSeason(run) {
  run.level ||= (run.teamDraft && run.teamDraft.level) || defaultLevel();
  run.city ||= homeCity() || pick(Object.keys(DIV_OF));
  const c = cityInfo(run.city);
  run.team = { name: c.city, short: c.city, abbr: c.abbr, c1: c.c1, c2: c.c2 };
  run.league = createLeague(makeUserTeam(run.team, run.draft.slots), { difficulty: run.level, city: run.city });
  store.meta.level = run.level;
  store.saveMeta();
  run.phase = 'season';
  delete run.teamDraft;
  store.saveRun();
}

async function draftComplete() {
  const d = D();
  const run = store.run;
  const ovr = lineupOvr(d.slots);
  const got = scanDraft(run);
  // a draft started before home cities existed: ask now (dismissing it picks one at random)
  if (!run.city && !homeCity()) { await sleep(400); await chooseCity({ first: true }); }
  startSeason(run);
  await sleep(250);
  sfx.win();
  buzz(40);
  confetti();
  const t = run.team;
  const m = modal(`
    <div class="center">
      <div class="display" style="font-size:16px;letter-spacing:.16em;color:var(--gold)">Draft complete</div>
      <div class="display" style="font-size:84px;line-height:1;margin:8px 0 2px">${ovr}</div>
      <div class="dim" style="font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:13px">Team overall · ${strengthLabel(ovr)}</div>
    </div>
    <div class="newteam"><span class="tbadge lg" style="--c1:${t.c1};--c2:${t.c2};color:${onColor(t.c1)}"><span>${esc(t.abbr)}</span></span>
      <div class="grow"><div class="nt-k">Your team</div><div class="nt-n">${esc(t.name)}</div><div class="nt-s">${esc(cityInfo(run.city).divName)} · ${DIFFICULTY_NAME[run.level]}</div></div></div>
    <div class="mt">${SLOTS.filter((s) => d.slots[s]).map((s) => playerRow(d.slots[s], `<span class="pos">${posLabel(slotGroup(s))}</span>`)).join('')}</div>
    <button class="btn primary block mt shine" data-next>Kick off the season</button>`, { dismissable: false });
  m.el.querySelector('[data-next]').addEventListener('click', () => {
    m.close(true);
    sfx.whistle();
    go('season');
  });
  setTimeout(() => announce(got), 900);
}

// The draft: spin franchise + decade reels, then pick one player for an open position.
import { go, actions, sheet, modal, flyTo, countTo, ovrBadge, playerRow, rankChip, icon, tier, h, $, $$, decHtml } from './core.js';
import { store } from '../store.js';
import { sfx, buzz, confetti } from '../fx.js';
import { GROUPS, GROUP_NAME, TEAM_KEYS, teamInfo, playersFor, yearsLabel, rankOf, spinKey, spinDecade } from '../db.js';
import { lineupOvr } from '../sim/ratings.js';
import { strengthLabel } from '../sim/league.js';
import { esc, pick, uid, sleep, onColor } from '../util.js';

const ITEM = 64;
let el = null;
let busy = false;
let selected = null;

function newRun() {
  store.meta.runs = (store.meta.runs || 0) + 1;
  store.saveMeta();
  store.run = {
    id: uid(),
    n: store.meta.runs,
    phase: 'draft',
    created: Date.now(),
    draft: {
      slots: Object.fromEntries(GROUPS.map((g) => [g, null])), respins: 1, seen: [], current: null, rolls: 0,
      // Ratings stay hidden until a player is scouted or drafted. One scout and one re-spin per draft.
      scouts: 1, scouted: [],
    },
  };
  store.saveRun();
}

const D = () => store.run.draft;
const openGroups = () => GROUPS.filter((g) => !D().slots[g]);
const usedPids = () => new Set(Object.values(D().slots).filter(Boolean).map((p) => p.pid));
const isOpen = () => D().scouts === undefined || D().scouts < 0;
const revealed = (p) => isOpen() || (D().scouted || []).includes(p.id);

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
  if (params.fresh || !store.run || store.run.phase !== 'draft') newRun();
  const d = D();
  const filled = GROUPS.length - openGroups().length;
  el.innerHTML = `
    <div class="topbar">
      <button class="iconbtn" data-act="home" aria-label="Home">${icon('back')}</button>
      <div class="grow"><div class="title">The Draft</div></div>
      <div class="sub" id="pickno">Pick ${Math.min(GROUPS.length, filled + 1)} / ${GROUPS.length}</div>
    </div>
    <div class="tracker" id="tracker" data-act="roster">
      ${GROUPS.map((g) => `<div class="slot" data-g="${g}"><span class="sg">${g}</span><span class="so"></span></div>`).join('')}
    </div>
    <div class="tracker-meta"><span id="left"></span><span class="scouts" id="scouts"></span><span class="teamovr">Team <b id="tovr">0</b></span></div>
    <div class="machine" id="machine">
      <div class="reel-labels"><span>FRANCHISE</span><span>DECADE</span></div>
      <div class="reels">
        <div class="reel"><div class="strip" id="stripT"></div></div>
        <div class="reel"><div class="strip" id="stripD"></div></div>
        <div class="payline"></div>
      </div>
      <div class="result"><span class="rlabel" id="rlabel">Choose a player</span><button class="respin" data-act="respin" id="respin"></button></div>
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

export function destroy() { el = null; }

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
  $('#rlabel', el).innerHTML = `${decHtml(t.dec)} ${esc(t.city)}`;
  await sleep(240);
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
  const filled = GROUPS.length - openGroups().length;
  $('#hint', el).textContent = filled === 0 ? 'Roll a franchise and a decade' : `${openGroups().length} spot${openGroups().length === 1 ? '' : 's'} left: ${openGroups().join(' · ')}`;
}

// ---------------------------------------------------------------- options
function showOptions(key, animate) {
  const t = teamInfo(key);
  $('#rlabel', el).innerHTML = `${decHtml(t.dec)} ${esc(t.city)}`;
  $('#spinzone', el).classList.add('hidden');
  const groups = optionsFor(key);
  let bestOvr = 0;
  for (const [, ps] of groups) for (const p of ps) bestOvr = Math.max(bestOvr, p.ovr);
  const open = isOpen();
  $('#options', el).innerHTML = groups.map(([g, ps], gi) => `
    <div class="opt-group" style="animation-delay:${animate ? gi * 70 : 0}ms">
      <div class="opt-head"><b>${g}</b><span>${GROUP_NAME[g]}</span></div>
      <div class="opt-grid">
        ${ps.map((p) => cardHtml(p, t, open && p.ovr === bestOvr)).join('')}
      </div>
    </div>`).join('') || '<div class="hint mt">No available players here — use a re-spin.</div>';
  $$('.slot', el).forEach((s) => s.classList.toggle('open-pulse', !D().slots[s.dataset.g] && groups.some(([g]) => g === s.dataset.g)));
  if (!groups.length && D().respins <= 0) {
    // safety valve: give a free spin
    D().respins = 1;
    updateRespin();
  }
}

function cardHtml(p, t, best) {
  const rev = revealed(p);
  return `<button class="pcard ${rev ? 'rev' : 'sealed'}" data-act="pick" data-id="${p.id}" data-g="${p.g}" style="--tc:${t.c1};--tc2:${t.c2}">
    ${best ? '<span class="star">Best</span>' : ''}
    <span class="pc-rate">${rev ? ovrBadge(p.ovr) : '<span class="ovr sealed">?</span>'}</span>
    <div class="grow"><div class="pc-name">${esc(p.name)}</div><div class="pc-meta">${esc(p.sub)} · ${yearsLabel(p)}</div>
    <div class="pc-rank">${rev ? rankChip(p) : '<span class="rank unk"><b>#??</b> <i>scout</i></span>'}</div></div>
  </button>`;
}

function revealIn(b, p) {
  if (!b) return;
  b.classList.remove('sealed');
  b.classList.add('rev', 'flipin');
  $('.pc-rate', b).innerHTML = ovrBadge(p.ovr);
  $('.pc-rank', b).innerHTML = rankChip(p);
}

function updateScouts() {
  const e = $('#scouts', el);
  if (!e) return;
  e.innerHTML = isOpen() ? '' : `${icon('scout')} <b>${D().scouts}</b> scout${D().scouts === 1 ? '' : 's'}`;
}

function updateDock() {
  if (!selected) return;
  const { p } = selected;
  const sb = $('#scoutbtn', el);
  const canScout = !revealed(p);
  sb.classList.toggle('hidden', !canScout);
  sb.disabled = D().scouts <= 0;
  sb.innerHTML = `${icon('scout')} Scout <small>${D().scouts} left</small>`;
  $('#draftbtn', el).innerHTML = `Draft ${esc(p.name)} <small>${p.g}${revealed(p) ? ` · ${p.ovr}` : ''}</small>`;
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
      ${r ? `<div class="rp-rank"><b>#${r.rank}</b><span>of ${r.of} ${p.g}s</span></div>` : ''}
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
  $$('.pcard.sel', el).forEach((x) => x.classList.remove('sel'));
  b.classList.add('sel');
  const key = D().current;
  const p = playersFor(key, b.dataset.g).find((x) => x.id === b.dataset.id);
  selected = { p, b };
  sfx.tap();
  buzz(6);
  updateDock();
  $('#dock', el).classList.add('show');
  // keep the tapped card clear of the action bar that slides up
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
  d.slots[p.g] = p;
  d.current = null;
  store.saveRun();
  if (wasSealed) {
    revealIn(b, p);
    await rankPop(p);
    if (!el) return;
  }
  sfx.pick();
  buzz(20);
  const slot = $(`.slot[data-g="${p.g}"]`, el);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  flyTo(b, slot, () => {
    if (!el) return;
    updateTracker(true, p.g);
    if (!openGroups().length) {
      busy = false;
      return draftComplete();
    }
    $$('.opt-group', el).forEach((g) => { g.style.transition = 'opacity .25s'; g.style.opacity = '0'; });
    setTimeout(() => {
      if (!el) return;
      showReady();
      updateRespin();
      busy = false;
    }, 260);
  }, 560);
}

function updateTracker(animate, popG) {
  const d = D();
  for (const s of $$('.slot', el)) {
    const p = d.slots[s.dataset.g];
    s.classList.toggle('filled', !!p);
    s.classList.remove('open-pulse');
    if (p) {
      const t = teamInfo(p.from);
      s.style.setProperty('--sc', t ? t.c1 : '#334');
      s.querySelector('.so').textContent = p.ovr;
    }
    if (animate && s.dataset.g === popG) {
      s.classList.remove('pop');
      void s.offsetWidth;
      s.classList.add('pop');
    }
  }
  const lineup = d.slots;
  const filled = Object.values(lineup).filter(Boolean).length;
  countTo($('#tovr', el), lineupOvr(lineup), 700);
  $('#left', el).innerHTML = filled === GROUPS.length ? '<b>Roster complete</b>' : `<b>${GROUPS.length - filled}</b> to go`;
  $('#pickno', el).textContent = `Pick ${Math.min(GROUPS.length, filled + 1)} / ${GROUPS.length}`;
}

function rosterSheet() {
  const d = D();
  const rows = GROUPS.map((g) => (d.slots[g] ? playerRow(d.slots[g], `<span class="pos">${g}</span>`) : `<div class="prow" style="opacity:.5;border-left-style:dashed"><span class="ovr sm base">–</span><div class="prow-main"><div class="prow-name">${GROUP_NAME[g]}</div><div class="prow-meta">Open</div></div><span class="pos">${g}</span></div>`)).join('');
  sheet(`<h3 class="m-title">Your roster</h3><div class="mt">${rows}</div>`);
}

async function draftComplete() {
  const d = D();
  const ovr = lineupOvr(d.slots);
  store.run.phase = 'name';
  store.saveRun();
  await sleep(250);
  sfx.win();
  buzz(40);
  confetti();
  const m = modal(`
    <div class="center">
      <div class="display" style="font-size:16px;letter-spacing:.16em;color:var(--gold)">Draft complete</div>
      <div class="display" style="font-size:84px;line-height:1;margin:8px 0 2px">${ovr}</div>
      <div class="dim" style="font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:13px">Team overall · ${strengthLabel(ovr)}</div>
    </div>
    <div class="mt">${GROUPS.map((g) => playerRow(d.slots[g], `<span class="pos">${g}</span>`)).join('')}</div>
    <button class="btn primary block mt" data-next>Name your team</button>`, { dismissable: false });
  m.el.querySelector('[data-next]').addEventListener('click', () => {
    m.close(true);
    go('teamname');
  });
}

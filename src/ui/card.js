// Player card: a title, an emblem and a background, unlocked by achievements and saved in store.meta.card.
// cardHtml() draws it anywhere; the "card" screen is where it's put together.
import { go, actions, icon, $, $$ } from './core.js';
import { store } from '../store.js';
import { ACH, timesEarned, progress } from '../achievements.js';
import { EMBLEMS, emblemSvg } from '../cards/emblems.js';
import { STYLES, cityBg } from '../cards/styles.js';
import { cityInfo, homeCity } from './city.js';
import { esc, onColor } from '../util.js';
import { sfx } from '../fx.js';

// What everyone starts with. Every other title, emblem and background comes with an achievement.
const FREE = {
  title: [['rookie', 'Rookie'], ['armchair', 'Armchair Quarterback'], ['fan', 'Biggest Fan']],
  emblem: ['letter', 'football', 'helmet', 'whistle'],
  style: ['city', 'field', 'navy', 'cream', 'felt'],
};
const NAME_MAX = 16;

const TITLES = Object.fromEntries([...FREE.title, ...ACH.filter((a) => a.title).map((a) => [a.id, a.title])]);
const styleName = (id) => (id === 'city' ? 'Home colors' : STYLES[id].name);

/** Everything there is of one part of the card: { id, by: the achievement that unlocks it (none if free), open }. */
function wardrobe(part) {
  const free = FREE[part].map((x) => ({ id: Array.isArray(x) ? x[0] : x, open: true }));
  const earned = ACH.filter((a) => a[part])
    .map((a) => ({ id: part === 'title' ? a.id : a[part], by: a, open: timesEarned(a.id) > 0 }));
  return [...free, ...earned];
}

// Worn in place of a piece that has been cut from the game: the first of these you've earned.
const PROUD = ['champ_goat', 'perfect', 'titles10', 'champ_legend', 'threepeat', 'unbeaten', 'cinderella', 'underdog', 'champ_pro', 'champ_rookie'];
const instead = (part, plain) => {
  const a = PROUD.map((id) => ACH.find((x) => x.id === id)).find((x) => x[part] && timesEarned(x.id));
  return a ? (part === 'title' ? a.id : a[part]) : plain;
};
const worn = (part, id, known, plain) => (known ? id : id ? instead(part, plain) : plain);

/** Your card as saved, with the defaults filled in. */
export function myCard() {
  const c = store.meta.card || {};
  return {
    name: c.name || 'Coach',
    title: worn('title', c.title, TITLES[c.title], 'rookie'),
    emblem: worn('emblem', c.emblem, c.emblem === 'letter' || EMBLEMS[c.emblem], 'football'),
    style: worn('style', c.style, c.style === 'city' || STYLES[c.style], 'city'),
  };
}

function emblemHtml(id, name = myCard().name) {
  if (EMBLEMS[id]) return `<span class="pcard-art">${emblemSvg(id)}</span>`;
  const c = cityInfo(homeCity()) || { c1: '#1b2a57' };
  return `<span class="pcard-letter" style="background:${c.c1};color:${onColor(c.c1)}">${esc(name.slice(0, 1).toUpperCase())}</span>`;
}

function backHtml(id, still) {
  const c = cityInfo(homeCity());
  const s = STYLES[id] || (c ? { bg: cityBg(c.c1, c.c2) } : STYLES.navy);
  return `<i class="pcard-bg ${still ? 'still' : ''}" ${s.move ? `data-move="${s.move}"` : ''} style="background:${s.bg.replace(/"/g, '&quot;')}"></i>`;
}

/** Seasons, titles and so on, for the bottom of the card. */
function numbers() {
  const H = store.history;
  const p = progress();
  return [
    [H.length, 'Seasons'],
    [H.filter((s) => s.finish === 'champion').length, 'Titles'],
    [H.filter((s) => s.perfect).length, 'Perfect'],
    [`${p.earned}/${p.of}`, 'Achieved'],
  ];
}

/** The card; with `stats`, your totals run along the bottom. */
export function cardHtml({ stats = false, card = myCard() } = {}) {
  const title = TITLES[card.title];
  const c = cityInfo(homeCity());
  return `<div class="pcard">${backHtml(card.style)}
    <div class="pcard-main">
      <span class="pcard-emblem">${emblemHtml(card.emblem, card.name)}</span>
      <div class="pcard-text"><div class="pcard-title ${title.length > 18 ? 'long' : ''}">${esc(title)}</div>
        <div class="pcard-name">${esc(card.name)}${c ? ` <small>${esc(c.city)}</small>` : ''}</div></div>
    </div>
    ${stats ? `<div class="pcard-stats">${numbers().map(([n, l]) => `<span><b>${n}</b>${l}</span>`).join('')}</div>` : ''}
  </div>`;
}

/** What an achievement adds to your card: a title, an emblem, a background or a mix of them. */
export function unlocksHtml(a) {
  return `<div class="unlocks">${a.title ? `<span class="u-title">${esc(a.title)}</span>` : ''}${a.emblem ? `<span class="u-emblem">${emblemHtml(a.emblem)}</span>` : ''}${a.style ? `<span class="u-style">${backHtml(a.style, true)}</span>` : ''}</div>`;
}

/** What a new achievement unlocked, for its banner: the emblem's picture (or nothing), and a line of text. */
export const unlockedEmblem = (a) => (a.emblem ? emblemHtml(a.emblem) : '');
export function unlockedText(a) {
  if (a.title) return `New title: <b>${esc(a.title)}</b>`;
  if (a.style) return `New background: <b>${esc(styleName(a.style))}</b>`;
  return a.emblem ? 'New emblem for your card' : '';
}

// ------------------------------------------------------------------ screen
const PARTS = [['title', 'Title'], ['emblem', 'Emblem'], ['style', 'Background']];
let from = 'home';

export function render(el, params = {}) {
  from = params.from || 'home';
  let part = 'title';
  let asked = null; // the locked piece last tapped
  const fresh = new Set(store.meta.cardNew || []);
  if (fresh.size) {
    store.meta.cardNew = [];
    store.saveMeta();
  }
  // a part with something new to look at says so on its tab until it's opened
  const news = (p) => wardrobe(p).some((i) => i.by && fresh.has(i.by.id));
  const seen = new Set();

  const save = (change) => {
    store.meta.card = { ...myCard(), ...change };
    store.saveMeta();
  };
  const drawCard = () => { $('[data-slot="card"]', el).innerHTML = cardHtml({ stats: true }); };
  const drawHint = () => {
    $('[data-slot="hint"]', el).innerHTML = asked
      ? `${icon('lock')}<span><b>${esc(asked.name)}:</b> ${esc(asked.desc)}</span>`
      : '<span>Tap a locked one to see how to get it.</span>';
  };
  const tile = (i) => {
    const on = myCard()[part] === i.id;
    const isNew = i.open && i.by && fresh.has(i.by.id);
    const lock = i.open ? '' : `<span class="pick-lock">${icon('lock')}</span>`;
    const tag = isNew ? '<em class="pick-new">New</em>' : '';
    const label = part === 'emblem' ? `aria-label="${esc(i.by ? i.by.name : i.id)}"` : '';
    const body = part === 'title' ? `<span>${esc(TITLES[i.id])}</span>${on ? icon('check') : ''}`
      : part === 'emblem' ? emblemHtml(i.id)
        : `<span class="pick-swatch">${backHtml(i.id, true)}</span><span>${esc(styleName(i.id))}</span>`;
    return `<button class="pick-${part} ${on ? 'on' : ''} ${i.open ? '' : 'locked'}" data-act="pick" data-id="${i.id}" ${label} aria-pressed="${on}">${body}${lock}${tag}</button>`;
  };
  const drawPicks = () => {
    seen.add(part);
    const items = wardrobe(part);
    const have = items.filter((i) => i.open), rest = items.filter((i) => !i.open);
    // newest first, right after the ones everyone has
    const isNew = (i) => (i.by && fresh.has(i.by.id) ? 1 : 0);
    have.sort((a, b) => isNew(b) - isNew(a));
    $('[data-slot="tabs"]', el).innerHTML = PARTS.map(([id, label]) => `<button role="tab" aria-selected="${id === part}" data-act="part" data-id="${id}">${label}${!seen.has(id) && news(id) ? '<i class="dot"></i>' : ''}</button>`).join('');
    $('[data-slot="picks"]', el).innerHTML = `<div class="picks picks-${part}">${have.map(tile).join('')}</div>
      <div class="section-title">Locked <span class="dim">(${rest.length})</span></div>
      <div class="picks picks-${part}">${rest.map(tile).join('')}</div>`;
  };

  el.innerHTML = `<div class="topbar"><button class="iconbtn" data-act="back">${icon('back')}</button><div class="title">Player card</div></div>
    <div class="card-top">
      <div data-slot="card"></div>
      <div class="card-hint" data-slot="hint" aria-live="polite"></div>
      <div class="part-tabs" role="tablist" data-slot="tabs"></div>
    </div>
    <div class="content">
      <label class="card-name"><span>Name on the card</span><input type="text" maxlength="${NAME_MAX}" value="${esc(myCard().name)}" placeholder="Coach" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"></label>
      <div data-slot="picks"></div>
      <button class="btn block mt" data-act="ach">${icon('medal')} See all achievements</button>
    </div>`;
  drawCard();
  drawHint();
  drawPicks();

  const input = $('.card-name input', el);
  input.addEventListener('input', () => {
    save({ name: input.value.trim().slice(0, NAME_MAX) });
    drawCard();
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });

  actions(el, {
    back: () => onBack(),
    ach: () => go('achievements'),
    part: (b) => {
      if (part === b.dataset.id) return;
      sfx.tap();
      part = b.dataset.id;
      asked = null;
      drawHint();
      drawPicks();
      window.scrollTo(0, 0);
    },
    pick: (b) => {
      const i = wardrobe(part).find((x) => x.id === b.dataset.id);
      sfx.tap();
      $$('.asked', el).forEach((x) => x.classList.remove('asked'));
      if (!i.open) {
        asked = i.by;
        b.classList.add('asked');
        return drawHint();
      }
      asked = null;
      drawHint();
      if (myCard()[part] === i.id) return;
      save({ [part]: i.id });
      drawCard();
      // move the mark without redrawing the list, so nothing shifts under your finger
      for (const x of $$('.picks button', el)) {
        const on = x === b;
        x.classList.toggle('on', on);
        x.setAttribute('aria-pressed', String(on));
        if (part === 'title') {
          const mark = x.querySelector(':scope > .i');
          if (mark) mark.remove();
          if (on) x.querySelector('span').insertAdjacentHTML('afterend', icon('check'));
        }
      }
    },
  });
}

export function onBack() { go(from); return true; }

// Checks every theme's text colours against what they're printed on (needs Playwright's Chromium).
// node tools/theme_contrast.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
// [text, behind it, least contrast]: 4.5 for reading text, 3 for large or bold marks
const PAIRS = [['--pg', '--paper', 4.5], ['--pg2', '--paper', 4.5], ['--ink', '--surf', 4.5], ['--ink2', '--surf', 4.5], ['--dim', '--surf', 4.5],
  ['--dim', '--well', 4.5], ['--ink', '--well', 4.5], ['--ink', '--me', 4.5], ['--dim', '--me', 4.5], ['--hl-fg', '--hl', 4.5], ['--bar-fg', '--bar', 4.5],
  ['--hd-fg', '--hd', 4.5], ['--p-fg', '--p-bg', 4.5], ['--g-fg', '--g-bg', 4.5], ['--n-fg', '--n-bg', 4.5], ['--s-fg', '--s-bg', 3], ['--on-fg', '--on', 4.5],
  ['--red', '--surf', 4.5], ['--green', '--surf', 4.5], ['--blue', '--surf', 4.5], ['--gold', '--surf', 4.5], ['--red', '--me', 4.5], ['--green', '--me', 4.5],
  ['--t0f', '--t0', 4.5], ['--t1f', '--t1', 4.5], ['--t2f', '--t2', 4.5], ['--t3f', '--t3', 4.5], ['--t4f', '--t4', 4.5],
  ['--sb-fg', '--sb', 4.5], ['--sb-acc', '--sb', 4.5], ['--sb-clock', '--sb', 3], ['--sb-numfg', '--sb-num', 4.5]];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, '../web/index.html'));
  const css = fs.readFileSync(path.join(__dirname, '../web/css/themes.css'), 'utf8');
  const ids = [...css.matchAll(/^html\[data-theme='(\w+)'\] \{/gm)].map((m) => m[1]);
  const bad = await p.evaluate(([PAIRS, ids]) => {
    const root = document.documentElement;
    const rgb = (t) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = t; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
    const colours = (v) => v.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) || [];
    const lum = (c) => { const [r, g, b] = c.map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const out = [];
    root.dataset.flat = '';
    for (const id of ids) {
      root.dataset.theme = id;
      const get = (k) => getComputedStyle(root).getPropertyValue(k).trim();
      for (const [f, g, min] of PAIRS) {
        const fg = colours(get(f))[0], bgs = colours(get(g));
        if (!fg || !bgs.length) { out.push(`${id}: ${f} on ${g}: not a colour (${get(f)} / ${get(g)})`); continue; }
        const a = lum(rgb(fg));
        const worst = Math.min(...bgs.map((c) => { const x = lum(rgb(c)); return (Math.max(a, x) + .05) / (Math.min(a, x) + .05); }));
        if (worst < min) out.push(`${id}: ${f} on ${g} is ${worst.toFixed(2)}, needs ${min}`);
      }
    }
    return { ids, out };
  }, [PAIRS, ids]);
  console.log(`${bad.ids.length} themes, ${PAIRS.length} pairs each`);
  console.log(bad.out.length ? bad.out.join('\n') : 'ok: every pair is readable');
  await b.close();
  process.exit(bad.out.length ? 1 : 0);
})();

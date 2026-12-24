// Bundles src/ into web/js/app.js (a single classic script so it runs from file:// in the Android WebView),
// inlines the fonts into web/css/fonts.css (file:// pages can't fetch font files) and writes the service
// worker (web/sw.js) and web/version.json for the hosted, self-updating copy.
// The build id is a hash of everything that ships, so rebuilding unchanged code doesn't trigger an update.
import { build } from 'esbuild';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const VERSION = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;

// [family, package, weights, styles]: Apache License 2.0
const FONTS = [
  ['Roboto', 'roboto', [400, 500, 700], ['normal']],
  ['Roboto Condensed', 'roboto-condensed', [700, 900], ['normal', 'italic']],
];
let css = '/* Roboto, Roboto Condensed: Apache License 2.0 */\n';
for (const [family, pkg, weights, styles] of FONTS) {
  for (const w of weights) {
    for (const style of styles) {
      const f = `node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-${style}.woff2`;
      const b64 = fs.readFileSync(f).toString('base64');
      css += `@font-face{font-family:'${family}';font-weight:${w};font-style:${style};font-display:block;src:url(data:font/woff2;base64,${b64}) format('woff2')}\n`;
    }
  }
}
fs.writeFileSync('web/css/fonts.css', css);

// Title fonts for the themes (tools/fonts: trimmed copies, SIL Open Font License). Each is scaled to about the width
// of Roboto Condensed Bold and centred on the same line, so changing the theme doesn't move anything.
const LINE = 1.171; // Roboto's ascent + descent
let theme = '/* Fonts for the themes: SIL Open Font License 1.1, see licenses.txt */\n';
for (const { family, file, scale, cap } of JSON.parse(fs.readFileSync('tools/fonts/fonts.json', 'utf8'))) {
  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  const up = (LINE + cap * scale) / 2 / scale, down = (LINE - cap * scale) / 2 / scale;
  theme += `@font-face{font-family:'${family}';font-weight:100 900;font-style:normal;font-display:block;size-adjust:${pct(scale)};ascent-override:${pct(up)};descent-override:${pct(down)};line-gap-override:0%;src:url(data:font/woff2;base64,${fs.readFileSync(`tools/fonts/${file}`).toString('base64')}) format('woff2')}\n`;
}
fs.writeFileSync('web/css/theme-fonts.css', theme);
fs.copyFileSync('tools/fonts/LICENSES.txt', 'web/licenses.txt');

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)) : [path.join(dir, d.name)]))
  .sort();
const hash = crypto.createHash('sha256').update(VERSION);
for (const f of [...files('src'), 'tools/sw.js', 'tools/build_web.mjs', 'web/index.html', 'web/manifest.webmanifest',
  'web/css/app.css', 'web/css/themes.css', 'web/css/fonts.css', 'web/css/theme-fonts.css', 'web/licenses.txt', 'web/js/data.js', ...files('web/icons')]) {
  hash.update(f).update(fs.readFileSync(f));
}
const BUILD = hash.digest('hex').slice(0, 10);

await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: ['chrome90'],
  outfile: 'web/js/app.js',
  minify: !process.argv.includes('--dev'),
  legalComments: 'none',
  logLevel: 'info',
  define: { __BUILD__: JSON.stringify(BUILD), __VERSION__: JSON.stringify(VERSION) },
});

fs.writeFileSync('web/sw.js', fs.readFileSync('tools/sw.js', 'utf8').replace('__BUILD__', BUILD));
fs.writeFileSync('web/version.json', JSON.stringify({ version: VERSION, build: BUILD }) + '\n');
console.log(`build ${VERSION} ${BUILD}`);

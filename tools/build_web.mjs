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

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)) : [path.join(dir, d.name)]))
  .sort();
const hash = crypto.createHash('sha256').update(VERSION);
for (const f of [...files('src'), 'tools/sw.js', 'tools/build_web.mjs', 'web/index.html', 'web/manifest.webmanifest',
  'web/css/app.css', 'web/css/fonts.css', 'web/js/data.js', ...files('web/icons')]) {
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

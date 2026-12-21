// Renders tools/icon/icon.svg into Android launcher PNGs (legacy + adaptive foreground).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const svg = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8');
const RES = path.join(__dirname, '../../android/app/src/main/res');
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const page_ = (inner, size, shape) => `<html><body style="margin:0;background:transparent">
<div style="width:${size}px;height:${size}px;overflow:hidden;${shape}">${inner}</div></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const shot = async (html, size, file) => {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(html);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  };
  const sized = (s, extra = '') => s.replace('<svg ', `<svg width="100%" height="100%" ${extra}`);
  const fgOnly = svg.replace(/<g id="bg">[\s\S]*?<\/g>/, '');
  const bgOnly = svg.replace(/<g id="fg">[\s\S]*<\/g>\s*<\/svg>/, '</svg>');
  for (const [d, k] of Object.entries(DENS)) {
    // legacy icons: 48dp, full art cropped to the central 66dp so the mark reads at small sizes
    const legacy = sized(svg.replace('viewBox="0 0 108 108"', 'viewBox="21 21 66 66"'));
    await shot(page_(legacy, 48 * k, 'border-radius:22%'), 48 * k, `${RES}/mipmap-${d}/ic_launcher.png`);
    // adaptive foreground: 108dp transparent layer
    await shot(page_(sized(fgOnly), 108 * k, ''), 108 * k, `${RES}/mipmap-${d}/ic_launcher_fg.png`);
    // adaptive background: the night-sky blue
    await shot(page_(sized(bgOnly), 108 * k, ''), 108 * k, `${RES}/mipmap-${d}/ic_launcher_bg.png`);
  }
  // store / preview icon
  const cropped = sized(svg.replace('viewBox="0 0 108 108"', 'viewBox="21 21 66 66"'));
  await shot(page_(cropped, 512, ''), 512, path.join(__dirname, 'icon-512.png'));
  // web app icons (web/icons): rounded "any" icons, a full-bleed maskable one (cropped so the
  // mark just fits the 80% safe zone) and an opaque square apple-touch icon
  const WEB = path.join(__dirname, '../../web/icons');
  await shot(page_(cropped, 192, 'border-radius:22%'), 192, `${WEB}/icon-192.png`);
  await shot(page_(cropped, 512, 'border-radius:22%'), 512, `${WEB}/icon-512.png`);
  await shot(page_(sized(svg.replace('viewBox="0 0 108 108"', 'viewBox="12 12 84 84"')), 512, ''), 512, `${WEB}/maskable-512.png`);
  await shot(page_(cropped, 180, ''), 180, `${WEB}/apple-touch-icon.png`);
  // iPhone app icon: one opaque 1024 square (iOS rounds the corners itself)
  await shot(page_(cropped, 1024, ''), 1024, path.join(__dirname, '../../ios/SpinDynasty/Assets.xcassets/AppIcon.appiconset/icon-1024.png'));
  await b.close();
  // recompress losslessly (needs Python + Pillow; skipped if missing). Palette quantizing was tried and bands the
  // icon's smooth gradients, so the icons stay full colour; opaque ones drop their unused alpha channel.
  try {
    require('child_process').execFileSync('python3', ['-c', `
import sys, glob
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*.png') + glob.glob(sys.argv[2] + '/mipmap-*/*.png'):
    im = Image.open(f).convert('RGBA')
    if im.getextrema()[3][0] == 255:
        im = im.convert('RGB')
    im.save(f, optimize=True)
`, WEB, RES]);
  } catch (e) {
    console.warn('icon recompress skipped:', e.message);
  }
  console.log('icons written');
})();

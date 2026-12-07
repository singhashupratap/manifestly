// Generates every app icon / splash / favicon from one vector lotus (the Manifestly mark).
// Usage: node scripts/generate-icons.mjs   (needs Playwright + Chromium; e.g. npx -y playwright install chromium)
// The same paths are used in-app by src/components/brand/Logo.tsx.
import { createRequire } from 'module';
import { mkdirSync, writeFileSync } from 'fs';
const require = createRequire(import.meta.url);

// Lotus mark in a 1000x1000 box (centre 500,500). Layers back -> front; each petal hides what is behind it.
const R = (n) => Math.round(n * 10) / 10;
function petal(b, t, w, taper = 0.55) {
  const d = [t[0] - b[0], t[1] - b[1]];
  const len = Math.hypot(...d);
  const n = [-d[1] / len, d[0] / len];
  const p = (a, k) => [b[0] + a * d[0] + k * w * n[0], b[1] + a * d[1] + k * w * n[1]];
  const c1 = p(0.28, 1), c2 = p(0.78, taper), c3 = p(0.78, -taper), c4 = p(0.28, -1);
  return `M${R(b[0])} ${R(b[1])} C${R(c1[0])} ${R(c1[1])} ${R(c2[0])} ${R(c2[1])} ${R(t[0])} ${R(t[1])} C${R(c3[0])} ${R(c3[1])} ${R(c4[0])} ${R(c4[1])} ${R(b[0])} ${R(b[1])}Z`;
}
const cx = 500, base = 640;
const mirror = (pt) => [2 * cx - pt[0], pt[1]];
const LAYERS = [
  // back
  petal([cx, base + 4], [cx, 870], 92),                                   // bottom drop
  petal([cx - 40, base + 6], [70, 330], 150), petal([cx + 40, base + 6], mirror([70, 330]), -150), // outer
  petal([cx - 18, base], [220, 160], 165), petal([cx + 18, base], mirror([220, 160]), -165),     // middle
  petal([cx, base], [cx, 40], 190),                                       // centre
  petal([cx, base + 6], [75, 625], 100, 0.5), petal([cx, base + 6], mirror([75, 625]), -100, 0.5), // lower leaves
  // front: flame / drop
  `M500 175 C540 260 650 320 650 445 C650 550 580 615 500 632 C420 615 350 550 350 445 C350 320 460 260 500 175Z`,
];
const STAR = 'M500 300 Q509 420 610 432 Q509 444 500 565 Q491 444 390 432 Q491 420 500 300Z';
const STROKE = 22;

function lotusSvg({ size = 1000, gold = true, color = '#F5D38C', glow = true, background = null, scale = 1, idp = 'l' } = {}) {
  const fillMasks = LAYERS.map((_, i) => {
    const front = LAYERS.slice(i + 1).map((d) => `<path d="${d}" fill="black"/>`).join('');
    return `<mask id="${idp}m${i}" maskUnits="userSpaceOnUse" x="-200" y="-200" width="1400" height="1400"><rect x="-200" y="-200" width="1400" height="1400" fill="white"/>${front}</mask>`;
  }).join('');
  const strokeCol = gold ? `url(#${idp}g)` : color;
  const layers = LAYERS.map((d, i) => `<path d="${d}" fill="none" stroke="${strokeCol}" stroke-width="${STROKE}" stroke-linejoin="round" mask="url(#${idp}m${i})"/>`).join('');
  const mark = `<g>${layers}<path d="${STAR}" fill="${strokeCol}"/></g>`;
  const t = `translate(${500 - 500 * scale} ${500 - 470 * scale}) scale(${scale})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1000 1000">
<defs>
<linearGradient id="${idp}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBE3A6"/><stop offset="0.55" stop-color="#F2C978"/><stop offset="1" stop-color="#E2B062"/></linearGradient>
<linearGradient id="${idp}bg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#1F1F4A"/><stop offset="0.55" stop-color="#34306B"/><stop offset="1" stop-color="#7A6DB8"/></linearGradient>
<radialGradient id="${idp}halo" cx="0.5" cy="0.47" r="0.42"><stop offset="0" stop-color="#F6D28A" stop-opacity="0.22"/><stop offset="1" stop-color="#F6D28A" stop-opacity="0"/></radialGradient>
<filter id="${idp}blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${18}"/></filter>
${fillMasks}
</defs>
${background ? `<rect width="1000" height="1000" fill="url(#${idp}bg)"/><rect width="1000" height="1000" fill="url(#${idp}halo)"/>` : ''}
<g transform="${t}">
${glow ? `<g filter="url(#${idp}blur)" opacity="0.75">${mark}</g>` : ''}
${mark}
</g>
</svg>`;
}

const OUT = new URL('../assets/', import.meta.url).pathname;
const { chromium } = require('playwright');

/** [file, size, svg options, opaque] */
const TARGETS = [
  ['icon.png', 1024, { background: true, scale: 0.68 }, true],
  ['android-icon-background.png', 512, { background: true, scale: 0, glow: false }, true],
  ['android-icon-foreground.png', 512, { scale: 0.56 }, false],
  ['android-icon-monochrome.png', 432, { scale: 0.56, gold: false, color: '#FFFFFF', glow: false }, false],
  ['splash-icon.png', 1024, { scale: 0.92 }, false],
  ['favicon.png', 48, { background: true, scale: 0.8, glow: false }, true],
];

mkdirSync(`${OUT}brand`, { recursive: true });
writeFileSync(`${OUT}brand/manifestly-icon.svg`, lotusSvg({ background: true, scale: 0.68 }));
writeFileSync(`${OUT}brand/manifestly-mark.svg`, lotusSvg({ scale: 0.92 }));

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, opts, opaque] of TARGETS) {
  await page.setViewportSize({ width: size, height: size });
  const svg = lotusSvg({ ...opts, idp: file.replace(/\W/g, '') }).replace('width="1000" height="1000"', `width="${size}" height="${size}"`);
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await page.screenshot({ path: `${OUT}${file}`, omitBackground: !opaque });
  console.log('wrote', file);
}
await browser.close();

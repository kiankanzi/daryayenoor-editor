// Copies the site's own article styles and body font into /site, so the editor shows text exactly as the live page does.
// Run:  node tools/fetch-site-style.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { get } from './http.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const theme = 'https://daryayenoorclinic.com/Theme/daryayenoornew/';
const css = ['bootstrap.rtl.css', 'style.css', 'article_details.css'];
const fonts = { 300: 'Light', 400: 'Regular', 500: 'Medium', 700: 'Bold' };

for (const f of css) {
  const r = await get(theme + 'css/' + f);
  if (r.status !== 200 || r.body.length < 500) throw new Error(f + ' could not be read: ' + r.status);
  // the font is loaded from /site/fonts instead, and pictures from the live site
  const text = r.body.toString('utf8')
    .replace(/@import\s+url\([^)]*\)\s*;/g, '')
    .replace(/@font-face\s*\{[^}]*\}/g, '')
    .replace(/url\((['"]?)(?!data:|https?:|#)([^'")]+)\1\)/g, (m, q, u) => `url("${new URL(u, theme + 'css/')}")`);
  fs.writeFileSync(path.join(root, 'site/css', f), text);
  console.log('style', f, text.length);
}
let face = '';
for (const [w, n] of Object.entries(fonts)) {
  const file = `IRANYekanWeb${n}.woff2`;
  const r = await get(theme + 'fonts/iranYekan/woff2/' + file);
  if (r.status !== 200 || r.body.toString('latin1', 0, 4) !== 'wOF2') throw new Error(file + ' could not be read');
  fs.writeFileSync(path.join(root, 'site/fonts', file), r.body);
  face += `@font-face{font-family:'default';font-style:normal;font-weight:${w};font-display:block;src:url('../fonts/${file}') format('woff2')}\n`;
  console.log('font', file, r.body.length);
}
fs.writeFileSync(path.join(root, 'site/css/font.css'), face);

// Reads the public site and writes the editor's article data:
//   data/articles.json   one entry per article (search, references, duplicate checks)
//   data/bodies/<id>.bin the article text, compressed, for "open an existing article"
//   data/images.json     pictures already used in articles
// Comments and visitor names on the pages are never read into the data.
// Run:  node tools/build-index.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { get, pool } from './http.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FA = 'https://daryayenoorclinic.com', EN = 'https://en.daryayenoorclinic.com', AR = 'https://ar.daryayenoorclinic.com';
const LISTS = [
  ['fa', 'article', FA + '/مقالات/'], ['fa', 'care', FA + '/مراقبتها/'], ['fa', 'treatment', FA + '/درمانها/'],
  ['fa', 'science', FA + '/مقالات_علمی/'], ['fa', 'tech', FA + '/تازه_های_فناوری/'],
  ['en', 'article', EN + '/blog/'], ['en', 'care', EN + '/aftercare/'], ['en', 'treatment', EN + '/treatments/'],
  ['ar', 'article', AR + '/المقالات/'], ['ar', 'article', AR + '/مقالات/'], ['ar', 'care', AR + '/العنایة/'], ['ar', 'care', AR + '/العناية/'], ['ar', 'treatment', AR + '/العلاجات/'],
];
// first part of an article's address -> language and kind
const SECTIONS = {
  fa: { 'مقالات': 'article', 'مراقبتها': 'care', 'درمانها': 'treatment', 'مقالات_علمی': 'science', 'مقالات علمی': 'science', 'تازه_های_فناوری': 'tech', 'تازه های فناوری': 'tech' },
  en: { articles: 'article', blog: 'article', 'post-treatment-care': 'care', aftercare: 'care', treatments: 'treatment' },
  ar: { 'مقالات': 'article', 'المقالات': 'article', 'العناية': 'care', 'العنایة': 'care', 'العلاجات': 'treatment' },
};
// pages that are not articles but are worth linking to
const PAGES = [
  ['fa', FA + '/consulting/'], ['fa', FA + '/تماس-با-ما/'], ['fa', FA + '/درباره-ما/'], ['fa', FA + '/پزشکان-کلینیک/'], ['fa', FA + '/سوالات-متداول/'], ['fa', FA + '/سوالات-کاربران/'], ['fa', FA + '/تصاویر-درمانها'], ['fa', FA + '/ویدئوهای-آموزشی'],
  ['en', EN + '/consulting/'], ['en', EN + '/contact-us/'], ['en', EN + '/about-us/'], ['en', EN + '/our-dentists/'],
  ['ar', AR + '/consulting/'], ['ar', AR + '/اتصل-بنا/'], ['ar', AR + '/من-نحن/'],
];

const ent = s => s.replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&zwnj;/g, '\u200c').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/&hellip;/g, '…').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const text = h => ent(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|li|h\d|td|th|div)>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
const dec = u => { try { return decodeURI(u); } catch { return u; } };
const host = h => h === new URL(FA).host || h === 'www.' + new URL(FA).host ? 'fa' : h === new URL(EN).host ? 'en' : h === new URL(AR).host ? 'ar' : null;
/** Canonical form of an address, or null when it isn't on the site. */
export function norm(u, base = FA) {
  let x; try { x = new URL(ent(u.trim()), base); } catch { return null; }
  if (!/^https?:$/.test(x.protocol) || !host(x.host)) return null;
  let p = dec(x.pathname).replace(/\/+/g, '/'); if (!/\.\w{2,4}$/.test(p) && !p.endsWith('/')) p += '/';
  return 'https://' + x.host.replace(/^www\./, '') + p;
}
const parts = u => { const x = new URL(u); return { lang: host(x.host), seg: dec(x.pathname).split('/').filter(Boolean) }; };
/** Inner HTML of the first <div> whose class holds `cls`, with nested divs balanced. */
export function inner(html, cls) {
  const m = new RegExp(`<div[^>]*class="[^"]*\\b${cls}\\b[^"]*"[^>]*>`, 'i').exec(html); if (!m) return null;
  const re = /<(\/?)div\b[^>]*>/gi; re.lastIndex = m.index + m[0].length; let depth = 1, k;
  while ((k = re.exec(html))) { depth += k[1] ? -1 : 1; if (!depth) return html.slice(m.index + m[0].length, k.index); }
  return null;
}
const attr = (tag, n) => { const m = new RegExp(`\\b${n}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag); return m ? ent(m[2] ?? m[3] ?? '') : ''; };

async function main() {
  const found = new Map(); // address -> kind
  const add = (u, base) => { const n = norm(u, base); if (!n) return; const { lang, seg } = parts(n); const kind = seg.length === 2 && SECTIONS[lang]?.[seg[0]]; if (kind) found.set(n, kind); };
  const sm = await get(FA + '/sitemap/blog-sitemap.xml');
  for (const m of sm.body.toString('utf8').matchAll(/<loc>([^<]+)</g)) add(m[1], FA);
  const inMap = found.size;
  await pool(LISTS, 4, async ([, , url]) => {
    const seen = new Set(), todo = [url];
    while (todo.length && seen.size < 30) {
      const u = todo.shift(); if (seen.has(u)) continue; seen.add(u);
      const r = await get(u); if (r.status !== 200) continue;
      const h = r.body.toString('utf8');
      for (const m of h.matchAll(/href="([^"#]+)"/g)) { add(m[1], u); if (/\?page=\d+$/.test(m[1])) { const p = new URL(ent(m[1]), u).href; if (!seen.has(p) && !todo.includes(p)) todo.push(p); } }
    }
  });
  console.log('addresses: sitemap', inMap, '+ lists =', found.size);

  const pics = new Map(), out = [], skipped = [];
  fs.mkdirSync(path.join(root, 'data/bodies'), { recursive: true });
  const bodies = new Map();
  await pool([...found], 6, async ([url, kind]) => {
    const r = await get(url).catch(e => ({ status: 0, err: e.message }));
    if (r.status !== 200) { skipped.push([r.status, url]); return; }
    const h = r.body.toString('utf8').replace(/<!--[\s\S]*?-->/g, '');
    const body = inner(h, 'article-text'); if (body === null) { skipped.push(['no article text', url]); return; }
    const id = (/\/Content_General\/(\d+)\//.exec((/<meta[^>]+og:image[^>]*>/i.exec(h) || [''])[0]) || /id="input-contentID"/.test(h) && /value="(\d+)"[^>]*id="input-contentID"/.exec(h) || [])[1] || null;
    const clean = body.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
    const lang = parts(url).lang, t = text(clean);
    const meta = n => { const m = [...h.matchAll(/<meta\b[^>]*>/gi)].map(x => x[0]).find(x => attr(x, 'name') === n || attr(x, 'property') === n); return m ? attr(m, 'content').trim() : ''; };
    const links = [...clean.matchAll(/<a\b[^>]*>/gi)].map(m => attr(m[0], 'href')).filter(Boolean);
    for (const m of clean.matchAll(/<img\b[^>]*>/gi)) {
      let s = attr(m[0], 'src'); if (!/^(https?:)?\/\//.test(s) && !s.startsWith('/')) continue; s = dec(new URL(s, FA).href);
      const p = pics.get(s) || { src: s, alt: '', used: 0 }; p.used++; if (!p.alt) p.alt = attr(m[0], 'alt').trim(); pics.set(s, p);
    }
    const h1 = text((/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(h) || [])[1] || '');
    const page = ent((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h) || [])[1] || '').replace(/\s+/g, ' ').trim();
    const banner = dec((/page-banner[^>]*url\('([^']+)'\)/.exec(h) || [])[1] || '').replace('/thumbnail/', '/');
    out.push({
      id, lang, kind, url, slug: parts(url).seg[1], title: h1, page: page !== h1 ? page : undefined, desc: meta('description') || undefined,
      intro: text(inner(h, 'page-description') || '') || undefined, h: [...clean.matchAll(/<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/gi)].map(m => text(m[2])).filter(Boolean).slice(0, 25),
      words: t ? t.split(' ').length : 0, banner: banner || undefined, date: (/<span>\s*(1[34]\d\d\/\d\d\/\d\d)\s*<\/span>/.exec(h) || [])[1],
      links: [...new Set(links.map(x => norm(x, url)).filter(x => x && x !== url))],
      video: (/aparat\.com\/(?:v\/|video\/video\/embed\/videohash\/)(\w+)/.exec(clean) || [])[1],
    });
    bodies.set(url, clean.trim());
  });
  // A page that did not answer this time keeps what was read last time.
  const old = fs.existsSync(path.join(root, 'data/articles.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'data/articles.json'), 'utf8')) : { items: [] };
  for (const [why, url] of skipped) { const x = old.items.find(i => i.url === url); if (!x || !(why === 0 || why >= 500)) continue; try { bodies.set(url, zlib.gunzipSync(fs.readFileSync(path.join(root, 'data/bodies', x.body))).toString('utf8')); out.push(x); } catch { /* no old text either */ } }
  // The same post can answer at more than one address (another language's site, or a list variant): keep the best one.
  const rank = x => (x.lang === 'fa' && /^[\x00-\x7F\s]+$/.test(x.title) ? 2 : 0) + (x.lang === 'fa' && /[\u0629\u0623\u0625]/.test(x.title) ? 2 : 0) + (/ /.test(new URL(x.url).pathname) || x.url.includes('%20') ? 1 : 0);
  const byId = new Map();
  for (const x of out.sort((a, b) => a.url < b.url ? -1 : 1)) { const k = x.id || x.url, o = byId.get(k); if (!o || rank(x) < rank(o)) byId.set(k, x); }
  const items = [...byId.values()].sort((a, b) => (+b.id || 0) - (+a.id || 0));

  const pages = [];
  await pool(PAGES, 5, async ([lang, url]) => { const r = await get(url).catch(() => null); if (r?.status === 200) { const h = r.body.toString('utf8'); pages.push({ lang, kind: 'page', url: norm(url), title: text((/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(h) || [])[1] || (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h) || [])[1] || dec(url)) }); } });
  pages.sort((a, b) => a.url < b.url ? -1 : 1);

  if (items.length < Math.max(80, old.items.length * .8)) throw new Error(`Only ${items.length} articles found, so the old data was kept.`);
  const dir = path.join(root, 'data/bodies'), keep = new Set();
  for (const x of items) {
    x.body = `${x.lang}-${x.id || Buffer.from(x.slug).toString('hex').slice(0, 24)}.bin`; keep.add(x.body);
    const f = path.join(dir, x.body), z = zlib.gzipSync(Buffer.from(bodies.get(x.url), 'utf8'), { level: 9 });
    if (!fs.existsSync(f) || !fs.readFileSync(f).equals(z)) fs.writeFileSync(f, z);
  }
  for (const f of fs.readdirSync(dir)) if (!keep.has(f)) fs.unlinkSync(path.join(dir, f));
  const write = (n, v) => fs.writeFileSync(path.join(root, 'data', n), JSON.stringify(v, null, 0).replace(/\},\{/g, '},\n{').replace(/^(\{"built":"[^"]+",)/, '$1\n') + '\n');
  write('articles.json', { built: new Date().toISOString(), items, pages });
  write('images.json', [...pics.values()].sort((a, b) => b.used - a.used || (a.src < b.src ? -1 : 1)));
  const c = {}; for (const x of items) c[x.lang + ' ' + x.kind] = (c[x.lang + ' ' + x.kind] || 0) + 1;
  console.log('articles', items.length, JSON.stringify(c), 'pages', pages.length, 'pictures', pics.size, 'without id', items.filter(x => !x.id).length);
  console.log('skipped', skipped.length); for (const s of skipped) console.log(' ', ...s);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();

// What the editor knows about the website: content kinds, addresses, and the list of published articles.
import { norm, keyTerms, squeeze } from './text.js';

export const HOSTS = { fa: 'https://daryayenoorclinic.com', en: 'https://en.daryayenoorclinic.com', ar: 'https://ar.daryayenoorclinic.com' };
// Per kind: the CMS list it belongs to, its address on each site, its name on the page, and the length to aim for.
export const KINDS = {
  article: { cms: 'مقالات(کد:1)', words: 700, path: { fa: 'مقالات', en: 'articles', ar: 'مقالات' }, crumb: { fa: 'مقالات', en: 'Blog', ar: 'المقالات' } },
  care: { cms: 'مراقبتها(کد:10)', words: 350, path: { fa: 'مراقبتها', en: 'post-treatment-care', ar: 'العناية' }, crumb: { fa: 'مراقبتها', en: 'Aftercare', ar: 'العناية' } },
  treatment: { cms: 'درمانها(کد:11)', words: 500, path: { fa: 'درمانها', en: 'treatments', ar: 'العلاجات' }, crumb: { fa: 'درمانها', en: 'Treatments', ar: 'العلاجات' } },
};
export const LANG_CMS = { fa: 'FA(کد:1)', en: 'EN(کد:2)', ar: 'AR(کد:1)' };
export const CTA = {
  consult: { href: { fa: HOSTS.fa + '/consulting/', en: HOSTS.en + '/consulting/', ar: HOSTS.ar + '/consulting/' }, text: { fa: 'درخواست مشاوره رایگان', en: 'Request a free consultation', ar: 'اطلب استشارة مجانية' } },
  call: { href: { fa: 'tel:+989392798088', en: 'tel:+989392798088', ar: 'tel:+989392798088' }, text: { fa: 'تماس با کلینیک', en: 'Call the clinic', ar: 'اتصل بالعيادة' } },
};
export const site = { items: [], pages: [], images: [], built: null, byUrl: new Map(), error: null };
const dec = u => { try { return decodeURI(u); } catch { return u; } };
export function siteUrl(u) { // canonical address on the site, or null for other sites
  let x; try { x = new URL(u, HOSTS.fa); } catch { return null; }
  if (!/^https?:$/.test(x.protocol)) return null;
  const host = x.host.replace(/^www\./, ''); if (!Object.values(HOSTS).some(h => new URL(h).host === host)) return null;
  let p = dec(x.pathname).replace(/\/+/g, '/'); if (!/\.\w{2,4}$/.test(p) && !p.endsWith('/')) p += '/';
  return 'https://' + host + p;
}
export const articleUrl = d => `${HOSTS[d.lang]}/${KINDS[d.kind].path[d.lang]}/${d.slug || ''}${d.slug ? '/' : ''}`;
export async function loadSite() {
  try {
    const [a, i] = await Promise.all(['data/articles.json', 'data/images.json'].map(async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); }));
    Object.assign(site, { items: a.items, pages: a.pages, built: a.built, images: i, error: null });
    for (const x of [...a.items, ...a.pages]) { x.nt = norm(x.title); x.sq = squeeze(x.title); x.all = norm([x.title, x.desc, x.intro, ...(x.h || []), x.slug].join(' ')); x.terms = new Set(keyTerms(x.title, x.lang)); site.byUrl.set(x.url, x); site.byUrl.set(x.url.toLowerCase(), x); }
    for (const x of a.items) x.inbound = 0; for (const x of a.items) for (const l of x.links) { const t = site.byUrl.get(l); if (t && t.inbound !== undefined) t.inbound++; }
  } catch (e) { site.error = e.message; }
}
export const lookup = u => { const n = siteUrl(u); return n ? site.byUrl.get(n) || site.byUrl.get(n.toLowerCase()) || null : null; };
export function search(q, { lang, kind, pages = true, limit = 60 } = {}) {
  const pool = [...site.items, ...(pages ? site.pages : [])].filter(x => (!lang || x.lang === lang) && (!kind || x.kind === kind));
  const n = norm(q), sq = squeeze(q), toks = n.split(' ').filter(Boolean);
  if (!n) return pool.slice(0, limit);
  return pool.map(x => {
    let s = 0; if (x.sq === sq) s += 100; if (x.sq.includes(sq)) s += 40; if (x.all.includes(n)) s += 12;
    let hits = 0; for (const t of toks) { if (x.nt.includes(t)) { s += 10; hits++; } else if (x.all.includes(t)) { s += 3; hits++; } }
    return { x, s: hits === toks.length || x.sq.includes(sq) ? s : 0 };
  }).filter(r => r.s > 0).sort((a, b) => b.s - a.s || (b.x.words || 0) - (a.x.words || 0)).slice(0, limit).map(r => r.x);
}
/** Articles closest to a text: shared title words, rarer words counting more. */
export function related({ title, text, lang, not = [] }, limit = 8) {
  const pool = site.items.filter(x => x.lang === lang && !not.includes(x.url)), df = new Map();
  for (const x of pool) for (const t of x.terms) df.set(t, (df.get(t) || 0) + 1);
  const inTitle = new Set(keyTerms(title || '', lang)), body = new Map(); for (const t of keyTerms(text || '', lang)) body.set(t, (body.get(t) || 0) + 1);
  return pool.map(x => { let s = 0; for (const t of x.terms) { const w = Math.log(1 + pool.length / df.get(t)); if (inTitle.has(t)) s += 3 * w; if (body.has(t)) s += w * Math.min(1.5, .5 + body.get(t) / 6); } return { x, s: s / Math.sqrt(x.terms.size + 2) }; }).filter(r => r.s > 1).sort((a, b) => b.s - a.s).slice(0, limit).map(r => r.x);
}
export async function loadBody(item) {
  const r = await fetch('data/bodies/' + item.body); if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = await r.arrayBuffer(), u = new Uint8Array(b);
  if (u[0] !== 0x1f || u[1] !== 0x8b) return new TextDecoder().decode(b); // some servers unpack it on the way
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

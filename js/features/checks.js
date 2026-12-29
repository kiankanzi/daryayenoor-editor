// The 32 checks. Each one looks at the draft and returns { level, msg, vars, find, fix }.
//   level: 'good' | 'improve' | 'problem'   (return null when a check doesn't apply)
//   find:  places on the page to jump to     fix: one-click repair
// To add a check: add an object to CHECKS and its wording to js/lang/fa.js and js/lang/en.js under "check".
import { KINDS, HOSTS, CTA, site, siteUrl, lookup } from '../core/site.js';
import { norm, squeeze, phrasePattern, countPhrase, wordCount, sentences, rulesFor, makeSlug, fixText } from '../core/text.js';
import { BTN } from '../core/html.js';
import { DEPARTMENTS } from '../core/blocks.js';

export const SUFFIX = ' | کلینیک دندانپزشکی دریای نور'; // the site adds this after every article title
const cv = document.createElement('canvas').getContext('2d');
export const px = (s, font) => { cv.font = font; return Math.round(cv.measureText(s || '').width); };
export const TITLE_FONT = '20px Arial, Tahoma, sans-serif', DESC_FONT = '14px Arial, Tahoma, sans-serif';
export const TITLE_MAX = 580, DESC_MIN = 110, DESC_MAX = 160;
const G = (msg, vars, x = {}) => ({ level: 'good', msg, vars, ...x }), I = (msg, vars, x = {}) => ({ level: 'improve', msg, vars, ...x }), P = (msg, vars, x = {}) => ({ level: 'problem', msg, vars, ...x });

const BUTTON_PIC = /(مشاوره رایگان|دریافت وقت|تماس با ما|دپارتمان)/;
const APP = /daryayenoor-dental-consultation\./; // the clinic's own consultation app
const VAGUE = /^(اینجا|این جا|کلیک کنید|اینجا کلیک کنید|لینک|بیشتر|ادامه|ادامه مطلب|بیشتر بخوانید|here|click here|read more|more|link|هنا|اضغط هنا|المزيد|اقرأ المزيد)$/i;
const FAQ = /(سوالات متداول|پرسش|سوالات رایج|سؤالات|faq|frequently asked|common questions|أسئلة|الأسئلة|الاسئلة)/i;
const has = (s, c) => c.kp && countPhrase(s || '', c.kp, c.lang) > 0;
/** Address without tracking endings, www. or http; null when it already is right. */
export function betterAddress(href, lang) {
  let u; try { u = new URL(href, HOSTS[lang]); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const n = siteUrl(u.href), track = [...u.searchParams.keys()].filter(k => /^(utm_|fbclid|gclid|srsltid)/i.test(k));
  if (!n && !track.length) return null;
  const was = u.href; track.forEach(k => u.searchParams.delete(k)); if (n) { u.protocol = 'https:'; u.host = u.host.replace(/^www\./, ''); if (/^[^.]*$/.test(u.pathname.split('/').pop()) && !u.pathname.endsWith('/')) u.pathname += '/'; }
  if (u.href === was) return null; try { return decodeURI(u.href); } catch { return u.href; }
}
export function context(d, surface) {
  const blocks = surface.blocks(), text = blocks.map(b => b.text).join('\n'), root = surface.root;
  const heads = blocks.filter(b => /^h[234]$/.test(b.tag) && b.text.trim());
  const links = [...root.querySelectorAll('a[href]')].filter(a => !a.closest('.article-toc')).map(el => { const href = el.getAttribute('href'); let abs = ''; try { abs = new URL(href, HOSTS[d.lang]).href; } catch { /* kept empty */ } const on = siteUrl(abs); return { el, href, abs, on, item: on && lookup(on), text: el.textContent.trim(), pic: el.querySelector('img') }; });
  const imgs = [...root.querySelectorAll('img')].map(el => ({ el, src: el.getAttribute('src') || '', alt: el.getAttribute('alt') || '', pending: el.dataset.pending, button: BUTTON_PIC.test((() => { try { return decodeURI(el.getAttribute('src') || ''); } catch { return ''; } })().split('/').pop()) }));
  return { d, surface, lang: d.lang, kind: KINDS[d.kind], kp: (d.keyphrase || '').trim(), blocks, text, words: wordCount(text), heads, links, imgs, url: null };
}
const others = c => site.items.filter(x => x.lang === c.lang && x.id !== c.d.origin?.id && x.url !== c.d.origin?.url);

export const CHECKS = [
  // ---- upper row: Google and the text
  { id: 'keyphrase', group: 'google', run: c => !c.kp ? P('none') : c.kp.split(/\s+/).length > 6 ? I('long') : G('ok', { kp: c.kp }) },
  { id: 'titleLength', group: 'google', run: c => { const t = c.d.metaTitle || c.d.title; if (!t.trim()) return P('none'); const w = px(t, TITLE_FONT); return w > TITLE_MAX ? P('long', { n: t.length }) : w < 180 ? I('short', { n: t.length }) : G('ok', { n: t.length }); } },
  { id: 'titlePhrase', group: 'google', run: c => { if (!c.kp) return null; const t = c.d.metaTitle || c.d.title; if (!has(t, c)) return P('none'); const m = phrasePattern(c.kp, c.lang).exec(t); return m && m.index > t.length / 2 ? I('late') : G('ok'); } },
  { id: 'descLength', group: 'google', run: c => { const n = c.d.desc.trim().length; return !n ? P('none') : n < DESC_MIN ? I('short', { n }) : n > DESC_MAX ? I('long', { n }) : G('ok', { n }); } },
  { id: 'descPhrase', group: 'google', run: c => !c.kp || !c.d.desc.trim() ? null : has(c.d.desc, c) ? G('ok') : I('none') },
  { id: 'slug', group: 'google', run: c => {
    const s = c.d.slug.trim(), o = c.d.origin; if (!s) return P('none', {}, { fix: () => c.set({ slug: makeSlug(c.kp || c.d.title, c.lang) }) });
    if (o && o.slug !== s) return P('changed', { old: o.slug }, { fix: () => c.set({ slug: o.slug }) });
    if (o) return G('kept');
    if (others(c).some(x => x.slug === s && x.kind === c.d.kind)) return P('taken');
    const good = makeSlug(s, c.lang); if (good !== s) return P('marks', {}, { fix: () => c.set({ slug: good }) });
    if (s.length > 75) return I('long'); if (c.kp && !squeeze(s).includes(squeeze(c.kp))) return I('phrase'); return G('ok');
  } },
  { id: 'unique', group: 'google', run: c => {
    const t = squeeze(c.d.title), same = t && others(c).find(x => x.sq === t); if (same) return P('title', { title: same.title }, { items: [same] });
    if (!c.kp) return null; const k = squeeze(c.kp), hit = k.length > 3 ? others(c).filter(x => x.sq.includes(k)) : [];
    return hit.length ? I('phrase', { n: hit.length }, { items: hit.slice(0, 6) }) : G('ok');
  } },
  { id: 'banner', group: 'google', run: c => c.d.pending?.banner ? I('upload') : c.d.banner ? G('ok') : c.d.origin ? null : P('none') },
  { id: 'length', group: 'text', run: c => c.words >= c.kind.words ? G('ok', { n: c.words }) : c.words >= c.kind.words * .55 ? I('short', { n: c.words, aim: c.kind.words }) : P('short', { n: c.words, aim: c.kind.words }) },
  { id: 'introText', group: 'text', run: c => { const n = c.d.intro.trim().length; return !n ? P('none') : n < 80 ? I('short') : n > 450 ? I('long') : G('ok'); } },
  { id: 'firstPara', group: 'text', run: c => { const p = c.blocks.find(b => b.tag === 'p' && wordCount(b.text) > 5); if (!c.kp || !p) return null; return has(p.text, c) ? G('ok') : I('none', {}, { find: [p.el] }); } },
  { id: 'density', group: 'text', run: c => {
    if (!c.kp || c.words < 80) return null; const re = phrasePattern(c.kp, c.lang), n = (c.text.match(re) || []).length, rate = n * wordCount(c.kp) / c.words * 100, aim = Math.max(2, Math.round(c.words / 300));
    const find = n ? c.surface.find(re, c.blocks) : undefined; return n === 0 ? P('none') : n < aim ? I('few', { n, aim }, { find }) : rate > 3.5 ? I('many', { n }, { find }) : G('ok', { n }, { find });
  } },
  { id: 'typing', group: 'text', run: c => {
    const find = []; for (const r of rulesFor(c.lang)) for (const b of c.blocks) for (const m of b.text.matchAll(r.re)) if (m[0].length) find.push(b.range(m.index, m.index + m[0].length));
    const F = ['title', 'intro', 'desc', 'metaTitle'], inFields = F.filter(f => fixText(c.d[f], c.lang) !== c.d[f]).length, n = find.length + inFields;
    return n ? (n > 5 ? P : I)('some', { n }, { find, fix: () => { c.surface.fixTyping(); c.set(Object.fromEntries(F.map(f => [f, fixText(c.d[f], c.lang)]))); } }) : c.words ? G('ok') : null;
  } },
  { id: 'readability', group: 'text', run: c => {
    const max = c.lang === 'en' ? 25 : 32, long = [], fat = []; let all = 0;
    for (const b of c.blocks) if (b.tag === 'p' || b.tag === 'li') { if (wordCount(b.text) > 130) fat.push(b.el); let at = 0; for (const s of sentences(b.text)) { const i = b.text.indexOf(s, at); at = i + s.length; all++; if (wordCount(s) > max && i >= 0) long.push(b.range(i, i + s.length)); } }
    if (all < 4) return null; if (long.length / all > .25) return I('sentences', { n: long.length }, { find: long }); return fat.length ? I('paragraphs', { n: fat.length }, { find: fat }) : G('ok', {}, { find: long });
  } },
  { id: 'fakeHeads', group: 'text', run: c => {
    const f = c.blocks.filter(b => b.tag === 'p' && !b.el.closest('.alert,.bg-light,td,th') && b.text.trim().length > 3 && b.text.trim().length < 90 && !/[.!،:]$/.test(b.text.trim()) && !b.el.querySelector('a') && [...b.el.childNodes].every(n => (n.nodeType === 3 && !n.data.trim()) || /^(STRONG|B|BR)$/.test(n.nodeName)));
    return f.length ? P('some', { n: f.length }, { find: f.map(b => b.el), fix: () => c.surface.do(() => { const lv = c.heads.some(x => x.tag === 'h2') ? 'h3' : 'h2'; for (const b of f) { const e = b.el.ownerDocument.createElement(lv); e.textContent = b.text.trim(); b.el.replaceWith(e); } }) }) : c.words ? G('ok') : null;
  } },
  { id: 'author', group: 'text', run: c => c.d.author.trim() ? G('ok') : I('none') },
  // ---- lower row: structure, links, pictures
  { id: 'headings', group: 'structure', run: c => { const n = c.heads.filter(x => x.tag === 'h2').length; if (!c.words) return null; return n >= 2 ? G('ok', { n }) : c.words > 300 ? P('few') : I('few'); } },
  { id: 'headPhrase', group: 'structure', run: c => { if (!c.kp || !c.heads.length) return null; const h = c.heads.filter(x => has(x.text, c)); return !h.length ? I('none') : h.length > 3 && h.length / c.heads.length > .7 ? I('many', { n: h.length }, { find: h.map(x => x.el) }) : G('ok', { n: h.length }, { find: h.map(x => x.el) }); } },
  { id: 'headOrder', group: 'structure', run: c => {
    if (!c.heads.length) return null; const bad = []; let last = 1; for (const x of c.heads) { const l = +x.tag[1]; if (l > last + 1) bad.push(x); else last = l; if (l <= last) last = l; }
    return bad.length ? P('skip', { n: bad.length }, { find: bad.map(x => x.el), fix: () => c.surface.do(() => { let prev = 1; for (const e of [...c.surface.root.querySelectorAll('h2,h3,h4')]) { if (e.closest('.article-toc')) continue; let l = +e.tagName[1]; if (l > prev + 1) { l = prev + 1; const n = e.ownerDocument.createElement('h' + l); n.append(...e.childNodes); e.replaceWith(n); } prev = l; } }) }) : G('ok');
  } },
  { id: 'sections', group: 'structure', run: c => { if (c.words < 350) return null; const bad = []; let n = 0, first = null; for (const b of c.blocks) { if (/^h/.test(b.tag)) { n = 0; first = null; continue; } n += wordCount(b.text); first ??= b; if (n > 350 && first) { bad.push(first.el); n = -1e9; } } return bad.length ? I('long', { n: bad.length }, { find: bad }) : G('ok'); } },
  { id: 'toc', group: 'structure', run: c => { const t = c.surface.root.querySelector('.article-toc'), n = c.heads.filter(x => x.tag === 'h2').length; if (t) return G('ok', {}, { find: [t] }); return c.words > 1000 && n >= 4 ? I('none', {}, { fix: () => c.surface.toc() }) : null; } },
  { id: 'faq', group: 'structure', run: c => { if (c.words < 250) return null; const f = c.heads.find(x => FAQ.test(x.text)); return f ? G('ok', {}, { find: [f.el] }) : I('none'); } },
  { id: 'internal', group: 'links', run: c => { const l = c.links.filter(x => x.item && x.item.kind !== 'page' && x.item.url !== c.d.origin?.url), n = new Set(l.map(x => x.on)).size, aim = c.words > 1500 ? 4 : c.words > 500 ? 3 : 2; return n >= aim ? G('ok', { n }, { find: l.map(x => x.el) }) : (n ? I : P)('few', { n, aim }, { find: l.map(x => x.el), go: 'refs' }); } },
  { id: 'cta', group: 'links', run: c => { const l = c.links.filter(x => /^tel:/.test(x.href) || /\/consulting\/?/.test(x.abs) || APP.test(x.abs)); return l.length ? G('ok', {}, { find: l.map(x => x.el) }) : I('none', {}, { fix: () => { const k = c.surface; k.object = null; k.caretIn(k.root.lastElementChild); k.cta('ask'); } }); } },
  { id: 'address', group: 'links', run: c => {
    if (!c.links.length) return null; const crm = c.links.filter(x => /toluesoft\.com|\.aspx/i.test(x.abs)), bad = c.links.filter(x => !crm.includes(x) && betterAddress(x.href, c.lang));
    if (crm.length) return P('panel', { n: crm.length }, { find: crm.map(x => x.el) });
    return bad.length ? P('old', { n: bad.length }, { find: bad.map(x => x.el), fix: () => c.surface.do(() => bad.forEach(x => x.el.setAttribute('href', betterAddress(x.href, c.lang)))) }) : G('ok');
  } },
  { id: 'missing', group: 'links', run: c => { if (!site.items.length || !c.links.length) return null; const secs = new Set(Object.values(KINDS).flatMap(k => Object.values(k.path))); const bad = c.links.filter(x => { if (!x.on || x.item) return false; const p = new URL(x.on).pathname; let s; try { s = decodeURI(p).split('/').filter(Boolean); } catch { return false; } return s.length === 2 && secs.has(s[0]); }); return bad.length ? P('some', { n: bad.length }, { find: bad.map(x => x.el) }) : G('ok'); } },
  { id: 'anchors', group: 'links', run: c => { if (!c.links.length) return null; const self = c.links.filter(x => x.on && x.on === c.d.origin?.url), vague = c.links.filter(x => VAGUE.test(x.text) || (!x.text && !x.pic)); return self.length ? I('self', { n: self.length }, { find: self.map(x => x.el) }) : vague.length ? I('vague', { n: vague.length }, { find: vague.map(x => x.el) }) : G('ok'); } },
  { id: 'sources', group: 'links', run: c => { if (c.words < 250) return null; const l = c.links.filter(x => /^https?:/.test(x.abs) && !x.on && !APP.test(x.abs) && !/(wa\.me|whatsapp|t\.me|instagram|nshn|neshan|maps|toluesoft)/.test(x.abs)); return l.length ? G('ok', { n: l.length }, { find: l.map(x => x.el) }) : I('none'); } },
  { id: 'related', group: 'links', run: c => { const n = c.d.related.length; return n >= 2 ? G('ok', { n }) : I('few', { n }, { go: 'refs' }); } },
  { id: 'alt', group: 'pictures', run: c => {
    const im = c.imgs.filter(x => !x.button); if (!im.length) return c.words > 300 ? I('noPictures') : null;
    const none = im.filter(x => !x.alt.trim()), file = im.filter(x => /\.(jpe?g|png|webp|gif)$/i.test(x.alt.trim()) || /^(img|image|photo|dsc)?[\s_-]*\d+$/i.test(x.alt.trim()));
    return none.length ? P('none', { n: none.length }, { find: none.map(x => x.el) }) : file.length ? I('file', { n: file.length }, { find: file.map(x => x.el) }) : G('ok', { n: im.length });
  } },
  { id: 'upload', group: 'pictures', run: c => { const p = c.imgs.filter(x => x.pending), w = c.imgs.filter(x => !x.pending && (/^http:/.test(x.src) || /toluesoft\.com/.test(x.src))); return p.length ? P('waiting', { n: p.length }, { find: p.map(x => x.el), go: 'send' }) : w.length ? P('panel', { n: w.length }, { find: w.map(x => x.el) }) : c.imgs.length ? G('ok') : null; } },
  { id: 'buttonPics', group: 'pictures', run: c => {
    const b = c.imgs.filter(x => x.button); if (!b.length) return c.words ? G('ok') : null;
    return I('some', { n: b.length }, { find: b.map(x => x.el), fix: () => c.surface.do(() => {
      for (const { el, src } of b) {
        let name = ''; try { name = decodeURI(src).split('/').pop().replace(/\.\w+$/, '').trim(); } catch { /* unknown */ }
        const a = el.closest('a'), call = /تماس/.test(name), dep = /دپارتمان/.test(name), k = call ? CTA.call : CTA.consult, old = a?.getAttribute('href') || '', href = betterAddress(old, c.lang) || old, top = c.surface.top(el);
        if (dep && !a) continue; const alone = top && !top.textContent.trim() && top.querySelectorAll('img').length === 1;
        // a picture on its own line becomes one of the designed cards, pictures in a row become buttons
        if (alone && dep) { top.replaceWith(c.surface.block('dept', { title: (DEPARTMENTS.find(x => x.href === siteUrl(href))?.name || name.replace(/^.*?دپارتمان(\s+تخصصی)?/, '').trim()) || name, goHref: href })); continue; }
        if (alone && /مشاوره رایگان/.test(name)) { top.replaceWith(c.surface.block('ask', href ? { goHref: href } : {})); continue; }
        const n = el.ownerDocument.createElement('a'); n.setAttribute('href', href || k.href[c.lang]); n.className = call || dep ? BTN.outline : BTN.primary; n.textContent = dep ? name : /دریافت وقت/.test(name) && c.lang === 'fa' ? 'دریافت وقت ویزیت' : k.text[c.lang]; (a || el).replaceWith(n);
      }
    }) });
  } },
];
/** Runs every check; a check that fails to run is skipped, never shown as passed. */
export function runChecks(d, surface, set) {
  const c = context(d, surface); c.set = set;
  return { words: c.words, results: CHECKS.map(k => { let r = null; try { r = k.run(c); } catch (e) { console.error('check', k.id, e); r = { level: 'error', msg: 'error' }; } return { id: k.id, group: k.group, ...(r || { level: 'off' }) }; }) };
}

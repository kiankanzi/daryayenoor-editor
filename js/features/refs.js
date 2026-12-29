// References: search the site's articles, link to them, add "read also", choose related articles, and find places to link from.
import { h, icon, debounce } from '../core/dom.js';
import { app, btn, iconBtn } from '../core/app.js';
import { t, num, when } from '../core/i18n.js';
import { site, search, related, lookup, siteUrl, articleUrl } from '../core/site.js';
import { norm, squeeze, phrasePattern, wordCount } from '../core/text.js';
import { plain } from '../core/html.js';

let box, el = {}, kind = '';
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const here = () => app.draft.origin?.url || siteUrl(articleUrl(app.draft));
const linked = () => new Set([...app.surface.root.querySelectorAll('a[href]')].map(a => siteUrl(a.getAttribute('href'))).filter(Boolean));

/** Words in the text that match another article's title and have no link yet: [{ item, range, text }]. */
export function spots(limit = 8) {
  const d = app.draft, s = app.surface, done = linked(), pool = site.items.filter(x => x.lang === d.lang && x.url !== here() && !done.has(x.url)); if (!pool.length) return [];
  const blocks = s.blocks().filter(b => /^(p|li|td)$/.test(b.tag)), all = squeeze(blocks.map(b => b.text).join(' ')), freq = new Map(), cand = new Map();
  for (const x of site.items) if (x.lang === d.lang) { const g = new Set(), parts = x.title.split(/[|:؟?!،,()–—]| - /).map(norm).filter(Boolean); for (const p of parts) { const w = p.split(' '); for (let n = 2; n <= 4; n++) for (let i = 0; i + n <= w.length; i++) g.add(w.slice(i, i + n).join(' ')); if (w.length <= 5 && w.length > 1) g.add(p); } cand.set(x, g); for (const p of g) freq.set(squeeze(p), (freq.get(squeeze(p)) || 0) + 1); }
  const STOP = /^(از|به|در|که|و|یا|با|را|این|ان|لی|پس|بعد|قبل|برای|چه|چیست|است|تا|بر|هر|the|a|of|in|for|and|to|من|في|على|ما|هو)$/, found = [], used = [];
  // words that say nothing about a subject on their own; a phrase needs at least one other word
  const VAGUE = new Set('کلینیک دریای نور clinic daryaye noor بهترین روش روشهای راه راهنمای جامع کامل انواع مراحل علت علائم دلایل عوامل نحوه هزینه قیمت مزایا معایب اسیب دیده دندان دندانها دندانهای دهان پزشکی دندانپزشکی درمان درمانهای مراقبت مراقبتهای سلامت ها های و در از به چیست چگونه ایا است شده می شود the best how what why of and to a in for dental tooth teeth treatment care guide'.split(' '));
  for (const item of pool) {
    const ps = [...cand.get(item)].filter(p => { const w = p.split(' '), k = squeeze(p); return k.length > 6 && w.some(x => !VAGUE.has(x)) && !STOP.test(w[0]) && !STOP.test(w.at(-1)) && freq.get(k) <= 2 && all.includes(k); }).sort((a, b) => b.length - a.length);
    next: for (const p of ps) { const re = phrasePattern(p, d.lang); for (const b of blocks) for (const m of b.text.matchAll(re)) { const r = b.range(m.index, m.index + m[0].length), e = r.commonAncestorContainer; if ((e.nodeType === 1 ? e : e.parentElement).closest('a') || r.cloneContents().querySelector('a')) continue; if (used.some(u => u.b === b && m.index < u.z && m.index + m[0].length > u.a)) continue; used.push({ b, a: m.index, z: m.index + m[0].length }); found.push({ item, range: r, text: m[0], w: p.length }); break next; } }
  }
  // the same words fit two articles: offer the one whose title they cover best
  const best = new Map(), fit = f => squeeze(f.text).length / squeeze(f.item.title).length; for (const f of found) { const k = squeeze(f.text), o = best.get(k); if (!o || fit(f) > fit(o)) best.set(k, f); }
  return [...best.values()].sort((a, b) => b.w - a.w).slice(0, limit);
}
function card(x, inText) {
  const rel = app.draft.related.includes(x.url), own = x.url === here(), sel = app.surface.text();
  const facts = [t('kind.' + x.kind), x.words && t('refs.words', { n: x.words }), x.inbound !== undefined && (x.inbound ? t('refs.inbound', { n: x.inbound }) : t('refs.orphan'))].filter(Boolean).join('، ');
  return h('article', { class: 'ref' }, h('div', { class: 'split' }, h('b', { dir: 'auto' }, x.title), h('a', { class: 'ib tiny', href: x.url, target: '_blank', rel: 'noopener', title: t('refs.open'), 'aria-label': t('refs.open') }, icon('search', 14))), h('p', { class: 'muted' }, app.draft && document.documentElement.lang === 'en' ? facts.replaceAll('،', ',') : facts), inText.has(x.url) && h('p', { class: 'mark' }, icon('check', 14), t('refs.inText')),
    !own && h('div', { class: 'acts' }, btn(sel ? t('refs.linkSel') : t('refs.linkHere'), () => { app.surface.link({ href: x.url, title: sel && norm(sel) !== norm(x.title) ? x.title : '', text: sel ? '' : x.title }); app.emit('page'); }, { cls: 'small' }), btn(t('refs.readAlso'), () => { const s = app.surface; if (!s.range()) s.caretIn(s.root.lastElementChild); s.insertBlocks(`<p><strong>${t('refs.readAlsoText.' + app.draft.lang)}</strong> <a href="${esc(x.url)}">${esc(x.title)}</a></p>`); app.emit('page'); }, { cls: 'small' }), x.kind !== 'page' && h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(rel), onclick: () => app.set({ related: rel ? app.draft.related.filter(u => u !== x.url) : [...app.draft.related, x.url] }) }, t('refs.relate'))));
}
function results() {
  if (!box?.isConnected) return; const q = el.q.value.trim(), d = app.draft, inText = linked(); for (const b of el.kinds.children) b.setAttribute('aria-pressed', String(b.dataset.k === kind));
  if (!q && !kind) {
    const s = related({ title: `${d.keyphrase} ${d.title}`, text: plain(d.body), lang: d.lang, not: [here()] });
    el.out.replaceChildren(...(s.length ? [h('h3', {}, t('refs.suggested')), ...s.map(x => card(x, inText))] : [])); return;
  }
  const r = search(q, { lang: d.lang, kind: kind || undefined, limit: 40 }).filter(x => x.url !== here());
  el.out.replaceChildren(h('p', { class: 'muted' }, r.length ? t('refs.count', { n: r.length }) : t('refs.none')), ...r.map(x => card(x, inText)));
}
function chosen() {
  const l = app.draft.related.map(u => [u, lookup(u)]), mv = (i, k) => { const a = [...app.draft.related]; [a[i], a[i + k]] = [a[i + k], a[i]]; app.set({ related: a }); };
  el.rel.replaceChildren(h('h3', {}, t('refs.related')), h('p', { class: 'help' }, t('refs.relatedHelp')), l.length ? h('ol', { class: 'chosen-list' }, l.map(([u, x], i) => h('li', {}, h('span', { class: 'grow', dir: 'auto' }, x?.title || u), i > 0 && iconBtn('up', t('ctx.up'), () => mv(i, -1), { class: 'ib tiny' }), iconBtn('close', t('app.delete'), () => app.set({ related: app.draft.related.filter(y => y !== u) }), { class: 'ib tiny' })))) : h('p', { class: 'muted' }, t('refs.relatedNone')));
}
function places() {
  if (!box?.isConnected) return; const l = wordCount(app.surface.root.textContent) > 30 ? spots() : [];
  el.spots.replaceChildren(...(l.length ? [h('h3', {}, t('refs.spots')), ...l.map(s => h('div', { class: 'spot' }, h('button', { type: 'button', class: 'words', dir: 'auto', onclick: () => { app.surface.reveal(s.range); app.emit('page'); } }, s.text), h('span', { class: 'grow cut', dir: 'auto', title: s.item.title }, s.item.title), btn(t('refs.spotLink'), () => { app.surface.linkRange(s.range, { url: s.item.url, title: norm(s.text) === norm(s.item.title) ? '' : s.item.title }); app.surface.highlight('focus'); app.body.now(); places(); results(); }, { cls: 'small' })))] : []));
}
const later = debounce(() => { places(); results(); }, 700);
let hadSel = false;
export default a => {
  a.panel({ id: 'refs', icon: 'ref', render(b) {
    box = b; el = { q: h('input', { type: 'search', placeholder: t('refs.find'), 'aria-label': t('refs.find'), oninput: debounce(results, 120) }), kinds: h('div', { class: 'seg wrap', role: 'group' }, ['', 'article', 'treatment', 'care', 'page'].map(k => h('button', { type: 'button', 'data-k': k, 'aria-pressed': 'false', onclick: () => { kind = k; results(); } }, k ? t('kind.' + k) : t('refs.all')))), out: h('section', {}), rel: h('section', {}), spots: h('section', {}) };
    b.replaceChildren(site.error ? h('p', { class: 'note bad' }, t('app.dataError')) : '', h('section', { class: 'stick' }, el.q, el.kinds), el.spots, el.out, el.rel, site.built ? h('p', { class: 'muted foot' }, t('refs.updated', { when: when(site.built) })) : ''); chosen(); places(); results();
  }, update(why) { if (why === 'body') later(); else if (why === 'fields') { chosen(); results(); } }, focus: () => el.q?.focus() });
  a.on('ready', () => a.surface.addEventListener('select', debounce(() => { const x = !!a.surface.text(); if (x !== hadSel) { hadSel = x; results(); } }, 200)));
};

// SEO panel: the check-up chart, the current finding, how the page looks in Google, and every check in a list.
import { h, icon } from '../core/dom.js';
import { app, field, btn, contentDir } from '../core/app.js';
import { t, num } from '../core/i18n.js';
import { articleUrl, HOSTS, KINDS } from '../core/site.js';
import { makeSlug } from '../core/text.js';
import { SUFFIX, px, TITLE_FONT, TITLE_MAX, DESC_MIN, DESC_MAX } from './checks.js';

const ORDER = ['problem', 'improve', 'good', 'off'], NS = 'http://www.w3.org/2000/svg';
let cur = null, at = {}, device = 'mobile', box, el = {};

/** One tooth of the chart: five surfaces, as in a dental record. The drawing differs per state, not only the colour. */
function tooth(level) {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 22 22'); s.setAttribute('aria-hidden', 'true');
  const p = (d, c) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); e.setAttribute('class', c); s.append(e); };
  if (level === 'problem') p('M1 1h20v20H1z', 'fill'); if (level === 'improve') p('M1 1h20l-6 6H7z M7 7h8v8H7z', 'fill'); if (level === 'good') p('M7 7h8v8H7z', 'fill');
  p('M1 1h20v20H1z M7 7h8v8H7z M1 1l6 6 M21 1l-6 6 M1 21l6-6 M21 21l-6-6', 'line'); return s;
}
const title = r => (r.level === 'error' ? t('check.error') : r.level === 'off' ? t('seo.off') : t(`check.${r.id}.${r.msg}`, r.vars));
const name = r => t(`check.${r.id}.name`);
export const findings = () => app.results.filter(r => r.level === 'problem' || r.level === 'improve' || r.level === 'error');

function actions(r, small) {
  const c = small ? 'small' : '', n = r.find?.length || 0, i = at[r.id] ?? -1;
  return h('div', { class: 'acts' },
    r.fix && r.level !== 'good' && btn(t('seo.fix'), () => { r.fix(); app.body.now(); app.check.now(); }, { cls: 'main ' + c }),
    n > 0 && btn(n > 1 && i >= 0 ? t('seo.next', { i: (i + 1) % n + 1, n }) : t('seo.show'), () => { const k = at[r.id] = ((at[r.id] ?? -1) + 1) % n; app.surface.highlight('issue', r.find.filter(x => !x.nodeType)); app.surface.reveal(r.find[k]); app.emit('page'); draw(); }, { cls: c }),
    r.go && btn(t(r.go === 'send' ? 'tab.send' : 'seo.go'), () => app.emit('tab', r.go), { cls: c }),
    r.items?.map(x => h('a', { class: 'btn ' + c, href: x.url, target: '_blank', rel: 'noopener' }, x.title)));
}
function chart() {
  const row = l => h('div', { class: 'jaw' }, l.map(r => h('button', { type: 'button', class: 'tooth ' + r.level, 'aria-label': `${name(r)}: ${title(r)}`, title: name(r), 'aria-pressed': String(cur === r.id), onclick: () => { cur = r.id; draw(); } }, tooth(r.level))));
  const all = app.results.filter(r => r.level !== 'off'), good = all.filter(r => r.level === 'good').length;
  el.chart.replaceChildren(h('div', { class: 'split' }, h('h3', {}, t('seo.chart')), h('span', { class: 'muted' }, t('seo.count', { good, all: all.length }))), h('div', { class: 'mouth', role: 'group', 'aria-label': t('seo.chart') }, row(app.results.slice(0, 16)), row(app.results.slice(16))), current());
}
function current() {
  const f = findings(); let r = app.results.find(x => x.id === cur); if (!r) { r = f.find(x => x.level === 'problem') || f[0]; cur = r?.id ?? null; } if (!r) return null;
  const i = f.indexOf(r), go = d => { cur = f[(i + d + f.length) % f.length].id; draw(); };
  return h('div', { class: 'finding ' + r.level }, h('div', { class: 'split' }, h('b', {}, name(r)), f.length > 1 && h('span', { class: 'step' }, h('button', { type: 'button', class: 'ib tiny flip', 'aria-label': t('ctx.up'), onclick: () => go(i < 0 ? 0 : -1) }, icon('up', 14)), i >= 0 && `${num(i + 1)}/${num(f.length)}`, h('button', { type: 'button', class: 'ib tiny flip', 'aria-label': t('ctx.down'), onclick: () => go(i < 0 ? 0 : 1) }, icon('down', 14)))), h('p', {}, title(r)), actions(r));
}
function google() {
  const d = app.draft, T = (d.metaTitle || d.title || '…') + (d.metaTitle ? '' : SUFFIX), host = HOSTS[d.lang].replace('https://', ''), crumb = [host, KINDS[d.kind].path[d.lang], d.slug].filter(Boolean).join(' › ');
  el.google.replaceChildren(h('div', { class: 'g ' + device, dir: contentDir(), lang: d.lang }, h('div', { class: 'g-site' }, h('span', { class: 'g-ico' }), h('div', {}, h('div', {}, d.lang === 'en' ? 'Daryaye Noor Dental Clinic' : 'کلینیک دندانپزشکی دریای نور'), h('div', { class: 'g-url', dir: 'ltr' }, crumb))), h('div', { class: 'g-t' }, T), h('div', { class: 'g-d' + (d.desc ? '' : ' none') }, d.desc || t('seo.noDesc'))));
  const w = px(d.metaTitle || d.title, TITLE_FONT), n = d.desc.trim().length;
  meter(el.mTitle, w / TITLE_MAX, w <= TITLE_MAX, `${t('seo.chars', { n: (d.metaTitle || d.title).length })}, ${t(w <= TITLE_MAX ? 'seo.fits' : 'seo.cut')}`);
  meter(el.mDesc, n / DESC_MAX, n >= DESC_MIN && n <= DESC_MAX, t('seo.chars', { n }) + (n > DESC_MAX ? ', ' + t('seo.cut') : ''));
  for (const b of el.dev.children) b.setAttribute('aria-pressed', String(b.dataset.k === device));
}
function meter(e, part, ok, text) { e.replaceChildren(h('span', { class: 'bar' + (ok ? ' ok' : part > 1 ? ' over' : ''), style: `--w:${Math.round(Math.min(1, part) * 100)}%` }), h('span', {}, text)); }
function list() {
  const was = new Map([...el.list.querySelectorAll('details')].map(d => [d.dataset.k, d.open]));
  el.list.replaceChildren(...ORDER.map(k => { const l = app.results.filter(r => (r.level === 'error' ? 'improve' : r.level) === k); return l.length ? h('details', { class: 'group ' + k, 'data-k': k, open: was.has(k) ? was.get(k) : k === 'problem' }, h('summary', {}, tooth(k), h('span', {}, t('seo.' + k)), h('span', { class: 'muted' }, num(l.length))), l.map(r => h('div', { class: 'chk' }, h('b', {}, name(r)), k !== 'off' && h('p', {}, title(r)), k !== 'off' && actions(r, true)))) : null; }).filter(Boolean));
}
function draw() { if (!box?.isConnected) return; const f = document.activeElement?.closest?.('.tooth'), n = f && [...box.querySelectorAll('.tooth')].indexOf(f); chart(); list(); if (f) box.querySelectorAll('.tooth')[n]?.focus(); }
function values() { const d = app.draft; for (const [k, i] of Object.entries(el.in)) { if (document.activeElement !== i) i.value = d[k]; i.dir = k === 'slug' ? 'auto' : contentDir(); } el.pre.textContent = articleUrl({ ...d, slug: '' }); google(); }

export default a => {
  a.panel({ id: 'seo', icon: 'google', render(b) {
    box = b; const text = (k, tag = 'input', x = {}) => h(tag, { ...(tag === 'input' ? { type: 'text' } : {}), ...x, oninput: e => { app.set({ [k]: e.target.value.replace(/\n/g, ' ') }, 'seo'); google(); } });
    el = { chart: h('section', {}), google: h('div', {}), list: h('section', { class: 'groups' }), mTitle: h('div', { class: 'meter' }), mDesc: h('div', { class: 'meter' }), pre: h('span', { class: 'pre', dir: 'ltr' }), in: { keyphrase: text('keyphrase'), metaTitle: text('metaTitle'), desc: text('desc', 'textarea', { rows: 4 }), slug: text('slug', 'input', { spellcheck: 'false' }) } };
    el.dev = h('div', { class: 'seg', role: 'group' }, ['mobile', 'desktop'].map(k => h('button', { type: 'button', 'data-k': k, 'aria-pressed': 'false', onclick: () => { device = k; google(); } }, t('seo.' + k))));
    b.replaceChildren(h('section', {}, field(t('seo.keyphrase'), el.in.keyphrase, t('seo.keyphraseHelp'))), el.chart,
      h('section', {}, h('div', { class: 'split' }, h('h3', {}, t('seo.preview')), el.dev), el.google, el.mTitle, field(t('seo.desc'), el.in.desc), el.mDesc,
        h('div', { class: 'field' }, h('span', { class: 'split' }, h('span', { class: 'lab' }, t('seo.slug')), !app.draft.origin && btn(t('seo.slugMake'), () => app.set({ slug: makeSlug(app.draft.keyphrase || app.draft.title, app.draft.lang) }), { cls: 'small' })), el.pre, el.in.slug),
        field(t('seo.metaTitle'), el.in.metaTitle, t('seo.metaTitleHelp'))), el.list);
    el.in.slug.setAttribute('aria-label', t('seo.slug')); values(); draw();
  }, update(why) { if (why === 'checked') draw(); else values(); } });
  a.on('open', () => { cur = null; at = {}; });
  a.on('body', () => { at = {}; a.surface.highlight('issue'); a.surface.highlight('focus'); });
};

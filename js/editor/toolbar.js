// The formatting bar, and the small bar that appears for the selected link, picture, table, button or box.
import { $, h, icon } from '../core/dom.js';
import { app, iconBtn, btn } from '../core/app.js';
import { t } from '../core/i18n.js';
import { BTN, BOXES } from '../core/html.js';
import { HOSTS, lookup } from '../core/site.js';
import { ZW } from '../core/text.js';
import { linkDialog, imageDialog, buttonDialog, videoDialog, tableDialog } from './dialogs.js';
import { blockId } from '../core/blocks.js';
import { ctaGallery, ctaForm } from '../features/cta.js';

/** Extra buttons from features: { icon, label, run }. */
export const extraTools = [];
let refs = {}, ctxKey = '';
const keepFocus = e => { if (e.target.closest('button')) e.preventDefault(); }; // the caret stays in the text

function menu(ic, label, items) {
  const list = h('div', { class: 'menu', role: 'menu', hidden: true }, items.map(([l, run]) => h('button', { type: 'button', role: 'menuitem', onclick: () => { list.hidden = true; run(); } }, l)));
  const b = iconBtn(ic, label, () => { list.hidden = !list.hidden; if (!list.hidden) { const r = b.getBoundingClientRect(); list.style.top = r.bottom + 4 + 'px'; list.style.left = Math.min(r.left, innerWidth - list.offsetWidth - 8) + 'px'; } }, { 'aria-haspopup': 'menu' });
  const close = e => { if (!e.target.closest || !(b.contains(e.target) || list.contains(e.target))) list.hidden = true; };
  document.addEventListener('mousedown', close); app.surface.doc.addEventListener('mousedown', close); document.addEventListener('keydown', e => { if (e.key === 'Escape') list.hidden = true; });
  return h('span', { class: 'menu-wrap' }, b, list);
}
export function drawToolbar(bar) {
  const s = app.surface, T = k => t('tool.' + k), b = (ic, run, name = ic) => (refs[name] = iconBtn(ic, T(name), run));
  const type = refs.type = h('select', { 'aria-label': T('block'), title: T('block'), onchange: () => { s.format(type.value); s.root.focus(); } }, ['p', 'h2', 'h3', 'h4'].map(k => h('option', { value: k }, T(k))));
  const g = (...k) => h('div', { class: 'grp' }, k);
  bar.replaceChildren(
    g(b('undo', () => s.step(-1)), b('redo', () => s.step(1))),
    g(type), g(b('bold', () => s.mark('bold')), b('italic', () => s.mark('italic'))),
    g(b('ul', () => s.list('ul')), b('ol', () => s.list('ol')), b('quote', () => s.quote())),
    g(b('link', linkDialog), refs.ref = h('button', { type: 'button', class: 'ib text', onclick: () => app.emit('refer') }, icon('ref'), T('ref')), h('button', { type: 'button', class: 'ib text', onclick: ctaGallery }, icon('cta'), T('cta'))),
    g(b('image', imageDialog), b('video', videoDialog), b('table', tableDialog), b('button', buttonDialog), menu('box', T('box'), ['tip', 'warn', 'summary'].map(k => [t('box.' + k), () => s.box(k)])), b('toc', () => s.toc()), b('hr', () => s.hr())),
    g(app.draft?.lang !== 'en' && b('zwnj', () => s.insertText(ZW)), b('clear', () => s.clearFormat()), b('tidy', () => { const n = Object.values(s.fixTyping()).reduce((a, x) => a + x, 0); app.toast(n ? t('tool.tidied', { n }) : T('tidiedNone')); })),
    extraTools.length ? g(extraTools.map(x => iconBtn(x.icon, typeof x.label === 'function' ? x.label() : x.label, () => x.run(app)))) : '',
    h('span', { class: 'spring' }),
    h('div', { class: 'grp views', role: 'group' }, ['fit', 'desktop', 'phone'].map(v => refs['v_' + v] = h('button', { type: 'button', class: 'ib text', 'aria-pressed': 'false', onclick: () => setView(v) }, T(v)))));
  if (!bar.dataset.wired) { bar.dataset.wired = '1'; bar.addEventListener('mousedown', keepFocus); $('#ctx').addEventListener('mousedown', keepFocus); s.addEventListener('select', () => requestAnimationFrame(refresh)); addEventListener('resize', () => setView(view)); }
  ctxKey = ''; setView(view); refresh();
}
let view = 'fit';
/** Shows the page at the width of the window, a desktop screen or a phone. */
export function setView(v) {
  view = v; const f = $('#page'), box = $('#canvas'), W = box.clientWidth, H = box.clientHeight, w = v === 'phone' ? 390 : v === 'desktop' ? 1280 : W, k = Math.min(1, W / w);
  f.style.cssText = `width:${w}px;height:${H / k}px;transform:scale(${k});`; box.dataset.view = v; for (const x of ['fit', 'desktop', 'phone']) refs['v_' + x]?.setAttribute('aria-pressed', String(x === v));
}
function refresh() {
  if (!app.draft) return; const s = app.surface, st = s.state(), on = (k, v) => refs[k]?.setAttribute('aria-pressed', String(!!v));
  on('bold', st.bold); on('italic', st.italic); on('ul', st.list === 'UL'); on('ol', st.list === 'OL'); on('quote', st.quote); on('link', st.link);
  refs.undo.disabled = !st.canUndo && !(s.stack[s.at]?.html !== s.root.innerHTML.replace(/ data-sel(="")?/g, '')); refs.redo.disabled = !st.canRedo; refs.type.value = /^h[234]$/.test(st.block) ? st.block : 'p'; refs.type.disabled = !!st.object;
  context(st);
}
function context(st) {
  const s = app.surface, c = $('#ctx'), o = st.object, X = k => t('ctx.' + k); let parts = null, on = null;
  const move = [iconBtn('up', X('up'), () => s.move(-1)), iconBtn('down', X('down'), () => s.move(1))], del = l => iconBtn('trash', l || t('app.delete'), () => s.remove());
  if (o?.tagName === 'IMG') {
    on = o; const alt = h('input', { type: 'text', value: o.alt, class: 'grow', dir: s.lang === 'en' ? 'ltr' : 'rtl', placeholder: X('alt'), 'aria-label': X('alt'), onchange: () => { if (o.isConnected) s.do(() => { o.alt = alt.value.trim(); }); }, onkeydown: e => { if (e.key === 'Enter') alt.blur(); } });
    parts = [h('b', {}, X('image')), alt, btn(X('edit'), imageDialog, { cls: 'small' }), iconBtn('link', t('tool.link'), linkDialog), ...move, del()];
  } else if (o?.classList.contains('ratio')) { on = o; parts = [h('b', {}, X('video')), h('span', { class: 'grow' }), ...move, del()]; }
  else if (o?.classList.contains('article-toc')) { on = o; parts = [h('span', { class: 'grow' }, X('toc')), ...move, del()]; }
  else if (blockId(o)) { on = o; parts = [h('b', {}, X('cta')), h('span', { class: 'grow cut' }, t('cta.name.' + blockId(o))), btn(X('ctaEdit'), () => ctaForm(o), { cls: 'small' }), ...move, del()]; }
  else if (o?.tagName === 'HR') { on = o; parts = [h('b', {}, X('hr')), h('span', { class: 'grow' }), ...move, del()]; }
  else if (st.button) { on = st.button; const look = k => h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(on.className === BTN[k]), onclick: () => { s.do(() => { st.button.className = BTN[k]; }); ctxKey = ''; refresh(); } }, X(k === 'primary' ? 'solid' : 'outline')); parts = [h('b', {}, X('button')), h('span', { class: 'grow cut' }, st.button.textContent), look('primary'), look('outline'), btn(X('edit'), buttonDialog, { cls: 'small' })]; }
  else if (st.link) {
    on = st.link; const href = st.link.getAttribute('href'), it = lookup(href); let full = href; try { full = new URL(href, HOSTS[s.lang]).href; } catch { /* as typed */ }
    parts = [h('b', {}, X('link')), h('span', { class: 'grow cut', dir: it ? 'auto' : 'ltr', title: href }, it ? it.title : href), btn(X('edit'), linkDialog, { cls: 'small' }), /^https?:/.test(full) && h('a', { class: 'btn small', href: full, target: '_blank', rel: 'noopener' }, X('open')), btn(X('unlink'), () => s.unlink(), { cls: 'small' })];
  } else if (st.table) { on = st.table; parts = [h('b', {}, X('table')), ...[['row+', 'rowAdd'], ['col+', 'colAdd'], ['row-', 'rowDel'], ['col-', 'colDel'], ['head', 'head'], ['del', 'tableDel']].map(([op, k]) => btn(X(k), () => s.cells(op), { cls: 'small' })), ...move]; }
  else if (st.box) { on = st.box; parts = [h('b', {}, t('tool.box')), ...Object.keys(BOXES).map(k => h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(st.boxType === k), onclick: () => { s.box(k); ctxKey = ''; refresh(); } }, t('box.' + k))), btn(t('box.none'), () => s.box(null), { cls: 'small' }), ...move]; }
  if (!parts) { c.hidden = true; ctxKey = ''; return; }
  const key = on.outerHTML.length + '|' + (on.getAttribute('href') || '') + '|' + on.className + '|' + s.blocksId(on); if (key === ctxKey && !c.hidden) return;
  if (c.contains(document.activeElement) && ctxKey.endsWith('|' + s.blocksId(on))) return; ctxKey = key; c.replaceChildren(...parts.filter(Boolean)); c.hidden = false;
}

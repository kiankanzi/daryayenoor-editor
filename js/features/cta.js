// Calls to action: a gallery of the ready-made designs, and a form for the texts and links of one of them.
// The designs themselves are in js/core/blocks.js.
import { h, icon, debounce } from '../core/dom.js';
import { app, btn, field, contentDir } from '../core/app.js';
import { t, uiLang } from '../core/i18n.js';
import { BLOCKS, GROUPS, DEPARTMENTS, blockId, defaults, textSlots, draw, read } from '../core/blocks.js';
import { addressField, cleanAddress, bad } from '../editor/dialogs.js';

/** The site's own page in a frame, scaled to fit, so that designs look exactly as they will on the site. */
function stage(fill, { width = 960, fit } = {}) {
  const f = h('iframe', { title: t('cta.preview'), src: 'site/page.html' }), box = h('div', { class: 'stage' + (fit ? ' fit' : '') }, f); let root;
  const size = () => { const w = box.clientWidth < 520 ? 420 : width, k = Math.min(1, box.clientWidth / w); f.style.width = w + 'px'; // small screens show the phone layout
     f.style.transform = `scale(${k})`; if (fit && root) { const n = Math.min(Math.ceil(root.getBoundingClientRect().height) * k, innerHeight * .42); f.style.height = n / k + 'px'; box.style.height = n + 'px'; } else f.style.height = box.clientHeight / k + 'px'; };
  f.addEventListener('load', () => {
    const d = f.contentDocument, l = app.draft.lang; d.documentElement.lang = l; d.documentElement.dir = l === 'en' ? 'ltr' : 'rtl'; d.body.className = 'cta-stage'; d.body.style.direction = d.documentElement.dir;
    root = d.createElement('div'); root.className = 'cta-list'; d.body.replaceChildren(root); fill(root); size(); d.fonts.ready.then(size);
    d.addEventListener('click', e => { if (e.target.closest('a')) e.preventDefault(); }, true); d.addEventListener('keydown', e => { if (e.key === 'Escape') box.closest('dialog')?.close(); });
  });
  const o = new ResizeObserver(() => requestAnimationFrame(size)); o.observe(box); return { box, redraw: () => { if (root) { fill(root); size(); } } };
}
const place = (el, html) => { const x = el.ownerDocument.createElement('template'); x.innerHTML = html; el.replaceChildren(x.content); };

export function ctaGallery() {
  const l = app.draft.lang, use = id => { dlg.close(); if (BLOCKS[id].ask) ctaForm(null, id); else { app.surface.cta(id); app.emit('page'); } };
  const s = stage(root => {
    const mine = { dir: uiLang() === 'en' ? 'ltr' : 'rtl', lang: uiLang() };
    root.replaceChildren(...GROUPS.flatMap(g => [h('h2', { class: 'cta-group', ...mine }, t('cta.group.' + g)), ...Object.keys(BLOCKS).filter(id => BLOCKS[id].group === g).map(id => {
      const look = h('div', { class: 'cta-look', onclick: () => use(id) }); place(look, draw(id, {}, l)); look.inert = false;
      for (const a of look.querySelectorAll('a')) a.tabIndex = -1;
      return h('section', { class: 'cta-item' }, h('div', { class: 'cta-head', ...mine }, h('b', {}, t(`cta.name.${id}`)), h('span', {}, t(`cta.use.${id}`)), h('button', { type: 'button', 'aria-label': `${t('dlg.insert')}: ${t(`cta.name.${id}`)}`, onclick: () => use(id) }, t('dlg.insert'))), look);
    })]));
  });
  const dlg = app.dialog(t('cta.title'), [h('p', { class: 'help' }, t('cta.help')), s.box], { wide: true });
}
/** Edits the design `el`, or makes a new one of the kind `id`. */
export function ctaForm(el, id = blockId(el)) {
  const l = app.draft.lang, v = el ? read(el, l) : defaults(id, l), slots = BLOCKS[id].slots, inputs = {};
  const s = stage(root => place(root, draw(id, v, l)), { fit: true }), show = debounce(() => s.redraw(), 200);
  const text = k => { const long = (v[k] || slots[k][l] || '').length > 48, i = h(long ? 'textarea' : 'input', { ...(long ? { rows: 2 } : { type: 'text' }), dir: contentDir(), value: v[k], oninput: () => { v[k] = i.value.replace(/\s+/g, ' ').trim(); show(); } }); inputs[k] = i; return field(t('cta.slot.' + k), i); };
  const link = k => { const a = addressField(v[k + 'Href'], t('cta.slot.link')); a.input.removeAttribute('autofocus'); a.input.addEventListener('input', () => { v[k + 'Href'] = a.input.value.trim(); }); inputs[k + 'Href'] = a.input; return a.box; };
  const fields = textSlots(id).map(k => (slots[k + 'Href'] ? h('div', { class: 'pairs link' }, text(k), link(k)) : text(k)));
  const departments = id === 'dept' && l === 'fa' && h('div', { class: 'row' }, DEPARTMENTS.map(x => btn(x.name, () => { inputs.title.value = v.title = x.name; inputs.goHref.value = v.goHref = x.href; show(); }, { cls: 'small' })));
  app.dialog(t(`cta.name.${id}`), [s.box, departments, h('p', { class: 'help' }, t('cta.empty')), h('div', { class: 'pairs' }, fields)], { wide: true, actions: [
    { label: t('cta.reset'), run: () => { const d = defaults(id, l); for (const k in d) { v[k] = d[k]; inputs[k].value = d[k]; } show(); return false; } }, { label: t('app.cancel') },
    { label: t(el ? 'dlg.save' : 'dlg.insert'), main: true, run: () => {
      for (const k of textSlots(id)) if (slots[k + 'Href'] && v[k]) { const u = cleanAddress(inputs[k + 'Href'].value.trim()); if (!u) return bad(inputs[k + 'Href'], t('dlg.badAddress')); v[k + 'Href'] = u; }
      if (el) app.surface.pick(el); else app.surface.pick(null); app.surface.cta(id, v); app.emit('page');
    } }] });
}

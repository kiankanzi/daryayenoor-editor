// Windows for inserting and editing links, pictures, videos, buttons and tables.
import { h, debounce } from '../core/dom.js';
import { app, field, btn, contentDir } from '../core/app.js';
import { t } from '../core/i18n.js';
import { safeHref } from '../core/html.js';
import { site, search, lookup, CTA, siteUrl } from '../core/site.js';
import { norm } from '../core/text.js';
import { prepare, pickFile } from '../core/images.js';

export const bad = (e, msg) => { e.setCustomValidity(msg); e.reportValidity(); e.addEventListener('input', () => e.setCustomValidity(''), { once: true }); e.focus(); return false; };
const FILE_NAME = /\.(jpe?g|png|webp|gif)$/i;
export const pictureName = src => { try { return decodeURI(src).split('/').pop(); } catch { return src.split('/').pop(); } };

/** An address field that also finds the site's own articles by name. */
export function addressField(value, label = t('dlg.address')) {
  const input = h('input', { type: 'text', value: value || '', dir: 'auto', autocomplete: 'off', autofocus: true, spellcheck: 'false' }), hits = h('div', { class: 'hits' });
  input.addEventListener('input', debounce(() => {
    const q = input.value.trim(), url = /^(https?:|tel:|mailto:|#|\/)/i.test(q);
    hits.replaceChildren(...(q.length > 1 && !url ? search(q, { lang: app.draft.lang, limit: 6 }) : []).map(x => h('button', { type: 'button', class: 'hit', onclick: () => { input.value = x.url; input.dataset.title = x.title; hits.replaceChildren(); input.focus(); } }, h('b', {}, x.title), h('span', {}, t('kind.' + x.kind)))));
  }, 120));
  return { input, box: h('div', {}, field(label, input), hits) };
}
export const cleanAddress = v => { const u = safeHref(v.replace(/^(0\d{9,10}|\+\d{10,14})$/, 'tel:$1')); return siteUrl(u) && /^https?:/.test(u) ? (/[?#]/.test(u) ? u : siteUrl(u)) : u; };

export function linkDialog() {
  const s = app.surface, st = s.state(), cur = st.link, sel = s.text(), pic = st.object?.tagName === 'IMG', a = addressField(cur?.getAttribute('href'));
  const needText = !pic && !cur?.querySelector('img') && !sel, text = h('input', { type: 'text', value: cur ? cur.textContent : '', dir: contentDir() });
  const tab = h('input', { type: 'checkbox', checked: cur?.target === '_blank' }), nof = h('input', { type: 'checkbox', checked: /nofollow|sponsored/.test(cur?.rel || '') });
  app.dialog(t('dlg.linkTitle'), [a.box, needText && field(t('dlg.linkText'), text), h('label', { class: 'tick' }, tab, t('dlg.newTab')), h('label', { class: 'tick' }, nof, t('dlg.nofollow'))], {
    actions: [{ label: t('app.cancel') }, { label: t(cur ? 'dlg.save' : 'dlg.insert'), main: true, run: () => {
      const href = cleanAddress(a.input.value.trim()); if (!href) return bad(a.input, t('dlg.badAddress'));
      s.link({ href, title: cur?.title || '', target: tab.checked ? '_blank' : '', rel: [nof.checked && 'nofollow', tab.checked && !siteUrl(href) && 'noopener'].filter(Boolean).join(' '), text: needText ? text.value.trim() || a.input.dataset.title || lookup(href)?.title || href : '' });
    } }],
  });
}
/** Adds a file to the draft and returns its key. */
export async function addPending(file, key = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)) {
  try { const p = await prepare(file); app.set({ pending: { ...app.draft.pending, [key]: p } }); return key; } catch (e) { console.warn('picture', e); app.toast(t('dlg.imageBad')); return null; }
}
/** Choose a picture: from the computer, by address, or one the site already has. Calls done({src}|{pending}, alt). */
export function pictureDialog({ title = t('dlg.imageTitle'), src = '', alt = '', needAlt = true, pending = '', done }) {
  let chosen = pending ? { pending } : null; const have = h('div', { class: 'chosen' });
  const srcIn = h('input', { type: 'url', value: src, dir: 'ltr', spellcheck: 'false' }), altIn = h('input', { type: 'text', value: alt, dir: contentDir() }), find = h('input', { type: 'search', placeholder: t('dlg.libraryFind'), 'aria-label': t('dlg.libraryFind') }), grid = h('div', { class: 'pics' });
  const show = () => { const p = chosen?.pending && app.draft.pending[chosen.pending], u = p ? p.data : srcIn.value.trim(); have.replaceChildren(...(u ? [h('img', { src: u, alt: '' })] : [])); };
  const list = () => {
    const q = norm(find.value).split(' ').filter(Boolean), l = site.images.filter(i => !/(مشاوره رایگان|دریافت وقت|تماس با ما|دپارتمان)/.test(pictureName(i.src)) && q.every(x => norm(i.alt + ' ' + pictureName(i.src)).includes(x))).slice(0, 30);
    grid.replaceChildren(...l.map(i => h('button', { type: 'button', class: 'pic', title: i.alt || pictureName(i.src), onclick: () => { chosen = null; srcIn.value = i.src; if (!altIn.value.trim() && i.alt && !FILE_NAME.test(i.alt)) altIn.value = i.alt; show(); } }, h('img', { src: i.src, alt: i.alt || '', loading: 'lazy' }))));
  };
  srcIn.addEventListener('input', () => { chosen = null; show(); }); find.addEventListener('input', debounce(list, 150));
  const up = btn(t('dlg.fromComputer'), async () => { const f = await pickFile('image/png,image/jpeg,image/webp,image/gif'); if (!f) return; const k = await addPending(f, needAlt ? undefined : 'banner'); if (k) { chosen = { pending: k }; srcIn.value = ''; show(); if (needAlt) altIn.focus(); } }, { ic: 'image' });
  app.dialog(title, [h('div', { class: 'row top' }, h('div', { class: 'grow' }, up, h('p', { class: 'help' }, t('dlg.fromComputerHelp')), field(t('dlg.src'), srcIn), needAlt && field(t('ctx.alt'), altIn, t('dlg.altHelp'))), have), h('div', { class: 'lib' }, h('div', { class: 'lab' }, t('dlg.library')), find, grid)], {
    wide: true, actions: [{ label: t('app.cancel') }, { label: t('dlg.save'), main: true, run: () => {
      const u = chosen ? '' : cleanAddress(srcIn.value.trim()); if (!chosen && !/^https?:/.test(u)) return bad(srcIn, t('dlg.badAddress'));
      if (needAlt && !altIn.value.trim()) return bad(altIn, t('dlg.altNeeded')); done(chosen || { src: u }, altIn.value.trim());
    } }],
  });
  show(); list();
}
export function imageDialog() {
  const s = app.surface, cur = s.object?.tagName === 'IMG' ? s.object : null;
  pictureDialog({ src: cur && !cur.dataset.pending ? cur.getAttribute('src') : '', pending: cur?.dataset.pending, alt: cur?.alt || '', done: (p, alt) => { if (cur) s.pick(cur); s.image({ ...p, alt }); } });
}
export function buttonDialog() {
  const s = app.surface, cur = s.state().button, l = app.draft.lang, a = addressField(cur?.getAttribute('href')), text = h('input', { type: 'text', value: cur?.textContent || '', dir: contentDir() });
  const preset = k => btn(t('dlg.' + k), () => { a.input.value = CTA[k].href[l]; text.value = CTA[k].text[l]; }, { cls: 'small' });
  app.dialog(t('dlg.buttonTitle'), [h('div', { class: 'row' }, preset('consult'), preset('call')), field(t('dlg.buttonText'), text), a.box], {
    actions: [{ label: t('app.cancel') }, { label: t(cur ? 'dlg.save' : 'dlg.insert'), main: true, run: () => { const href = cleanAddress(a.input.value.trim()); if (!text.value.trim()) return bad(text, t('dlg.buttonText')); if (!href) return bad(a.input, t('dlg.badAddress')); s.button({ href, text: text.value.trim(), style: cur && /outline/.test(cur.className) ? 'outline' : 'primary' }); } }],
  });
}
/** Player address for an Aparat or YouTube page address, embed code or bare code. */
export function videoAddress(v) {
  v = v.trim(); const m = /src=["']([^"']+)/.exec(v); if (m) v = m[1];
  let x = /aparat\.com\/(?:v\/|video\/video\/embed\/videohash\/)([\w-]+)/.exec(v); if (x) return `https://www.aparat.com/video/video/embed/videohash/${x[1]}/vt/frame`;
  x = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/.exec(v); return x ? `https://www.youtube-nocookie.com/embed/${x[1]}` : '';
}
export function videoDialog() {
  const a = h('input', { type: 'text', dir: 'ltr', autofocus: true, spellcheck: 'false' }), n = h('input', { type: 'text', dir: contentDir() });
  app.dialog(t('dlg.videoTitle'), [field(t('dlg.videoHelp'), a), field(t('dlg.videoName'), n)], { actions: [{ label: t('app.cancel') }, { label: t('dlg.insert'), main: true, run: () => { const u = videoAddress(a.value); if (!u) return bad(a, t('dlg.videoBad')); app.surface.video(u, n.value.trim() || app.draft.title); } }] });
}
export function tableDialog() {
  const r = h('input', { type: 'number', min: 2, max: 40, value: 4, autofocus: true }), c = h('input', { type: 'number', min: 1, max: 8, value: 3 }), lim = (e, a, b) => Math.min(b, Math.max(a, Math.round(+e.value) || a));
  app.dialog(t('dlg.tableTitle'), h('div', { class: 'row' }, field(t('dlg.rows'), r), field(t('dlg.cols'), c)), { actions: [{ label: t('app.cancel') }, { label: t('dlg.insert'), main: true, run: () => app.surface.table(lim(r, 2, 40), lim(c, 1, 8)) }] });
}

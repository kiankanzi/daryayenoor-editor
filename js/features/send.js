// Moving to the site: every field of the CMS form in the form's own order, each with a copy button and a tick.
import { h, icon, download } from '../core/dom.js';
import { app, btn, field } from '../core/app.js';
import { t, uiLang } from '../core/i18n.js';
import { KINDS, LANG_CMS, lookup, articleUrl } from '../core/site.js';
import { safeHref } from '../core/html.js';
import { blobOf } from '../core/images.js';
import { code, copied } from './code.js';
import { pref } from '../core/store.js';
import { team } from '../core/team.js';

let box;
const mark = s => { let x = 5381; for (let i = 0; i < s.length; i++) x = (x * 33 ^ s.charCodeAt(i)) >>> 0; return s.length + '.' + x; };
/** The fields, in the order of the CMS form. cms = the label on the form; how: copy | choose | note */
export function fields(d = app.draft) {
  const was = d.origin?.was, F = (id, cms, name, value, x = {}) => ({ id, cms, name, value, how: 'copy', same: !!was && was[id] !== undefined && was[id] === value, leave: !!was && was[id] === undefined && !value, ...x });
  return [
    F('title', 'عنوان', t('hint.title'), d.title), F('lang', 'زبان برنامه', t('send.lang'), LANG_CMS[d.lang], { how: 'choose', same: !!was }), F('type', 'نوع محتوا', t('send.type'), 'متن(کد:1)', { how: 'choose', same: !!was }), F('group', 'گروه محتوا', t('send.group'), 'تازه ها(کد:1)', { how: 'choose', same: !!was }), F('sub', 'زیر گروه محتوا', t('send.sub'), KINDS[d.kind].cms, { how: 'choose', same: !!was }),
    F('intro', 'پیش مقدمه/سوال', t('send.excerpt'), d.intro), F('body', 'توضیحات/پاسخ', t('send.body'), code(), { long: true, same: false, leave: false }), F('active', 'فعال بودن', t('send.active'), '', { how: 'note', same: !!was }),
    F('author', 'نام نویسنده این محتوا', t('det.author'), d.author), F('video', 'aparat', t('det.video'), d.video, { leave: !d.video && !!was }), F('metaTitle', 'Meta Title', t('seo.metaTitle'), d.metaTitle), F('slug', 'Url Title', t('seo.slug'), d.slug), F('desc', 'Meta Description', t('seo.desc'), d.desc),
    F('related', 'مقالات مرتبط', t('refs.related'), d.related.map(u => lookup(u)?.title || u), { how: 'list', note: t('send.relatedHelp') }), F('tags', 'هشتگ', t('det.tags'), d.tags, { how: 'list' }),
    F('banner', 'تصویر', t('det.banner'), d.pending.banner ? 'upload' : d.banner, { how: 'picture', note: t('send.imageHelp') }),
  ];
}
const key = f => mark(Array.isArray(f.value) ? f.value.join('\n') : f.value);
const need = f => !f.same && !f.leave && (f.how === 'choose' || f.how === 'note' || (Array.isArray(f.value) ? f.value.length : f.value));
function tick(f, on = true) { const sent = { ...app.draft.sent }; if (on) sent[f.id] = key(f); else delete sent[f.id]; app.draft.sent = sent; app.save = 'saving'; app.store(); draw(); }
function savePicture(p, fallback) { const u = URL.createObjectURL(blobOf(p.data)), a = h('a', { href: u, download: p.name || fallback }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
function row(f, blocked) {
  const done = need(f) && app.draft.sent[f.id] === key(f), en = uiLang() === 'en';
  const head = h('div', { class: 'split' }, h('span', {}, h('b', { dir: 'auto', lang: 'fa' }, f.cms), en && h('span', { class: 'muted' }, ' ' + f.name)), need(f) ? h('button', { type: 'button', class: 'done' + (done ? ' on' : ''), 'aria-pressed': String(done), 'aria-label': f.cms, onclick: () => tick(f, !done) }, icon('check', 14)) : h('span', { class: 'muted' }, t(f.same ? 'send.same' : f.leave ? 'send.leave' : 'send.emptyField')));
  if (!need(f)) return h('div', { class: 'fld off' }, head);
  const copy = (v, main) => btn(t('app.copy'), async () => { if (await copied(v) && !Array.isArray(f.value)) tick(f); }, { ic: 'copy', cls: 'small' + (main ? ' main' : ''), disabled: blocked && f.id === 'body' });
  let b;
  if (f.how === 'copy') b = [f.id === 'body' ? [h('ol', { class: 'steps' }, t('send.bodyHow').map(x => h('li', {}, x))), h('p', { class: 'note warn' }, t('send.bodyWarn')), blocked && h('p', { class: 'note bad' }, t('send.uploadsLeft'))] : h('p', { class: 'val', dir: 'auto' }, f.value), copy(f.value, true)];
  if (f.how === 'choose') b = h('p', { class: 'val' }, t('send.choose') + ': ', h('b', { lang: 'fa' }, f.value)); if (f.how === 'note') b = h('p', { class: 'help' }, f.name);
  if (f.how === 'list') b = [f.note && h('p', { class: 'help' }, f.note), h('ul', { class: 'copies' }, f.value.map(v => h('li', {}, h('span', { class: 'grow', dir: 'auto' }, v), copy(v))))];
  if (f.how === 'picture') { const p = app.draft.pending.banner; b = [h('p', { class: 'help' }, f.note), h('div', { class: 'row' }, h('img', { src: p ? p.data : f.value, alt: '', class: 'thumb' }), p ? btn(t('send.dlPic'), () => savePicture(p, 'banner.jpg'), { cls: 'small' }) : h('a', { class: 'btn small', href: f.value, target: '_blank', rel: 'noopener' }, t('ctx.open')))]; }
  return h('div', { class: 'fld' + (done ? ' ok' : '') }, head, b);
}
/** The CMS address is not part of this public page: a connected team brings it along, anyone else types it once. */
function askCms() {
  const a = h('input', { type: 'url', dir: 'ltr', placeholder: 'https://', autofocus: true, value: pref.get('cms') || '' });
  app.dialog(t('send.openCms'), field(t('send.cmsAddress'), a, t('send.cmsHelp')), { actions: [{ label: t('app.cancel') }, { label: t('app.save'), main: true, run: () => {
    let u; try { u = new URL(a.value.trim()); } catch { /* checked below */ } if (!u || !/^https?:$/.test(u.protocol)) { a.setCustomValidity(t('dlg.badAddress')); a.reportValidity(); a.oninput = () => a.setCustomValidity(''); return false; }
    pref.set('cms', u.href); draw();
  } }] });
}
function cmsButton() {
  const u = pref.get('cms'); if (!/^https?:\/\//i.test(u)) return btn(t('send.openCms'), askCms);
  return h('span', { class: 'row' }, h('a', { class: 'btn', href: u, target: '_blank', rel: 'noopener noreferrer' }, t('send.openCms')), !team.config() && btn(t('send.cmsChange'), askCms, { cls: 'quiet small' }));
}
function uploads() {
  const imgs = [...app.surface.root.querySelectorAll('img[data-pending]')], seen = new Set(); if (!imgs.length) return null;
  return h('section', { class: 'uploads' }, h('h3', {}, t('send.uploads')), h('p', { class: 'help' }, t('send.uploadsHelp')), imgs.filter(i => !seen.has(i.dataset.pending) && seen.add(i.dataset.pending)).map(i => {
    const k = i.dataset.pending, p = app.draft.pending[k], a = h('input', { type: 'url', dir: 'ltr', placeholder: 'https://', 'aria-label': t('dlg.src') });
    return h('div', { class: 'row top' }, h('img', { src: p?.data || '', alt: i.alt, class: 'thumb' }), h('div', { class: 'grow' }, h('p', { class: 'cut', dir: 'auto' }, p?.name || i.alt), h('div', { class: 'row' }, a, btn(t('send.use'), () => { const u = safeHref(a.value); if (!/^https?:/.test(u)) { a.setCustomValidity(t('dlg.badAddress')); a.reportValidity(); a.oninput = () => a.setCustomValidity(''); return; } const s = app.surface; s.do(() => { for (const x of s.root.querySelectorAll(`img[data-pending="${k}"]`)) { delete x.dataset.pending; x.src = u; } }); const { [k]: gone, ...rest } = app.draft.pending; app.set({ pending: rest }); app.body.now(); draw(); }, { cls: 'small main' })), p && btn(t('send.dlPic'), () => savePicture(p, 'picture.jpg'), { cls: 'small' })));
  }));
}
function draw() {
  if (!box?.isConnected) return; if (box.contains(document.activeElement) && document.activeElement.type === 'url' && document.activeElement.value) return;
  const top = box.scrollTop, d = app.draft, up = uploads(), fs = fields(), todo = fs.filter(need), left = todo.filter(f => d.sent[f.id] !== key(f)).length, bad = app.results.filter(r => r.level === 'problem').length;
  box.replaceChildren(h('section', {}, h('p', {}, t('send.intro')), h('div', { class: 'split' }, cmsButton(), h('b', { class: left ? '' : 'mark' }, left ? t('send.left', { n: left }) : t('send.all')))),
    bad ? h('section', { class: 'note warn' }, h('b', {}, t('send.warn')), h('p', {}, t('send.warnProblems', { n: bad })), btn(t('send.see'), () => app.emit('tab', 'seo'), { cls: 'small' })) : '', up || '', h('section', { class: 'flds' }, fs.map(f => row(f, !!up))),
    h('section', {}, h('h3', {}, t('send.after')), h('p', { class: 'help' }, t('send.afterHelp')), h('div', { class: 'acts' }, d.slug && h('a', { class: 'btn', href: d.origin?.url || articleUrl(d), target: '_blank', rel: 'noopener' }, t('send.openPage')), d.status !== 'published' && btn(t('send.markPublished'), () => { app.set({ status: 'published' }); app.toast(t('send.marked')); }))));
  box.scrollTop = top;
}
export default a => a.panel({ id: 'send', icon: 'send', render(b) { box = b; app.body.now(); draw(); }, update: () => draw() });

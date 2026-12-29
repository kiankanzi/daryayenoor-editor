// Details: type, language, status, author, main picture, hashtags, notes.
import { h, download } from '../core/dom.js';
import { app, field, btn } from '../core/app.js';
import { t } from '../core/i18n.js';
import { HOSTS, KINDS } from '../core/site.js';
import { STATUS, pref, shared } from '../core/store.js';
import { pictureDialog } from '../editor/dialogs.js';

let el, box;
export function bannerDialog() { const d = app.draft; pictureDialog({ title: t('det.banner'), src: d.banner, pending: d.pending.banner ? 'banner' : '', needAlt: false, done: p => { const { banner, ...rest } = app.draft.pending; app.set(p.src ? { banner: p.src, pending: rest } : { banner: '' }); } }); }
export const backup = d => download(`${(d.slug || d.title || 'draft').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60)}.json`, JSON.stringify(shared(d), null, 1));
function show() {
  const d = app.draft, src = d.pending.banner?.data || d.banner;
  for (const [k, i] of Object.entries(el.in)) if (document.activeElement !== i) i.value = k === 'tags' ? d.tags.join('، ') : d[k]; el.in.lang.disabled = el.in.kind.disabled = !!d.origin;
  el.pic.replaceChildren(src ? h('img', { src, alt: '' }) : h('span', { class: 'muted' }, '1200 × 400')); el.clear.hidden = !src;
}
export default a => a.panel({ id: 'details', icon: 'details', render(b) {
  box = b; const d = app.draft, sel = (k, list, name) => h('select', { onchange: e => app.set({ [k]: e.target.value }) }, list.map(x => h('option', { value: x }, t(`${name}.${x}`)))), text = (k, tag = 'input', x) => h(tag, { ...(tag === 'input' ? { type: 'text' } : {}), dir: 'auto', ...x, oninput: e => app.set({ [k]: e.target.value }, 'details') });
  el = { in: { kind: sel('kind', Object.keys(KINDS), 'kind'), lang: sel('lang', Object.keys(HOSTS), 'lang'), status: sel('status', STATUS, 'status'), author: text('author'), tags: h('input', { type: 'text', dir: 'auto', oninput: e => app.set({ tags: e.target.value.split(/[،,#\n]/).map(x => x.trim()).filter(Boolean) }, 'details') }), video: text('video', 'input', { dir: 'ltr' }), notes: text('notes', 'textarea', { rows: 4 }) }, pic: h('button', { type: 'button', class: 'banner', 'aria-label': t('det.bannerPick'), onclick: bannerDialog }) };
  el.in.author.addEventListener('change', () => pref.set('author', app.draft.author)); el.clear = btn(t('det.bannerClear'), () => { const { banner, ...rest } = app.draft.pending; app.set({ banner: '', pending: rest }); }, { cls: 'small' });
  b.replaceChildren(d.origin ? h('section', { class: 'note' }, h('b', {}, t('det.origin')), h('p', {}, t('det.originHelp')), h('a', { href: d.origin.url, target: '_blank', rel: 'noopener', dir: 'auto' }, t('send.openPage'))) : '',
    h('section', {}, h('div', { class: 'row' }, field(t('det.kind'), el.in.kind), field(t('det.lang'), el.in.lang)), field(t('det.status'), el.in.status), field(t('det.author'), el.in.author)),
    h('section', {}, h('span', { class: 'lab' }, t('det.banner')), el.pic, h('p', { class: 'help' }, t('det.bannerHelp')), h('div', { class: 'acts' }, btn(t('det.bannerPick'), bannerDialog, { cls: 'small' }), el.clear)),
    h('section', {}, field(t('det.tags'), el.in.tags, t('det.tagsHelp')), field(t('det.video'), el.in.video), field(t('det.notes'), el.in.notes, t('det.notesHelp'))),
    h('section', { class: 'acts' }, btn(t('det.backup'), () => { app.body.now(); backup(app.draft); }), btn(t('det.trash'), () => app.emit('trash', app.draft), { cls: 'danger' }))); show();
}, update(why) { if (why === 'fields' && box?.isConnected) show(); } });

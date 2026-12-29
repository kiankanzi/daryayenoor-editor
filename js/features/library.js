// The article library: drafts of this browser and the team, and every article that is already on the site.
import { h, debounce } from '../core/dom.js';
import { app, btn } from '../core/app.js';
import { t, num, when, uiLang } from '../core/i18n.js';
import { store, fresh, fromSite, checkDraft } from '../core/store.js';
import { site, search, loadBody, HOSTS, KINDS } from '../core/site.js';
import { pickFile } from '../core/images.js';
import { norm } from '../core/text.js';
import { reportText } from './code.js';
import { newer, removeEverywhere } from './sharing.js';

let dlg = null, tab = 'mine', el = {}, f = { lang: 'fa', kind: '', only: '' };
const line = (...x) => x.filter(Boolean).join(uiLang() === 'fa' ? '، ' : ', ');
const openDraft = async d => { dlg?.close(); await app.open(d); };
export async function newDraft(lang = 'fa', kind = 'article') { const d = fresh({ lang, kind }); await store.put(d); await openDraft(d); }

async function openItem(x, again) {
  const mine = (await store.all()).find(d => d.origin?.url === x.url);
  if (mine && !again) { app.dialog(x.title, h('p', {}, t('lib.already')), { actions: [{ label: t('lib.another'), run: () => { openItem(x, true); } }, { label: t('lib.openDraft'), main: true, run: () => { openDraft(mine); } }] }); return; }
  try { const { draft, report } = fromSite(x, await loadBody(x)); await store.put(draft); await openDraft(draft); const l = reportText(report); app.toast(t('lib.opened') + (l.length ? ` ${t('code.report')}: ${l.slice(0, 3).join(uiLang() === 'fa' ? '، ' : ', ')}` : ''), { ms: 9000 }); } catch (e) { console.error(e); app.toast(t('lib.loadFail', { e: e.message })); }
}
async function mine() {
  const q = norm(el.q.value), l = (await store.all()).filter(d => !q || norm(d.title + ' ' + d.keyphrase).includes(q));
  el.out.replaceChildren(l.length ? h('ul', { class: 'lib-list' }, l.map(d => h('li', { class: d.id === app.draft?.id ? 'cur' : '' }, h('button', { type: 'button', class: 'open', onclick: async () => openDraft(await store.get(d.id)) }, h('b', { dir: 'auto' }, d.title || t('lib.untitled')), h('span', { class: 'muted' }, line(t('kind.' + d.kind), d.lang !== 'fa' && t('lang.' + d.lang), when(d.updated), d.team ? d.team.by && t('lib.by', { who: d.team.by }) : t('lib.local')))), newer.has(d.id) && h('span', { class: 'tag red' }, t('lib.newer')), h('span', { class: 'tag ' + d.status }, t('status.' + d.status)), btn(t('app.delete'), () => trash(d), { cls: 'small quiet' })))) : h('p', { class: 'empty' }, t('lib.empty')));
}
function onSite() {
  const l = search(el.q.value, { lang: f.lang, kind: f.kind || undefined, pages: false, limit: 400 }).filter(x => !f.only || (f.only === 'desc' ? !x.desc : !x.inbound));
  const seg = (k, list, name) => h('div', { class: 'seg', role: 'group' }, list.map(v => h('button', { type: 'button', 'aria-pressed': String(f[k] === v), onclick: () => { f = { ...f, [k]: f[k] === v && k === 'only' ? '' : v }; onSite(); } }, name(v))));
  el.out.replaceChildren(h('div', { class: 'filters' }, seg('lang', Object.keys(HOSTS), v => t('lang.' + v)), seg('kind', ['', ...Object.keys(KINDS)], v => (v ? t('kind.' + v) : t('refs.all'))), seg('only', ['desc', 'orphan'], v => t(v === 'desc' ? 'lib.filterNoDesc' : 'lib.filterOrphan'))), h('p', { class: site.error ? 'note bad' : 'muted' }, site.error ? t('app.dataError') : t('refs.count', { n: l.length })),
    h('ul', { class: 'lib-list' }, l.map(x => h('li', {}, h('button', { type: 'button', class: 'open', onclick: () => openItem(x) }, h('b', { dir: 'auto' }, x.title), h('span', { class: 'muted' }, line(t('kind.' + x.kind), t('refs.words', { n: x.words }), x.inbound ? t('refs.inbound', { n: x.inbound }) : t('refs.orphan'), !x.desc && t('refs.noDesc'))))))));
}
const draw = () => { for (const b of el.tabs.children) b.setAttribute('aria-pressed', String(b.dataset.k === tab)); return tab === 'mine' ? mine() : onSite(); };
async function trash(d) {
  if (!await app.ask(t('app.delete'), t('lib.deleteAsk', { t: d.title || t('lib.untitled') }) + (d.team ? ' ' + t('lib.deleteTeam') : ''), t('app.delete'), true)) return;
  const cur = app.draft?.id === d.id; if (cur) { await app.flush(); d = app.draft; }
  try { await removeEverywhere(d); } catch (e) { app.toast(t('team.' + (e.code || 'offline'))); return; }
  if (cur) { app.store.cancel(); app.draft = null; const rest = await store.all(); await app.open(rest[0] || await (async () => { const x = fresh(); await store.put(x); return x; })()); }
  if (dlg?.isConnected) draw(); app.toast(t('lib.deleted'));
}
export async function library(start = 'mine') {
  await app.flush(); tab = start; const lang = h('select', { 'aria-label': t('det.lang') }, Object.keys(HOSTS).map(l => h('option', { value: l }, t('lang.' + l)))), kind = h('select', { 'aria-label': t('det.kind') }, Object.keys(KINDS).map(k => h('option', { value: k }, t('kind.' + k))));
  el = { q: h('input', { type: 'search', placeholder: t('lib.find'), 'aria-label': t('lib.find'), autofocus: true, oninput: debounce(draw, 120) }), out: h('div', { class: 'lib-out' }), tabs: h('div', { class: 'seg big', role: 'group' }, [['mine', 'lib.mine'], ['site', 'lib.site']].map(([k, n]) => h('button', { type: 'button', 'data-k': k, 'aria-pressed': 'false', onclick: () => { tab = k; draw(); } }, t(n), k === 'site' ? ' ' + num(site.items.length) : ''))) };
  dlg = app.dialog(t('lib.title'), [h('div', { class: 'row lib-top' }, el.tabs, h('span', { class: 'spring' }), kind, lang, btn(t('lib.new'), () => newDraft(lang.value, kind.value), { ic: 'plus', cls: 'main' }), btn(t('lib.import'), async () => { const x = await pickFile('.json,application/json'); if (!x) return; let d = null; try { d = checkDraft(JSON.parse(await x.text())); } catch { /* told below */ } if (!d) return app.toast(t('lib.badFile')); if (await store.get(d.id)) d = { ...d, id: fresh().id }; d.dirty = true; await store.put(d); openDraft(d); })), el.q, el.out], { wide: true, closed: () => { dlg = null; } }); draw();
}
export default a => { a.on('library', library).on('trash', trash).on('synced', () => { if (dlg?.isConnected && tab === 'mine') mine(); }); };

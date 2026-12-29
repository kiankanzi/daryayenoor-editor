// Starts the editor: page surface, features, side panel, top bar.
import { $, h, icon, debounce } from './core/dom.js';
import { app } from './core/app.js';
import { t, setUiLang, uiLang, when, num } from './core/i18n.js';
import { store, pref, fresh } from './core/store.js';
import { loadSite } from './core/site.js';
import { team } from './core/team.js';
import { Surface } from './editor/surface.js';
import { drawToolbar, setView } from './editor/toolbar.js';
import { linkDialog, addPending } from './editor/dialogs.js';
import { bannerDialog } from './features/details.js';
import { reportText } from './features/code.js';
import { newer } from './features/sharing.js';
import features from './features/index.js';

let tab = 'seo', sharing = false;
const panel = () => app.panels.find(p => p.id === tab);
function openTab(id, show = true) { tab = id; if (show) side(true); for (const b of $('#tabs').children) b.setAttribute('aria-selected', String(b.dataset.k === id)); const p = $('#panel'); p.scrollTop = 0; p.setAttribute('aria-label', t('tab.' + id)); if (app.draft) panel().render(p); }
/** On small screens the page and the tools take turns. */
function side(tools) { document.body.classList.toggle('tools', tools); $('#swap').replaceChildren(t(tools ? 'app.view' : 'app.panel')); if (!tools) setTimeout(() => setView($('#canvas').dataset.view || 'fit')); }
function top() {
  const d = app.draft; if (!d) return; document.title = (d.title ? d.title + ' | ' : '') + t('app.name'); $('#name').replaceChildren(d.title || t('lib.untitled'));
  const on = team.config(), s = app.save === 'failed' ? 'app.saveFailed' : app.save === 'saving' ? 'app.saving' : on && newer.has(d.id) ? 'lib.newer' : on && d.team && !d.dirty ? 'app.teamSaved' : on ? 'app.teamChanged' : 'app.saved';
  $('#state').textContent = t(s, { when: d.team ? when(d.team.at) : '' }); $('#state').className = app.save === 'failed' || s === 'lib.newer' ? 'bad' : ''; $('#words').textContent = t('app.words', { n: app.words });
  $('#share').replaceChildren(icon('cloud', 16), h('span', {}, t(on ? 'app.team' : 'app.teamOff'))); $('#share').disabled = sharing; $('#teamset').hidden = !on;
}
function chrome() {
  $('#brand').textContent = t('app.name'); $('#lib').replaceChildren(icon('folder', 16), h('span', {}, t('app.drafts'))); $('#go').replaceChildren(icon('send', 16), h('span', {}, t('app.send'))); $('#lang').textContent = t('app.other'); $('#lang').lang = uiLang() === 'fa' ? 'en' : 'fa'; $('#teamset').textContent = t('lib.team'); $('#page').title = t('app.view'); $('#name').title = t('app.drafts');
  $('#tabs').replaceChildren(...app.panels.map(p => h('button', { type: 'button', role: 'tab', 'data-k': p.id, 'aria-selected': 'false', 'aria-controls': 'panel', onclick: () => openTab(p.id) }, icon(p.icon), h('span', {}, t('tab.' + p.id)))));
  side(document.body.classList.contains('tools')); if (app.draft) { drawToolbar($('#bar')); openTab(tab, false); top(); }
}
async function start() {
  setUiLang(pref.get('ui') || 'fa'); for (const f of features) f(app); app.surface = new Surface($('#page'), k => t('hint.' + k)); chrome();
  const s = app.surface; await Promise.all([s.ready(), loadSite()]);
  s.addEventListener('change', () => app.body()); s.addEventListener('field', e => app.set(e.detail, 'surface')); s.addEventListener('banner', bannerDialog);
  s.addEventListener('files', async e => { for (const f of e.detail) { const k = await addPending(f); if (k) s.image({ pending: k, alt: '' }); } });
  s.addEventListener('pasted', e => { const l = reportText(e.detail); if (l.length) app.toast(`${t('code.report')}: ${l.join(uiLang() === 'fa' ? '، ' : ', ')}`, { ms: 7000 }); });
  const keys = e => { if (!(e.ctrlKey || e.metaKey) || e.altKey) return; if (e.code === 'KeyS') { e.preventDefault(); app.emit('share'); } if (e.code === 'KeyK' && !document.querySelector('dialog[open]')) { e.preventDefault(); e.shiftKey ? app.emit('refer') : linkDialog(); } };
  s.addEventListener('key', e => keys(e.detail)); addEventListener('keydown', keys);
  app.on('open', () => { drawToolbar($('#bar')); openTab(tab, false); top(); }).on('save checked', top).on('sharing', x => { sharing = x; top(); }).on('tab', openTab).on('page', () => side(false)).on('refer', () => { openTab('refs'); panel().focus?.(); });
  app.on('checked', () => panel().update?.('checked')).on('body', () => panel().update?.('body')).on('fields', x => { panel().update?.('fields', x); top(); });
  $('#lib').onclick = $('#name').onclick = () => app.emit('library'); $('#go').onclick = () => openTab('send'); $('#share').onclick = () => app.emit('share'); $('#teamset').onclick = () => app.emit('team'); $('#swap').onclick = () => side(!document.body.classList.contains('tools'));
  $('#lang').onclick = () => { setUiLang(uiLang() === 'fa' ? 'en' : 'fa'); pref.set('ui', uiLang()); app.body.now(); chrome(); s.show(app.draft); };
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return app.flush(); const d = app.draft && await store.get(app.draft.id).catch(() => null); if (d && app.save === 'saved' && d.updated > app.draft.updated) app.open(d); }); // changed in another tab
  addEventListener('pagehide', () => app.flush());
  let all = []; try { all = await store.all(); } catch (e) { console.error('storage', e); }
  const last = all.find(d => d.id === pref.get('last')) || all[0]; await app.open(last || fresh()); if (!last) app.emit('library', 'site');
  document.body.classList.remove('loading'); app.emit('ready');
}
window.addEventListener('error', e => console.error(e.message)); start();
export { app, num, debounce };

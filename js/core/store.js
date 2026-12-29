// Drafts kept in this browser (IndexedDB), and the shape of a draft.
import { clean } from './html.js';
import { KINDS, HOSTS, site } from './site.js';

let opening;
const open = () => opening ??= new Promise((ok, no) => {
  const r = indexedDB.open('writing-desk', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('drafts', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => { opening = null; no(r.error); };
});
const run = async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const x = db.transaction('drafts', mode), q = fn(x.objectStore('drafts')); x.oncomplete = () => ok(q?.result); x.onabort = x.onerror = () => no(x.error || q?.error); }); };
export const store = {
  all: async () => (await run('readonly', s => s.getAll())).sort((a, b) => (a.updated < b.updated ? 1 : -1)),
  get: id => run('readonly', s => s.get(id)),
  put: d => run('readwrite', s => s.put(d)),
  del: id => run('readwrite', s => s.delete(id)),
};
/** Small settings. Reading and writing never throws, even where storage is blocked. */
export const pref = {
  get: k => { try { return JSON.parse(localStorage.getItem('desk.' + k)); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem('desk.' + k) : localStorage.setItem('desk.' + k, JSON.stringify(v)); } catch { /* not remembered */ } },
};
export const STATUS = ['writing', 'review', 'ready', 'published'];
const newId = () => Date.now().toString(36) + '-' + [...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, '0')).join('');
export function fresh(x = {}) {
  const now = new Date().toISOString();
  return { id: newId(), v: 1, created: now, updated: now, by: '', lang: 'fa', kind: 'article', status: 'writing', origin: null, title: '', slug: '', metaTitle: '', desc: '', intro: '', body: '', author: pref.get('author') || '', video: '', tags: [], related: [], banner: '', keyphrase: '', pending: {}, notes: '', sent: {}, team: null, dirty: true, ...x };
}
const str = (v, n = 4000) => (typeof v === 'string' ? v.slice(0, n) : '');
const web = v => (/^https?:\/\//i.test(str(v)) ? str(v) : '');
/** Anything that comes from a file or from the team is checked field by field before it is opened. */
export function checkDraft(o) {
  if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !/^[\w-]{4,60}$/.test(o.id) || !HOSTS[o.lang] || !KINDS[o.kind]) return null;
  const pending = {};
  for (const [k, p] of Object.entries(o.pending || {})) if (/^[\w-]{1,40}$/.test(k) && /^data:image\/(png|jpeg|webp|gif);base64,[\w+/=]+$/.test(p?.data || '')) pending[k] = { name: str(p.name, 200), data: p.data, w: +p.w || 0, h: +p.h || 0 };
  const g = o.origin, list = (a, f) => (Array.isArray(a) ? a.map(f).filter(Boolean).slice(0, 40) : []);
  return fresh({
    id: o.id, created: str(o.created, 40) || new Date().toISOString(), updated: str(o.updated, 40) || new Date().toISOString(), by: str(o.by, 80), lang: o.lang, kind: o.kind, status: STATUS.includes(o.status) ? o.status : 'writing',
    origin: g && web(g.url) ? { id: str(String(g.id ?? ''), 20), url: web(g.url), slug: str(g.slug, 300), was: Object.fromEntries(Object.entries(g.was || {}).map(([k, v]) => [k, str(v)])) } : null,
    title: str(o.title, 400), slug: str(o.slug, 300), metaTitle: str(o.metaTitle, 400), desc: str(o.desc, 1000), intro: str(o.intro), body: clean(str(o.body, 2e6), { lang: o.lang }).html, author: str(o.author, 200), video: str(o.video, 500),
    tags: list(o.tags, x => str(x, 80).trim()), related: list(o.related, web), banner: web(o.banner), keyphrase: str(o.keyphrase, 200), pending, notes: str(o.notes, 8000), dirty: false,
  });
}
/** What is shared or put in a backup: everything except this browser's own bookkeeping. */
export const shared = d => { const { sent, team, dirty, ...x } = d; return x; };
/** A draft made from an article that is already on the site. */
export function fromSite(item, html) {
  const c = clean(html, { lang: item.lang });
  const was = { title: item.title || '', slug: item.slug || '', intro: item.intro || '', desc: item.desc || '', banner: item.banner || '' };
  return { draft: fresh({ ...was, lang: item.lang, kind: item.kind, body: c.html, author: '', video: item.video || '', status: 'writing', origin: { id: item.id, url: item.url, slug: item.slug, was }, dirty: true }), report: c.report };
}
export const siteItem = d => (d.origin ? site.byUrl.get(d.origin.url) : null);

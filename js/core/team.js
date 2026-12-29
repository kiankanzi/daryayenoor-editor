// Shared drafts: one JSON file per draft in a private GitHub repository. The key stays in the writer's own browser
// and is sent to api.github.com only.
import { pref, checkDraft, shared } from './store.js';

const API = 'https://api.github.com';
let session = null; // the key, when it is not to be remembered
export class TeamError extends Error { constructor(code, info) { super(code); this.code = code; Object.assign(this, info); } }
const enc = s => { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 32768) o += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(o); };
const path = id => `drafts/${id}.json`;

export const team = {
  config: () => { const c = pref.get('team'), token = session || pref.get('key'); return c && token ? { ...c, token } : null; },
  saved: () => pref.get('team') || {},
  async call(url, { method = 'GET', body, raw, cfg = team.config() } = {}) {
    if (!cfg) throw new TeamError('fill');
    let r;
    try {
      r = await fetch(API + '/repos/' + cfg.repo + url, { method, cache: 'no-store', referrerPolicy: 'no-referrer', credentials: 'omit', headers: { Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.token, 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    } catch { throw new TeamError('offline'); }
    if (r.status === 401) throw new TeamError('badKey');
    if (!r.ok) throw new TeamError(r.status === 409 || r.status === 422 ? 'conflict' : r.status === 403 ? (r.headers.get('x-ratelimit-remaining') === '0' ? 'offline' : 'noWrite') : r.status === 404 ? 'missing' : 'offline', { status: r.status });
    return raw ? r.text() : r.status === 204 ? null : r.json();
  },
  async connect({ name, repo, token, remember }) {
    repo = (repo || '').trim().replace(/^https?:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''); token = (token || '').trim(); name = (name || '').trim();
    if (!name || !/^[\w.-]+\/[\w.-]+$/.test(repo) || !token) throw new TeamError('fill');
    const cfg = { name, repo, token }; let info;
    try { info = await team.call('', { cfg }); } catch (e) { throw e.code === 'missing' || e.code === 'noWrite' ? new TeamError('noRepo') : e; }
    if (info.private !== true) throw new TeamError('public');
    // writing rights: an unused, empty blob changes nothing in the repository
    try { await team.call('/git/blobs', { cfg, method: 'POST', body: { content: '', encoding: 'utf-8' } }); } catch (e) { if (e.code === 'noWrite' || e.code === 'missing') throw new TeamError('noWrite'); if (e.code !== 'conflict') throw e; }
    pref.set('team', { name, repo: info.full_name || repo }); session = token; pref.set('key', remember ? token : null);
  },
  disconnect() { session = null; pref.set('key', null); },
  /** [{ id, sha }] of everything the team has. */
  async list() {
    try { return (await team.call('/contents/drafts')).filter(f => f.type === 'file' && /^[\w-]+\.json$/.test(f.name)).map(f => ({ id: f.name.slice(0, -5), sha: f.sha })); } catch (e) { if (e.code === 'missing') return []; throw e; }
  },
  /** What the team keeps out of this public page: settings.json in the drafts repository, { "cms": "address of the CMS" }. */
  async settings() { try { const o = JSON.parse(await team.call('/contents/settings.json', { raw: true })); return /^https?:\/\//i.test(o.cms) ? { cms: new URL(o.cms).href } : {}; } catch { return {}; } },
  async read({ id, sha }) {
    let o; try { o = JSON.parse(await team.call('/git/blobs/' + sha, { raw: true })); } catch (e) { if (e instanceof TeamError) throw e; return null; }
    const d = checkDraft(o); return d && d.id === id ? { ...d, team: { sha, at: d.updated, by: d.by }, dirty: false } : null;
  },
  /** Saves for everyone. Fails with 'conflict' when somebody else saved in the meantime. */
  async save(d, sha = d.team?.sha) {
    const by = team.config().name, out = { ...shared(d), by };
    const r = await team.call('/contents/' + path(d.id), { method: 'PUT', body: { message: `${by}: ${d.title || d.id}`.slice(0, 200), content: enc(JSON.stringify(out, null, 1)), ...(sha ? { sha } : {}) } });
    return { sha: r.content.sha, at: d.updated, by };
  },
  async remove(d) { if (d.team?.sha) try { await team.call('/contents/' + path(d.id), { method: 'DELETE', body: { message: `${team.config().name}: delete ${d.title || d.id}`.slice(0, 200), sha: d.team.sha } }); } catch (e) { if (e.code !== 'missing') throw e; } },
};

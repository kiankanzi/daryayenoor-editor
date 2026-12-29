// Team drafts: connecting, saving for everyone, fetching what others saved, and sorting out two versions.
import { h } from '../core/dom.js';
import { app, field, btn } from '../core/app.js';
import { t, when } from '../core/i18n.js';
import { store, fresh, pref } from '../core/store.js';
import { team } from '../core/team.js';

/** Drafts where the team has something newer than an unshared version here. */
export const newer = new Set();
let busy = false;
const say = e => { console.warn('team', e); app.toast(t('team.' + (['badKey', 'noRepo', 'noWrite', 'public', 'fill', 'offline'].includes(e.code) ? e.code : 'offline'))); };

/** Fetches changes. Work that has not been shared is never replaced. */
export async function pull(quiet) {
  if (!team.config() || busy) return; busy = true; let n = 0;
  try {
    const { cms } = await team.settings(); if (cms) pref.set('cms', cms);
    await app.flush(); const mine = new Map((await store.all()).map(d => [d.id, d])), list = await team.list();
    const todo = list.filter(r => { const d = mine.get(r.id); if (d?.team?.sha === r.sha) { newer.delete(r.id); return false; } if (d?.dirty) { newer.add(r.id); return false; } return true; });
    for (let i = 0; i < todo.length; i += 5) for (const d of (await Promise.all(todo.slice(i, i + 5).map(r => team.read(r)))).filter(Boolean)) {
      const now = app.draft?.id === d.id ? app.draft : await store.get(d.id); if (now?.dirty) { newer.add(d.id); continue; } // typed in the meantime
      d.sent = now?.sent || {}; await store.put(d); newer.delete(d.id); n++; if (app.draft?.id === d.id) await app.open(d);
    }
    if (n && !quiet) app.toast(t('team.pulled', { n }));
  } catch (e) { if (!quiet || e.code === 'badKey') say(e); } finally { busy = false; app.emit('synced'); app.emit('save'); }
}
async function done(d, info) { newer.delete(d.id); d.team = info; if (d.updated === info.at) d.dirty = false; await store.put(structuredClone(d)); app.emit('save'); app.emit('synced'); }
export async function share() {
  if (!team.config()) return connect(); await app.flush(); const d = app.draft; app.emit('sharing', true);
  try { await done(d, await team.save(d)); app.toast(t('team.saved')); }
  catch (e) { if (e.code === 'conflict') await conflict(d); else say(e); } finally { app.emit('sharing', false); }
}
async function conflict(d) {
  let theirs, sha; try { sha = (await team.list()).find(x => x.id === d.id)?.sha; theirs = sha && await team.read({ id: d.id, sha }); } catch (e) { return say(e); }
  if (!theirs) { try { await done(d, await team.save(d, sha || null)); app.toast(t('team.saved')); } catch (e) { say(e); } return; }
  newer.add(d.id); app.emit('synced');
  app.dialog(t('team.conflict'), h('p', {}, t('team.conflictText', { who: theirs.by || '?', when: when(theirs.updated) })), { actions: [{ label: t('app.cancel') },
    { label: t('team.overwrite'), run: async () => { try { await done(d, await team.save(d, sha)); app.toast(t('team.saved')); } catch (e) { say(e); } } },
    { label: t('team.keepBoth'), main: true, run: async () => { await app.flush(); await store.put(structuredClone({ ...app.draft, id: fresh().id, title: app.draft.title + t('team.mineCopy'), team: null, dirty: true })); await store.put(theirs); newer.delete(d.id); app.draft = null; await app.open(theirs); app.emit('synced'); } }] });
}
export async function removeEverywhere(d) { if (d.team && team.config()) await team.remove(d); await store.del(d.id); newer.delete(d.id); }

export function connect() {
  const c = team.saved(), on = team.config(), name = h('input', { type: 'text', value: c.name || '', dir: 'auto', autocomplete: 'name' }), repo = h('input', { type: 'text', value: c.repo || '', dir: 'ltr', placeholder: t('team.repoHelp'), spellcheck: 'false' }), key = h('input', { type: 'password', dir: 'ltr', autocomplete: 'off', placeholder: 'github_pat_… / ghp_…' }), rem = h('input', { type: 'checkbox' }), err = h('p', { class: 'note bad', hidden: true });
  const d = app.dialog(t('team.title'), [h('p', {}, t('team.help')), on && h('p', { class: 'note' }, t('team.connected', { repo: on.repo })), err, field(t('team.name'), name), field(t('team.repo'), repo), field(t('team.token'), key, t('team.tokenHelp')), h('label', { class: 'tick' }, rem, h('span', {}, t('team.remember'), h('span', { class: 'help' }, t('team.rememberHelp'))))], {
    actions: [on ? { label: t('team.disconnect'), run: () => { team.disconnect(); app.emit('save'); } } : { label: t('app.cancel') }, { label: t('team.connect'), main: true, run: async () => {
      err.hidden = true; const b = d.querySelector('[type=submit]'); b.disabled = true;
      try { await team.connect({ name: name.value, repo: repo.value, token: key.value || on?.token, remember: rem.checked }); } catch (e) { err.textContent = t('team.' + (['badKey', 'noRepo', 'noWrite', 'public', 'fill'].includes(e.code) ? e.code : 'offline')); err.hidden = false; return false; } finally { b.disabled = false; }
      key.value = ''; app.toast(t('team.connected', { repo: team.config().repo })); app.emit('save'); pull();
    } }],
  });
}
export default a => {
  a.on('share', share).on('team', connect).on('ready', () => { pull(true); setInterval(() => { if (!document.hidden) pull(true); }, 120e3); });
};

// The running editor: the open draft, saving, the checks, and the places where features plug in.
import { debounce, h, icon } from './dom.js';
import { store, pref } from './store.js';
import { t } from './i18n.js';
import { runChecks } from '../features/checks.js';

class App extends EventTarget {
  panels = []; draft = null; surface = null; results = []; words = 0; save = 'saved';
  on(types, fn) { for (const x of types.split(' ')) this.addEventListener(x, e => fn(e.detail)); return this; }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  /** A tab in the side panel: { id, icon, render(box), update?(why) }. Its name is t('tab.' + id). */
  panel(p) { this.panels.push(p); }

  async open(d) {
    await this.flush(); this.draft = d; pref.set('last', d.id); this.surface.pendingOf = () => this.draft.pending;
    this.surface.highlight('issue'); this.surface.highlight('focus'); this.surface.show(d); this.save = 'saved'; this.emit('open'); this.check.now();
  }
  /** Changes fields of the draft. `from` says who did it, so that input is not written back while it is being typed. */
  set(patch, from) {
    const d = this.draft, keys = Object.keys(patch).filter(k => JSON.stringify(d[k]) !== JSON.stringify(patch[k])); if (!keys.length) return;
    this.body.now(); Object.assign(d, patch); const s = this.surface;
    if (keys.includes('lang')) s.show(d);
    else if (from !== 'surface') {
      if (keys.includes('title')) s.title.textContent = d.title; if (keys.includes('intro')) s.intro.textContent = d.intro;
    }
    if (keys.some(k => ['title', 'author', 'banner', 'kind', 'pending'].includes(k))) s.frameInfo(d);
    this.touch(); this.emit('fields', { keys, from });
  }
  touch() { const d = this.draft; d.updated = new Date().toISOString(); d.dirty = true; this.save = 'saving'; this.emit('save'); this.store(); this.check(); }
  /** Reads the text back from the page into the draft. */
  body = debounce(() => { const d = this.draft; if (!d) return; const b = this.surface.html(); if (b === d.body) return; d.body = b; this.touch(); this.emit('body'); }, 250);
  store = debounce(async () => { const d = this.draft; if (!d) return; try { await store.put(structuredClone(d)); if (this.draft === d) this.save = 'saved'; } catch (e) { console.error('save', e); this.save = 'failed'; } this.emit('save'); }, 500);
  check = debounce(() => { if (!this.draft) return; const r = runChecks(this.draft, this.surface, p => this.set(p)); this.results = r.results; this.words = r.words; this.emit('checked'); }, 450);
  async flush() { if (!this.draft) return; this.body.now(); if (this.save !== 'saved') await this.store.now(); }

  // ---------- messages and dialogs
  toast(text, { label, act, ms = 4500 } = {}) {
    const box = document.getElementById('toasts'), e = h('div', { class: 'toast' }, h('span', {}, text), label && h('button', { type: 'button', class: 'btn small', onclick: () => { e.remove(); act(); } }, label));
    box.append(e); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => e.remove(), label ? 9000 : ms);
  }
  /** content: nodes. actions: [{ label, main, danger, run }] – run may return false to keep the dialog open. */
  dialog(title, content, { actions = [], wide, closed } = {}) {
    const main = actions.find(a => a.main);
    const go = async a => { const r = a.run ? await a.run() : true; if (r !== false) d.close(); };
    const d = h('dialog', { class: 'dlg' + (wide ? ' wide' : ''), 'aria-label': title },
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); if (main) go(main); } },
        h('header', {}, h('h2', {}, title), h('button', { type: 'button', class: 'ib', 'aria-label': t('app.close'), title: t('app.close'), onclick: () => d.close() }, icon('close'))),
        h('div', { class: 'dlg-body' }, content),
        actions.length ? h('footer', {}, actions.map(a => h('button', { type: a.main ? 'submit' : 'button', class: 'btn' + (a.main ? ' main' : '') + (a.danger ? ' danger' : ''), onclick: a.main ? null : () => go(a) }, a.label))) : null));
    d.addEventListener('close', () => { d.remove(); closed?.(); }); document.body.append(d); d.showModal(); d.querySelector('[autofocus]')?.focus(); return d;
  }
  ask(title, text, yes, danger) { return new Promise(ok => { let r = false; this.dialog(title, h('p', {}, text), { actions: [{ label: t('app.cancel') }, { label: yes, main: true, danger, run: () => { r = true; } }], closed: () => ok(r) }); }); }
}
export const app = new App();
/** A labelled form field. */
export const field = (label, input, help) => h('label', { class: 'field' }, h('span', { class: 'lab' }, label), input, help && h('span', { class: 'help' }, help));
export const btn = (label, onclick, { ic, cls = '', title, ...x } = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick, title, ...x }, ic && icon(ic, 16), label);
export const iconBtn = (ic, label, onclick, x = {}) => h('button', { type: 'button', class: 'ib', 'aria-label': label, title: label, onclick, ...x }, icon(ic));
export const contentDir = () => (app.draft?.lang === 'en' ? 'ltr' : 'rtl');

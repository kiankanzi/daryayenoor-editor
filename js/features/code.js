// Code: the finished code for the CMS, and the place to paste raw code taken from the CMS.
import { h, copyText, debounce } from '../core/dom.js';
import { app, btn } from '../core/app.js';
import { t, num } from '../core/i18n.js';
import { toCms, clean } from '../core/html.js';

let el, box, base = '';
export const code = (opts) => toCms(app.draft.body, { lang: app.draft.lang, ...opts });
export const reportText = rep => Object.entries(rep).map(([k, n]) => `${num(n)} ${t('rep.' + k)}`);
export const copied = async s => { const ok = await copyText(s); app.toast(t(ok ? 'app.copied' : 'app.copyFailed')); return ok; };
function fill() { if (!box?.isConnected) return; base = code({ pending: true }); el.ta.value = base; state(); }
function state() { const ch = el.ta.value !== base; el.use.disabled = !ch; el.reset.disabled = !ch; el.msg.hidden = !ch; }
export default a => a.panel({ id: 'code', icon: 'code', render(b) {
  box = b; el = { ta: h('textarea', { class: 'code', dir: 'ltr', spellcheck: 'false', 'aria-label': t('tab.code'), oninput: () => state() }), msg: h('p', { class: 'note', hidden: true }, t('code.changed')), rep: h('div', {}) };
  el.use = btn(t('code.paste'), () => { const c = clean(el.ta.value, { lang: app.draft.lang }), l = reportText(c.report); app.surface.do(() => app.surface.setHtml(c.html)); app.body.now(); app.toast(t('code.done')); fill(); el.rep.replaceChildren(...(l.length ? [h('h3', {}, t('code.report')), h('ul', { class: 'plain' }, l.map(x => h('li', {}, x)))] : [])); }, { cls: 'main' });
  el.reset = btn(t('code.reset'), fill);
  b.replaceChildren(h('p', { class: 'help' }, t('code.help')), el.msg, el.ta, h('div', { class: 'acts' }, el.use, el.reset, btn(t('code.copy'), () => { app.body.now(); copied(el.ta.value === base ? code() : el.ta.value); }, { ic: 'copy' })), el.rep, h('details', {}, h('summary', {}, t('code.how')), h('p', {}, t('code.howText')))); fill();
}, update: (l => why => { if (why === 'body' || why === 'fields') l(); })(debounce(() => { if (box?.isConnected && el.ta.value === base) fill(); }, 400)) });

// Interface language. Wording lives in js/lang/*.js; t('group.key', {n}) fills in {n}.
import fa from '../lang/fa.js';
import en from '../lang/en.js';
const D = { fa, en }; let cur = 'fa';
export const uiLang = () => cur;
export const setUiLang = l => { cur = D[l] ? l : 'fa'; document.documentElement.lang = cur; document.documentElement.dir = cur === 'fa' ? 'rtl' : 'ltr'; };
export const num = n => new Intl.NumberFormat(cur === 'fa' ? 'fa-IR' : 'en-GB', { useGrouping: n >= 10000 }).format(n);
export function t(key, vars) {
  const get = o => key.split('.').reduce((a, k) => a?.[k], o); const s = get(D[cur]) ?? get(D.en) ?? key;
  return typeof s !== 'string' ? s : s.replace(/\{(\w+)\}/g, (m, k) => vars?.[k] === undefined ? m : typeof vars[k] === 'number' ? num(vars[k]) : vars[k]);
}
export const when = iso => { const d = new Date(iso), m = Math.round((Date.now() - d) / 60000); const f = new Intl.RelativeTimeFormat(cur === 'fa' ? 'fa' : 'en', { numeric: 'auto' }); return m < 1 ? t('app.now') : m < 60 ? f.format(-m, 'minute') : m < 1440 ? f.format(-Math.round(m / 60), 'hour') : m < 43200 ? f.format(-Math.round(m / 1440), 'day') : new Intl.DateTimeFormat(cur === 'fa' ? 'fa-IR' : 'en-GB', { dateStyle: 'medium' }).format(d); };

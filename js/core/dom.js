// Small DOM helpers. Text always goes in as text, never as HTML.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'value') e.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden') e[k] = !!v;
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false).map(x => x instanceof Node ? x : String(x)));
  return e;
}
export const debounce = (fn, ms) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.now = (...a) => { clearTimeout(t); return fn(...a); }; f.cancel = () => clearTimeout(t); return f; };
export async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch { /* older browsers and http pages */ }
  const t = h('textarea', { value: s, style: 'position:fixed;top:0;left:0;opacity:0' }); document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* reported below */ } t.remove(); return ok;
}
export function download(name, text, type = 'application/json') {
  const u = URL.createObjectURL(new Blob([text], { type })); const a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
const P = { // 18px line icons
  undo: 'M4 7h7a4 4 0 0 1 0 8H8M4 7l3-3M4 7l3 3', redo: 'M14 7H7a4 4 0 0 0 0 8h3M14 7l-3-3M14 7l-3 3', bold: 'M5 3h5a3 3 0 0 1 0 6H5zM5 9h6a3 3 0 0 1 0 6H5z', italic: 'M8 3h6M4 15h6M11 3L7 15',
  ul: 'M7 4.5h8M7 9h8M7 13.5h8M3 4.5h.01M3 9h.01M3 13.5h.01', ol: 'M8 4.5h7M8 9h7M8 13.5h7M3 3v3M2.5 11h2l-2 3h2', link: 'M7.5 10.5l3-3M8 5l1.5-1.500a3 3 0 0 1 4.500 4.500L12.500 9.500M10 13l-1.500 1.500a3 3 0 0 1-4.500-4.500L5.500 8.500', unlink: 'M8 5l1.500-1.500a3 3 0 0 1 4.500 4.500L12.500 9.500M10 13l-1.500 1.500a3 3 0 0 1-4.500-4.500L5.500 8.500M3 3l12 12',
  ref: 'M3 3.500h4.500A1.500 1.500 0 0 1 9 5v10a1.500 1.500 0 0 0-1.500-1.500H3zM15 3.500h-4.500A1.500 1.500 0 0 0 9 5v10a1.500 1.500 0 0 1 1.500-1.500H15z', image: 'M2.500 3.500h13v11h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M11.500 6.500h.01', table: 'M2.500 3.500h13v11h-13zM2.500 7.500h13M2.500 11h13M7 7.500v7M11.500 7.500v7',
  button: 'M2.500 6a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2zM6 7.500h6M9 13.500v2', cta: 'M3 7.500v3h2.500l5.500 3.500V4L5.500 7.500zM5.500 10.500l1 4h1.500M13.500 6.500a3.500 3.500 0 0 1 0 5', box: 'M3 3h12v12H3zM3 3v12M6 7h6M6 10h4', video: 'M2.500 4h13v10h-13zM7.500 6.800v4.400l3.700-2.200z', toc: 'M3 4h12M6 7.500h9M6 11h9M3 14.500h12M3 7.500h.01M3 11h.01', quote: 'M4 11V8a3 3 0 0 1 3-3M4 8.500h3V12H4zM11 11V8a3 3 0 0 1 3-3M11 8.500h3V12h-3z',
  hr: 'M2.500 9h13M5 5h8M5 13h8', zwnj: 'M9 3v12M6 6l3-3 3 3M6 12l3 3 3-3M2.500 9h3M12.500 9h3', clear: 'M4 4h9M8.500 4L7 11M3 15h7M11.500 11.500l4 4M15.500 11.500l-4 4', tidy: 'M3 15l7.500-7.500M12 2.500l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8zM14.500 11l.5 1.500 1.500.5-1.500.5-.5 1.500-.5-1.500-1.500-.5 1.500-.5z',
  search: 'M8 13A5 5 0 1 0 8 3a5 5 0 0 0 0 10zM12 12l3.500 3.500', copy: 'M6 6h9v9H6zM3 12V3h9', check: 'M3.500 9.500l3.500 3.500 7.500-8', close: 'M4 4l10 10M14 4L4 14', up: 'M9 14V4M5 8l4-4 4 4', down: 'M9 4v10M5 10l4 4 4-4', trash: 'M3.500 5h11M7 5V3h4v2M5 5l.7 10h6.600L13 5', desktop: 'M2.500 3.500h13v9h-13zM6 15.500h6', phone: 'M5.500 2.500h7v13h-7zM8.500 13.500h1',
  cloud: 'M5 14a3 3 0 0 1-.3-6A4.500 4.500 0 0 1 13.300 7 3.500 3.500 0 0 1 13 14z', folder: 'M2.500 4.500h4.500l1.500 2h7v8h-13z', google: 'M14.500 9H9.500M14.300 9a5.300 5.300 0 1 1-1.600-3.800', details: 'M3 4h12M3 9h12M3 14h7', code: 'M6.500 5L2.500 9l4 4M11.500 5l4 4-4 4', send: 'M9 12V3M5.500 6.500L9 3l3.500 3.500M3 11v4h12v-4', plus: 'M9 3.500v11M3.500 9h11',
};
export function icon(name, size = 18) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 18 18'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); s.classList.add('ico');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', P[name] || ''); s.append(p); return s;
}

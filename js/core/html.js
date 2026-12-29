// HTML in and out. clean() keeps only what the CMS filter keeps (measured on the live CKEditor 4.4.7),
// and reports everything it changed. toCms() turns the editor's content into the code to paste in Source view.
import { ZW } from './text.js';
import { blockId, draw, read } from './blocks.js';

const DROP = new Set('SCRIPT STYLE META LINK TITLE HEAD OBJECT EMBED APPLET NOSCRIPT TEMPLATE SVG MATH INPUT SELECT TEXTAREA AUDIO CANVAS BASE'.split(' '));
const INLINE = { B: 'strong', STRONG: 'strong', I: 'em', EM: 'em', CITE: 'em', U: 'u', S: 's', STRIKE: 's', DEL: 's', SUB: 'sub', SUP: 'sup' };
const BLOCK = new Set('P H2 H3 H4 UL OL TABLE BLOCKQUOTE HR DIV'.split(' '));
const SITE = 'https://daryayenoorclinic.com'; // pictures with a short address belong to the site
export const BOXES = { tip: 'alert alert-primary', warn: 'alert alert-warning', summary: 'bg-light border rounded p-3 mb-4' };
export const TOC = 'article-toc bg-light border rounded p-3 mb-4';
export const IMG = 'img-fluid d-block mx-auto rounded';
export const BTN = { primary: 'btn btn-primary', outline: 'btn btn-outline-primary' };
const VIDEO = /^https:\/\/(www\.)?(aparat\.com|youtube\.com|youtube-nocookie\.com|google\.com\/maps|player\.vimeo\.com)\//;

export function safeHref(u) {
  u = (u || '').trim(); if (!u) return '';
  if (/^(#|\/(?!\/))/.test(u)) return u;
  if (/^\/\//.test(u)) u = 'https:' + u;
  try { const x = new URL(u); return /^(https?|mailto|tel):$/.test(x.protocol) ? u : ''; } catch { return /^[\w\u0600-\u06ff.-]+\.[a-z]{2,}(\/|$)/i.test(u) ? 'https://' + u : ''; }
}
const isBox = e => { const c = ' ' + (e.getAttribute('class') || '') + ' '; if (/ article-toc /.test(c)) return 'toc'; if (/ alert /.test(c)) return / alert-(warning|danger) /.test(c) ? 'warn' : 'tip'; if (/ bg-light /.test(c) && / border /.test(c)) return 'summary'; return null; };
export const boxType = isBox;

export function clean(html, { lang = 'fa' } = {}) {
  const src = new DOMParser().parseFromString('<!doctype html><body>' + (html || ''), 'text/html');
  const doc = document.implementation.createHTMLDocument(''), rep = {};
  const hit = (k, n = 1) => { rep[k] = (rep[k] || 0) + n; };
  const mk = (t, kids = [], attrs = {}) => { const e = doc.createElement(t); for (const k in attrs) if (attrs[k]) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
  const blockish = n => n.nodeType === 1 && BLOCK.has(n.tagName);
  const hasStuff = n => n.nodeType === 3 ? /[^\s\u200b-\u200f\ufeff]/.test(n.data) : n.nodeType === 1 && (/^(IMG|IFRAME|HR)$/.test(n.tagName) || [...n.childNodes].some(hasStuff));
  const dirOf = e => { const d = (e.getAttribute('dir') || '').toLowerCase(); return (d === 'ltr' && lang !== 'en') || (d === 'rtl' && lang === 'en') ? d : ''; };
  const kids = e => [...e.childNodes].flatMap(conv);
  /** Loose text and inline tags become paragraphs; blocks stay blocks. */
  const wrap = (nodes, tag = 'p', attrs = {}) => {
    const out = []; let run = [];
    const flush = () => {
      while (run.length && run[0].nodeName === 'BR') run.shift(); while (run.length && run.at(-1).nodeName === 'BR') run.pop();
      if (run.some(hasStuff)) out.push(mk(tag, run, attrs)); else if (run.length && tag === 'p') hit('empty'); run = [];
    };
    for (const n of nodes) if (blockish(n)) { flush(); out.push(n); } else run.push(n);
    flush(); return out;
  };
  const inlineOnly = nodes => nodes.flatMap((n, i) => blockish(n) && !/^(UL|OL|TABLE)$/.test(n.tagName) ? [...(i ? [mk('br')] : []), ...inlineOnly([...n.childNodes])] : [n]);
  function conv(n) {
    if (n.nodeType === 3) { let s = n.data; const nb = (s.match(/\u00a0/g) || []).length; if (nb) { hit('nbsp', nb); s = s.replace(/\u00a0/g, ' '); } s = s.replace(/[\u200b\ufeff]/g, '').replace(/[\t\r\n]+/g, ' ').replace(new RegExp(ZW + '{2,}', 'g'), ZW); return s ? [doc.createTextNode(s)] : []; }
    if (n.nodeType !== 1) return [];
    const T = n.tagName.toUpperCase();
    if (n.hasAttribute('data-ui')) return [];
    if (DROP.has(T)) { if (T !== 'META' && T !== 'LINK') hit(T === 'STYLE' || T === 'SCRIPT' ? 'code' : 'dropped'); return []; }
    const st = (n.getAttribute('style') || '').toLowerCase();
    if (INLINE[T]) { const k = kids(n); if (!k.some(hasStuff)) return k; if (k.some(blockish)) return k; return [mk(INLINE[T], k)]; }
    if (/^H[1-6]$/.test(T)) {
      if (T === 'H1') hit('h1'); const tag = T === 'H1' ? 'h2' : +T[1] > 4 ? 'h4' : T.toLowerCase();
      const k = kids(n).flatMap(x => x.nodeName === 'STRONG' ? [...x.childNodes] : [x]); const w = wrap(k, tag); if (!w.length) hit('emptyHeading'); return w;
    }
    switch (T) {
      case 'BR': return [mk('br')];
      case 'HR': return [mk('hr')];
      case 'P': { const k = kids(n); if (/text-align:\s*(center|right|left)/.test(st)) hit('align'); return wrap(k, 'p', { dir: dirOf(n) }); }
      case 'SPAN': case 'FONT': {
        const k = kids(n); if (/font-size/.test(st)) hit('fontSize'); if (/(^|[^-])color|background/.test(st) || n.hasAttribute('color')) hit('colour'); if (/font-family/.test(st) || n.hasAttribute('face')) hit('fontFamily');
        if (!k.some(hasStuff) || k.some(blockish)) return k;
        let r = k; if (/font-weight:\s*(bold|[6-9]00)/.test(st)) r = [mk('strong', r)]; if (/font-style:\s*italic/.test(st)) r = [mk('em', r)];
        const d = dirOf(n); return d ? [mk('span', r, { dir: d })] : r;
      }
      case 'A': {
        const k = kids(n), raw = n.getAttribute('href'), href = safeHref(raw);
        if (!href) { if (raw) hit('badLink'); return k; } if (!k.some(hasStuff)) { hit('emptyLink'); return []; }
        const cls = / btn /.test(' ' + (n.getAttribute('class') || '') + ' ') ? (/outline/.test(n.className) ? BTN.outline : BTN.primary) : '';
        const at = { href, title: n.getAttribute('title') || '', target: n.getAttribute('target') === '_blank' ? '_blank' : '', rel: (n.getAttribute('rel') || '').replace(/[^\w\s-]/g, '').trim(), class: cls };
        if (!k.some(blockish)) return [mk('a', k, at)];
        // a link around whole paragraphs: put the link inside each one instead
        return k.map(x => { if (blockish(x) && /^(P|H\d)$/.test(x.tagName)) x.append(mk('a', [...x.childNodes], at)); return x; });
      }
      case 'IMG': {
        const s = (n.getAttribute('src') || '').trim(), pend = n.getAttribute('data-pending');
        if (!pend && !/^(https?:)?\/\//i.test(s) && !s.startsWith('/')) { hit(/^data:/.test(s) ? 'dataImage' : 'badImage'); if (!/^data:image\/(png|jpe?g|webp|gif)/i.test(s)) return []; }
        if (n.hasAttribute('width') || n.hasAttribute('height') || /(width|height):/.test(st)) hit('imageSize');
        return [mk('img', [], { src: pend ? '' : /^\/\//.test(s) ? 'https:' + s : s.startsWith('/') ? SITE + s : s, alt: n.getAttribute('alt') || '', title: n.getAttribute('title') || '', class: IMG, 'data-pending': pend })];
      }
      case 'IFRAME': { let s = n.getAttribute('src') || ''; if (/^\/\//.test(s)) s = 'https:' + s; s = s.replace(/^http:/, 'https:'); if (!VIDEO.test(s)) { hit('iframe'); return []; } return [mk('div', [mk('iframe', [], { src: s, title: n.getAttribute('title') || 'video' })], { class: 'ratio ratio-16x9 mb-4' })]; }
      case 'UL': case 'OL': {
        const out = mk(T.toLowerCase());
        for (const c of n.childNodes) {
          if (c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName)) { const sub = conv(c); if (sub.length) (out.lastElementChild || out.appendChild(mk('li'))).append(...sub); continue; }
          const k = c.nodeName === 'LI' ? inlineOnly(kids(c)) : c.nodeType === 1 || /\S/.test(c.data || '') ? inlineOnly(conv(c)) : [];
          if (k.some(hasStuff)) out.append(mk('li', k)); else if (c.nodeName === 'LI') hit('empty');
        }
        return out.children.length ? [out] : [];
      }
      case 'LI': return wrap(kids(n));
      case 'TABLE': {
        const rows = [...n.rows].filter(r => r.closest('table') === n); if (!rows.length) return [];
        const head = mk('thead'), body = mk('tbody'), cap = n.caption && conv2inline(n.caption);
        rows.forEach((r, i) => {
          const isHead = r.parentNode.tagName === 'THEAD' || (i === 0 && r.cells.length > 0 && [...r.cells].every(c => c.tagName === 'TH'));
          const tr = mk('tr', [...r.cells].map(c => { const th = isHead || c.tagName === 'TH'; const at = { colspan: +c.getAttribute('colspan') > 1 ? c.getAttribute('colspan') : '', rowspan: +c.getAttribute('rowspan') > 1 ? c.getAttribute('rowspan') : '', scope: th ? (isHead ? 'col' : 'row') : '' }; return mk(th ? 'th' : 'td', conv2inline(c), at); }));
          (isHead && !body.children.length ? head : body).append(tr);
        });
        const t = mk('table', [...(cap && cap.some(hasStuff) ? [mk('caption', cap)] : []), ...(head.children.length ? [head] : []), ...(body.children.length ? [body] : [])], { class: 'table table-bordered' });
        return [mk('div', [t], { class: 'table-responsive mb-4' })];
      }
      case 'BLOCKQUOTE': { const k = wrap(kids(n)); return k.length ? [mk('blockquote', k)] : []; }
      case 'DIV': {
        const c = ' ' + (n.getAttribute('class') || '') + ' ', b = isBox(n);
        if (b === 'toc') return [mk('div', [], { class: TOC })];
        if (blockId(n)) { const x = doc.createElement('template'); x.innerHTML = draw(blockId(n), read(n, lang), lang); return [x.content.firstElementChild]; } // drawn afresh from its texts
        const k = wrap(kids(n));
        if (b) return k.length ? [mk('div', k, { class: BOXES[b] })] : [];
        if (/ (ratio|table-responsive) /.test(c)) return k;
        return k;
      }
      default: if (/:/.test(T) || !/^(FIGURE|FIGCAPTION|SECTION|ARTICLE|MAIN|HEADER|FOOTER|ASIDE|NAV|CENTER|DETAILS|SUMMARY|BODY|TBODY|TR|TD|DL|DT|DD|ADDRESS|PRE)$/.test(T)) return kids(n); return wrap(kids(n));
    }
  }
  function conv2inline(e) { return inlineOnly(kids(e)).filter((x, i, a) => !(x.nodeName === 'BR' && (i === 0 || i === a.length - 1))); }
  const root = doc.createElement('div'); root.append(...wrap([...src.body.childNodes].flatMap(conv)));
  // whitespace: none at the edges of blocks, single inside; bold/links joined
  for (const b of root.querySelectorAll('p,h2,h3,h4,li,td,th,caption')) {
    b.normalize(); const w = doc.createTreeWalker(b, 4), t = []; while (w.nextNode()) t.push(w.currentNode); t.forEach(x => { x.data = x.data.replace(/ {2,}/g, ' '); });
    if (t[0] && !t[0].previousSibling && t[0].parentNode === b) t[0].data = t[0].data.replace(/^ +/, ''); const l = t.at(-1); if (l && !l.nextSibling && l.parentNode === b) l.data = l.data.replace(/ +$/, '');
  }
  for (const e of [...root.querySelectorAll('strong,em,u,s')]) { const p = e.previousSibling; if (p && p.nodeType === 1 && p.tagName === e.tagName) { p.append(...e.childNodes); e.remove(); } }
  return { html: root.innerHTML, report: rep };
}

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const headingsOf = root => [...root.querySelectorAll('h2,h3,h4')].filter(x => !x.closest('.article-toc'));
/** Code for the CMS: clean, one block per line, contents list and jump targets filled in, text size matching older articles. */
export function toCms(html, { lang = 'fa', size = 16, tocTitle, pending = false } = {}) {
  const d = new DOMParser().parseFromString('<body>' + clean(html, { lang }).html, 'text/html'), b = d.body;
  if (!pending) for (const i of b.querySelectorAll('img[data-pending]')) { const p = i.closest('p'); i.remove(); if (p && !p.textContent.trim() && !p.querySelector('img')) p.remove(); } // not uploaded yet
  const tocs = [...b.querySelectorAll('.article-toc')];
  tocs.slice(1).forEach(x => x.remove());
  if (tocs[0]) {
    const hs = [...b.querySelectorAll('h2')];
    if (!hs.length) tocs[0].remove(); else {
      const ul = d.createElement('ul');
      hs.forEach((x, i) => { const id = 'section-' + (i + 1); const a = d.createElement('a'); a.id = id; a.setAttribute('name', id); a.append(...x.childNodes); x.append(a); const li = d.createElement('li'), l = d.createElement('a'); l.setAttribute('href', '#' + id); l.textContent = x.textContent.trim(); li.append(l); ul.append(li); });
      const p = d.createElement('p'), s = d.createElement('strong'); s.textContent = tocTitle || { fa: 'در این مقاله می‌خوانید', ar: 'في هذا المقال', en: 'In this article' }[lang]; p.append(s); tocs[0].replaceChildren(p, ul);
    }
  }
  const pretty = (e, ind) => {
    if (e.nodeType === 3) return /\S/.test(e.data) ? ind + esc(e.data.trim()) : '';
    if (/^(DIV|UL|OL|TABLE|THEAD|TBODY|TR|BLOCKQUOTE)$/.test(e.tagName) && !blockId(e) && e.children.length && ![...e.childNodes].some(x => x.nodeType === 3 && /\S/.test(x.data))) { const open = e.cloneNode(false).outerHTML.replace(/<\/\w+>$/, ''); return ind + open + '\n' + [...e.childNodes].map(x => pretty(x, ind + '  ')).filter(Boolean).join('\n') + '\n' + ind + `</${e.tagName.toLowerCase()}>`; }
    return ind + e.outerHTML;
  };
  const out = [...b.childNodes].map(x => pretty(x, '')).filter(Boolean).join('\n');
  return (size && out ? `<div style="font-size:${size}px">\n${out}\n</div>` : out).replace(/&nbsp;/g, ' ');
}
export const plain = html => { const d = new DOMParser().parseFromString('<body>' + html, 'text/html'); for (const x of d.querySelectorAll('p,h1,h2,h3,h4,li,td,th,div,br')) x.append('\n'); return d.body.textContent.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(); };

// The writing surface: the site's real article page inside a frame, with the title, summary and text editable in place.
import { clean, toCms, BOXES, TOC, IMG, BTN, boxType, headingsOf } from '../core/html.js';
import { KINDS, HOSTS } from '../core/site.js';
import { fixText, ZW } from '../core/text.js';
import { blockId, draw } from '../core/blocks.js';

const TEXT = 'P,H2,H3,H4';
const LABEL = {
  fa: { by: 'نویسنده :', date: 'تاریخ انتشار:', home: 'صفحه اصلی' },
  en: { by: 'Author :', date: 'Release date:', home: 'Home' },
  ar: { by: 'المؤلف :', date: 'تاريخ الإصدار:', home: 'الصفحة الرئيسية' },
};
const TOC_TITLE = { fa: 'در این مقاله می‌خوانید', ar: 'في هذا المقال', en: 'In this article' };
const encUrl = s => { try { return encodeURI(decodeURI(s)); } catch { return s; } };

export class Surface extends EventTarget {
  constructor(frame, hints) { super(); this.frame = frame; this.hints = hints; this.stack = []; this.at = -1; this.object = null; this.pendingOf = () => ({}); }

  async ready() {
    await new Promise(r => { this.frame.addEventListener('load', r, { once: true }); this.frame.src = 'site/page.html'; });
    this.doc = this.frame.contentDocument; this.win = this.frame.contentWindow;
    this.root = this.doc.getElementById('body'); this.title = this.doc.getElementById('title'); this.intro = this.doc.getElementById('intro');
    if (this.title.contentEditable !== 'plaintext-only') for (const e of [this.title, this.intro]) e.contentEditable = 'true';
    this.doc.execCommand('defaultParagraphSeparator', false, 'p'); this.doc.execCommand('styleWithCSS', false, false);
    this.#wire();
    await Promise.race([this.doc.fonts.ready, new Promise(r => setTimeout(r, 4000))]);
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  // ---------- showing a draft
  show(d) {
    this.lang = d.lang;
    const html = this.doc.documentElement; html.lang = d.lang; html.dir = d.lang === 'en' ? 'ltr' : 'rtl'; this.doc.body.style.direction = html.dir;
    if (this.title.textContent !== d.title) this.title.textContent = d.title;
    if (this.intro.textContent !== d.intro) this.intro.textContent = d.intro;
    this.title.dataset.hint = this.hints('title'); this.intro.dataset.hint = this.hints('intro');
    this.root.style.fontSize = '16px'; this.last = null;
    this.frameInfo(d); this.setHtml(d.body); this.stack = []; this.at = -1; this.record();
  }
  frameInfo(d) {
    const L = LABEL[d.lang], $ = i => this.doc.getElementById(i), sep = d.lang === 'en' ? '›' : '‹';
    const li = (t, c) => { const e = this.doc.createElement('li'); if (c) e.className = c; e.textContent = t; return e; };
    $('byLabel').textContent = L.by; $('by').textContent = d.author || '…'; $('dateLabel').textContent = L.date;
    $('date').textContent = new Intl.DateTimeFormat(d.lang === 'en' ? 'en-GB' : 'fa-IR-u-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    $('crumbs').replaceChildren(li(L.home), li(sep, 'separator'), li(KINDS[d.kind].crumb[d.lang]), li(sep, 'separator'), li(d.title || '…', 'active'));
    const src = d.pending?.banner?.data || d.banner || '';
    this.doc.querySelector('.page-banner').style.backgroundImage = src ? `url("${encUrl(src).replace(/"/g, '%22')}")` : 'none';
  }
  setHtml(html) { this.object = null; this.root.innerHTML = html || '<p><br></p>'; this.#dress(); }

  /** Things that exist only on screen: pictures waiting for upload, the live contents list, an empty line to type in. */
  #dress() {
    const pend = this.pendingOf(), mk = t => this.doc.createElement(t);
    for (const i of this.root.querySelectorAll('img[data-pending]')) { const p = pend[i.dataset.pending]; if (p && i.getAttribute('src') !== p.data) i.src = p.data; }
    for (const t of this.root.querySelectorAll('.article-toc,.ratio,.cta-box')) t.contentEditable = 'false';
    const toc = this.root.querySelector('.article-toc');
    if (toc) {
      const p = mk('p'), s = mk('strong'), ul = mk('ul'); s.textContent = TOC_TITLE[this.lang]; p.append(s);
      for (const x of headingsOf(this.root)) if (x.tagName === 'H2') { const li = mk('li'), a = mk('a'); a.textContent = x.textContent; a.setAttribute('href', '#'); li.append(a); ul.append(li); }
      if (toc.textContent !== p.textContent + ul.textContent || !toc.children.length) toc.replaceChildren(p, ul);
    }
    if (!this.root.children.length) this.root.innerHTML = '<p><br></p>';
    const l = this.root.lastElementChild; if (!l || !/^(P|H\d|UL|OL)$/.test(l.tagName)) this.root.append(this.#p());
    this.root.firstElementChild.dataset.hint = this.hints('body');
  }
  #p() { const p = this.doc.createElement('p'); p.append(this.doc.createElement('br')); return p; }
  html() { return clean(this.root.innerHTML, { lang: this.lang }).html; }

  // ---------- undo
  #path(n, o) { const p = []; while (n && n !== this.root) { p.unshift([...n.parentNode.childNodes].indexOf(n)); n = n.parentNode; } return n ? [p, o] : null; }
  #node([p, o]) { let n = this.root; for (const i of p) { if (!n.childNodes[i]) break; n = n.childNodes[i]; } return [n, Math.min(o, n.nodeType === 3 ? n.length : n.childNodes.length)]; }
  record() {
    const html = this.root.innerHTML.replace(/ data-sel(="")?/g, ''), r = this.range(), sel = r && [this.#path(r.startContainer, r.startOffset), this.#path(r.endContainer, r.endOffset)];
    if (this.stack[this.at]?.html === html) { if (sel) this.stack[this.at].sel = sel; return; }
    this.stack.length = this.at + 1; this.stack.push({ html, sel }); if (this.stack.length > 150) this.stack.shift(); this.at = this.stack.length - 1;
  }
  step(n) {
    this.record(); const s = this.stack[this.at + n]; if (!s) return;
    this.at += n; this.object = null; this.root.innerHTML = s.html; this.#dress();
    if (s.sel?.[0]) try { this.#reselect(...this.#node(s.sel[0]), ...this.#node(s.sel[1] || s.sel[0])); } catch { /* that place is gone */ }
    this.emit('change'); this.emit('select');
  }
  /** Runs one change as a single undo step. */
  do(fn) { this.record(); const r = fn(); this.#dress(); this.record(); this.emit('change'); this.emit('select'); return r; }

  // ---------- selection
  range() {
    const s = this.win.getSelection();
    if (s.rangeCount) { const r = s.getRangeAt(0); if (this.root.contains(r.commonAncestorContainer)) { this.last = r.cloneRange(); return r; } }
    return this.last && this.root.contains(this.last.commonAncestorContainer) ? this.last : null;
  }
  select(r) { this.root.focus({ preventScroll: true }); const s = this.win.getSelection(); s.removeAllRanges(); s.addRange(r); this.last = r.cloneRange(); }
  #reselect(a, ao, b, bo) { const x = this.doc.createRange(); x.setStart(a, ao); x.setEnd(b, bo); this.select(x); }
  /** Remembers the selection while blocks are rebuilt around it; a place in an element that is replaced is found again by its neighbour. */
  #keep(r) {
    const at = (n, o) => ({ n, o, next: n.childNodes[o], prev: n.childNodes[o - 1] }), i = c => [...c.parentNode.childNodes].indexOf(c), on = n => n && this.root.contains(n);
    const back = p => (on(p.n) ? [p.n, Math.min(p.o, p.n.nodeType === 3 ? p.n.length : p.n.childNodes.length)] : on(p.next) ? [p.next.parentNode, i(p.next)] : on(p.prev) ? [p.prev.parentNode, i(p.prev) + 1] : null);
    const a = at(r.startContainer, r.startOffset), z = at(r.endContainer, r.endOffset); return () => { const x = back(a); if (x) this.#reselect(...x, ...(back(z) || x)); };
  }
  caretIn(el, end = true) { const r = this.doc.createRange(); r.selectNodeContents(el); r.collapse(!end); this.select(r); }
  #after(node) { const x = this.doc.createRange(); x.setStartAfter(node); x.collapse(true); this.select(x); }
  near(sel, n = this.range()?.startContainer) { const e = n?.nodeType === 1 ? n : n?.parentElement; const x = e?.closest(sel); return x && x !== this.root && this.root.contains(x) ? x : null; }
  top(n = this.object || this.range()?.startContainer) { while (n && n.parentNode !== this.root) n = n.parentNode; return n; }
  text() { const r = this.range(); return r && !r.collapsed ? r.toString().trim() : ''; }
  textBlocks() {
    const r = this.range(); if (!r) return [];
    const all = [...this.root.querySelectorAll('p,h2,h3,h4,li')].filter(b => !b.closest('.article-toc') && r.intersectsNode(b) && (b.tagName !== 'LI' || [...b.childNodes].some(c => !/^(UL|OL)$/.test(c.nodeName) && r.intersectsNode(c))));
    return all.length ? all : [this.near('p,h2,h3,h4,li')].filter(Boolean);
  }
  state() {
    const o = this.object, q = c => { try { return this.doc.queryCommandState(c); } catch { return false; } };
    let box = null; if (!o) for (let e = this.near('*'); e && e !== this.root; e = e.parentElement) if (e.tagName === 'DIV' && boxType(e)) { box = e; break; }
    const a = o?.closest?.('a') || (o ? null : this.near('a')), btn = a?.classList.contains('btn');
    return {
      object: o, block: (o ? null : this.near('h2,h3,h4,p,li'))?.tagName?.toLowerCase() || '', bold: q('bold'), italic: q('italic'), list: this.near('ul,ol')?.tagName,
      link: a && !btn ? a : null, button: btn ? a : null, quote: !!this.near('blockquote'), box, boxType: box && boxType(box), table: o ? null : this.near('table'), canUndo: this.at > 0, canRedo: this.at < this.stack.length - 1,
    };
  }
  pick(el) { if (el === this.object) return; this.root.querySelectorAll('[data-sel]').forEach(x => x.removeAttribute('data-sel')); this.object = el; if (el) el.setAttribute('data-sel', ''); this.emit('select'); }

  // ---------- text commands
  mark(cmd) { const r = this.range(); if (r) this.select(r); this.do(() => this.doc.execCommand(cmd)); }
  format(tag) {
    this.do(() => {
      const r = this.range(); if (!r) return; const back = this.#keep(r);
      for (const b of this.textBlocks()) { if (b.tagName === 'LI' || b.closest('td,th')) continue; const n = this.doc.createElement(tag); n.append(...b.childNodes); b.replaceWith(n); }
      back();
    });
  }
  list(tag) {
    this.do(() => {
      const cur = this.near('ul,ol'), r = this.range(); if (!r) return; const back = this.#keep(r);
      if (cur && cur.tagName === tag.toUpperCase()) { const li = this.textBlocks().filter(x => x.parentNode === cur); this.#unlist(cur, li.length ? li : [...cur.children]); }
      else if (cur) { const n = this.doc.createElement(tag); n.append(...cur.childNodes); cur.replaceWith(n); }
      else {
        const bs = this.textBlocks().filter(b => !b.closest('td,th')); if (!bs.length) return;
        const n = this.doc.createElement(tag); bs[0].before(n);
        for (const b of bs) { const li = this.doc.createElement('li'); li.append(...b.childNodes); n.append(li); b.remove(); }
      }
      back();
    });
  }
  #unlist(list, items) {
    const parentLi = list.parentElement.closest('li'), rest = this.doc.createElement(list.tagName); let past = false, after = list;
    for (const li of [...list.children]) { if (items.includes(li)) past = true; else if (past) rest.append(li); }
    for (const li of items) {
      if (parentLi) { (after === list ? parentLi : after).after(li); after = li; continue; }
      const subs = [...li.children].filter(c => /^(UL|OL)$/.test(c.tagName)), p = this.doc.createElement('p');
      p.append(...[...li.childNodes].filter(c => !subs.includes(c))); if (!p.childNodes.length) p.append(this.doc.createElement('br'));
      after.after(p); after = p; for (const s of subs) { after.after(s); after = s; } li.remove();
    }
    if (rest.children.length) parentLi ? after.append(rest) : after.after(rest);
    if (!list.children.length) list.remove();
  }
  indent(dir) {
    const li = this.near('li'); if (!li) return;
    this.do(() => {
      const back = this.#keep(this.range());
      if (dir > 0) { const prev = li.previousElementSibling; if (!prev) return; let sub = [...prev.children].find(c => /^(UL|OL)$/.test(c.tagName)); if (!sub) prev.append(sub = this.doc.createElement(li.parentNode.tagName)); sub.append(li); }
      else this.#unlist(li.parentNode, [li]);
      back();
    });
  }
  insertText(s) { const r = this.range(); if (r) this.select(r); this.doc.execCommand('insertText', false, s); }
  clearFormat() { this.do(() => this.doc.execCommand('removeFormat')); }

  // ---------- inserting
  /** Puts ready-made blocks after the current one. split (used for pasting) puts them exactly at the caret, inside a paragraph if need be. */
  insertBlocks(html, split = false) {
    return this.do(() => {
      const t = this.doc.createElement('template'); t.innerHTML = clean(html, { lang: this.lang }).html;
      const nodes = [...t.content.childNodes]; if (!nodes.length) return null;
      const r = this.range(), cell = this.object || !split ? null : this.near('td,th,li');
      if (cell) { // inside a cell or a list line only running text fits
        const f = this.doc.createDocumentFragment();
        nodes.forEach((n, i) => { if (i) f.append(this.doc.createElement('br')); f.append(...(/^(P|H\d)$/.test(n.tagName) ? [...n.childNodes] : [this.doc.createTextNode(n.textContent)])); });
        const last = f.lastChild; r.deleteContents(); r.insertNode(f); if (last) this.#after(last); return nodes;
      }
      if (split && r && !this.object && !r.collapsed) r.deleteContents();
      const at = this.top();
      if (!at) this.root.append(...nodes);
      else if (split && !this.object && at.matches(TEXT)) {
        const tail = this.doc.createRange(); tail.setStart(r.startContainer, r.startOffset); tail.setEnd(at, at.childNodes.length); const f = tail.extractContents();
        at.after(...nodes); if (f.textContent.trim()) { const n = at.cloneNode(false); n.append(f); nodes.at(-1).after(n); }
        if (!at.textContent.trim() && !at.querySelector('img')) at.remove();
      } else { at.after(...nodes); if (!this.object && at.matches(TEXT) && !at.textContent.trim() && !at.querySelector('img')) at.remove(); }
      const last = nodes.at(-1); this.object = null;
      if (last.matches(TEXT + ',UL,OL')) this.caretIn(last.querySelector('li:last-child') || last);
      else { let n = last.nextElementSibling; if (!n || !n.matches(TEXT)) last.after(n = this.#p()); this.caretIn(n, false); }
      return nodes;
    });
  }
  /** Places one element as its own block; an empty line is replaced. */
  #place(el) { const at = this.top(); if (!at) this.root.append(el); else if (!this.object && at.matches('p') && !at.textContent.trim() && !at.querySelector('img')) at.replaceWith(el); else at.after(el); this.object = null; }
  link({ href, title, target, rel, text }) {
    return this.do(() => {
      const set = a => { a.setAttribute('href', href); for (const [k, v] of Object.entries({ title, target, rel })) v ? a.setAttribute(k, v) : a.removeAttribute(k); return a; };
      const cur = this.object?.closest?.('a') || (this.object ? null : this.near('a'));
      if (cur) { set(cur); if (text && !cur.querySelector('img')) cur.textContent = text; return cur; }
      const a = set(this.doc.createElement('a'));
      if (this.object?.tagName === 'IMG') { this.object.before(a); a.append(this.object); return a; }
      if (!this.range()) this.caretIn(this.root.lastElementChild);
      const r = this.range(), B = 'p,h2,h3,h4,li,td,th';
      if (!r.collapsed && this.near(B, r.startContainer) === this.near(B, r.endContainer) && r.toString().trim()) {
        const f = r.extractContents(); f.querySelectorAll('a').forEach(x => x.replaceWith(...x.childNodes)); a.append(f);
        // the link holds the words only; spaces around them stay outside
        const lead = /^\s*/.exec(a.textContent)[0], tail = /\s*$/.exec(a.textContent)[0], w = this.doc.createTreeWalker(a, 4), t = []; while (w.nextNode()) t.push(w.currentNode);
        if (lead) t[0].data = t[0].data.replace(/^\s+/, ''); if (tail) t.at(-1).data = t.at(-1).data.replace(/\s+$/, '');
        r.insertNode(a); if (lead) a.before(lead); if (tail) a.after(tail);
      } else {
        r.collapse(false); a.textContent = text || title || href; r.insertNode(a);
        const p = a.previousSibling, n = a.nextSibling;
        if (p?.nodeType === 3 && /[^\s(«]$/.test(p.data)) a.before(' '); if (n?.nodeType === 3 && /^[\p{L}\p{N}]/u.test(n.data)) a.after(' ');
        if (n?.nodeName === 'BR' && !n.nextSibling) n.remove();
      }
      this.#after(a); return a;
    });
  }
  linkRange(range, item) { this.object = null; this.select(range); return this.link({ href: item.url, title: item.title }); }
  unlink() { this.do(() => { const a = this.object?.closest?.('a') || this.near('a'); if (a) a.replaceWith(...a.childNodes); }); }
  box(type) {
    this.do(() => {
      const st = this.state();
      if (st.box) { if (!type) st.box.replaceWith(...st.box.childNodes); else st.box.className = BOXES[type]; return; }
      const bs = [...new Set(this.textBlocks().map(b => this.top(b)))].filter(b => b && !boxType(b)), d = this.doc.createElement('div'); d.className = BOXES[type];
      if (bs.length) { bs[0].before(d); d.append(...bs); } else { d.append(this.#p()); this.root.append(d); }
      this.caretIn(d.lastElementChild);
    });
  }
  quote() {
    this.do(() => {
      const q = this.near('blockquote'); if (q) { q.replaceWith(...q.childNodes); return; }
      const bs = this.textBlocks().filter(b => b.parentNode === this.root); if (!bs.length) return;
      const e = this.doc.createElement('blockquote'); bs[0].before(e); e.append(...bs); this.caretIn(e.lastElementChild);
    });
  }
  button({ href, text, style = 'primary' }) {
    const cur = this.state().button, a = cur || this.doc.createElement('a');
    this.do(() => { a.className = BTN[style]; a.setAttribute('href', href); a.textContent = text; if (cur) return; const p = this.doc.createElement('p'); p.append(a); this.#place(p); if (!p.nextElementSibling) p.after(this.#p()); this.caretIn(p.nextElementSibling, false); });
  }
  toc() {
    const t = this.root.querySelector('.article-toc'); if (t) { this.pick(t); t.scrollIntoView({ block: 'center' }); return; }
    this.do(() => { const d = this.doc.createElement('div'); d.className = TOC; const x = this.root.querySelector('h2'); x ? this.top(x).before(d) : this.root.prepend(d); });
  }
  hr() { this.do(() => { const e = this.doc.createElement('hr'); this.#place(e); if (!e.nextElementSibling) e.after(this.#p()); this.caretIn(e.nextElementSibling, false); }); }
  table(rows, cols) {
    const c = (t, n) => `<${t}><br></${t}>`.repeat(n);
    this.do(() => { const d = this.doc.createElement('div'); d.className = 'table-responsive mb-4'; d.innerHTML = `<table class="table table-bordered"><thead><tr>${c('th', cols)}</tr></thead><tbody>${`<tr>${c('td', cols)}</tr>`.repeat(rows - 1)}</tbody></table>`; this.#place(d); this.caretIn(d.querySelector('th')); });
  }
  cells(op) {
    const c = this.near('td,th'), t = c?.closest('table'); if (!t) return; const tr = c.parentNode, i = c.cellIndex, whole = t.closest('.table-responsive') || t;
    this.do(() => {
      const cell = tag => { const e = this.doc.createElement(tag); e.append(this.doc.createElement('br')); return e; };
      if (op === 'row+') { const n = this.doc.createElement('tr'); for (const x of tr.cells) for (let k = 0; k < x.colSpan; k++) n.append(cell('td')); tr.parentNode.tagName === 'THEAD' ? (t.tBodies[0] || t.createTBody()).prepend(n) : tr.after(n); this.caretIn(n.cells[0]); }
      else if (op === 'col+') { for (const r of t.rows) (r.cells[i] || r.cells[r.cells.length - 1]).after(cell(r.cells[0].tagName.toLowerCase())); }
      else if (op === 'row-') { const rs = [...t.rows], n = rs[rs.indexOf(tr) + 1] || rs[rs.indexOf(tr) - 1]; tr.remove(); if (n) this.caretIn(n.cells[0]); else whole.remove(); }
      else if (op === 'col-') { for (const r of [...t.rows]) { r.cells[i]?.remove(); if (!r.cells.length) r.remove(); } if (!t.rows.length) whole.remove(); else this.caretIn(t.rows[0].cells[0]); }
      else if (op === 'head') {
        const r0 = t.rows[0], on = r0.cells[0].tagName === 'TH', n = this.doc.createElement('tr');
        for (const x of r0.cells) { const y = this.doc.createElement(on ? 'td' : 'th'); y.append(...x.childNodes); n.append(y); }
        r0.remove(); if (on) (t.tBodies[0] || t.createTBody()).prepend(n); else t.createTHead().prepend(n);
        if (t.tHead && !t.tHead.rows.length) t.tHead.remove(); this.caretIn(n.cells[0]);
      } else if (op === 'del') whole.remove();
    });
  }
  image({ src, alt, pending }) {
    const cur = this.object?.tagName === 'IMG' ? this.object : null;
    this.do(() => {
      const i = cur || this.doc.createElement('img'); i.className = IMG; i.alt = alt || '';
      if (pending) i.dataset.pending = pending; else { delete i.dataset.pending; i.src = src; }
      if (cur) return; const p = this.doc.createElement('p'); p.append(i); this.#place(p); if (!p.nextElementSibling) p.after(this.#p()); this.caretIn(p.nextElementSibling, false);
    });
  }
  block(id, values = {}) { const t = this.doc.createElement('template'); t.innerHTML = draw(id, values, this.lang); return this.doc.adoptNode(t.content.firstElementChild); }
  /** Adds a ready-made call to action, or redraws the selected one with new texts. */
  cta(id, values) {
    const cur = blockId(this.object) ? this.object : null, el = this.block(id, values);
    this.do(() => { this.object = null; if (cur) { cur.replaceWith(el); return; } this.#place(el); if (!el.nextElementSibling) el.after(this.#p()); });
    this.pick(el); el.scrollIntoView({ block: 'center' }); return el;
  }
  video(src, title) { this.insertBlocks(`<iframe src="${src.replace(/["<>]/g, '')}" title="${(title || '').replace(/["<>]/g, '')}"></iframe>`); }
  remove() { const o = this.object; if (!o) return; this.do(() => { const p = o.closest('p'); (o.tagName === 'IMG' && p && !p.textContent.trim() && p.querySelectorAll('img').length === 1 ? p : o).remove(); this.object = null; }); }
  move(dir) { const b = this.top(); if (!b) return; this.do(() => { if (dir < 0) b.previousElementSibling?.before(b); else b.nextElementSibling?.after(b); }); b.scrollIntoView({ block: 'center' }); }
  /** Typing fixes on the text only. Returns how many of each were made. */
  fixTyping() { const n = {}; this.do(() => { for (const t of this.textNodes()) { const s = fixText(t.data, this.lang, n); if (s !== t.data) t.data = s; } }); return n; }
  textNodes() { const w = this.doc.createTreeWalker(this.root, 4, { acceptNode: x => x.parentElement.closest('.article-toc,.cta-box,iframe') ? 2 : 1 }), a = []; while (w.nextNode()) a.push(w.currentNode); return a; }

  // ---------- reading the text for the checks
  /** Every text block with its text; range(a,b) turns positions in that text back into a place on the page. */
  blocks() {
    const own = 'p,h2,h3,h4,li,td,th,caption';
    return [...this.root.querySelectorAll(own)].filter(e => !e.closest('.article-toc')).map(el => {
      const w = this.doc.createTreeWalker(el, 4), map = []; let text = '';
      while (w.nextNode()) { const n = w.currentNode; if (n.parentElement.closest(own) !== el) continue; map.push([text.length, n]); text += n.data; }
      const range = (a, b) => { const f = p => { const k = map.findLast(([s]) => s <= p) || map[0]; return [k[1], Math.min(p - k[0], k[1].length)]; }, r = this.doc.createRange(), e = f(b - 1); r.setStart(...f(a)); r.setEnd(e[0], Math.min(e[1] + 1, e[0].length)); return r; };
      return { el, tag: el.tagName.toLowerCase(), text, range };
    }).filter(b => b.text || b.el.querySelector('img'));
  }
  /** Every place where the pattern occurs, to colour it on the page. */
  find(re, blocks = this.blocks()) { return blocks.flatMap(b => [...b.text.matchAll(re)].map(m => b.range(m.index, m.index + m[0].length))); }
  /** A stable number for an element, to tell whether the selection is still on the same one. */
  blocksId(el) { this.ids ??= new WeakMap(); if (!this.ids.has(el)) this.ids.set(el, (this.nextId = (this.nextId || 0) + 1)); return this.ids.get(el); }
  highlight(name, ranges) { const H = this.win.CSS?.highlights; if (!H) return; if (ranges?.length) H.set(name, new this.win.Highlight(...ranges)); else H.delete(name); }
  /** Goes to a place: words are coloured, pictures and lists are outlined. */
  reveal(x) {
    if (!x) return;
    if (x.nodeType) { x = x.closest('.cta-box') || x; const whole = x.matches('img,.ratio,.article-toc,.cta-box'); if (whole) this.pick(x); x.scrollIntoView({ block: 'center' }); if (!whole && x.textContent) { const r = this.doc.createRange(); r.selectNodeContents(x); this.highlight('focus', [r]); } return; }
    this.highlight('focus', [x]); const b = x.getBoundingClientRect(); this.win.scrollTo({ top: this.win.scrollY + b.top - this.win.innerHeight / 2.6 });
  }

  // ---------- events
  #wire() {
    const { doc, root } = this; let typing;
    root.addEventListener('beforeinput', e => {
      if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); this.step(e.inputType === 'historyUndo' ? -1 : 1); }
      else if (/^format(?!Bold|Italic|Underline|Remove)/.test(e.inputType)) e.preventDefault();
    });
    root.addEventListener('input', () => { this.emit('change'); clearTimeout(typing); typing = setTimeout(() => { this.#dress(); this.record(); this.emit('select'); }, 500); });
    for (const e of [this.title, this.intro]) {
      e.addEventListener('input', () => { if (!e.textContent.trim()) e.textContent = ''; this.emit('field', { [e.id]: e.textContent.replace(/\s+/g, ' ') }); });
      e.addEventListener('keydown', k => { if (k.key === 'Enter') { k.preventDefault(); if (e === this.title) this.intro.focus(); else this.caretIn(root.firstElementChild, false); } else if (k.ctrlKey || k.metaKey) this.emit('key', k); });
      e.addEventListener('paste', k => { k.preventDefault(); doc.execCommand('insertText', false, k.clipboardData.getData('text/plain').replace(/\s+/g, ' ').trim()); });
    }
    doc.addEventListener('selectionchange', () => { this.range(); this.emit('select'); });
    doc.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (a) { e.preventDefault(); if ((e.ctrlKey || e.metaKey) && a.getAttribute('href')) window.open(new URL(a.getAttribute('href'), HOSTS[this.lang]), '_blank', 'noopener'); }
      this.pick(e.target.closest('#body img, #body .ratio, #body .article-toc, #body .cta-box, #body hr'));
      if (e.target.closest('.page-banner') && !e.target.closest('h1')) this.emit('banner');
    });
    root.addEventListener('keydown', e => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && e.code === 'KeyZ') { e.preventDefault(); return this.step(e.shiftKey ? 1 : -1); }
      if (mod && !e.altKey && e.code === 'KeyY') { e.preventDefault(); return this.step(1); }
      if (e.shiftKey && !mod && e.code === 'Space' && this.lang !== 'en') { e.preventDefault(); return this.insertText(ZW); }
      if (e.altKey && mod && /^Digit[0234]$/.test(e.code)) { e.preventDefault(); return this.format(e.code === 'Digit0' ? 'p' : 'h' + e.code[5]); }
      if (this.object && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); return this.remove(); }
      if (this.object && !mod && (e.key.length === 1 || /^(Arrow|Enter|Home|End)/.test(e.key))) this.pick(null);
      if (e.key === 'Tab') {
        const c = this.near('td,th');
        if (c) { e.preventDefault(); const cs = [...c.closest('table').querySelectorAll('td,th')], n = cs[cs.indexOf(c) + (e.shiftKey ? -1 : 1)]; if (n) this.caretIn(n); else if (!e.shiftKey) this.cells('row+'); }
        else if (this.near('li')) { e.preventDefault(); this.indent(e.shiftKey ? -1 : 1); }
      }
      if (e.key === 'Enter' && !e.shiftKey && !mod) {
        const p = this.near('p'), wrap = p?.parentElement.closest('blockquote,div'), hd = this.near('h2,h3,h4');
        if (wrap && wrap !== root && root.contains(wrap) && !p.textContent.trim() && !p.querySelector('img') && wrap.children.length > 1 && p === wrap.lastElementChild) { e.preventDefault(); this.do(() => { wrap.after(p); this.caretIn(p); }); } // an empty line leaves the box
        else if (hd) { const r = this.range(), t = doc.createRange(); t.selectNodeContents(hd); t.setStart(r.endContainer, r.endOffset); if (!t.toString().trim()) { e.preventDefault(); this.do(() => { const n = this.#p(); hd.after(n); this.caretIn(n, false); }); } }
      }
      if (mod) this.emit('key', e);
    });
    const files = dt => { const f = [...(dt?.files || [])].filter(x => /^image\//.test(x.type)); if (f.length) this.emit('files', f); };
    root.addEventListener('paste', e => {
      e.preventDefault(); const html = e.clipboardData.getData('text/html'), text = e.clipboardData.getData('text/plain');
      if (!html && !text) return files(e.clipboardData);
      if (/^https?:\/\/\S+$/.test(text.trim()) && this.text()) return void this.link({ href: text.trim() });
      const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const c = html ? clean(html, { lang: this.lang }) : { html: text.split(/\r?\n/).filter(x => x.trim()).map(x => `<p>${esc(x.trim())}</p>`).join(''), report: {} };
      const t = doc.createElement('template'); t.innerHTML = c.html; const only = t.content.firstChild, r = this.range();
      if (r && t.content.childNodes.length === 1 && only.tagName === 'P' && !only.querySelector('img')) { // a few words: keep them in the line
        this.do(() => {
          const f = doc.createDocumentFragment(); if (/^ /.test(text)) f.append(' '); f.append(...only.childNodes); if (/ $/.test(text)) f.append(' ');
          const l = f.lastChild; r.deleteContents(); const b = this.near('p,h2,h3,h4,li,td,th', r.startContainer);
          if (b && !b.textContent && !b.querySelector('img')) b.replaceChildren(f); else r.insertNode(f); this.#after(l);
        });
      } else if (c.html) this.insertBlocks(c.html, true);
      if (html) this.emit('pasted', c.report);
    });
    const isFile = e => [...e.dataTransfer.types].includes('Files');
    doc.addEventListener('dragover', e => { if (isFile(e)) { e.preventDefault(); root.classList.add('is-drop'); } });
    doc.addEventListener('dragleave', () => root.classList.remove('is-drop'));
    doc.addEventListener('drop', e => { root.classList.remove('is-drop'); if (!isFile(e)) return; e.preventDefault(); const r = doc.caretRangeFromPoint?.(e.clientX, e.clientY); if (r && root.contains(r.startContainer)) this.select(r); files(e.dataTransfer); });
  }
}

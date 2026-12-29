// Every feature of the editor. A new one is a file with `export default app => { … }` and one line here.
// What a feature can add: app.panel({ id, icon, render, update }) – a tab in the side panel
//                         extraTools.push({ icon, label, run })    – a button in the bar (js/editor/toolbar.js)
//                         CHECKS.push({ id, group, run })          – an SEO check (js/features/checks.js)
import seo from './seo.js';
import refs from './refs.js';
import details from './details.js';
import code from './code.js';
import send from './send.js';
import library from './library.js';
import sharing from './sharing.js';
export default [seo, refs, details, code, send, library, sharing];

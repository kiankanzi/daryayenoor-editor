const {run,sleep}=require('./lib.cjs');
run(9625,{},async({t,ev,shot,go,size})=>{
 const ok=(n,v)=>console.log(v===true?'ok  ':'FAIL',n,v===true?'':JSON.stringify(v));
 await ev(`document.querySelector('dialog')?.close();window.S=A.surface;await A.open(St.fresh({title:'x',body:'<p>یک دو سه چهار</p><ul><li>الف</li><li>ب</li></ul><p>آخر</p>'}));return 1`);
 ok('read also does not split a sentence',await ev(`const r=S.doc.createRange();r.setStart(S.root.firstElementChild.firstChild,3);r.setEnd(S.root.firstElementChild.firstChild,6);S.select(r);S.insertBlocks('<p>الف</p>');return S.html().startsWith('<p>یک دو سه چهار</p><p>الف</p><ul>')||S.html()`));
 ok('from a list it goes below the list',await ev(`S.caretIn(S.root.querySelector('li'));S.insertBlocks('<p>ج</p>');return S.html().includes('<li>ب</li></ul><p>ج</p>')||S.html()`));
 // English menus with an English article
 await ev(`localStorage.clear();const b=[...document.querySelectorAll('#top button')].find(b=>b.textContent==='English');b.click();return 1`);await sleep(1500);
 console.log('    ui',await ev(`return document.documentElement.lang+' '+document.documentElement.dir+' '+document.title`));
 await go();await ev(`window.S=A.surface;return 1`);await sleep(300);await shot('40-en-library');
 await ev(`document.querySelector('dialog')?.close();const it=Si.site.items.find(i=>i.lang==='en'&&i.kind!=='page');await A.open(St.fromSite(it,await Si.loadBody(it)).draft);A.set({keyphrase:'dental implant'});return it.title`);await sleep(1200);await shot('41-en');
 const fa=await ev(`const bad=[];const seen=new Set();for(const b of document.querySelectorAll('#tabs button')){b.click();await new Promise(r=>setTimeout(r,500));const w=document.createTreeWalker(document.body,4);while(w.nextNode()){const n=w.currentNode;if(/[\\u0600-\\u06ff]/.test(n.data)&&n.parentElement.offsetParent&&!n.parentElement.closest('[lang=fa],[dir=auto],option,script,textarea')){const k=n.data.trim().slice(0,60);if(!seen.has(k)){seen.add(k);bad.push(b.textContent+': '+k)}}}for(const e of document.querySelectorAll('[title],[aria-label],[placeholder]'))for(const a of ['title','aria-label','placeholder']){const v=e.getAttribute(a);if(v&&/[\\u0600-\\u06ff]/.test(v)&&!e.closest('[lang=fa],[dir=auto]')&&!seen.has(v)){seen.add(v);bad.push(a+'='+v.slice(0,50))}}}return bad`);
 console.log('    Persian words left in English menus:',JSON.stringify(fa));
 await shot('42-en-send');
 for(const [n,w,h] of [['tablet',1024,768],['phone',390,844]]){await size(w,h);await sleep(700);await shot('43-'+n);
  console.log('   ',n,await ev(`const d=document.documentElement;return 'overflow '+(d.scrollWidth-d.clientWidth)+' inner '+(S.doc.documentElement.scrollWidth-S.doc.documentElement.clientWidth)`))}
 await ev(`document.querySelector('#swap').click();return 1`);await sleep(500);await shot('44-phone-tools');
 await ev(`document.querySelector('#tabs button').click();return 1`);await sleep(500);await shot('45-phone-seo');
 await ev(`(await import('./js/features/cta.js')).ctaGallery();return 1`);await sleep(1800);await shot('46-phone-cta');
 await ev(`document.querySelector('dialog').close();const b=[...document.querySelectorAll('#top button')].find(b=>/Articles|مقاله/.test(b.textContent+b.title));b.click();return 1`);await sleep(600);await shot('47-phone-library');
 await ev(`for(const d of await St.store.all())await St.store.del(d.id);return 1`);
});

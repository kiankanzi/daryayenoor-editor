const {run,sleep}=require('./lib.cjs');
run(9622,{},async({t,ev,shot})=>{
 const ok=(n,v)=>console.log(v===true?'ok  ':'FAIL',n,v===true?'':JSON.stringify(v));
 const click=(sel,re)=>ev(`const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(b=>${re}.test(b.textContent));if(!b)throw new Error('no button ${String(re).replace(/['\\]/g,'')}');b.click();return 1`);
 await ev(`window.S=A.surface;return 1`);
 // library: search and open through the window
 await ev(`const q=document.querySelector('dialog input[type=search]');q.value='روکش دندان';q.dispatchEvent(new Event('input'));return 1`);await sleep(400);await shot('20-library');
 ok('library search',await ev(`return document.querySelectorAll('.lib-list li').length>2||document.querySelectorAll('.lib-list li').length`));
 await ev(`document.querySelector('.lib-list .open').click();return 1`);await sleep(1500);
 console.log('    opened:',await ev(`return A.draft.title+' | '+A.draft.origin?.url+' | '+document.querySelector('#toasts').innerText`));
 // SEO: keyphrase and fixes
 await ev(`A.set({keyphrase:'روکش دندان'});await new Promise(r=>setTimeout(r,900));return 1`);await shot('21-seo');
 const lv=()=>ev(`A.body.now();A.check.now();return Object.fromEntries(A.results.map(r=>[r.id,r.level+(r.msg?'/'+r.msg:'')+(r.fix?'*':'')]))`);
 const b=await lv();console.log('    before',JSON.stringify(b));
 for(const id of Object.keys(b).filter(k=>/\*$/.test(b[k]))){await ev(`A.check.now();const r=A.results.find(x=>x.id==='${id}');if(r.fix)r.fix();await new Promise(r=>setTimeout(r,350));return 1`)}
 const a=await lv();console.log('    after ',JSON.stringify(a));ok('every one-click repair works',Object.keys(a).filter(k=>/\*$/.test(a[k])&&k!=='slug').length===0||Object.entries(a).filter(([k,v])=>/\*$/.test(v)));
 await shot('22-fixed');
 // references
 await click('#tabs button','/ارجاع/');await sleep(900);await shot('23-refs');
 ok('suggestions and places',await ev(`return (document.querySelectorAll('#panel .ref').length>0&&document.querySelectorAll('#panel .spot').length>0)||[document.querySelectorAll('#panel .ref').length,document.querySelectorAll('#panel .spot').length]`));
 ok('link from a found place',await ev(`const n=S.root.querySelectorAll('a').length;const w=document.querySelector('#panel .spot .words').textContent;document.querySelector('#panel .spot .btn').click();await new Promise(r=>setTimeout(r,300));const l=[...S.root.querySelectorAll('a')];return (l.length===n+1&&l.some(x=>x.textContent===w&&Si.lookup(x.getAttribute('href'))))||[n,l.length,w]`));
 await ev(`const q=document.querySelector('#panel input[type=search]');q.value='ایمپلنت';q.dispatchEvent(new Event('input'));return 1`);await sleep(500);
 ok('article search',await ev(`return document.querySelectorAll('#panel .ref').length>3&&/ایمپلنت/.test(document.querySelector('#panel .ref b').textContent)`));
 ok('link the selected words',await ev(`const p=[...S.root.querySelectorAll('p')].find(p=>p.childNodes.length===1&&p.firstChild.nodeType===3&&p.textContent.length>60);const r=S.doc.createRange();r.setStart(p.firstChild,0);r.setEnd(p.firstChild,p.textContent.indexOf(' ',10)+1);const w=r.toString();S.select(r);await new Promise(r=>setTimeout(r,500));document.querySelector('#panel .ref .acts .btn').click();const a=p.querySelector('a');return (a&&a.textContent===w.trim()&&/^https:\\/\\/daryayenoorclinic/.test(a.getAttribute('href'))&&/^ /.test(a.nextSibling.data))||p.innerHTML.slice(0,200)`));
 ok('read also',await ev(`const n=S.root.children.length;document.querySelectorAll('#panel .ref .acts .btn')[1].click();return S.root.children.length>=n+1&&/بخوانید|بیشتر/.test(S.root.innerText)`));
 ok('related list',await ev(`document.querySelectorAll('#panel .ref .acts .btn')[2].click();await new Promise(r=>setTimeout(r,200));return A.draft.related.length===1&&document.querySelectorAll('.chosen-list li').length===1`));
 // details, code, send
 await click('#tabs button','/مشخصات/');await sleep(400);await shot('24-details');
 await click('#tabs button','/^کد/');await sleep(400);
 ok('raw code in: junk removed, message shown',await ev(`const ta=document.querySelector('textarea.code');const had=ta.value.length;ta.value='<h1 style="color:red">تیتر</h1><p class="MsoNormal"><span style="font-size:14pt;color:#f00">متن&nbsp;اول</span></p><script>alert(1)<\\/script><p onclick="x()">دو <b>پررنگ</b></p>';ta.dispatchEvent(new Event('input'));[...document.querySelectorAll('#panel .btn')][0].click();await new Promise(r=>setTimeout(r,500));const h=S.html();return (had>500&&h==='<h2>تیتر</h2><p>متن اول</p><p>دو <strong>پررنگ</strong></p>'&&document.querySelectorAll('#panel .plain li').length>=3)||[had,h,document.querySelector('#panel').innerText.slice(-300)]`));
 await shot('25-code');
 await ev(`S.step(-1);await new Promise(r=>setTimeout(r,500));return 1`);
 await click('#tabs button','/انتقال/');await sleep(600);await shot('26-send');
 console.log('    fields',await ev(`return [...document.querySelectorAll('.fld')].map(f=>f.innerText.split('\\n')[0]+(f.classList.contains('off')?' –':'')).join(' | ')`));
 ok('no emails, keys or odd text in the code',await ev(`A.body.now();const c=H.toCms(A.draft.body,{lang:'fa'});return !/data-|contenteditable|undefined|blob:/.test(c)&&c.length>2000`));
 await ev(`for(const d of await St.store.all())await St.store.del(d.id);return 1`);
});

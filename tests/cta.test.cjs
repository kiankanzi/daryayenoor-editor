const {run,sleep}=require('./lib.cjs'),fs=require('fs');
run(9615,{},async({t,ev,shot})=>{
 const ok=(n,v)=>console.log(v===true?'ok  ':'FAIL',n,v===true?'':JSON.stringify(v));
 await ev(`document.querySelector('dialog')?.close();window.S=A.surface;window.mk=async(x)=>{const d=St.fresh(x);await A.open(d);return d};return 1`);
 for(const l of ['fa','en','ar']){
  const r=await ev(`await mk({lang:'${l}',title:'t',body:Object.keys(B.BLOCKS).map(i=>'<p>x '+i+'</p>'+B.draw(i,i==='dept'?{goHref:'https://en.daryayenoorclinic.com/x/'}:{},'${l}')).join('')});const o={size:16,lang:'${l}'};
   const h1=S.html(),h2=H.clean(h1,{lang:'${l}'}).html,c1=H.toCms(h1,o),back=H.clean(c1,{lang:'${l}'}).html,c2=H.toCms(back,o);
   return {n:(h1.match(/class="cta-box/g)||[]).length,stable:h1===h2,round:back===h1,code:c1===c2,undefinedText:/undefined|NaN/.test(c1.replace(/data:image[^)]*/g,'')),names:/dn-/i.test(c1),len:c1.length,scripts:/<script|<style|<svg/i.test(c1),pdigits:/[۰-۹٠-٩]/.test(c1)}`);
  ok(l+' all designs: stable, round trip, code',JSON.stringify(r)===JSON.stringify({...r,n:13,stable:true,round:true,code:true,undefinedText:false,names:false,scripts:false,pdigits:false})||r);
 }
 ok('hostile texts stay text',await ev(`await mk({lang:'fa',body:'<p>a</p>'});S.cta('clinic',{title:'"><img src=x onerror=alert(1)>',go:"it's <b>\\"q\\"</b> & co",goHref:'javascript:alert(1)',telHref:'tel:+98" onclick="x'});await new Promise(r=>setTimeout(r,400));const x=S.root.querySelector('.cta-box'),v=B.read(x,'fa');return (x.querySelectorAll('img,b,script,[onclick],[onerror]').length===0&&!/javascript:/.test(x.outerHTML)&&v.title.includes('<img')&&v.go===''&&x.classList.contains('no-go'))||x.outerHTML.replace(/data:image[^)]*/g,'')`));
 ok('emptied text stays empty after save and reopen',await ev(`await mk({lang:'fa',body:'<p>a</p>'});S.cta('video',{badge:'',c2:'',alt:'',mark:'رنگی'});A.body.now();const b=A.draft.body;await A.flush();const d=await St.store.get(A.draft.id);await A.open(d);const v=B.read(S.root.querySelector('.cta-box'),'fa');return (v.badge===''&&v.c2===''&&v.alt===''&&v.mark==='رنگی'&&v.title.length>3&&A.draft.body===b)||v`));
 // through the real windows
 await ev(`await mk({lang:'fa',title:'آزمایش',body:'<p>پاراگراف یک</p><p>پاراگراف دو</p><h2>تیتر</h2><p>پایان</p>'});S.caretIn(S.root.children[0]);[...document.querySelectorAll('#bar button')].find(b=>/دعوت/.test(b.textContent)).click();return 1`);await sleep(1200);
 ok('gallery lists 13',await ev(`return document.querySelector('dialog iframe').contentDocument.querySelectorAll('.cta-item').length===13`));
 await ev(`document.querySelector('dialog iframe').contentDocument.querySelectorAll('.cta-item button')[2].click();return 1`);await sleep(500);
 ok('insert after the caret, selected, bar shown',await ev(`const x=S.root.children[1];return (!document.querySelector('dialog')&&x.classList.contains('cta-minutes')&&S.object===x&&S.root.children[2].textContent==='پاراگراف دو'&&/دقیقه/.test(document.querySelector('#ctx').textContent))||document.querySelector('#ctx').textContent`));
 await shot('10-inserted');
 await ev(`[...document.querySelectorAll('#ctx button')].find(b=>/متن‌ها/.test(b.textContent)).click();return 1`);await sleep(1300);await shot('11-form');
 await ev(`const f=[...document.querySelectorAll('dialog input')].find(i=>/از خانه/.test(i.value));f.value='از اداره با دندانپزشک';f.dispatchEvent(new Event('input'));return 1`);await sleep(500);
 ok('form preview follows typing',await ev(`return /از اداره/.test(document.querySelector('dialog iframe').contentDocument.body.textContent)`));
 await ev(`document.querySelector('dialog button.main').click();return 1`);await sleep(500);
 ok('saved text',await ev(`return (/از اداره/.test(S.root.querySelector('.cta-minutes').textContent)&&S.root.querySelectorAll('.cta-box').length===1&&/از اداره/.test(A.draft.body||S.html()))||S.root.innerText.slice(0,200)`));
 ok('undo, undo, redo, redo',await ev(`const n=()=>S.root.querySelectorAll('.cta-box').length+':'+/از اداره/.test(S.root.textContent);const a=[];for(const k of [-1,-1,1,1]){S.step(k);a.push(n())}return JSON.stringify(a)===JSON.stringify(['1:false','0:false','1:false','1:true'])||a`));
 ok('move and delete',await ev(`S.pick(S.root.querySelector('.cta-box'));S.move(1);const i=[...S.root.children].findIndex(x=>x.matches('.cta-box'));S.remove();return (i===2&&!S.root.querySelector('.cta-box'))||i`));
 ok('check offers the card',await ev(`A.check.now();const c=A.results.find(r=>r.id==='cta');if(c.level!=='improve')return c;c.fix();await new Promise(r=>setTimeout(r,700));A.check.now();return !!S.root.querySelector('.cta-ask')&&A.results.find(r=>r.id==='cta').level==='good'`));
 ok('dept asks for its details first',await ev(`S.pick(null);[...document.querySelectorAll('#bar button')].find(b=>/دعوت/.test(b.textContent)).click();await new Promise(r=>setTimeout(r,900));document.querySelector('dialog iframe').contentDocument.querySelectorAll('.cta-item button')[12].click();await new Promise(r=>setTimeout(r,900));return document.querySelectorAll('dialog .row .btn').length===4||document.querySelectorAll('dialog .row .btn').length`));
 await shot('12-dept');
 await ev(`[...document.querySelectorAll('dialog .row .btn')][2].click();document.querySelector('dialog button.main').click();return 1`);await sleep(400);
 ok('dept card',await ev(`const v=B.read(S.root.querySelector('.cta-dept'),'fa');return (v.title==='دندانپزشکی کودکان'&&v.goHref.endsWith('/380/'))||v`));
 const all=await ev(`await mk({lang:'fa',title:'t',body:Object.keys(B.BLOCKS).map(i=>B.draw(i,{},'fa')).join('')+'<h2>تیتر <strong>یک</strong></h2><p>می‌خواهم <a href="https://daryayenoorclinic.com/consulting/">مشاوره</a> بگیرم.</p>'});return H.toCms(S.html(),{lang:'fa',size:16})`);fs.writeFileSync(__dirname+'/shots/all-cta.html',all);console.log('code size',all.length);
});

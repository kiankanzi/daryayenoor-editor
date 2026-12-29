const {run,sleep}=require('./lib.cjs');
run(9623,{},async({ev,shot})=>{
 const ok=(n,v)=>console.log(v===true?'ok  ':'FAIL',n,v===true?'':JSON.stringify(v));
 await ev(`document.querySelector('dialog')?.close();window.S=A.surface;window.T=(await import('./js/core/team.js')).team;window.Sh=await import('./js/features/sharing.js');
 const dec=s=>new TextDecoder().decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));window.G={files:{},blobs:{},n:0,priv:true,write:true,down:false,log:[],hosts:new Set()};const real=window.fetch;
 G.put=(id,o)=>{const sha='sha'+(++G.n);G.blobs[sha]=JSON.stringify(o);G.files[id]=sha;return sha};
 window.fetch=async(u,o={})=>{u=String(u);if(!/^https:/.test(u))return real(u,o);G.hosts.add(new URL(u).host);G.log.push((o.method||'GET')+' '+u.replace('https://api.github.com/repos/',''));if(G.down)throw new TypeError('x');const R=(s,b)=>new Response(b===undefined?null:typeof b==='string'?b:JSON.stringify(b),{status:s});
  if(!/^Bearer github_pat_good/.test(o.headers.Authorization))return R(401,{});const p=u.replace('https://api.github.com/repos/team/drafts','');
  if(p==='')return R(200,{private:G.priv,full_name:'team/drafts'});if(p==='/git/blobs')return G.write?R(201,{sha:'e'}):R(403,{});
  if(p.startsWith('/git/blobs/')){const b=G.blobs[p.slice(11)];return b?R(200,b):R(404,{})}
  if(p==='/contents/settings.json')return G.settings?R(200,G.settings):R(404,{});
  if(p==='/contents/drafts'){const l=Object.entries(G.files);return l.length?R(200,l.map(([id,sha])=>({type:'file',name:id+'.json',sha}))):R(404,{})}
  const id=/^\\/contents\\/drafts\\/(.+)\\.json$/.exec(p)?.[1];if(!id)return R(404,{});const b=JSON.parse(o.body);if((G.files[id]||undefined)!==b.sha)return R(409,{});if(o.method==='DELETE'){delete G.files[id];return R(200,{})}return R(200,{content:{sha:G.put(id,JSON.parse(dec(b.content)))}});};return 1`);
 const err=(x)=>ev(`try{${x};return 'no error'}catch(e){return e.code||e.message}`);
 ok('public repository refused',(await err(`G.priv=false;await T.connect({name:'k',repo:'team/drafts',token:'github_pat_good'})`))==='public');
 ok('read-only key refused',(await err(`G.priv=true;G.write=false;await T.connect({name:'k',repo:'team/drafts',token:'github_pat_good'})`))==='noWrite');
 ok('wrong key refused',(await err(`G.write=true;await T.connect({name:'k',repo:'team/drafts',token:'github_pat_bad'})`))==='badKey');
 ok('no internet reported',(await err(`G.down=true;await T.connect({name:'k',repo:'team/drafts',token:'github_pat_good'})`))==='offline');
 ok('connects; key not stored unless asked',await ev(`G.down=false;await T.connect({name:'سارا',repo:'https://github.com/team/drafts.git',token:'github_pat_good',remember:false});return (T.config().repo==='team/drafts'&&!JSON.stringify(localStorage).includes('github_pat'))||JSON.stringify(localStorage)`));
 ok('CMS address: typed once, wrong ones refused, then brought by the team',await ev(`localStorage.removeItem('desk.cms');[...document.querySelectorAll('#tabs button')].at(-1).click();await new Promise(r=>setTimeout(r,400));const top=()=>document.querySelector('#panel section');const was=!!top().querySelector('a');top().querySelector('button').click();const d=document.querySelector('dialog'),i=d.querySelector('input');i.value='javascript:alert(1)';d.querySelector('[type=submit]').click();await new Promise(r=>setTimeout(r,100));const refused=d.open;i.value='http://cms.example/';d.querySelector('[type=submit]').click();await new Promise(r=>setTimeout(r,100));const typed=top().querySelector('a')?.href;G.settings='{"cms":"http://team.example/"}';await Sh.pull();await new Promise(r=>setTimeout(r,300));const now=JSON.parse(localStorage['desk.cms']);G.settings='{"cms":"javascript:1"}';await Sh.pull();return (!was&&refused&&!d.isConnected&&typed==='http://cms.example/'&&now==='http://team.example/'&&JSON.parse(localStorage['desk.cms'])===now)||[was,refused,typed,now]`));
 ok('first share',await ev(`await A.open(St.fresh({title:'یک',body:'<p>متن</p>'+B.draw('ask',{},'fa')}));await Sh.share();const o=JSON.parse(G.blobs[G.files[A.draft.id]]);return (o.title==='یک'&&o.by==='سارا'&&/cta-ask/.test(o.body)&&!('dirty' in o)&&!('sent' in o)&&!A.draft.dirty)||o`));
 ok('second share',await ev(`A.set({title:'دو'});await Sh.share();return JSON.parse(G.blobs[G.files[A.draft.id]]).title==='دو'&&!A.draft.dirty`));
 ok('gets a colleague’s change',await ev(`const id=A.draft.id;const o=JSON.parse(G.blobs[G.files[id]]);G.put(id,{...o,title:'سه',by:'علی',updated:new Date().toISOString()});await Sh.pull();return (A.draft.title==='سه'&&A.draft.team.by==='علی')||A.draft.title`));
 ok('own unshared work is never replaced',await ev(`const id=A.draft.id;A.set({title:'مال من'});const o=JSON.parse(G.blobs[G.files[id]]);G.put(id,{...o,title:'مال او',by:'علی'});await Sh.pull();return A.draft.title==='مال من'&&Sh.newer.has(id)`));
 await ev(`Sh.share();return 1`);await sleep(700);await shot('30-conflict');
 ok('two versions: asks',await ev(`return !!document.querySelector('dialog .btn.main')&&/علی/.test(document.querySelector('dialog').innerText)`));
 ok('keep both',await ev(`document.querySelector('dialog button.main').click();await new Promise(r=>setTimeout(r,700));const a=(await St.store.all()).map(d=>d.title);return (A.draft.title==='مال او'&&a.length===2&&a.some(x=>x.startsWith('مال من')))||a`));
 ok('damaged or hostile file is ignored or cleaned',await ev(`G.put('bad-1','nonsense');G.blobs[G.files['bad-1']]='{{{';G.put('evil-22',{id:'evil-22',lang:'fa',kind:'article',title:'<img src=x onerror=alert(1)>',body:'<p onclick="a()">x<script>1<\\/script><img src="javascript:1"></p>',banner:'javascript:1',pending:{a:{data:'data:text/html;base64,AA'}}});await Sh.pull();const l=await St.store.all(),e=l.find(d=>d.id==='evil-22');return (!l.some(d=>d.id==='bad-1')&&e.body==='<p>x</p>'&&e.banner===''&&Object.keys(e.pending).length===0)||e`));
 ok('delete for everyone',await ev(`const d=(await St.store.all()).find(d=>d.id==='evil-22');await Sh.removeEverywhere(d);return !G.files['evil-22']&&!(await St.store.get('evil-22'))`));
 ok('only GitHub is contacted, key only in the header',await ev(`return ([...G.hosts].join()==='api.github.com'&&!G.log.some(x=>x.includes('github_pat')))||[...G.hosts]`));
 await ev(`T.disconnect();document.querySelector('#share').click();return 1`);await sleep(500);await shot('31-connect');
});

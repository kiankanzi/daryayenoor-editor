const {run,sleep}=require('./lib.cjs');
run(9621,{},async({ev})=>{
 const r=await ev(`document.querySelector('dialog')?.close();const out={n:0,idem:[],code:[],round:[],lost:[],err:[],rep:{},checkErr:{},fix:[],ms:0};
 const words=s=>s.replace(/[\\u200b-\\u200f\\ufeff]/g,'').replace(/\\s+/g,'');
 for(const it of Si.site.items){try{const raw=await Si.loadBody(it);const {draft:d,report}=St.fromSite(it,raw);d.keyphrase=it.title.split(' ').slice(0,2).join(' ');out.n++;for(const k in report)out.rep[k]=(out.rep[k]||0)+report[k];
  const L={lang:it.lang};if(H.clean(d.body,L).html!==d.body)out.idem.push(it.id);const c=H.toCms(d.body,L),b=H.clean(c,L).html;if(b!==d.body)out.round.push(it.id);if(H.toCms(b,L)!==c)out.code.push(it.id);
  const pd=new DOMParser().parseFromString(raw,'text/html');pd.querySelectorAll('style,script,select,input,textarea,noscript').forEach(x=>x.remove());const A0=words(pd.body.textContent),B0=words(new DOMParser().parseFromString(d.body,'text/html').body.textContent);if(A0!==B0)out.lost.push(it.id+':'+(A0.length-B0.length));
  const t0=performance.now();await A.open(d);A.check.now();out.ms=Math.max(out.ms,Math.round(performance.now()-t0));for(const x of A.results)if(x.level==='error')out.checkErr[x.id]=(out.checkErr[x.id]||0)+1;
  if(A.surface.html()!==d.body)out.fix.push(it.id);
 }catch(e){out.err.push(it.id+' '+e.message)}}for(const d of await St.store.all())await St.store.del(d.id);return out`);const ok=(n,v)=>console.log(v===true?'ok  ':'FAIL',n,v===true?'':JSON.stringify(v));
 ok('every article opens ('+r.n+')',r.n>80&&!r.err.length||r.err);for(const [k,n] of [['idem','cleaning twice changes nothing'],['round','the code comes back as the same article'],['code','the code is stable'],['lost','no word is lost'],['fix','the page shows exactly the draft']])ok(n,!r[k].length||r[k]);
 ok('every check runs on every article',!Object.keys(r.checkErr).length||r.checkErr);console.log('    cleaned',JSON.stringify(r.rep),'slowest',r.ms+' ms');
});

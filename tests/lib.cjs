// ev(code) runs code in the editor page, where A = app, S = the page being written, H = html.js, B = blocks.js, St = store.js, Si = site.js, X = text.js.
// shot(name) saves a picture in tests/shots.
const L=require('./browser.cjs'),fs=require('fs');
exports.sleep=L.sleep;
exports.run=async(port,{w=1440,h=900,mobile=false}={},fn)=>{const b=await L.launch(port+(process.env.SITE?100:0));const errs=[];try{const t=await L.tab(b);
 await t.send('Page.enable');await t.send('Runtime.enable');await t.send('Log.enable');await t.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile});
 t.on('Runtime.exceptionThrown',p=>errs.push('EXC '+(p.exceptionDetails.exception?.description||p.exceptionDetails.text).slice(0,300)));
 t.on('Runtime.consoleAPICalled',p=>{if(['error','warning'].includes(p.type))errs.push(p.type+' '+p.args.map(a=>a.value||a.description).join(' ').slice(0,300))});
 t.on('Log.entryAdded',p=>{if(p.entry.level==='error')errs.push('LOG '+p.entry.text.slice(0,200)+' '+(p.entry.url||'').slice(0,120))});
 const ev=async(x)=>{const r=await t.send('Runtime.evaluate',{expression:`(async()=>{${x}})()`,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error((r.exceptionDetails.exception?.description||'')+' in '+x.slice(0,80));return r.result.value};
 const shot=async(n,clip)=>{const r=await t.send('Page.captureScreenshot',{format:'jpeg',quality:82,...(clip?{clip:{...clip,scale:clip.scale||1}}:{})});fs.writeFileSync(__dirname+'/shots/'+n+'.jpg',Buffer.from(r.data,'base64'))};
 const go=async()=>{await t.send('Page.navigate',{url:process.env.SITE||'http://localhost:8770/'});for(let i=0;i<80;i++){await L.sleep(150);if(await ev(`return !!document.body&&!document.body.classList.contains('loading')&&document.readyState==='complete'`))break}await ev(`window.A=(await import('./js/core/app.js')).app;window.H=await import('./js/core/html.js');window.B=await import('./js/core/blocks.js');window.St=await import('./js/core/store.js');window.Si=await import('./js/core/site.js');window.X=await import('./js/core/text.js');return 1`)};
 await go();await fn({t,ev,shot,go,errs,size:(w,h)=>t.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false})});
 }finally{await b.close()}if(errs.length)console.log('PAGE MESSAGES\n'+[...new Set(errs)].join('\n'));else console.log('no page errors')};

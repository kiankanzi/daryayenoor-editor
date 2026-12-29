// Drives a hidden browser window (Edge or Chrome) with its own empty profile. No packages needed.
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os');
const BROWSERS=['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
exports.sleep=ms=>new Promise(r=>setTimeout(r,ms));
exports.launch=async(port)=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'editor-test-'));
 const c=spawn(process.env.BROWSER||BROWSERS.find(f=>fs.existsSync(f)),['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-extensions','--remote-debugging-port='+port,'--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
 for(let i=0;i<60;i++){try{await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();break}catch{await exports.sleep(200)}}
 return{port,close:async()=>{try{const v=await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();const w=new WebSocket(v.webSocketDebuggerUrl);await new Promise(r=>w.onopen=r);w.send('{"id":1,"method":"Browser.close"}');await exports.sleep(800)}catch{} try{c.kill()}catch{} try{fs.rmSync(dir,{recursive:true,force:true})}catch{}}}};
exports.tab=async(b)=>{const t=await (await fetch(`http://127.0.0.1:${b.port}/json/new?about:blank`,{method:'PUT'})).json();const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const p={},h={};
 ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){const q=p[d.id];delete p[d.id];d.error?q[1](new Error(d.error.message)):q[0](d.result)}else(h[d.method]||[]).forEach(f=>f(d.params))};
 return{send:(method,params={})=>new Promise((a,r)=>{p[++id]=[a,r];ws.send(JSON.stringify({id,method,params}))}),on:(e,f)=>(h[e]??=[]).push(f),close:()=>fetch(`http://127.0.0.1:${b.port}/json/close/${t.id}`)}};

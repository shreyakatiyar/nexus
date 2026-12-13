import { spawn } from 'node:child_process';
const edge = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const proc = spawn(edge, ['--headless=new','--disable-gpu','--remote-debugging-port=9342','--user-data-dir='+(process.env.TEMP||'/tmp')+'/nx-prof10-'+Date.now(),'about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,2500));
const list = await (await fetch('http://localhost:9342/json')).json();
const ws = new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0; const pending=new Map(); const logs=[]; let reqs=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);
  if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result);pending.delete(m.id);}
  else if(m.method==='Network.requestWillBeSent'&&m.params.request.url.includes('/api/v1/users')&&m.params.request.method==='GET') reqs.push(m.params.request.url);
  else if(m.method==='Runtime.exceptionThrown') logs.push('EXC '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
  else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error') logs.push('console.error: '+m.params.args.map(a=>a.value??a.description).join(' ').slice(0,200));};
const send=(method,params={})=>new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async(expression)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});return r.result?.value;};
const waitFor=async(fn,ms=6000)=>{const t=Date.now();while(Date.now()-t<ms){try{const v=await ev(fn);if(v)return v;}catch{}await sleep(120);}return false;};
const text=()=>ev('document.body.innerText');
const go=async(p)=>{await send('Page.navigate',{url:'http://localhost:5173'+p});await waitFor(`!!document.querySelector('table tbody tr[data-index], ul[aria-label=Users] li, [role=alert], main h1')`,10000);await waitFor(`!document.querySelector('table[aria-busy=true], ul[aria-busy=true], .animate-pulse')`,8000); await sleep(400);};
const clickBtn=(t,sel='button')=>ev(`(()=>{const b=[...document.querySelectorAll('${sel}')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(t)}));if(!b)return false;b.click();return true})()`);
const setVal=(sel,v,proto='HTMLInputElement')=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;Object.getOwnPropertyDescriptor(window.${proto}.prototype,'value').set.call(e,${JSON.stringify(v)});e.dispatchEvent(new Event(proto==='HTMLSelectElement'?'change':'input',{bubbles:true}));return true})()`.replace("proto==='HTMLSelectElement'",`'${proto}'==='HTMLSelectElement'`));
const typeInto=async(sel,s)=>{await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.focus();e.select&&e.select()})()`);for(const ch of s){await send('Input.insertText',{text:ch});await sleep(35);}};
const rowsText=()=>ev(`[...document.querySelectorAll('table tbody tr[data-index]')].map(r=>r.innerText.replace(/\\s+/g,' ').trim())`);
const firstName=()=>ev(`document.querySelector('table tbody tr[data-index] td:nth-child(2) a')?.textContent`);
const loc=()=>ev('location.pathname+location.search');
let pass=0,fail=0; const check=(n,ok,x='')=>{ok?pass++:fail++;console.log((ok?'PASS ':'FAIL ')+n+(ok?'':' -> '+x));};
const login=async(email)=>{await go('/login');await ev(`localStorage.removeItem('nexus.tables')`);await ev(`fetch('/api/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'${email}',password:'Password123!'})}).then(r=>r.json()).then(j=>localStorage.setItem('nexus.refreshToken',j.data.refreshToken))`);};
await send('Runtime.enable');await send('Page.enable');await send('Network.enable');
const size=(w,h=1000)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<700});
await size(1440);
import fs from 'node:fs';
const axeSrc=fs.readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url),'utf8');
const pages=['/','/analytics','/users','/roles','/subscriptions','/notifications','/settings','/settings?tab=preferences','/settings?tab=organization','/settings?tab=security','/403','/nope'];
const summary={};
const run=async(label)=>{
  await ev(axeSrc);
  const r=await ev(`axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>JSON.stringify(r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,help:v.help,sample:v.nodes.slice(0,2).map(n=>n.target.join(' ')+' :: '+(n.failureSummary||'').split('\n').slice(0,3).join(' ').slice(0,200))}))))`);
  const v=JSON.parse(r||'[]'); if(v.length) summary[label]=v; return v.length;
};
const check2=async(label)=>{await ev(axeSrc);const v=JSON.parse(await ev(`axe.run(document).then(r=>JSON.stringify(r.violations.map(v=>({id:v.id,n:v.nodes.length,s:v.nodes.slice(0,2).map(n=>n.target.join(' ')+' :: '+(n.failureSummary||'').replace(/\n/g,' ').slice(0,160))}))))`)||'[]');console.log(v.length?'FAIL':'ok  ',label,v.length?JSON.stringify(v):'');};
for (const theme of ['light','dark']) {
  await go('/login'); await ev(`localStorage.clear();localStorage.setItem('nexus.theme',JSON.stringify('${theme}'));document.documentElement.classList.toggle('dark',${theme==='dark'})`);
  for (const w of [1440,390]) { await size(w,900); await go('/login'); await sleep(600); await check2(`${theme}/${w} login`);
    await clickBtn('Sign in'); await sleep(500); await check2(`${theme}/${w} login with validation errors`); }
  await login('admin@nexus.dev'); await ev(`localStorage.setItem('nexus.theme',JSON.stringify('${theme}'))`);
  for (const w of [1440,390]) { await size(w,900);
    await go('/users'); await sleep(900); await ev(`document.documentElement.classList.toggle('dark',${theme==='dark'})`);
    await clickBtn('Add user'); await sleep(700); await check2(`${theme}/${w} add-user drawer`); await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await sleep(400);
    await ev(`document.querySelector('button[aria-label^="Actions for"]')?.click()`); await sleep(300); await check2(`${theme}/${w} row actions menu`); await ev(`document.body.click()`);
    await ev(`document.querySelector('[data-testid=bell]').click()`); await sleep(1200); await check2(`${theme}/${w} bell menu`); await ev(`document.body.click()`);
    await ev(`document.querySelector('[aria-label="Account menu"]').click()`); await sleep(300); await check2(`${theme}/${w} account menu`); await ev(`document.body.click()`);
    await go('/users'); await sleep(900);
    await ev(`document.querySelector('table tbody tr[data-index] input[type=checkbox], ul[aria-label=Users] input[type=checkbox]')?.click()`); await sleep(300); await check2(`${theme}/${w} bulk bar`);
    await ev(`document.querySelector('button[aria-label=Columns], button[aria-haspopup=menu]')?.focus()`);
    await go('/roles'); await sleep(1200); await ev(`document.querySelector('input[aria-label="Manager can delete users"]')?.click()`); await sleep(300); await check2(`${theme}/${w} roles unsaved bar`);
    await clickBtn('Review'); await sleep(500); await check2(`${theme}/${w} roles confirm dialog`); await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
  }
}
proc.kill(); process.exit(0);

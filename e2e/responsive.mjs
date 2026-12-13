import { spawn } from 'node:child_process';
const edge = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const proc = spawn(edge, ['--headless=new','--disable-gpu','--remote-debugging-port=9344','--user-data-dir='+(process.env.TEMP||'/tmp')+'/nx-prof12-'+Date.now(),'about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,2500));
const list = await (await fetch('http://localhost:9344/json')).json();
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
const pages=['/','/analytics','/users','/users/u_admin','/roles','/subscriptions','/notifications','/settings','/settings?tab=preferences','/settings?tab=organization','/settings?tab=security','/403','/nope'];
await login('admin@nexus.dev');
let bad=0, n=0;
for (const w of [320,390,768,820,1024,1280,1440]) {
  await size(w,w<700?800:900);
  for (const p of pages) {
    await go(p); await sleep(700);
    const r=await ev(`(()=>{const de=document.documentElement;const over=de.scrollWidth>window.innerWidth;
      // elements poking past the viewport (ignoring ones inside intentionally scrollable containers)
      const bad=[...document.querySelectorAll('body *')].filter(e=>{const b=e.getBoundingClientRect();if(!b.width||b.right<=window.innerWidth+1)return false;let p=e.parentElement;while(p&&p!==document.body){const s=getComputedStyle(p);if(/(auto|scroll)/.test(s.overflowX))return false;p=p.parentElement}return getComputedStyle(e).position!=='fixed'&&e.closest('[aria-hidden=true]')===null}).slice(0,3).map(e=>e.tagName+'.'+(e.className||'').toString().slice(0,50));
      // tap targets under 24px (WCAG 2.2 AA minimum) among visible interactive elements
      const small=[...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,[role=tab],[role=switch],[role=menuitem]')].filter(e=>{const t=(e.type==='checkbox'&&e.parentElement)?e.parentElement:e;const b=t.getBoundingClientRect();const cs=getComputedStyle(e);return b.width&&b.height&&cs.visibility!=='hidden'&&(b.width<24||b.height<24)&&!e.closest('.sr-only')&&e.className.toString().indexOf('sr-only')<0}).slice(0,3).map(e=>(e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,30)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height));
      return JSON.stringify({over,sw:de.scrollWidth,bad,small})})()`);
    const v=JSON.parse(r); n++;
    if(v.over||v.bad.length||v.small.length){bad++;console.log(`FAIL ${w}px ${p} ->`,JSON.stringify(v));}
  }
}
console.log(`${n-bad}/${n} page×width combinations clean; console errors: ${logs.length}`, logs.slice(0,2));
proc.kill(); process.exit(0);

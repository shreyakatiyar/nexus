import { spawn } from 'node:child_process';
const edge = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const proc = spawn(edge, ['--headless=new','--disable-gpu','--remote-debugging-port=9334','--user-data-dir='+(process.env.TEMP||'/tmp')+'/nx-prof2','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,2500));
const list = await (await fetch('http://localhost:9334/json')).json();
const ws = new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0; const pending=new Map(); const logs=[];
ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result);pending.delete(m.id);} else if(m.method==='Runtime.exceptionThrown') logs.push('EXC '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)); else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error') logs.push('console.error: '+m.params.args.map(a=>a.value??a.description).join(' '));};
const send=(method,params={})=>new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async(expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});return r.result?.value===undefined&&!r.exceptionDetails?null:(r.result?.value??r.exceptionDetails?.text);};
const go=async(path)=>{await send('Page.navigate',{url:'http://localhost:5173'+path});await sleep(1800);};
const path=()=>ev('location.pathname');
const type=async(sel,text)=>{await ev(`(()=>{const e=document.querySelector('${sel}');e.focus();e.select&&e.select()})()`);await send('Input.insertText',{text});};
const click=(txt)=>ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(txt)}));b.click();return !!b})()`);
const navLabels=()=>ev(`[...document.querySelectorAll('nav[aria-label=Main] a')].map(a=>a.title)`);
let pass=0, fail=0;
const check=(name,ok,extra='')=>{ok?pass++:fail++;console.log((ok?'PASS ':'FAIL ')+name+(ok?'':' -> '+extra));};
await send('Runtime.enable');await send('Page.enable');await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});

await go('/'); await sleep(3000); await ev('localStorage.clear()'); await go('/users'); await sleep(1500);
check('anonymous /users redirects to /login', (await path())==='/login', await path());

// wrong password
await click('Admin'); await type('input[type=password]','wrongpass'); await click('Sign in'); await sleep(1500);
check('wrong password shows inline error', (await ev('document.body.innerText')).includes('Incorrect email or password'));
check('still on /login', (await path())==='/login');

// client validation
await go('/login'); await click('Sign in'); await sleep(300);
check('empty form shows validation', (await ev('document.body.innerText')).includes('Email is required'));

// viewer login returns to original page
await go('/users'); check('redirected to login again', (await path())==='/login');
await click('Viewer'); await click('Sign in'); await sleep(1200);
check('viewer lands on originally requested /users', (await path())==='/users', await path());
const vNav = await navLabels();
check('viewer nav hides Roles & Subscriptions', Array.isArray(vNav)&&!vNav.includes('Roles & Permissions')&&!vNav.includes('Subscriptions')&&vNav.includes('Users'), JSON.stringify(vNav));
await go('/roles');
check('viewer /roles -> /403', (await path())==='/403', await path());
check('403 page rendered', (await ev('document.body.innerText')).includes("don't have access"));

// reload keeps session
await go('/analytics');
check('session restored on reload', (await path())==='/analytics', await path());

// server enforcement independent of UI
const status = await ev(`(async()=>{const {http}=await import('/src/services/httpClient.js');try{await http.get('/roles');return 200}catch(e){return e.status}})()`);
check('viewer API call to /roles returns 403 from server', status===403, status);

// silent refresh: access TTL is 3s
await sleep(4500);
const me = await ev(`(async()=>{const {http}=await import('/src/services/httpClient.js');try{const r=await http.get('/auth/me');return r.data.user.role}catch(e){return 'ERR '+e.code}})()`);
check('expired access token silently refreshed', me==='viewer', me);

// sign out
await ev(`document.querySelector('[aria-label="Account menu"]').click()`); await sleep(200);
await click('Sign out'); await sleep(800);
check('sign out -> /login', (await path())==='/login', await path());
const rt=await ev(`String(localStorage.getItem('nexus.refreshToken'))`); check('refresh token cleared', rt==='null', rt);
await go('/users'); check('protected route blocked after sign out', (await path())==='/login');

// admin sees everything
await click('Admin'); await click('Sign in'); await sleep(1200);
await go('/roles');
check('admin can open /roles', (await path())==='/roles', await path());
const aNav = await navLabels();
check('admin nav shows all modules', aNav.includes('Roles & Permissions')&&aNav.includes('Subscriptions'), JSON.stringify(aNav));
const adminApi = await ev(`(async()=>{const {http}=await import('/src/services/httpClient.js');const r=await http.get('/roles');return r.data.roles.length})()`);
check('admin API /roles returns matrix', adminApi===3, adminApi);

console.log(`\n${pass} passed, ${fail} failed`);
console.log(logs.join('\n')||'no console errors');
ws.close(); proc.kill();

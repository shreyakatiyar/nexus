import { spawn } from 'node:child_process';
const edge = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const proc = spawn(edge, ['--headless=new','--disable-gpu','--remote-debugging-port=9338','--user-data-dir='+(process.env.TEMP||'/tmp')+'/nx-prof6-'+Date.now(),'about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,2500));
const list = await (await fetch('http://localhost:9338/json')).json();
const ws = new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let resps=[]; let id=0; const pending=new Map(); const logs=[]; let reqs=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);
  if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result);pending.delete(m.id);}
  else if(m.method==='Network.requestWillBeSent'&&m.params.request.url.includes('/api/v1/')) reqs.push(m.params.request.method+' '+m.params.request.url.replace('http://localhost:5173',''));
  else if(m.method==='Network.responseReceived'&&m.params.response.url.includes('/api/v1/')) resps.push(m.params.response.status+' '+m.params.response.url.replace('http://localhost:5173',''));
  else if(m.method==='Runtime.exceptionThrown') logs.push('EXC '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
  else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error') logs.push('console.error: '+m.params.args.map(a=>a.value??a.description).join(' ').slice(0,200));};
const send=(method,params={})=>new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async(expression)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});return r.result?.value;};
const waitFor=async(fn,ms=6000)=>{const t=Date.now();while(Date.now()-t<ms){try{const v=await ev(fn);if(v)return v;}catch{}await sleep(120);}return false;};
const text=()=>ev('document.body.innerText');
const go=async(p)=>{await send('Page.navigate',{url:'http://localhost:5173'+p});await waitFor(`!!document.querySelector('table tbody tr[data-index], ul[aria-label=Users] li, [role=alert], main h1')`,10000);await sleep(400);};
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
const API='http://localhost:8080/api/v1';
const tok=async(email)=>(await (await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:'Password123!'})})).json()).data.accessToken;
const adminTok=await tok('admin@nexus.dev');
const api=(m,p,b,t=adminTok)=>fetch(API+p,{method:m,headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined});
const chaos=(cfg)=>api('PUT','/dev/chaos',{failureRate:0,extraLatencyMs:0,scope:'writes',status:503,...cfg});
const firstRow=()=>ev(`document.querySelector('table tbody tr[data-index]')?.innerText.replace(/\\s+/g,' ').trim()`);
const rowMenu=async(name,item)=>{await ev(`document.querySelector('button[aria-label="Actions for ${name}"]').click()`);await sleep(150);return ev(`(()=>{const b=[...document.querySelectorAll('[role=menuitem]')].find(b=>b.textContent.trim()==='${item}');if(!b)return false;b.click();return true})()`);};
const MGR=['dashboard:read','analytics:read','users:read','users:create','users:update','subscriptions:read','org:read','notifications:read','profile:update'];

// ======== A. OPTIMISTIC UPDATE ========
await chaos({});
for (const u of (await (await api('GET','/users?pageSize=6&sort=createdAt&order=desc')).json()).data) if (u.status==='suspended'&&!u.protected) await api('PATCH','/users/'+u.id,{status:'active'}); // keep the suite re-runnable
await login('admin@nexus.dev'); await go('/users'); await waitFor(`!!document.querySelector('table tbody tr[data-index]')`,8000); await sleep(800);
let t; let name=await firstName(); let r0=await firstRow();
check('precondition: first row can be suspended', !/Suspended/.test(r0) && r0.length>0, r0);
await chaos({extraLatencyMs:2500,scope:'writes'});
reqs=[]; const t0=Date.now();
await rowMenu(name,'Suspend');
await waitFor(`/Suspended/.test(document.querySelector('table tbody tr[data-index]')?.innerText)`,1500);
const dt=Date.now()-t0; r0=await firstRow();
check('status flips instantly while the server is still working', /Suspended/.test(r0) && dt<1200, `${dt}ms ${r0}`);
check('...and the PATCH is in flight', reqs.some(u=>u.startsWith('PATCH')), JSON.stringify(reqs));
await sleep(3800);
r0=await firstRow(); t=await text();
check('after the server confirms: still suspended + success toast', /Suspended/.test(r0) && /User suspended/.test(t), r0);
await chaos({});
await go('/users'); name=await firstName(); const total0=(await text()).match(/of ([\d,]+)/)[1];
await chaos({extraLatencyMs:2500,scope:'writes'});
await rowMenu(name,'Delete'); await sleep(250);
const t1=Date.now(); await clickBtn('Delete user','[role=dialog] button');
await waitFor(`!document.querySelector('[role=dialog]')`,1500);
const gone=(await firstName())!==name; const total1=(await text()).match(/of ([\d,]+)/)[1];
check('delete: dialog closes and row disappears immediately', gone && Date.now()-t1<1500, `${Date.now()-t1}ms`);
check('delete: pager total drops by one optimistically', Number(total1.replace(/,/g,''))===Number(total0.replace(/,/g,''))-1, `${total0} -> ${total1}`);
await sleep(3800); await chaos({});

// ======== B. ROLLBACK ========
await go('/users'); name=await firstName(); const rowBefore=await firstRow();
await chaos({failureRate:1,status:500,scope:'writes'});
reqs=[];
await rowMenu(name,'Suspend');
await waitFor(`/Suspended/.test(document.querySelector('table tbody tr[data-index]')?.innerText)`,1500);
const optimistic=/Suspended/.test(await firstRow());
await waitFor(`/reverted/.test(document.body.innerText)`,5000); await sleep(1200);
r0=await firstRow(); t=await text();
check('failed status change: shows optimistic state first', optimistic);
check('...then rolls back to exactly the previous row', r0===rowBefore, r0+' vs '+rowBefore);
check('...and explains it', /Could not suspend/.test(t) && /reverted/.test(t), t.slice(0,200));
check('mutations are never retried (exactly one PATCH)', reqs.filter(u=>u.startsWith('PATCH')).length===1, JSON.stringify(reqs.filter(u=>u.startsWith('PATCH'))));
const totalB=(await text()).match(/of ([\d,]+)/)[1]; name=await firstName();
await rowMenu(name,'Delete'); await sleep(250); await clickBtn('Delete user','[role=dialog] button');
await waitFor(`/was restored/.test(document.body.innerText)`,5000); await sleep(1200);
t=await text();
check('failed delete: row restored in place', (await firstName())===name, await firstName());
check('failed delete: total restored + message', t.match(/of ([\d,]+)/)[1]===totalB && /Could not delete/.test(t), t.slice(0,200));
await ev(`document.querySelector('table tbody tr[data-index] input[type=checkbox]').click()`);
await ev(`document.querySelectorAll('table tbody tr[data-index] input[type=checkbox]')[1].click()`); await sleep(200);
const beforeBulk=(await rowsText()).slice(0,2);
await chaos({failureRate:1,status:500,scope:'writes',extraLatencyMs:1200});
await clickBtn('Suspend','[aria-label="Bulk actions"] button'); await sleep(300);
const bulkOpt=(await rowsText()).slice(0,2).every(r=>/Suspended/.test(r));
await waitFor(`/No changes were kept/.test(document.body.innerText)`,5000); await sleep(1200);
const after=(await rowsText()).slice(0,2);
check('bulk suspend: optimistic then fully rolled back on failure', bulkOpt && JSON.stringify(after)===JSON.stringify(beforeBulk), `opt=${bulkOpt} before=${JSON.stringify(beforeBulk)} after=${JSON.stringify(after)}`);
await chaos({});

// ======== C. RETRY / ERROR HANDLING ========
await chaos({failureRate:1,status:503,scope:'all'});
reqs=[]; resps=[]; await go('/users?page=3');
await waitFor(`!!document.querySelector('[role=alert]')`,12000);
const listReqs=resps.filter(u=>u.startsWith('503 /api/v1/users?'));
t=await text();
check('GET 503 is retried twice with backoff (3 attempts) before the error state', listReqs.length===3, JSON.stringify(resps));
check('error state offers retry', /Unable to load|temporarily unavailable/i.test(t) && /Try again/.test(t), t.slice(0,200));
await chaos({}); await clickBtn('Try again'); await waitFor(`!!document.querySelector('table tbody tr[data-index]')`,6000);
check('Try again recovers once the API is healthy', (await rowsText()).length>0);
await go('/users/does-not-exist'); reqs=[]; await sleep(1200); t=await text();
check('404 is not retried and shows a not-found state', /User not found/.test(t) && reqs.filter(u=>u.includes('does-not-exist')).length<=1, t.slice(0,150));
await chaos({failureRate:1,status:429,scope:'all'}); reqs=[]; resps=[]; const tt=Date.now(); await go('/users?page=2');
 await waitFor(`!!document.querySelector('[role=alert]')`,12000);
const l429=resps.filter(u=>u.startsWith('429 /api/v1/users?')).length, el=Date.now()-tt;
check('429 retries using Retry-After (1s steps, 3 attempts, about 2s+)', l429===3 && el>=1800 && el<6000, `${l429} reqs ${el}ms`);
await chaos({});

// ======== D. PREFETCH ========
reqs=[]; await go('/users'); await sleep(1500);
check('next page is prefetched after the list loads', reqs.some(u=>u.startsWith('GET /api/v1/users?') && u.includes('page=2')), JSON.stringify(reqs));
reqs=[]; await clickBtn('2','nav button'); await waitFor(`location.search.includes('page=2')`); await sleep(500);
check('Next shows page 2 with no blocking request (served from cache)', (await text()).includes('Showing 26') && reqs.filter(u=>u.includes('page=2')&&u.startsWith('GET')).length===0, JSON.stringify(reqs));
await go('/users'); await sleep(800); reqs=[];
const link=await ev(`(()=>{const a=document.querySelector('table tbody tr[data-index] td:nth-child(2) a');const h=a.getAttribute('href');a.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));return h})()`);
await sleep(900);
check('hovering a name prefetches the profile', reqs.some(u=>u==='GET /api/v1'+link), JSON.stringify(reqs)+link);
reqs=[]; await ev(`document.querySelector('table tbody tr[data-index] td:nth-child(2) a').click()`);
await waitFor(`location.pathname.startsWith('/users/')`,4000); await sleep(900);
check('opening the profile reuses the prefetched data (no second request)', reqs.filter(u=>u==='GET /api/v1'+link).length===0, JSON.stringify(reqs));

// ======== E. ROLES PAGE ========
await go('/roles'); await waitFor(`!!document.querySelector('table input[type=checkbox]')`,8000); t=await text();
check('roles page: 3 role cards with user counts', /Admin/.test(t)&&/Manager/.test(t)&&/Viewer/.test(t)&&/users/.test(t), t.slice(0,200));
const cell=(role,label)=>`input[aria-label="${role} can ${label}"]`;
check('admin column is locked', await ev(`document.querySelector('${cell('Admin','view users')}').disabled`));
check('baseline + admin-only cells are locked for other roles', await ev(`document.querySelector('${cell('Manager','edit own profile')}').disabled && document.querySelector('${cell('Manager','edit roles')}').disabled`));
check('editable cell reflects the server matrix', await ev(`document.querySelector('${cell('Manager','edit users')}').checked && !document.querySelector('${cell('Manager','delete users')}').checked`));
await ev(`document.querySelector('${cell('Manager','view users')}').click()`); await sleep(250);
check('revoking a prerequisite revokes its dependants (3 changes)', /3 unsaved changes/.test(await text()) && !(await ev(`document.querySelector('${cell('Manager','create users')}').checked`)), (await text()).match(/\d+ unsaved[^\n]*/)?.[0]);
await clickBtn('Discard'); await sleep(250);
check('Discard clears the draft', !/unsaved/.test(await text()));
await ev(`document.querySelector('${cell('Manager','delete users')}').click()`); await sleep(200);
check('granting marks 1 unsaved change', /1 unsaved change\b/.test(await text()));
await clickBtn('Review & save'); await sleep(300); t=await text();
check('confirmation lists the exact diff + impact', /Save permission changes/.test(t)&&/\+ Delete users/.test(t)&&/affects [\d,]+ users/.test(t), t.slice(t.indexOf('Save permission'),t.indexOf('Save permission')+250));
await clickBtn('Save changes','[role=dialog] button'); await waitFor(`/Permissions updated/.test(document.body.innerText)`,5000); await sleep(1000);
check('saved: bar gone, cell stays granted', !/unsaved/.test(await text()) && await ev(`document.querySelector('${cell('Manager','delete users')}').checked`));
await go('/roles'); await waitFor(`!!document.querySelector('table input[type=checkbox]')`,8000); await sleep(300);
check('change persisted on the server (survives reload)', await ev(`document.querySelector('${cell('Manager','delete users')}').checked`));
check('API agrees', (await (await api('GET','/roles')).json()).data.roles.find(r=>r.role==='manager').permissions.includes('users:delete'));
await chaos({failureRate:1,status:500,scope:'writes'});
await ev(`document.querySelector('${cell('Viewer','create users')}').click()`); await sleep(150);
await clickBtn('Review & save'); await sleep(250); await clickBtn('Save changes','[role=dialog] button');
await waitFor(`/Could not save permissions/.test(document.body.innerText)`,5000); await sleep(800);
check('failed save: error shown, edits kept for another try', /unsaved change/.test(await text()) && await ev(`document.querySelector('${cell('Viewer','create users')}').checked`));
await clickBtn('Discard'); await chaos({});
let rr=await api('PATCH','/roles/manager',{permissions:['users:read','roles:update','roles:read']});
check('server rejects granting an admin-only permission (422)', rr.status===422, rr.status);
rr=await api('PATCH','/roles/admin',{permissions:['users:read']});
check('server rejects editing admin (403)', rr.status===403, rr.status);

// ======== F. LIVE PERMISSION CHANGE ========
await api('PATCH','/roles/manager',{permissions:MGR});
await login('manager@nexus.dev'); await go('/users');
await ev(`document.querySelector('table tbody tr[data-index] td:nth-child(2) a').click()`); await waitFor(`/Suspend|Activate/.test(document.body.innerText)&&location.pathname.startsWith('/users/')`,5000); await waitFor(`/Edit/.test(document.body.innerText)`,6000); await sleep(800);
check('manager sees Edit + Suspend on a profile', /Edit/.test(await text()) && /Suspend|Activate/.test(await text()), (await loc())+' '+(await text()).slice(0,400));
await api('PATCH','/roles/manager',{permissions:MGR.filter(p=>p!=='users:update')});
const mainBtns=()=>ev(`[...document.querySelectorAll('main button')].map(b=>b.textContent.trim()).join('|')`);
const statusBefore=await ev(`(document.body.innerText.match(/\b(Active|Invited|Suspended)\b/)||[])[1]`);
const wasActive=/Suspend/.test(await mainBtns());
await clickBtn(wasActive?'Suspend':'Activate','main button');
await waitFor(`/permissions changed/i.test(document.body.innerText)`,6000); await sleep(800);
t=await text();
check('server answered 403; client re-synced and told the user', /Your permissions changed/.test(t), t.slice(0,300));
const btns=await mainBtns();
check('write actions disappear after the re-sync', !/Edit|Suspend|Activate/.test(btns), btns);
check('the optimistic change was rolled back', (await ev(`(document.body.innerText.match(/\b(Active|Invited|Suspended)\b/)||[])[1]`))===statusBefore, statusBefore);
await api('PATCH','/roles/manager',{permissions:MGR});

await login('viewer@nexus.dev'); await go('/roles'); check('viewer is sent to 403 for /roles', (await loc())==='/403', await loc());
await api('PATCH','/roles/viewer',{permissions:['dashboard:read','analytics:read','users:read','roles:read','notifications:read','profile:update']});
await login('viewer@nexus.dev'); await go('/roles');
check('with roles:read the viewer sees the matrix read-only', (await loc())==='/roles' && await ev(`[...document.querySelectorAll('table input[type=checkbox]')].every(i=>i.disabled)`) && !/Review & save/.test(await text()), await loc());
await api('PATCH','/roles/viewer',{permissions:['dashboard:read','analytics:read','users:read','notifications:read','profile:update']});

// ======== G. DEV MENU ========
await login('admin@nexus.dev'); await go('/users');
await ev(`document.querySelector('[data-testid=chaos-trigger]').click()`); await sleep(200);
await ev(`[...document.querySelectorAll('[role=menuitem]')].find(b=>b.textContent.includes('All writes fail')).click()`); await sleep(800);
const cfg=(await (await api('GET','/dev/chaos')).json()).data;
check('dev menu configures the API', cfg.failureRate===1 && cfg.status===500 && cfg.scope==='writes', JSON.stringify(cfg));
check('trigger is highlighted while chaos is on', await ev(`document.querySelector('[data-testid=chaos-trigger]').className.includes('text-warning')`));
await ev(`[...document.querySelectorAll('[role=menuitem]')].find(b=>b.textContent.trim().startsWith('Off')).click()`); await sleep(800);
check('Off restores normal behaviour', (await (await api('GET','/dev/chaos')).json()).data.failureRate===0);
await login('manager@nexus.dev'); await go('/users');
check('managers do not see the dev menu', !(await ev(`!!document.querySelector('[data-testid=chaos-trigger]')`)));

// ======== H. layout ========
await login('admin@nexus.dev');
for (const [w,n] of [[1440,'desktop'],[820,'tablet'],[390,'mobile']]) { await size(w,900); await go('/roles'); await sleep(600);
  check(`roles page has no page-level overflow (${n})`, await ev(`document.documentElement.scrollWidth<=window.innerWidth`), await ev(`document.documentElement.scrollWidth`)); }
check('no console errors / exceptions', logs.length===0, logs.join(' || ').slice(0,500));
await chaos({});
console.log(`\n${pass} passed, ${fail} failed`);
proc.kill(); process.exit(fail?1:0);

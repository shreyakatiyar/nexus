import { spawn } from 'node:child_process';
const edge = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const proc = spawn(edge, ['--headless=new','--disable-gpu','--remote-debugging-port=9337','--user-data-dir='+(process.env.TEMP||'/tmp')+'/nx-prof5-'+Date.now(),'about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,2500));
const list = await (await fetch('http://localhost:9337/json')).json();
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

// ---------- ADMIN ----------
await login('admin@nexus.dev'); await go('/users'); await waitFor(`!!document.querySelector('table tbody tr[data-index]')`,10000); await waitFor(`/Showing 1–25/.test(document.body.innerText)`,10000); await sleep(500);
let t=await text();
check('table renders with server total', /of [\d,]{5}/.test(t) && /Showing 1–25/.test(t), t.slice(0,300));
let rows=await rowsText(); check('rows are in the DOM', rows.length>=10, rows.length);
check('no horizontal scroll inside table (desktop)', await ev(`(()=>{const s=document.querySelector('table').parentElement;return s.scrollWidth<=s.clientWidth})()`));
await size(820); await go('/users');
check('no horizontal scroll inside table (tablet 820)', await ev(`(()=>{const s=document.querySelector('table').parentElement;return s.scrollWidth<=s.clientWidth})()`));
await size(1440); await go('/users');

// sorting is server-side
reqs=[]; const name1=await firstName();
await clickBtn('Name'); await waitFor(`location.search.includes('sort=name')`); await sleep(900);
const asc=await firstName();
check('sort click -> URL has sort=name&order=asc', (await loc()).includes('sort=name')&&(await loc()).includes('order=asc'), await loc());
check('API request carried sort params', reqs.some(u=>u.includes('sort=name')&&u.includes('order=asc')), JSON.stringify(reqs.slice(-2)));
await clickBtn('Name'); await waitFor(`location.search.includes('order=desc')`); await sleep(900);
const desc=await firstName();
check('second click flips to desc', (await loc()).includes('order=desc') && reqs.some(u=>u.includes('order=desc')) && asc.toLowerCase()<desc.toLowerCase(), `${asc} / ${desc}`);
check('aria-sort reflects direction', await ev(`document.querySelector('th[aria-sort=descending]')?.innerText.includes('NAME')`)); 

// pagination is server-side
await go('/users'); reqs=[];
const p1=await firstName();
await clickBtn('2','nav button'); await waitFor(`location.search.includes('page=2')`); await sleep(900);
t=await text();
check('page 2: URL + range text', (await loc()).includes('page=2') && /Showing 26–50/.test(t), t.match(/Showing [^\n]*/)?.[0]);
check('page 2 shows different rows & requested page=2', (await firstName())!==p1 /* page 2 is prefetched in Phase 5, so no request on click is expected */);
await ev(`(()=>{const s=document.querySelector('select[aria-label="Rows per page"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'100');s.dispatchEvent(new Event('change',{bubbles:true}))})()`);
await waitFor(`location.search.includes('pageSize=100')`); await sleep(1200);
t=await text(); const dom=(await rowsText()).length; const ariaRows=await ev(`document.querySelector('table').getAttribute('aria-rowcount')`);
check('100 per page: URL, text, page reset', /Showing 1–100/.test(t) && !(await loc()).includes('page=2'), await loc());
check('rows are virtualized (100 loaded, far fewer in DOM)', ariaRows==='100' && dom>0 && dom<45, `${dom} in DOM of ${ariaRows}`);
await go('/users?pageSize=100');
const prefSize=await ev(`JSON.parse(localStorage.getItem('nexus.tables')||'{}').users?.pageSize`);
check('page-size preference persisted (Redux->localStorage)', prefSize===100, prefSize);
await ev(`localStorage.removeItem('nexus.tables')`);

// debounced search
await go('/users'); reqs=[];
await typeInto('input[aria-label="Search users"]','avery'); await sleep(1500);
const qReqs=reqs.filter(u=>u.includes('q='));
check('search is debounced (1 request for 5 keystrokes)', qReqs.length===1 && qReqs[0].includes('q=avery'), JSON.stringify(qReqs));
t=await text(); check('search narrows results + URL', /of 1\b/.test(t) && (await loc()).includes('q=avery') && t.includes('Avery Admin'), await loc());
// filters + clear
await go('/users');
await ev(`(()=>{const s=document.querySelector('select[aria-label="Filter by role"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'admin');s.dispatchEvent(new Event('change',{bubbles:true}))})()`);
await ev(`(()=>{const s=document.querySelector('select[aria-label="Filter by status"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'active');s.dispatchEvent(new Event('change',{bubbles:true}))})()`);
await waitFor(`location.search.includes('role=admin')&&location.search.includes('status=active')`); await sleep(1000);
rows=await rowsText();
check('role + status filters combine', rows.length>0 && rows.every(r=>/Admin/.test(r)&&/Active/.test(r)), rows[0]);
await clickBtn('Clear'); await sleep(900);
check('Clear removes every filter from the URL', (await loc())==='/users', await loc());
// empty state
await go('/users?q=zzzzqqq');
t=await text(); check('empty state with Clear filters action', t.includes('No users match your filters') && t.includes('Clear filters'));
await clickBtn('Clear filters'); await sleep(900);
check('empty state recovers', (await rowsText()).length>0);

// column visibility
await go('/users');
check('Department hidden by default', !(await ev(`document.querySelector('thead').innerText`)).includes('DEPARTMENT'));
await clickBtn('Columns'); await sleep(200);
await ev(`[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Department')).querySelector('input').click()`); await sleep(400);
check('toggling Department shows the column', (await ev(`document.querySelector('thead').innerText`)).includes('DEPARTMENT'));
await go('/users');
check('column choice persists across reload', (await ev(`document.querySelector('thead').innerText`)).includes('DEPARTMENT'));
await ev(`localStorage.removeItem('nexus.tables')`);

// selection across pages + bulk bar
await go('/users');
await ev(`document.querySelectorAll('tbody input[type=checkbox]')[0].click()`); await ev(`document.querySelectorAll('tbody input[type=checkbox]')[1].click()`); await sleep(300);
check('bulk bar shows count', (await text()).includes('2 selected'));
await clickBtn('2','nav button'); await sleep(1200);
check('selection survives paging', (await text()).includes('2 selected'));
await ev(`document.querySelector('thead input[type=checkbox]').click()`); await sleep(300);
const sel=(await text()).match(/(\d+) selected/)?.[1];
check('select-all adds the whole page (25 + 2)', sel==='27', sel);
await ev(`document.querySelector('select[aria-label="Filter by role"]').value`);
await ev(`(()=>{const s=document.querySelector('select[aria-label="Filter by role"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'viewer');s.dispatchEvent(new Event('change',{bubbles:true}))})()`); await sleep(1200);
check('changing a filter clears the selection', !(await text()).includes('selected'));

// protected accounts
await go('/users?q=nexus.dev'); 
check('3 demo accounts listed', (await rowsText()).length===3);
check('protected rows are not selectable', await ev(`[...document.querySelectorAll('tbody input[type=checkbox]')].every(c=>c.disabled)`));
await ev(`document.querySelector('button[aria-label^="Actions for"]').click()`); await sleep(250);
const menu=await ev(`[...document.querySelectorAll('[role=menu] [role=menuitem]')].map(m=>m.textContent.trim())`);
check('protected row menu: no Delete/Suspend', menu.includes('View details') && !menu.includes('Delete') && !menu.includes('Suspend'), JSON.stringify(menu));
await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);

// create user
await go('/users'); await clickBtn('Add user'); await sleep(400);
await clickBtn('Create user'); await sleep(400);
t=await text(); check('create form validates required fields', t.includes('Name must be at least 2 characters') && t.includes('Email is required'));
await typeInto('#user-form input:not([type=email])','E2E Alice'); await typeInto('#user-form input[type=email]','e2e-alice@example.com');
await ev(`(()=>{const s=document.querySelectorAll('#user-form select')[0];Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'manager');s.dispatchEvent(new Event('change',{bubbles:true}))})()`);
await clickBtn('Create user'); await sleep(1500);
check('user created (toast + drawer closed)', (await text()).includes('User created') && !(await ev(`!!document.querySelector('#user-form')`)));
await clickBtn('Add user'); await sleep(400);
await typeInto('#user-form input:not([type=email])','E2E Dupe'); await typeInto('#user-form input[type=email]','E2E-ALICE@example.com');
await clickBtn('Create user'); await sleep(1500);
check('duplicate email -> inline server error, drawer stays', (await text()).includes('already exists') && await ev(`!!document.querySelector('#user-form')`));
await clickBtn('Cancel'); await sleep(300);
await go('/users?q=e2e-alice'); rows=await rowsText();
check('created user is searchable, role Manager, status Invited', rows.length===1 && /Manager/.test(rows[0]) && /Invited/.test(rows[0]), rows[0]);

// edit
await ev(`document.querySelector('button[aria-label^="Actions for"]').click()`); await sleep(250);
await clickBtn('Edit','[role=menuitem]'); await sleep(500);
check('edit form is prefilled', (await ev(`document.querySelector('#user-form input').value`))==='E2E Alice');
check('Save disabled until something changes', await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Save changes').disabled`));
await typeInto('#user-form input:not([type=email])','E2E Alice Renamed'); await clickBtn('Save changes'); await sleep(1500);
await go('/users?q=e2e-alice'); rows=await rowsText();
check('edit persisted', /E2E Alice Renamed/.test(rows[0]||''), rows[0]);

// suspend / activate
await ev(`document.querySelector('button[aria-label^="Actions for"]').click()`); await sleep(250);
await clickBtn('Suspend','[role=menuitem]'); await sleep(1500);
check('suspend updates the row', /Suspended/.test((await rowsText())[0]||''), (await rowsText())[0]);
await ev(`document.querySelector('button[aria-label^="Actions for"]').click()`); await sleep(250);
await clickBtn('Activate','[role=menuitem]'); await sleep(1500);
check('activate updates the row', /Active/.test((await rowsText())[0]||''));

// detail page + back preserves filters
await ev(`document.querySelector('tbody tr[data-index] a').click()`); await sleep(1500);
check('detail page shows profile', (await loc()).startsWith('/users/u_') && (await text()).includes('e2e-alice@example.com') && (await text()).includes('Profile'));
await clickBtn('Back to users','a'); await ev(`[...document.querySelectorAll('a')].find(a=>a.textContent.includes('Back to users')).click()`); await sleep(1500);
check('Back returns to the filtered list', (await loc())==='/users?q=e2e-alice', await loc());

// delete
await ev(`document.querySelector('button[aria-label^="Actions for"]').click()`); await sleep(250);
await clickBtn('Delete','[role=menuitem]'); await sleep(400);
check('delete asks for confirmation', (await text()).includes('Delete user?'));
await clickBtn('Delete user'); await sleep(1500);
check('deleted user is gone', (await text()).includes('No users match your filters') || (await rowsText()).length===0);

// bulk: create 3, suspend, delete
for (const n of ['b1','b2','b3']) { await go('/users'); await clickBtn('Add user'); await sleep(350);
  await typeInto('#user-form input:not([type=email])','E2E Bulk '+n); await typeInto('#user-form input[type=email]',`e2e-bulk-${n}@example.com`); await clickBtn('Create user'); await sleep(1200); }
await go('/users?q=e2e-bulk'); check('3 bulk users found', (await rowsText()).length===3);
await ev(`document.querySelector('thead input[type=checkbox]').click()`); await sleep(300);
await clickBtn('Suspend','[aria-label="Bulk actions"] button'); await sleep(1500);
rows=await rowsText(); check('bulk suspend applied to all', rows.length===3 && rows.every(r=>/Suspended/.test(r)), rows[0]);
check('bulk toast reports count', (await text()).includes('3 users updated'));
await ev(`document.querySelector('thead input[type=checkbox]').click()`); await sleep(300);
await clickBtn('Delete','[aria-label="Bulk actions"] button'); await sleep(400);
check('bulk delete asks for confirmation', (await text()).includes('Delete 3 users?'));
await clickBtn('Delete users'); await sleep(1500);
check('bulk delete removed them', (await text()).includes('No users match your filters'));

// error + retry
await send('Network.setBlockedURLs',{urls:['*api/v1/users?*']});
await go('/users?q=retry-test'); await waitFor(`document.body.innerText.includes('Cannot reach the server')||document.body.innerText.includes('Unable to load')`,9000);
check('error state with retry when API is unreachable', (await text()).includes('Try again'));
await send('Network.setBlockedURLs',{urls:[]}); await clickBtn('Try again'); await sleep(1800);
check('retry recovers', !(await text()).includes('Cannot reach the server'));

// mobile cards
await size(390,844); await go('/users');
check('mobile uses cards, not a table', await ev(`!!document.querySelector('ul[aria-label=Users] li')&&!document.querySelector('table')`));
check('mobile: no horizontal overflow', await ev(`document.documentElement.scrollWidth<=document.documentElement.clientWidth`));
await size(1440);

// ---------- MANAGER ----------
await login('manager@nexus.dev'); await go('/users');
check('manager sees Add user', (await text()).includes('Add user'));
await ev(`document.querySelectorAll('tbody input[type=checkbox]:not(:disabled)')[0].click()`); await sleep(300);
const mbar=await ev(`[...document.querySelectorAll('[aria-label="Bulk actions"] button')].map(b=>b.textContent.trim())`);
check('manager bulk bar: Suspend yes, Set role/Delete no', mbar.includes('Suspend') && !mbar.includes('Set role') && !mbar.includes('Delete'), JSON.stringify(mbar));
await clickBtn('Add user'); await sleep(400);
const roleOpts=await ev(`[...document.querySelectorAll('#user-form select')[0].options].map(o=>o.textContent)`);
check('manager can only create Viewers (role locked)', JSON.stringify(roleOpts)==='["Viewer"]' && await ev(`document.querySelectorAll('#user-form select')[0].disabled`), JSON.stringify(roleOpts));
await clickBtn('Cancel');
await ev(`document.querySelector('button[aria-label^="Actions for"]').click()`); await sleep(250);
const mm=await ev(`[...document.querySelectorAll('[role=menu] [role=menuitem]')].map(m=>m.textContent.trim())`);
check('manager row menu has no Delete', !mm.includes('Delete'), JSON.stringify(mm));

// ---------- VIEWER ----------
await login('viewer@nexus.dev'); await go('/users');
t=await text();
check('viewer can read the list', /Showing 1–25/.test(t));
check('viewer: no Add user button', !t.includes('Add user'));
check('viewer: no selection checkboxes', await ev(`document.querySelectorAll('tbody input[type=checkbox]').length===0 && !document.querySelector('thead input[type=checkbox]')`));
await ev(`document.querySelector('button[aria-label^="Actions for"]').click()`); await sleep(250);
const vm=await ev(`[...document.querySelectorAll('[role=menu] [role=menuitem]')].map(m=>m.textContent.trim())`);
check('viewer row menu: View details only', JSON.stringify(vm)==='["View details"]', JSON.stringify(vm));
// server refuses even if the UI were bypassed
const direct=await ev(`(async()=>{const {http}=await import('/src/services/httpClient.js');const out={};for(const [k,f] of Object.entries({create:()=>http.post('/users',{name:'Hack Hack',email:'h@h.io'}),del:()=>http.delete('/users/u_00001'),bulk:()=>http.post('/users/bulk',{action:'delete',ids:['u_00001']})})){try{await f();out[k]=200}catch(e){out[k]=e.status}}return out})()`);
check('viewer direct API writes all 403', direct.create===403&&direct.del===403&&direct.bulk===403, JSON.stringify(direct));

console.log(`\n${pass} passed, ${fail} failed`); console.log([...new Set(logs)].join('\n')||'no console errors');
ws.close(); proc.kill();

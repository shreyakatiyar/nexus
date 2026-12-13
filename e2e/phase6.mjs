import { spawn } from 'node:child_process';
const edge = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const proc = spawn(edge, ['--headless=new','--disable-gpu','--remote-debugging-port=9340','--user-data-dir='+(process.env.TEMP||'/tmp')+'/nx-prof8-'+Date.now(),'about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,2500));
const list = await (await fetch('http://localhost:9340/json')).json();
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


const waitText=(re,ms=6000)=>waitFor(`${re}.test(document.body.innerText)`,ms);
const mainText=()=>ev(`document.querySelector('main')?.innerText||''`);
const badge=async()=>Number(await ev(`document.querySelector('[data-testid=bell-count]')?.textContent||'0'`).then(v=>v==='9+'?'10':v));
const unreadTab=async()=>Number((await ev(`[...document.querySelectorAll('[role=tab]')].map(t=>t.textContent).join('|')`)).match(/Unread \((\d+)\)/)?.[1]??-1);
const modal=()=>ev(`document.querySelector('[role=dialog]')?.innerText||''`);
const btnIn=(sel,t)=>clickBtn(t,sel);
await chaos({});
let t;

// ======== A. SUBSCRIPTIONS ========
await login('admin@nexus.dev'); await go('/subscriptions'); await waitFor(`document.querySelectorAll('[role=meter]').length===3`,8000); await sleep(400);
t=await mainText();
check('current plan, renewal date and status', /Growth plan/.test(t)&&/Renews on/.test(t)&&/Active/.test(t), t.slice(0,160));
check('three usage meters with status words', (await ev(`document.querySelectorAll('[role=meter]').length`))===3 && /Within limit|Near limit/.test(t));
check('meters expose accessible values', await ev(`[...document.querySelectorAll('[role=meter]')].every(m=>m.getAttribute('aria-valuetext')&&m.getAttribute('aria-valuenow'))`));
check('three plan cards, current one marked', (await ev(`document.querySelectorAll('[aria-current=true]').length`))===1 && /Starter/.test(t)&&/Enterprise/.test(t));
check('billing history lists 12+ invoices incl. a failed one', (await ev(`document.querySelectorAll('tbody tr').length`))>=12 && /Failed/.test(t) && /Paid/.test(t));
// blocked downgrade shows the server's reason inside the dialog
await clickBtn('Downgrade to Starter'); await sleep(300);
check('downgrade dialog explains the change', /Downgrade to Starter\?/.test(await modal()) && /Schedule downgrade/.test(await modal()));
await clickBtn('Schedule downgrade','[role=dialog] button'); await waitFor(`/seats but/.test(document.querySelector('[role=dialog]')?.innerText||'')`,5000);
check('server refuses (seats in use) and the dialog stays open with the reason', /allows 500 seats/.test(await modal()), (await modal()).slice(0,200));
await clickBtn('Cancel','[role=dialog] button'); await sleep(300);
// upgrade
const bell0=await badge();
await clickBtn('Upgrade to Enterprise'); await sleep(300);
check('upgrade dialog quotes a prorated charge', /charged \$[\d,.]+ today/.test(await modal()), (await modal()).slice(0,200));
await clickBtn('Upgrade now','[role=dialog] button'); await waitText(/Upgraded to Enterprise/); await sleep(1500);
t=await mainText();
check('upgrade applies immediately', /Enterprise plan/.test(t)&&/Unlimited/.test(t), t.slice(0,120));
check('a prorated invoice appears in the history', /Upgrade to Enterprise \(prorated\)/.test(t)||await ev(`document.querySelector('tbody')?.innerText.includes('Upgrade to Enterprise')`)); 
await sleep(500);
check('the server notified me: bell count went up', (await badge())===bell0+1, `${bell0} -> ${await badge()}`);
// scheduled downgrade
await clickBtn('Downgrade to Growth'); await sleep(300); await clickBtn('Schedule downgrade','[role=dialog] button'); await waitText(/Downgrade to Growth scheduled/); await sleep(1200);
t=await mainText();
check('downgrade is scheduled, not immediate', /Enterprise plan/.test(t)&&/Your plan changes to\s*Growth/.test(t), t.slice(0,200));
await clickBtn('Keep Enterprise'); await sleep(300); await clickBtn('Keep plan','[role=dialog] button'); await waitText(/Downgrade cancelled/); await sleep(1200);
check('keeping the plan clears the schedule', !/Your plan changes to/.test(await mainText()));
// cancel / resume
await clickBtn('Cancel subscription'); await sleep(300); await clickBtn('Cancel at period end','[role=dialog] button'); await waitText(/Subscription will cancel/); await sleep(1200);
t=await mainText(); check('cancel at period end shows Cancelling', /Cancelling/.test(t)&&/Cancels on/.test(t)&&/Resume subscription/.test(t));
check('plan buttons are hidden while cancelling', !(await ev(`[...document.querySelectorAll('main button')].some(b=>/^(Upgrade|Downgrade) to/.test(b.textContent.trim()))`)));
await clickBtn('Resume subscription'); await waitText(/Subscription resumed/); await sleep(1000);
check('resume restores Active', /Active/.test(await mainText())&&/Cancel subscription/.test(await mainText()));
// permissions
await login('manager@nexus.dev'); await go('/subscriptions'); await waitFor(`document.querySelectorAll('[role=meter]').length===3`,8000); await sleep(400);
t=await mainText(); check('manager can view but has no billing actions', /Enterprise plan/.test(t)&&!(await ev(`[...document.querySelectorAll('main button')].some(b=>/^(Upgrade|Downgrade|Keep|Cancel|Resume)/.test(b.textContent.trim()))`)), t.slice(0,100));
await login('viewer@nexus.dev'); await go('/subscriptions'); check('viewer is sent to 403', (await loc())==='/403', await loc());
const fresh=await (await fetch(API+'/subscription/plan',{method:'PUT',headers:{Authorization:'Bearer '+await tok('manager@nexus.dev'),'Content-Type':'application/json'},body:'{"plan":"starter"}'})).status;
check('server rejects a manager changing the plan (403)', fresh===403, fresh);

// ======== B. NOTIFICATIONS ========
await login('admin@nexus.dev'); await go('/notifications'); await waitFor(`document.querySelectorAll('main li').length>0`,8000); await sleep(600);
let u0=await unreadTab(); let b0=await badge();
check('unread tab count matches the bell badge', u0>0 && u0===b0, `${u0} vs ${b0}`);
// optimistic mark-read under a slow server
await chaos({extraLatencyMs:2500,scope:'writes'});
reqs=[]; const tm=Date.now();
await ev(`document.querySelector('main li button[aria-label^="Mark"][aria-label$="as read"]').click()`);
await waitFor(`${u0-1}===Number(([...document.querySelectorAll('[role=tab]')].map(t=>t.textContent).join('|').match(/Unread \\((\\d+)\\)/)||[])[1])`,1500);
check('mark read: tab count and badge drop instantly (server still busy)', (await unreadTab())===u0-1 && (await badge())===b0-1 && Date.now()-tm<1500, `${await unreadTab()} ${await badge()} ${Date.now()-tm}ms`);
check('...with the PATCH in flight', reqs.some(r=>r.startsWith('PATCH /api/v1/notifications/')));
await sleep(3200); await chaos({});
check('settles to the same numbers after the server confirms', (await unreadTab())===u0-1 && (await badge())===b0-1, `${await unreadTab()} ${await badge()}`);
// rollback
await chaos({failureRate:1,status:500,scope:'writes'});
await ev(`document.querySelector('main li button[aria-label^="Mark"][aria-label$="as read"]').click()`);
await waitText(/Could not update notification/,6000); await sleep(1200);
check('failed mark-read rolls back count + badge and explains', (await unreadTab())===u0-1 && (await badge())===b0-1 && /reverted/.test(await text()), `${await unreadTab()} ${await badge()}`);
// delete rollback
const items0=await ev(`document.querySelectorAll('main li').length`); const total0=Number((await text()).match(/of (\d+)/)[1]);
await ev(`document.querySelector('main li button[aria-label^="Delete"]').click()`);
await sleep(150); const itemsMid=await ev(`document.querySelectorAll('main li').length`);
await waitText(/Could not delete notification/,6000); await sleep(1200);
check('failed delete: item vanished at once, then came back', itemsMid===items0-1 && (await ev(`document.querySelectorAll('main li').length`))===items0, `${items0} ${itemsMid}`);
await chaos({});
// real delete
await ev(`document.querySelector('main li button[aria-label^="Delete"]').click()`); await sleep(1500);
check('delete removes the item for good (server total drops by one)', Number((await text()).match(/of (\d+)/)[1])===total0-1, `${total0} -> ${(await text()).match(/of (\d+)/)?.[1]}`);
// toggle unread tab
await go('/notifications?filter=unread'); await waitFor(`document.querySelectorAll('main li').length>0`,6000); await sleep(400);
const unreadItems=await ev(`document.querySelectorAll('main li').length`);
await ev(`document.querySelector('main li button[aria-label$="as read"]').click()`); await sleep(200);
check('in the Unread tab a read item leaves the list immediately', (await ev(`document.querySelectorAll('main li').length`))===unreadItems-1 || unreadItems===20);
// bell menu
await go('/'); await waitFor(`!!document.querySelector('[data-testid=bell]')`,6000); await sleep(800);
b0=await badge();
await ev(`document.querySelector('[data-testid=bell]').click()`); await waitFor(`document.querySelectorAll('[role=menu] li').length>0`,5000); await sleep(300);
check('bell menu lists the latest 5 and links to all', (await ev(`document.querySelectorAll('[role=menu] li').length`))===5 && /View all/.test(await ev(`document.querySelector('[role=menu]').innerText`)));
const firstUnread=await ev(`(()=>{const li=[...document.querySelectorAll('[role=menu] li')].find(l=>l.querySelector('.sr-only'));if(!li)return null;const t=li.innerText.split('\\n')[0];li.querySelector('button').click();return t})()`);
await sleep(600);
if(firstUnread){ check('opening an unread item marks it read and navigates to its page', (await badge())===b0-1 && (await loc())!=='/', `${b0} -> ${await badge()} at ${await loc()}`);} else check('(bell menu had no unread item)', true);
// mark all read, clear read
await go('/notifications'); await waitFor(`document.querySelectorAll('main li').length>0`,6000); await sleep(500);
await clickBtn('Mark all as read'); await waitText(/marked as read/); await sleep(700);
check('mark all as read zeroes the tab and the badge', (await unreadTab())===0 && (await badge())===0);
await go('/notifications?filter=unread'); await sleep(900);
check('Unread tab shows the caught-up empty state', /You are all caught up/.test(await text()));
await go('/notifications'); await waitFor(`document.querySelectorAll('main li').length>0`,6000);
await clickBtn('Clear read'); await waitText(/cleared/); await sleep(1500);
check('clear read empties an all-read inbox', /No notifications/.test(await text()));
// pagination
const fresh2=(await (await api('GET','/notifications?pageSize=1')).json()).meta.total;
await login('manager@nexus.dev'); await go('/notifications?pageSize=10'); await waitFor(`document.querySelectorAll('main li').length>0`,6000); await sleep(400);
check('page size 10 shows 10 rows with pagination', (await ev(`document.querySelectorAll('main li').length`))===10 && /Showing 1–10 of/.test(await text()));
await clickBtn('2','nav button'); await waitFor(`location.search.includes('page=2')`); await sleep(900);
check('page 2 is in the URL and shows different rows', /Showing 11–/.test(await text()));

// ======== C. SETTINGS ========
await login('admin@nexus.dev'); await go('/settings'); await waitFor(`!!document.querySelector('form[aria-label=Profile] input')`,8000); await sleep(500);
check('profile form is loaded with the current name', await ev(`document.querySelector('form[aria-label=Profile] input[autocomplete=name]').value`)==='Avery Admin');
check('email is read-only', await ev(`document.querySelector('form[aria-label=Profile] input[type=text][disabled], form[aria-label=Profile] input[readonly]')!==null`));
check('Save is disabled until something changes', await ev(`[...document.querySelectorAll('form[aria-label=Profile] button')].find(b=>b.textContent==='Save changes').disabled`));
await typeInto('form[aria-label=Profile] input[autocomplete=name]','A'); await clickBtn('Save changes'); await sleep(300);
check('client validation blocks a 1-letter name', /at least 2 characters/.test(await text()));
await typeInto('form[aria-label=Profile] input[autocomplete=name]','Avery Admin Jr'); await clickBtn('Save changes'); await waitText(/Profile saved/); await sleep(800);
await ev(`document.querySelector('[aria-label="Account menu"]').click()`); await sleep(200);
check('saving updates the name everywhere (account menu)', /Avery Admin Jr/.test(await ev(`document.querySelector('[role=menu]')?.innerText||''`)));
await ev(`document.body.click()`);
await api('PATCH','/me/profile',{name:'Avery Admin'});
// preferences
await go('/settings?tab=preferences'); await waitFor(`document.querySelectorAll('[role=switch]').length>=5`,8000); await sleep(400);
const sw=(l)=>`document.querySelector('[role=switch][aria-label="${l}"]')`;
check('security alerts switch is locked on', await ev(`${sw('Security')}.disabled && ${sw('Security')}.getAttribute('aria-checked')==='true'`));
const billing0=await ev(`${sw('Billing')}.getAttribute('aria-checked')`);
await chaos({extraLatencyMs:2000,scope:'writes'});
await ev(`${sw('Billing')}.click()`); await sleep(250);
check('a preference flips instantly under a slow server', (await ev(`${sw('Billing')}.getAttribute('aria-checked')`))!==billing0);
await sleep(2600); await chaos({failureRate:1,status:500,scope:'writes'});
await ev(`${sw('Team')}.click()`); const team0=await ev(`${sw('Team')}.getAttribute('aria-checked')`);
await waitText(/Could not save preference/,6000); await sleep(900);
check('a rejected preference flips back with a message', (await ev(`${sw('Team')}.getAttribute('aria-checked')`))!==team0 && /switched back/.test(await text()));
await chaos({});
await go('/settings?tab=preferences'); await waitFor(`document.querySelectorAll('[role=switch]').length>=5`,8000); await sleep(300);
check('the saved preference survives a reload', (await ev(`${sw('Billing')}.getAttribute('aria-checked')`))!==billing0);
await ev(`${sw('Billing')}.click()`); await sleep(900); // restore
await clickBtn('Dark','[role=radio]'); await sleep(300);
check('theme selection applies', await ev(`document.documentElement.classList.contains('dark')`));
await clickBtn('Light','[role=radio]');
// organization
await go('/settings?tab=organization'); await waitFor(`!!document.querySelector('form[aria-label=Organization] input')`,8000); await sleep(400);
await typeInto('form[aria-label=Organization] input:not([type=url]):not([type=email])','Acme Holdings'); await typeInto('form[aria-label=Organization] input[type=url]','acme.io');
await clickBtn('Save changes'); await sleep(300);
check('invalid website is flagged before sending', /full URL/.test(await text()));
await typeInto('form[aria-label=Organization] input[type=url]','https://acme.io'); await clickBtn('Save changes'); await waitText(/Organization saved/); await sleep(600);
check('organization saved on the server', (await (await api('GET','/org')).json()).data.name==='Acme Holdings');
await api('PATCH','/org',{defaultRole:'manager'});
await go('/users'); await waitFor(`!!document.querySelector('table tbody tr[data-index]')`,8000); await clickBtn('Add user'); await sleep(900);
check('the default role pre-fills the Add user form', await ev(`document.querySelector('#user-form select').value`)==='manager');
await api('PATCH','/org',{defaultRole:'viewer'});
await login('manager@nexus.dev'); await go('/settings?tab=organization'); await waitFor(`!!document.querySelector('form[aria-label=Organization] input')`,8000); await sleep(400);
check('manager sees the organization read-only', await ev(`[...document.querySelectorAll('form[aria-label=Organization] input,form[aria-label=Organization] select')].every(e=>e.disabled)`) && !/Save changes/.test(await text()));
await login('viewer@nexus.dev'); await go('/settings?tab=organization'); await sleep(600);
check('viewer has no Organization tab and falls back to Profile', !/Organization/.test(await ev(`[...document.querySelectorAll('[role=tab]')].map(t=>t.textContent).join('|')`)) && await ev(`!!document.querySelector('form[aria-label=Profile]')`));
// security
await login('admin@nexus.dev'); await go('/settings?tab=security'); await sleep(900);
check('demo accounts explain why the password cannot change', /shared demo account/.test(await text()) && !(await ev(`!!document.querySelector('form[aria-label="Change password"]')`)));
const gen=(await (await api('GET','/users?status=active&pageSize=50&sort=name&order=asc')).json()).data.find(u=>!u.protected);
const lg=async(pw)=>(await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:gen.email,password:pw})}));
await go('/login'); await ev(`fetch('/api/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'${gen.email}',password:'Password123!'})}).then(r=>r.json()).then(j=>localStorage.setItem('nexus.refreshToken',j.data.refreshToken))`);
await go('/settings?tab=security'); await waitFor(`!!document.querySelector('form[aria-label="Change password"]')`,8000); await sleep(400);
const pf='form[aria-label="Change password"] input';
await typeInto(`${pf}[autocomplete=current-password]`,'wrong-password-1'); await typeInto(`${pf}[autocomplete=new-password]`,'BrandNewPass99'); await typeInto(`form[aria-label="Change password"] label:nth-of-type(1)`,'');
await ev(`(()=>{const i=[...document.querySelectorAll('${pf}[autocomplete=new-password]')];i[1].focus()})()`); for(const ch of 'Different123'){await send('Input.insertText',{text:ch});await sleep(30);}
await clickBtn('Change password','form button'); await sleep(400);
check('mismatched confirmation is caught on the client', /do not match/.test(await text()));
await ev(`(()=>{const i=[...document.querySelectorAll('${pf}[autocomplete=new-password]')][1];i.select()})()`); for(const ch of 'BrandNewPass99'){await send('Input.insertText',{text:ch});await sleep(30);}
await clickBtn('Change password','form button'); await waitFor(`/incorrect/.test(document.body.innerText)`,5000);
check('a wrong current password is reported inline by the server', /Current password is incorrect/.test(await text()));
await typeInto(`${pf}[autocomplete=current-password]`,'Password123!'); await clickBtn('Change password','form button'); await waitText(/Password changed/,6000); await sleep(600);
check('password changed: old rejected, new accepted', (await lg('Password123!')).status===401 && (await lg('BrandNewPass99')).status===200);

// ======== D. layout ========
await login('admin@nexus.dev');
for (const [w,n] of [[1440,'desktop'],[820,'tablet'],[390,'mobile']]) { await size(w,900);
  for (const p of ['/subscriptions','/notifications','/settings','/settings?tab=preferences']) { await go(p); await sleep(900);
    check(`no page-level overflow: ${p} (${n})`, await ev(`document.documentElement.scrollWidth<=window.innerWidth`), await ev(`document.documentElement.scrollWidth`)); } }
check('no console errors / exceptions', logs.length===0, logs.join(' || ').slice(0,600));
await chaos({});
console.log(`\n${pass} passed, ${fail} failed`);
proc.kill(); process.exit(fail?1:0);

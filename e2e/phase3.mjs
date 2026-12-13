import { spawn } from 'node:child_process';
const edge = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const proc = spawn(edge, ['--headless=new','--disable-gpu','--remote-debugging-port=9336','--user-data-dir='+(process.env.TEMP||'/tmp')+'/nx-prof4-'+Date.now(),'about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,2500));
const list = await (await fetch('http://localhost:9336/json')).json();
const ws = new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0; const pending=new Map(); const logs=[];
ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result);pending.delete(m.id);} else if(m.method==='Runtime.exceptionThrown') logs.push('EXC '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)); else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error') logs.push('console.error: '+m.params.args.map(a=>a.value??a.description).join(' ').slice(0,200));};
const send=(method,params={})=>new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async(expression)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});return r.result?.value;};
const text=()=>ev('document.body.innerText');
const go=async(p)=>{await send('Page.navigate',{url:'http://localhost:5173'+p});await sleep(3500);};
const clickText=(t,sel='button')=>ev(`(()=>{const b=[...document.querySelectorAll('${sel}')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(t)}));if(!b)return false;b.click();return true})()`);
let pass=0,fail=0; const check=(n,ok,x='')=>{ok?pass++:fail++;console.log((ok?'PASS ':'FAIL ')+n+(ok?'':' -> '+x));};
await send('Runtime.enable');await send('Page.enable');await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});

async function login(email){
  await go('/login');
  await ev(`localStorage.clear()`);
  await ev(`fetch('/api/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'${email}',password:'Password123!'})}).then(r=>r.json()).then(j=>localStorage.setItem('nexus.refreshToken',j.data.refreshToken))`);
}
await login('admin@nexus.dev');
await go('/');
let t=await text();
check('dashboard shows 4 KPI labels', ['Revenue','Total users','Active subscriptions','Monthly growth'].every(x=>t.includes(x)));
check('KPI values loaded (no skeleton)', /\$\d+(\.\d)?K/.test(t) && /\d,\d{3}/.test(t));
check('activity feed loaded', t.includes('Recent activity') && /ago/.test(t));
const rev30 = (t.match(/\$\d{1,3}(,\d{3})+/)||[''])[0];

// change range -> URL + data change
await clickText('Last 30 days'); await sleep(300);
await clickText('Last 90 days','button[role=menuitemradio]'); await sleep(2500);
check('preset written to URL', (await ev('location.search')).includes('range=90d'));
t=await text();
const rev90=(t.match(/\$\d{1,3}(,\d{3})+/)||[''])[0];
check('chart summary updated for 90d', rev90 && rev90!==rev30, `${rev30} vs ${rev90}`);
await go('/?range=90d');
check('range restored from URL after reload', (await text()).includes('Last 90 days'));

// hover tooltip
const box = await ev(`(()=>{const r=document.querySelector('.recharts-wrapper').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()`);
await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:box.x+box.w*0.5,y:box.y+box.h*0.5}); await sleep(500);
const tip = await ev(`(()=>{const t=[...document.querySelectorAll('.recharts-tooltip-wrapper')].map(e=>e.innerText).join('|');return t})()`);
check('hover tooltip shows value + series', /\$[\d,]+/.test(tip) && tip.includes('Revenue'), tip);

// table toggle
await clickText('Table'); await sleep(300);
const rows = await ev(`document.querySelectorAll('table tbody tr').length`);
check('table view lists data rows', rows>=10, rows);
check('table has header Date/Revenue', (await ev(`document.querySelector('table thead').innerText`)).includes('Revenue'));
await clickText('Chart'); await sleep(300);
check('back to chart view', (await ev(`!!document.querySelector('.recharts-wrapper')`)));

// custom range validation
await clickText('Last 90 days'); await sleep(300);
await ev(`(()=>{const i=document.querySelectorAll('input[type=date]');const set=(el,v)=>{const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}))};set(i[0],'2026-11-30');set(i[1],'2026-11-01')})()`); await sleep(300);
check('reversed custom range shows error', (await text()).includes('Start date must be before the end date'));
check('Apply disabled when invalid', await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Apply range').disabled`));
await ev(`(()=>{const i=document.querySelectorAll('input[type=date]');const set=(el,v)=>{const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}))};set(i[0],'2026-10-01');set(i[1],'2026-10-31')})()`); await sleep(200);
await clickText('Apply range'); await sleep(2500);
check('custom range applied', (await ev('location.search')).includes('range=custom') && (await text()).includes('Oct 1, 2026'));

// analytics granularity
await go('/analytics?range=90d');
await ev(`(()=>{const s=document.querySelector('select[aria-label="Group by"]');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(s,'week');s.dispatchEvent(new Event('change',{bubbles:true}))})()`); await sleep(2500);
check('granularity in URL', (await ev('location.search')).includes('g=week'));
await clickText('Table'); await sleep(300);
const wk = await ev(`document.querySelectorAll('table')[0].querySelectorAll('tbody tr').length`);
check('weekly buckets (~13-14 rows for 90d)', wk>=12&&wk<=15, wk);
check('week label format in table', (await ev(`document.querySelectorAll('table')[0].innerText`)).includes('Week of'));

// error + retry
await send('Network.setBlockedURLs',{urls:['*analytics/revenue*']});
await go('/analytics?range=7d'); await sleep(5000);
t=await text();
check('error state shown when API unreachable', t.includes('Cannot reach the server') || t.includes('Unable to load data'));
check('other charts still render', await ev(`!!document.querySelector('.recharts-wrapper')`));
await send('Network.setBlockedURLs',{urls:[]});
await clickText('Try again'); await sleep(2500);
check('retry recovers the chart', !(await text()).includes('Cannot reach the server'));

// viewer + permissions
await login('viewer@nexus.dev'); await go('/analytics');
check('viewer can view analytics', (await text()).includes('Total revenue'));

console.log(`\n${pass} passed, ${fail} failed`); console.log([...new Set(logs)].join('\n')||'no console errors');
ws.close(); proc.kill();

/* 2.12, follow-ups: who to call today and why, what happens after the call, the
   12-month service plan, and the settings behind them.

   Every ticket here is 2 hours at $125 and a $100 part: $350.00, and with 9%
   tax on all of it ($31.50) $381.50. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const KEY = 'jzd.shop.db';
const p2=x=>String(x).padStart(2,'0');
const day=n=>{const t=new Date();t.setHours(12);t.setDate(t.getDate()+n);return t.getFullYear()+'-'+p2(t.getMonth()+1)+'-'+p2(t.getDate())};
const iso=n=>new Date(Date.now()+n*864e5).toISOString();
const fin=n=>({at:iso(n),taxRate:9,taxLabor:true,taxParts:true,taxFees:true,laborRate:125,calc:2});
const T=(id,c,v,status,n,x)=>Object.assign({id,customerId:c,vehicleId:v,date:day(n),status,complaint:'Visit',mileageIn:'81000',estimateNo:+id.slice(1)+2000,labor:[{id:'l'+id,type:'manual-labor',desc:'Front brake pads and rotors',hours:'2',rate:125,bill:'H',rateSource:'manual'}],parts:[{id:'p'+id,type:'part',desc:'Brake pad set',qty:'1',cost:'40',price:'100'}],extras:[],payments:[],history:[],notes:'SECRET-INTERNAL',internalNotes:'SECRET-INTERNAL'},x||{});
const paid=(n,a)=>({payments:[{id:'x'+n,amount:a==null?381.5:a,method:'Card',at:iso(n)}],finalized:fin(n)});
const book=()=>({settings:{shopName:'Werksform',tagline:'Automotive Service & Repair',addr:'15117 Main St, Unit 934, Mill Creek WA 98012',phone:'509-720-8239',laborRate:125,rateMin:100,rateMax:140,taxRate:9,taxLabor:true,taxParts:true,taxFees:true,nextInvoice:1100,techs:['Sam'],lastBackupAt:iso(-1),
 maintItems:[{id:'oil',name:'Oil service',match:'oil service',miles:5000,months:6,active:true},{id:'brakefluid',name:'Brake fluid',match:'brake fluid',miles:null,months:24,active:true},{id:'plugs',name:'Spark plugs',match:'spark plug',miles:60000,months:null,active:true}]},
customers:{c1:{id:'c1',name:'Dale Hansen',first:'Dale',last:'Hansen',phone:'509-555-0101',email:'dale@example.com',contactBy:'Text'},c2:{id:'c2',name:'Robin Vale',first:'Robin',last:'Vale',phone:'509-555-0102',contactBy:'Call'},c3:{id:'c3',name:'Kim Osei',phone:'',email:'kim@example.com'},
 c4:{id:'c4',name:'Quiet Person',phone:'509-555-0104',doNotContact:true},c5:{id:'c5',name:'Pat "x" <img src=x onerror=window.__hit=1>',phone:'509-555-0105'},c6:{id:'c6',name:"Sean O'Brien",phone:'509-555-0106'},c7:{id:'c7',name:'Ari Lund',phone:'509-555-0107'},c8:{id:'c8',name:'Old Friend',phone:'509-555-0108'}},
vehicles:{v1:{id:'v1',customerId:'c1',year:'2008',make:'BMW',model:'M3',plate:'ABC1234',mileage:'81000',color:'Blue'},v2:{id:'v2',customerId:'c2',year:'2013',make:'BMW',model:'335i'},v3:{id:'v3',customerId:'c3',year:'2017',make:'Audi',model:'S4'},v4:{id:'v4',customerId:'c4',year:'2011',make:'Porsche',model:'Cayman'},v5:{id:'v5',customerId:'c5',year:'2004',make:'BMW',model:"M3 <img src=x onerror=window.__hit=1>"},v6:{id:'v6',customerId:'c6',year:'2019',make:'VW',model:'Golf R'},v7:{id:'v7',customerId:'c7',year:'2015',make:'Mercedes-Benz',model:'C63'},v8:{id:'v8',customerId:'c8',year:'2001',make:'BMW',model:'330Ci'}},
orders:{o1:T('o1','c1','v1','Estimate',-5),o2:T('o2','c1','v1','Paid / Closed',-100,Object.assign({invoiceNo:1001},paid(-100),{labor:[{id:'lo2',type:'manual-labor',desc:'Oil service',hours:'1',rate:125,bill:'H',rateSource:'manual'},{id:'lo2b',type:'manual-labor',desc:'Spark plugs',hours:'1',rate:125,bill:'H',rateSource:'manual'}]})),
 o3:T('o3','c2','v2','Invoiced',-45,{invoiceNo:1002,finalized:fin(-45)}),o4:T('o4','c3','v3','Paid / Closed',-4,Object.assign({invoiceNo:1003,deliveredAt:iso(-4)},paid(-4))),
 o5:T('o5','c4','v4','Estimate',-9),o6:T('o6','c5','v5','Estimate',-3),o7:T('o7','c6','v6','In Progress',-1,{promisedAt:iso(-1/12)}),o8:T('o8','c8','v8','Paid / Closed',-400,Object.assign({invoiceNo:1004},paid(-400))),o9:T('o9','c2','v2','Estimate',-2)},
recommendations:{r1:{id:'r1',at:iso(-100),decidedAt:iso(-100),status:'Declined',vehicleId:'v1',orderId:'o2',desc:'Rear shocks — Suspension',severity:'Needs Attention',amount:640,reason:'SECRET-INTERNAL leaking',custNote:'Both rear shocks are leaking',mileage:'79000',photos:[]},r2:{id:'r2',at:iso(-20),decidedAt:iso(-20),status:'Declined',vehicleId:'v1',orderId:'o2',desc:'Front tires — Tires',severity:'Urgent',amount:null,mileage:'79000',photos:[]},r3:{id:'r3',at:iso(-20),decidedAt:iso(-20),status:'Declined',vehicleId:'v2',orderId:'o3',desc:'Cabin filter',severity:'Monitor',amount:60,photos:[]},r4:{id:'r4',at:iso(-100),status:'Proposed',vehicleId:'v1',orderId:'o2',desc:'Wiper blades — Exterior',severity:'Monitor',amount:45,photos:[]}},
appointments:{a1:{id:'a1',customerId:'c7',vehicleId:'v7',date:day(1),time:'09:00',hours:2,status:'Scheduled',concern:'Noise',requested:[],history:[]}},
maintenance:{records:[{id:'m1',vehicleId:'v1',itemId:'brakefluid',date:day(-705),mileage:'60000',source:'Receipt'}],overrides:{}},
parts:{},catalog:{labor:{},parts:{},overrides:{},disabled:{}},audit:[]});
/* a desktop with a Shop Hub, only as much of it as this needs */
const STUB = text => {
  const S = window.__S = { patches: [], disk: text };
  window.__TAURI__ = { core: { invoke: async (c, a) => {
    if (c === 'db_load') return { text: S.disk, existed: true, path: 'C:\\shop.json', sync: 'client' };
    if (c === 'db_save'){ S.disk = a.text; return { path: 'C:\\shop.json' }; }
    if (c === 'sync_status') return { mode: 'client', client: { devices: [] } };
    if (c === 'sync_take_patches') return S.patches.slice();
    if (c === 'sync_confirm_patches'){ S.patches = S.patches.filter(x => a.ids.indexOf(x.id) < 0); return null; }
    if (c === 'sync_att_status') return {};
    throw 'unknown command ' + c;
  } }, event: { listen: async () => () => {} } };
};
(async () => {
  const failures = []; let n = 0;
  const check = (name, ok, detail) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + (detail === undefined ? '' : JSON.stringify(detail)))); if (!ok) failures.push(name); };
  const browser = await chromium.launch();
  const errors = [], net = [];
  const start = async (b, opt) => {
    opt = opt || {};
    const p = await (await browser.newContext({ viewport: { width: opt.width || 1366, height: 768 } })).newPage();
    p.on('pageerror', e => errors.push(e.message));
    await p.route('**/*', r => { if (!r.request().url().startsWith('http')) return r.continue(); net.push(r.request().url()); return r.abort(); });
    if (opt.stub) await p.addInitScript(STUB, JSON.stringify(b));
    else await p.addInitScript(([k, t]) => { if (t && !localStorage.getItem(k)) localStorage.setItem(k, t); }, [KEY, b ? JSON.stringify(b) : '']);
    await p.addInitScript(() => { window.__opened = []; window.__hubTestOpen = async u => { window.__opened.push(u); }; window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
    await p.goto(APP); await p.waitForFunction(() => window.__booted); await p.waitForTimeout(80);
    return p;
  };
  let page = await start(book());
  const ev = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms || 50);
  const rows = () => ev(() => { const o = {}; fuModel().rows.forEach(r => { o[r.cid + '/' + r.vid] = r.list.map(x => x.kind).join(','); }); return o; });
  const lines = (c, k) => ev(([c, k]) => { const r = fuModel().rows.find(r => r.cid === c && r.reasons[k]); return r ? r.reasons[k].map(i => i.line) : []; }, [c, k]);
  const pick = async t => { await page.locator('.askform .afpick button', { hasText: t }).first().click(); };
  const ok = async () => { await page.click('.askform .afok'); await wait(); };
  const last = () => ev(() => vals(db.followUps).filter(f => f.outcome).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1)[0]);
  const formGone = async () => await page.locator('.askform').count() === 0;

  /* ---- who is on the list ---- */
  check('an old book opens, with the usual day counts and wording filled in and nothing of the owner\'s changed', await ev(() => db.settings.followUp.days.estimateDays === 3 && db.settings.laborRate === 125 && db.settings.shopName === 'Werksform' && Object.keys(db.followUps).length === 0));
  await ev(() => go('followups'));
  let r = await rows();
  check('one row for each customer and car, with every reason under it', JSON.stringify(r) === JSON.stringify({ 'c6/v6': 'promise', 'c7/v7': 'confirm', 'c2/v2': 'owed', 'c5/v5': 'estimate', 'c1/v1': 'estimate,declined,maintenance', 'c3/v3': 'pickup', 'c8/v8': 'gone' }), r);
  check('the page draws those rows once each', await page.locator('.fu-row').count() === 7 && await page.locator('.fu-row', { hasText: 'Dale Hansen' }).count() === 1);
  check('an estimate says its total and how long it has waited', (await lines('c1', 'estimate')).join() === 'EST-2001, $381.50, waiting 5 days', await lines('c1', 'estimate'));
  check('an estimate two days old is not asked about yet, and three days is', !(r['c2/v2'] || '').includes('estimate') && r['c5/v5'] === 'estimate');
  check('money owed is the balance from the ticket itself', (await lines('c2', 'owed')).join() === '$381.50 on INV-1002, 45 days', await lines('c2', 'owed'));
  const dec = await lines('c1', 'declined');
  check('declined work: urgent after 14 days, the rest after 60, and the urgent one first', dec.length === 2 && /^Front tires, declined .*urgent$/.test(dec[0]) && /^Rear shocks, \$640\.00/.test(dec[1]), dec);
  check('work declined 20 days ago that is not urgent waits its turn', !(r['c2/v2'] || '').includes('declined'));
  const mnt = await lines('c1', 'maintenance');
  check('maintenance comes from the shop\'s interval and its own record: brake fluid is due soon, the oil done 100 days ago is not', mnt.length === 1 && /^Brake fluid, due soon/.test(mnt[0]), mnt);
  check('it is the same answer the vehicle page gives', await ev(() => vehicleMaintenance('v1').filter(m => m.state === 'DUE NOW' || m.state === 'DUE SOON').map(m => m.item.name).join() === 'Brake fluid' && vals(db.orders).length === 9 && db.maintenance.records.length === 1));
  check('somebody marked Do not contact is not on the list, and the page says who was left off', !Object.keys(r).some(k => k.startsWith('c4')) && await page.locator('details', { hasText: 'Do not contact' }).innerText().then(t => /1 left off/.test(t)));
  check('hostile names are shown as text', await ev(() => !window.__hit) && await page.locator('.fu-row', { hasText: '<img src=x' }).count() === 1);

  /* ---- chips and search ---- */
  const chips = await page.locator('.ordchip').allInnerTexts();
  check('a chip for each reason, with its count', chips.map(t => t.replace(/\s+/g, ' ')).join('|') === 'Everyone 7|Promised time missed 1|Confirm appointment 1|Money owed 1|Estimate unanswered 2|Check on the car 1|Declined work 1|Maintenance due 1|Not seen lately 1', chips);
  await page.locator('.ordchip', { hasText: 'Estimate unanswered' }).click();
  check('a chip narrows the list', await page.locator('.fu-row').count() === 2);
  await page.locator('.ordchip', { hasText: 'Everyone' }).click();
  await page.fill('#fuq', 'golf'); await wait();
  check('typing finds a car without losing the caret', await page.locator('.fu-row').count() === 1 && await ev(() => document.activeElement.id === 'fuq'));
  await page.fill('#fuq', 'nobody here'); await wait();
  check('an empty result says how to get back', await page.locator('.empty button').innerText() === 'Show everyone');
  await page.click('.empty button');

  /* ---- a car that is coming in or is here is left alone ---- */
  check('a car already booked in is not asked to come in', await ev(() => { const a = newAppointment({ customerId: 'c1', vehicleId: 'v1', date: shiftDate(todayStr(), 5) }); const has = fuModel().rows.some(r => r.cid === 'c1'); delete db.appointments[a.id]; return !has && fuModel().rows.some(r => r.cid === 'c1'); }));
  check('a recommendation carried onto a later ticket is not offered twice', await ev(() => { addRecommendation({ id: 'rx', vehicleId: 'v1', orderId: 'o1', desc: 'Rear shocks', status: 'Awaiting Approval', carriedFrom: 'r1' }); const l = fuModel().rows.find(r => r.cid === 'c1').reasons.declined.map(i => i.recId); delete db.recommendations.rx; return l.join() === 'r2'; }));
  check('a new owner is not chased for work the last owner declined', await ev(() => { db.vehicles.v1.customerId = 'c3'; const x = fuModel().rows.filter(r => r.reasons.declined).length; db.vehicles.v1.customerId = 'c1'; return x === 0; }));
  check('an archived customer comes up only for money owed', await ev(() => { db.customers.c1.archived = true; db.customers.c2.archived = true; const m = fuModel().rows; delete db.customers.c1.archived; delete db.customers.c2.archived; return !m.some(r => r.cid === 'c1') && m.find(r => r.cid === 'c2').list.map(x => x.kind).join() === 'owed'; }));

  /* ---- text, in the shop's words, then what happened ---- */
  const row = t => page.locator('.fu-row', { hasText: t });
  check('the way they like to be reached comes first', await row('Dale Hansen').locator('.fu-acts button').first().innerText() === 'Text' && await row('Robin Vale').locator('.fu-acts button').first().innerText() === 'Call' && await row('Kim Osei').locator('.fu-acts button').first().innerText() === 'Email');
  await row('Dale Hansen').locator('.fu-acts button', { hasText: 'Text' }).click(); await wait();
  check('with several reasons it asks which to bring up', await page.locator('.askform .afcheck').count() === 3);
  await page.locator('#af_maintenance').uncheck(); await ok();
  const msg = await page.inputValue('#af_text');
  check('the message is the shop\'s wording, filled in, and names the car once', msg === 'Hi Dale, this is Werksform. Checking in on the estimate for your 2008 BMW M3: Front brake pads and rotors. Any questions, or would you like to set a day for it? Last time it was here we noted: Front tires and Rear shocks. If you want it taken care of, we can set a day. Reply here or call 509-720-8239.', msg);
  check('nothing internal is in it', !/SECRET|40\.00|Suspension/.test(msg));
  await page.fill('#af_text', 'Hello from us & you'); await ok();
  check('it opens in their own messages and is not sent', await ev(() => __opened.join()) === 'sms:+15095550101?body=Hello%20from%20us%20%26%20you', await ev(() => __opened));
  check('then it asks how it went, with Message sent ready', await page.locator('.askform .afpick .on').innerText() === 'Message sent');
  await ok(); let f = await last();
  check('the outcome is kept: who, how, about what, and the day it comes back (2 days)', f.outcome === 'left' && f.via === 'Text' && f.customerId === 'c1' && f.vehicleId === 'v1' && f.covers.length === 3 && f.covers.every(c => c.id && c.until === day(2)) && !!f.createdAt && !!f.updatedAt, f);
  check('only the reasons talked about are hidden', (await rows())['c1/v1'] === 'maintenance');
  check('they are back when the wait is over', await ev(d => { const k = fuHiddenKeys(d[0]).size, j = fuHiddenKeys(d[1]).size; return k === 3 && j === 0; }, [day(1), day(2)]));
  check('today\'s calls are listed with a way to take one back', /Dale Hansen/.test(await page.locator('.fu-done').innerText()));
  await page.locator('.fu-done button', { hasText: 'Undo' }).click(); await wait();
  check('taking it back puts them on the list again', (await rows())['c1/v1'] === 'estimate,declined,maintenance' && await ev(() => vals(db.followUps).length === 0));

  /* ---- call ---- */
  await ev(() => { __opened.length = 0; });
  await row('Ari Lund').locator('.fu-acts button', { hasText: 'Call' }).click(); await wait();
  check('Call dials, and shows something to say', await ev(() => __opened.join()) === 'tel:+15095550107' && /You could say: Hi Ari Lund, this is Werksform\. Your 2015 Mercedes-Benz C63 is booked for .* at 9:00am\./.test(await page.locator('.askform').innerText()), await page.locator('.askform').innerText());
  await ok();
  check('an outcome has to be picked', await page.locator('.aferr').innerText() === 'Pick how it went.');
  await pick('Reached'); await ok();
  check('reaching them confirms the appointment through its own history', await ev(() => db.appointments.a1.status === 'Confirmed' && db.appointments.a1.history.length === 1) && !(await rows())['c7/v7']);
  await page.locator('.toast button', { hasText: 'Undo' }).last().click(); await wait();
  check('Undo takes the confirmation back too', await ev(() => db.appointments.a1.status === 'Scheduled') && (await rows())['c7/v7'] === 'confirm');

  /* ---- the other outcomes ---- */
  const outcome = async (who, what, date) => { await row(who).locator('.fu-acts button', { hasText: 'Outcome' }).click(); await wait(); await pick(what); if (date) await page.fill('#af_date', date); await ok(); };
  await outcome('Robin Vale', 'Try again on a date');
  check('Try again needs a day', await page.locator('.aferr').innerText() === 'Pick the day to try again.');
  await page.fill('#af_date', day(0)); await ok();
  check('and the day has to be ahead', await page.locator('.aferr').innerText() === 'Pick a day after today.');
  await page.fill('#af_date', day(9)); await page.fill('#af_note', 'Pays <b>Friday</b>'); await ok();
  f = await last();
  check('it comes back on exactly that day', f.outcome === 'again' && f.covers[0].until === day(9) && !(await rows())['c2/v2'] && await ev(d => fuHiddenKeys(d).size === 0, day(9)), f);
  await outcome('Pat "x"', 'Not interested'); f = await last();
  check('not interested in an estimate: that estimate never comes up again', f.covers[0].until === 'never' && !(await rows())['c5/v5']);
  check('but sending it again on another day is a new question', await ev(() => { db.orders.o6.date = shiftDate(todayStr(), -4); const y = fuModel().rows.some(r => r.cid === 'c5'); db.orders.o6.date = shiftDate(todayStr(), -3); return y; }));
  await outcome('Old Friend', 'Reached'); f = await last();
  check('reached somebody not seen lately: 90 days', f.covers[0].until === day(90), f.covers);

  /* ---- booked ---- */
  await row('Dale Hansen').locator('.fu-acts button', { hasText: 'Outcome' }).click(); await wait(); await ok(); await pick('Booked'); await ok();
  let a = await ev(() => JSON.parse(JSON.stringify(apptDraft)));
  check('Booked opens the ordinary appointment with the work on it', await ev(() => view === 'appt') && a.customerId === 'c1' && a.vehicleId === 'v1' && a.requested.map(x => x.desc).join('|') === 'Front brake pads and rotors|Front tires — Tires|Rear shocks — Suspension|Brake fluid' && a.requested.every(x => x.id), a);
  check('with the hours and labor price of the estimate, the declined price, and where the parts are', Number(a.requested[0].hours) === 2 && a.requested[0].amount === 250 && a.requested[2].amount === 640 && a.requested[2].recId === 'r1' && Number(a.hours) === 2 && /EST-2001/.test(a.notes), a);
  check('until it is saved nothing is booked, so they stay on the list', await ev(() => !!fuModel().rows.find(r => r.cid === 'c1') && !vals(db.appointments).some(x => x.customerId === 'c1')));
  await page.fill('#a_date', day(20)); await page.click('text=Save appointment'); await wait();
  check('once it is saved they are off it', !(await rows())['c1/v1'] && await ev(() => vals(db.appointments).filter(x => x.customerId === 'c1').length === 1));
  check('cancelling the appointment brings them back', await ev(() => { const x = vals(db.appointments).find(x => x.customerId === 'c1'); x.status = 'Cancelled'; const y = fuModel().rows.some(r => r.cid === 'c1' && r.list.length === 3); x.status = 'Scheduled'; return y; }));

  /* ---- the customer page ---- */
  await ev(() => openCustomer('c2'));
  const hist = await page.locator('.fu-hist').innerText();
  check('the customer page keeps every contact, with the note as text', /Try again later/.test(hist) && /Pays <b>Friday<\/b>/.test(hist) && /invoice INV-1002/.test(hist), hist);
  await page.click('.toolbar >> text=Edit'); await page.check('#c_dnc'); await page.click('#c_save'); await wait();
  check('Do not contact is set on the customer and shown', await ev(() => db.customers.c2.doNotContact === true) && await page.locator('.badge', { hasText: 'DO NOT CONTACT' }).count() === 1);
  check('and it holds in every way out: the list, the message and the plan', await ev(async () => { fuUndo(vals(db.followUps).find(f => f.outcome === 'again').id, true); __opened.length = 0; const off = !fuModel().rows.some(r => r.cid === 'c2') && fuModel().quiet.some(r => r.cid === 'c2'); await fuPlanSend('v2'); return off && !document.querySelector('.askform') && !__opened.length; }));
  await page.click('.toolbar >> text=Edit'); await page.uncheck('#c_dnc'); await page.click('#c_save'); await wait();
  check('unticking removes the mark completely', await ev(() => !('doNotContact' in db.customers.c2)));
  check('merging keeps a Do not contact', await ev(() => { const p = mergePlan('c1', 'c4'); return p.fill.doNotContact === true; }));

  /* ---- the plan ---- */
  await ev(() => { delete db.appointments[vals(db.appointments).find(x => x.customerId === 'c1').id]; openVehicle('v1'); });
  const plan = () => ev(() => { const p = fuPlan('v1'), o = {}; p.groups.forEach(g => { if (g.items.length) o[g.month] = g.items.map(x => x.desc + ' ' + x.price).join('|') + ' = ' + g.total; }); o.all = p.total; return o; });
  const bf = await ev(() => vehicleMaintenance('v1').find(m => m.item.id === 'brakefluid').dueDate.slice(0, 7)), oil = await ev(() => vehicleMaintenance('v1').find(m => m.item.id === 'oil').dueDate.slice(0, 7));
  let p = await plan();
  check('work with a real date sits in its month; the rest is when convenient, never a made-up date', p[bf] === 'Brake fluid null = 0' && p[oil] === 'Oil service null = 0' && p.later === 'Rear shocks 640|Wiper blades 45|Front tires null|Spark plugs null = 685' && p.all === 685, p);
  const months = await ev(() => fuMonths());
  const item = t => page.locator('#fuPlan .fu-item', { hasText: t });
  await item('Rear shocks').locator('select').selectOption(months[6]); await wait();
  check('moving an item changes its month and the totals', (p = await plan())[months[6]] === 'Rear shocks 640 = 640' && /= 45$/.test(p.later) && p.all === 685, p);
  check('only what changed is written', await ev(m => JSON.stringify(db.followUps.fuplan_v1.items) === JSON.stringify({ 'rec|r1': { id: 'rec|r1', month: m } }) && db.recommendations.r1.status === 'Declined', months[6]), await ev(() => db.followUps.fuplan_v1));
  await item('Front tires').locator('.fu-price').click(); await wait(); await page.fill('#af_price', '1,250.50'); await ok();
  check('a price can be set: 45 + 1,250.50 = 1,295.50, and 1,935.50 in all', /= 1295\.5$/.test((p = await plan()).later) && p.all === 1935.5, p);
  await item('Rear shocks').locator('.fu-price').click(); await wait(); await page.fill('#af_price', ''); await ok();
  check('or left as price to follow', (p = await plan())[months[6]] === 'Rear shocks null = 0' && await item('Rear shocks').locator('.fu-price').innerText() === 'Price to follow', p);
  await item('Rear shocks').locator('.fu-price').click(); await wait(); await page.fill('#af_price', '640'); await ok();
  await page.click('#fuPlan >> text=+ Add work'); await wait(); await page.fill('#af_desc', 'Winter "tires" <img src=x onerror=window.__hit=1>'); await page.selectOption('#af_month', months[6]); await page.fill('#af_price', '100'); await ok();
  check('work can be added by hand', (p = await plan())[months[6]].endsWith('= 740') && p.all === 2035.5 && await ev(() => !window.__hit), p);
  await item('Wiper blades').locator('text=Remove').click(); await wait();
  check('removing takes it off the plan only', (p = await plan()).all === 1990.5 && await ev(() => db.recommendations.r4.status === 'Proposed'), p);
  await page.click('#fuPlan >> text=Put back'); await wait();
  check('and it can be put back', (await plan()).all === 2035.5);
  check('a month that has gone by shows as this month', await ev(() => { db.followUps.fuplan_v1.items['rec|r4'].month = '2020-01'; const g = fuPlan('v1').groups[0], y = g.items.some(x => x.desc === 'Wiper blades'); delete db.followUps.fuplan_v1.items['rec|r4'].month; return y; }));

  await page.click('#fuPlan >> text=Print'); await page.waitForTimeout(300);
  const paper = await ev(() => document.querySelector('#printArea').textContent);
  check('the plan prints on the shop\'s own paper with the total', await ev(() => __printed === 1 && !!document.querySelector('#printArea .inv .wf-band')) && /Rear shocks/.test(paper) && /\$2,035\.50/.test(paper) && /price to follow/.test(paper) && /When convenient/.test(paper), paper);
  check('nothing private or untrue on it: no notes, no cost, no claim to be the maker\'s schedule', !/SECRET|cost|margin|OEM|manufacturer|tuning|undefined|null|NaN/i.test(paper) && /Both rear shocks are leaking/.test(paper) && await ev(() => !window.__hit));
  await ev(() => { __opened.length = 0; });
  await page.click('#fuPlan >> text=Send text'); await wait(); const pm = await page.inputValue('#af_text'); await ok();
  check('the plan goes as a text the person sends, and the history says so', /Here is a service plan for your 2008 BMW M3\./.test(pm) && /Rear shocks \$640\.00/.test(pm) && !/SECRET/.test(pm) && (await ev(() => __opened[0])).startsWith('sms:+15095550101') && (await last()).outcome === 'plan', pm);
  await page.locator('#fuPlan .fu-month', { hasText: 'Rear shocks' }).locator('text=Book this month').click(); await wait();
  a = await ev(() => JSON.parse(JSON.stringify(apptDraft)));
  check('Book this month opens an appointment in that month, on a weekday, with that work and those prices', a.date.slice(0, 7) === months[6] && [0, 6].indexOf(new Date(a.date + 'T12:00:00').getDay()) < 0 && a.requested.map(x => x.amount).sort().join() === '100,640', a);
  await page.click('text=Save appointment'); await wait(); await ev(() => openVehicle('v1'));
  check('and the plan shows it is booked', /Booked /.test(await item('Rear shocks').innerText()));

  /* ---- the dashboard ---- */
  await ev(() => go('dash'));
  const want = await ev(() => fuModel().rows.length);
  check('the dashboard has one line with the count', await page.locator('.fu-dash b').innerText() === 'Follow-ups today: ' + want);
  await page.click('.fu-dash button'); await wait();
  check('and it leads to the list', await ev(() => view === 'followups'));

  /* ---- settings ---- */
  await ev(() => go('settings'));
  check('Follow-ups is in the settings index', await page.locator('#setIdx button', { hasText: 'Follow-ups' }).count() === 1);
  await page.fill('#fu_d_estimateDays', '10'); await page.fill('#fu_d_owedDays', 'soon'); await page.fill('#fu_t_hello', 'Hey {first},');
  check('a change shows the save bar', await ev(() => !document.querySelector('#setBar').hidden));
  await ev(() => { db.settings.followUp.days.goneMonths = 11; db.settings.shopName = 'From elsewhere'; });
  await page.click('#setBar >> text=Save settings'); await wait();
  check('only the changed fields are saved, a word where a number goes is refused, and another computer\'s change stays', await ev(() => { const s = db.settings, x = s.followUp; return x.days.estimateDays === 10 && x.days.owedDays === 30 && x.days.goneMonths === 11 && s.shopName === 'From elsewhere' && x.texts.hello === 'Hey {first},' && /^Reply here/.test(x.texts.bye); }), await ev(() => db.settings.followUp));
  check('the new number is used', !((await rows())['c1/v1'] || '').includes('estimate'));
  await page.fill('#fu_t_hello', ''); await page.click('#setBar >> text=Save settings'); await wait();
  check('emptying a message brings the usual wording back', await page.inputValue('#fu_t_hello') === 'Hi {first}, this is {shop}.');
  check('with no shop phone the message does not leave a hole', await ev(() => { const was = db.settings.phone; db.settings.phone = ''; const t = fuFill(fuText('bye'), fuData('c1', 'v1')); db.settings.phone = was; return t === 'Reply here.'; }));

  /* ---- only OEM intervals that were verified ---- */
  check('a verified maker\'s interval counts once there is a record; one with unknown history is not guessed', await ev(() => {
    const op = oemAddManual('v3', { name: 'Haldex service', type: 'time', months: 24, document: 'Booklet p.12', verifiedBy: 'Sam' });
    const x = fuIndex(), before = fuMaintenance('v3', x).length;
    oemMarkCompleted('v3', op, { date: shiftDate(todayStr(), -800), mileage: '', source: 'Receipt' });
    const l = fuMaintenance('v3', fuIndex()); return before === 0 && l.length === 1 && l[0].now && l[0].oem; }));

  /* ---- 390 wide ---- */
  await page.waitForTimeout(300); await page.setViewportSize({ width: 390, height: 800 });
  const fits = async sel => ev(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return r.right <= 391 && e.scrollWidth <= e.clientWidth + 1; }, sel);
  await ev(() => go('followups')); const f1 = await fits('.fu-list'); await ev(() => openVehicle('v1')); const f2 = await fits('#fuPlan');
  check('the list and the plan fit a phone', f1 && f2, [f1, f2]);
  await page.close();

  /* ---- another computer, while a sheet is open ---- */
  page = await start(book(), { stub: true });
  await ev(() => go('followups'));
  await row('Dale Hansen').locator('.fu-acts button', { hasText: 'Outcome' }).click(); await wait(); await ok(); await pick('Reached'); await page.fill('#af_note', 'half typed');
  await ev(async () => { __S.patches = ['name', 'first', 'last', 'phone', 'email', 'contactBy', 'id'].map((k, i) => ({ id: i + 1, path: ['customers', 'c1', k], del: true })).concat({ id: 9, path: ['customers', 'c2', 'first'], value: 'Bobbie' }); await syncPull(); });
  check('what they typed stays while the form is open', await page.inputValue('#af_note') === 'half typed' && await ev(() => db.customers.c2.first === 'Robin'));
  await ev(() => { delete db.customers.c1; }); await ok();
  check('if the customer went away meanwhile it says so and writes nothing', /no longer in the book/.test(await ev(() => document.querySelector('#toasts').innerText)) && await ev(() => vals(db.followUps).length === 0) && await formGone());
  await page.waitForTimeout(200);
  check('and what was waiting comes in', await ev(() => db.customers.c2.first === 'Bobbie') && /Bobbie|Robin/.test(await row('335i').innerText()));
  await page.fill('#fuq', 'rob'); await page.focus('#fuq');
  await ev(async () => { __S.patches = [{ id: 20, path: ['customers', 'c2', 'doNotContact'], value: true }]; await syncPull(); });
  check('a change arriving while somebody types does not take the box away', await page.inputValue('#fuq') === 'rob' && await ev(() => document.activeElement.id === 'fuq'));
  await ev(() => { fuNow.rows.find(r => r.cid === 'c2') && fuContact('c2', 'v2', 'Call'); }); await wait();
  check('and Do not contact set elsewhere is respected on a list drawn before it', await ev(() => __opened.length === 0) && await formGone());
  await ev(() => { document.activeElement.blur(); openVehicle('v2'); }); await page.waitForTimeout(100);
  await page.locator('#fuPlan .fu-item', { hasText: 'Cabin filter' }).locator('.fu-price').click(); await wait(); await page.fill('#af_price', '75');
  await ev(() => { db.recommendations.r3.status = 'Completed'; }); await ok();
  check('a plan item finished elsewhere is not written back', await ev(() => !db.followUps.fuplan_v2) && /no longer on the plan/.test(await ev(() => document.querySelector('#toasts').innerText)));
  check('two computers changing one plan both keep their change', await ev(() => { db.recommendations.r3.status = 'Declined'; const m = fuMonths()[2]; fuPlanSet('v2', 'rec|r3', { price: 80 }); syncApplyPatch({ path: ['followUps', 'fuplan_v2', 'items', 'rec|r3', 'month'], value: m }); const x = fuPlan('v2').items.find(i => i.key === 'rec|r3'); return x.price === 80 && x.month === m; }));
  await page.close();

  /* ---- a brand-new shop ---- */
  page = await start(null);
  await ev(() => go('followups'));
  check('an empty shop says what to do next', /No customers yet/.test(await page.locator('.empty').innerText()));
  check('and a first car opens with an empty plan', await ev(() => { db.customers.n = { id: 'n', name: 'New' }; db.vehicles.nv = { id: 'nv', customerId: 'n', make: 'BMW', model: 'M2' }; openVehicle('nv'); fuPlanSet('nv', 'own|x', { own: true, desc: 'Tires', month: 'later', price: 10 }); return fuPlan('nv').total === 10; }));

  /* ---- a big book: 3,000 customers, 10,000 tickets ---- */
  const ms = await ev(() => {
    const names = ['Oil service', 'Brake fluid flush', 'Spark plugs', 'Front pads'], st = ['Paid / Closed', 'Paid / Closed', 'Paid / Closed', 'Paid / Closed', 'Invoiced', 'Estimate', 'Completed', 'Declined'];
    db.settings.maintItems.forEach((m, i) => { m.miles = 5000 * (i + 1); m.months = 6 * (i + 1); });
    for (let i = 0; i < 3000; i++){ db.customers['c' + i] = { id: 'c' + i, name: 'Person ' + i, phone: '509-555-0100' }; db.vehicles['v' + i] = { id: 'v' + i, customerId: 'c' + i, make: 'BMW', model: 'M3', mileage: '60000' }; }
    for (let i = 0; i < 10000; i++){ const c = i % 3000, d = shiftDate(todayStr(), -((i * 37) % 1500)), s = st[i % 8];
      db.orders['o' + i] = { id: 'o' + i, customerId: 'c' + c, vehicleId: 'v' + c, date: d, status: s, estimateNo: i + 1, mileageIn: '50000', history: [], labor: [{ id: 'a' + i, desc: names[i % 4], hours: '2', rate: 125, bill: 'H', rateSource: 'manual' }], parts: [{ id: 'p' + i, desc: 'Part', qty: '1', price: '20' }], extras: [], payments: s[0] === 'P' ? [{ id: 'y' + i, amount: 500, at: d }] : [] }; }
    for (let i = 0; i < 3000; i++) db.recommendations['r' + i] = { id: 'r' + i, vehicleId: 'v' + i, orderId: 'o' + i, desc: 'Struts', status: 'Declined', at: shiftDate(todayStr(), -100) + 'T12:00:00Z' };
    const t = f => { const a = performance.now(); f(); return Math.round(performance.now() - a); };
    return { list: t(() => go('followups')), again: t(() => go('followups')), chip: t(() => { fuChip = 'maintenance'; fuDraw(); }), line: t(fuDashLine), rows: fuNow.rows.length, orders: vals(db.orders).length, same: vehicleMaintenance('v10').filter(m => /DUE (NOW|SOON)/.test(m.state)).map(m => m.item.name).sort().join() === (fuNow.rows.find(r => r.vid === 'v10').reasons.maintenance || []).map(i => i.say).sort().join() };
  });
  console.log('      timings in ms: ' + JSON.stringify(ms));
  check('the list stays quick with 3,000 customers and 10,000 tickets (under a second on a busy machine)', ms.list < 1000 && ms.again < 1000 && ms.chip < 200 && ms.line < 1000 && ms.rows > 1000 && ms.orders === 10000, ms);
  check('and still gives the vehicle page\'s own answer', ms.same);
  check('only 40 rows are drawn at first', await page.locator('.fu-row').count() === 40);

  check('nothing threw and nothing went to the network', errors.length === 0 && net.length === 0, { errors, net });
  await browser.close();
  console.log(failures.length ? '\n' + failures.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' FOLLOW-UP CHECKS PASSED');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

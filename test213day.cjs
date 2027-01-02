/* 2.13: whole working days, through the real screens.

   Everything here is clicked and typed the way the owner would do it; the book
   (`db`) is only read, to check what the clicks left behind. Every figure is
   worked out by hand in the comment beside it. Each day is a separate browser
   page, so one can be run alone: node test213day.cjs 2 */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().split(String.fromCharCode(92)).join('/') + '/index.html';
const KEY = 'jzd.shop.db', only = process.argv[2] || '';
const failures = []; let last = null;
function check(name, cond, detail){
  console.log((cond ? ' PASS   ' : ' FAIL   ') + name + (cond || detail === undefined ? '' : '\n        ' + JSON.stringify(detail).slice(0, 900)));
  if (!cond) failures.push(name);
}
const p2 = x => String(x).padStart(2, '0');
const day = n => { const t = new Date(); t.setHours(12); t.setDate(t.getDate() + n); return t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate()); };
/* the small book the later days start from: one stocked shelf, two customers */
const book = () => ({ settings: { shopName: 'Werksform', addr: '15117 Main St, Mill Creek WA', phone: '509-720-8239', laborRate: 125, rateMin: 100, rateMax: 140, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, techs: ['Marco'], partsMarkup: 40, fees: [{ id: 'f1', name: 'Shop supplies', mode: 'percent', value: '5', base: 'labor', taxable: true, active: true }] },
  customers: { c1: { id: 'c1', name: 'Dale Hansen', first: 'Dale', last: 'Hansen', phone: '509-555-0101' }, c2: { id: 'c2', name: 'Robin Vale', first: 'Robin', last: 'Vale', phone: '509-555-0102' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3', plate: 'ABC1234', mileage: '81000' }, v2: { id: 'v2', customerId: 'c2', year: '2013', make: 'BMW', model: '335i', plate: 'XYZ9', mileage: '60000' } },
  vendors: { ven1: { id: 'ven1', name: 'FCP Euro' } },
  parts: { pads: { id: 'pads', desc: 'Front brake pad set', sku: 'PAD-1', category: 'Brakes', unit: 'each', cost: 40, onHand: 4, tracked: true, reorderLevel: 1, defaultVendorId: 'ven1', active: true } },
  orders: {}, catalog: { labor: {}, parts: {}, overrides: {}, disabled: {} }, vinCache: {}, audit: [] });

(async () => {
  const browser = await chromium.launch();
  /* ---------- hands ---------- */
  async function open(seed){
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage();
    page.setDefaultTimeout(6000); last = page;
    const w = { page, errs: [], said: [], yes: true };
    page.on('pageerror', e => w.errs.push(e.message));
    page.on('dialog', d => { w.said.push(d.message()); w.yes ? d.accept() : d.dismiss(); });
    await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
    await page.goto(APP);
    await page.evaluate(([k, v]) => { localStorage.clear(); if (v) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, seed || null]);
    const quiet = () => page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
    w.reload = async () => { await page.reload(); await page.waitForSelector('#nav'); await page.waitForTimeout(250); await quiet(); };
    await w.reload();
    w.ev = (f, a) => page.evaluate(f, a);
    w.rest = (n = 90) => page.waitForTimeout(n);
    w.go = async v => { await page.click(`#nav [data-view="${v}"]`); await w.rest(); };
    w.b = (scope, text) => page.locator(`${scope} button:visible`, { hasText: new RegExp('^\\s*' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$') }).first();
    /* what is under a closed "More" or "Other papers" is opened first, as a person would */
    w.reach = loc => loc.evaluateAll(els => { for (const e of els){ if (!e.closest('.au-menu,.wo-more')) return; } const e = els[0]; if (e) for (let d = e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; });
    w.hit = async (scope, text) => { const all = page.locator(`${scope} button`, { hasText: new RegExp('^\\s*' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$') }); if (!await w.b(scope, text).count()) await w.reach(all); await w.b(scope, text).click(); await w.rest(); };
    w.hit2 = async (scope, text) => { if (!await w.b(scope, text).count()) await w.reach(page.locator(`${scope} button`, { hasText: text })); await w.b(scope, text).dblclick(); await w.rest(180); };
    /* the form on top: fill it as named, then press its button (twice = a double-click) */
    w.form = async (o, how) => {
      const f = page.locator('.askform').last(); await f.waitFor();
      for (const k in o || {}){ const el = f.locator('#af_' + k);
        const kind = await el.evaluate(e => e.classList.contains('afpick') ? 'pick' : e.tagName === 'SELECT' ? 'select' : e.type);
        if (kind === 'pick') await el.locator(`[data-v="${o[k]}"]`).click(); else if (kind === 'select') await el.selectOption(o[k]); else if (kind === 'checkbox') await el.setChecked(o[k]); else await el.fill(String(o[k])); }
      if (how === 'look') return f.innerText();
      const text = await f.innerText();
      if (how === 'twice') await f.locator('.afok').dblclick(); else await f.locator('.afok').click();
      await w.rest(120); return text;
    };
    w.forms = () => page.locator('.askform').count();
    w.toast = () => w.ev(() => (document.querySelector('#toasts') || {}).innerText || '');
    w.line = (k, i, f) => page.locator(`#woSheet [data-k="${k}"][data-i="${i}"][data-f="${f}"]`);
    w.partRow = desc => page.locator('#partsRows .lineblk').filter({ has: page.locator(`[data-f="desc"][value="${desc}"]`) });
    w.order = async desc => { const b = w.partRow(desc).locator('button', { hasText: 'Order…' }); if (!await b.isVisible()) await w.reach(b); return b; };
    w.jobRow = desc => page.locator('#laborRows .lineblk').filter({ has: page.locator(`[data-f="desc"][value="${desc}"]`) });
    w.total = () => w.ev(() => document.querySelector('#tTotal').textContent);
    w.rows = () => w.ev(() => ({ labor: document.querySelector('#tLabor').textContent, parts: document.querySelector('#tParts').textContent, sub: document.querySelector('#tSub').textContent, tax: document.querySelector('#tTax').textContent, total: document.querySelector('#tTotal').textContent, bal: (document.querySelector('#tBal') || {}).textContent }));
    w.paper = () => w.ev(() => document.querySelector('#printArea').innerText.replace(/\s+/g, ' '));
    w.addJob = async (q, name) => { await w.hit('#woSheet', '+ Add job'); await page.fill('#jobSearch', q); await w.rest(150); await page.locator('#jobOverlay .jobrow', { hasText: name }).first().click(); await w.rest(); };
    w.count = k => w.ev(k => Object.keys(db[k]).length, k);
    w.stock = sku => w.ev(sku => Object.values(db.parts).find(p => p.sku === sku).onHand, sku);
    w.openTicket = async who => { await w.go('orders'); await page.locator('#app tbody tr', { hasText: who }).first().click(); await page.waitForSelector('#woOverlay.on'); await w.rest(); };
    return w;
  }
  const days = [];

  /* ---------- 1. an empty book, a new customer, the whole visit ---------- */
  days.push(['1', async () => {
    const w = await open(), { page, ev } = w;
    /* the shop */
    await w.go('settings');
    for (const [k, v] of Object.entries({ addr: '15117 Main St, Mill Creek WA', phone: '509-720-8239', laborRate: '125', taxRate: '9' })) await page.fill('#s_' + k, v);
    await page.check('#s_taxLabor'); await w.hit2('#setBar', 'Save settings');
    await w.hit('#app', '+ Add technician'); await w.form({ name: 'Marco' }, 'twice');
    await w.hit('#app', '+ Add fee'); await w.form({ name: 'Shop supplies', kind: 'labor', value: '5', taxable: true }, 'twice');
    let r = await ev(() => ({ t: db.settings.techs, f: db.settings.fees.length, r: db.settings.laborRate, x: db.settings.taxRate, l: db.settings.taxLabor }));
    check('1a. settings, a technician and a fee go in once each', r.t.join() === 'Marco' && r.f === 1 && r.r === 125 && r.x === 9 && r.l === true && !await w.forms(), r);
    /* the shelf */
    await w.go('parts'); await w.hit('#app', 'Add a vendor'); await page.fill('#ve_name', 'FCP Euro'); await page.dblclick('#ve_save'); await w.rest();
    await w.hit('#app', 'Catalog'); await w.hit('#app', '+ Add part');
    for (const [k, v] of Object.entries({ desc: 'Front brake pad set', sku: 'PAD-1', category: 'Brakes', cost: '40', onHand: '2', reorderLevel: '1' })) await page.fill('#p_' + k, v);
    await page.selectOption('#p_defaultVendorId', { label: 'FCP Euro' }); await page.dblclick('#p_save'); await w.rest();
    check('1b. a vendor and a stocked part, once each', await w.count('vendors') === 1 && await w.count('parts') === 1 && await w.stock('PAD-1') === 2);
    /* a package: one hour and a $5.00 part, itemized = $130.00 */
    await w.go('services'); await w.hit('#app', 'Packages'); await w.hit('#app', '+ Package'); await page.locator('.askform button', { hasText: 'Start empty' }).click(); await w.rest();
    await page.fill('#pk_name', 'Track day check'); await w.hit('#recSheet', '+ Labor'); await page.fill('#pk_labor0_desc', 'Nut and bolt check'); await page.fill('#pk_labor0_hours', '1');
    await w.hit('#recSheet', '+ One-off part'); await page.fill('#pk_parts0_desc', 'Paint marker'); await page.fill('#pk_parts0_cost', '2'); await page.fill('#pk_parts0_price', '5');
    await w.hit2('#recSheet', 'Save package');
    r = await ev(() => Object.values(db.packages).map(p => p.name + p.labor.length + p.parts.length));
    check('1c. a package is saved once', r.join() === 'Track day check11', r);

    /* the phone rings */
    await w.go('dash'); await w.hit('#app', '+ Appointment');
    await page.fill('#a_concern', 'Squeal when braking');
    await page.locator('#a_cust ~ button', { hasText: '+ New' }).click(); await w.rest();
    await page.fill('#c_first', 'Erin'); await page.fill('#c_last', 'Walsh'); await page.fill('#c_phone', '5095550142'); await page.dblclick('#c_save'); await w.rest();
    await page.locator('#a_veh ~ button', { hasText: '+ New' }).click(); await w.rest();
    for (const [k, v] of Object.entries({ year: '2004', make: 'BMW', model: 'M3', plate: 'WERK5', mileage: '98000' })) await page.fill('#v_' + k, v);
    await page.dblclick('#v_save'); await w.rest(150);
    await w.hit('#app', '+ Add work'); await w.form({ desc: 'Pads + rotors — one axle (BMW M3 E46 (2001–2006, S54))' }, 'twice');
    await w.hit('#app', '+ Add work'); await w.form({ desc: 'Check rattle at idle', hours: '0.5' }, 'twice');
    r = { concern: await page.inputValue('#a_concern'), hours: await page.inputValue('#a_hours'), work: await page.locator('#app .card', { hasText: 'Requested work' }).innerText() };
    /* 1.5 + 0.5 = 2 hours; 187.50 + 62.50 = $250.00 */
    check('1d. adding the customer, the car and the work loses nothing typed, and the hours booked are the hours asked for', r.concern === 'Squeal when braking' && r.hours === '2' && /2 hr · about \$250\.00/.test(r.work), r);
    await page.fill('#a_tech', 'Marco'); await w.hit2('#app', 'Save appointment');
    r = { n: await w.count('appointments'), app: await ev(() => view + '|' + document.querySelector('#app').innerText) };
    check('1e. a double-click on Save books once and stays on the schedule', r.n === 1 && r.app.startsWith('schedule|') && /2 scheduled hours/.test(r.app), r);
    await w.reload(); await w.go('dash');
    check('1f. after a restart the dashboard shows it', /Erin Walsh/.test(await page.locator('#app').innerText()) && /2 of 10 hours booked today/i.test(await page.locator('#app').innerText()));

    /* the car arrives */
    await page.locator('#app', { hasText: 'Erin Walsh' }).getByText('Erin Walsh').first().click(); await w.rest();
    await w.hit2('#app', 'Arrive / check in');
    r = await ev(() => ({ n: Object.keys(db.orders).length, open: document.querySelector('#woOverlay').classList.contains('on'), jobs: cur && cur.labor.map(l => l.desc + '|' + l.tech), ps: cur && cur.labor.map(l => jobPartsState(cur, l)), fold: !!document.querySelector('#wos-checkin details.wofold[open]') }));
    check('1g. a double-click on Arrive opens one ticket, with the check-in it asks for in view', r.n === 1 && r.open && r.jobs.join() === 'Pads + rotors — one axle|Marco,Check rattle at idle|Marco' && r.fold, r);
    check('1h. a job without parts is not held up by the parts of the job beside it', r.ps.join() === 'WAITING PARTS,NO PARTS REQUIRED' , r.ps);
    await page.selectOption('#ci_fuel', { index: 3 }); await page.fill('#ci_keys', '1'); await w.hit('#wos-checkin', 'Check vehicle in'); await w.form({ by: 'Marco' }, 'twice');
    check('1i. checked in', await ev(() => !!cur && Object.values(db.orders)[0].checkin.by === 'Marco'));

    /* the work */
    await w.addJob('BMW synthetic oil', 'BMW synthetic oil service');
    await w.hit('#woSheet', '+ Add job'); await page.fill('#jobSearch', 'track day'); await w.rest(150); await page.locator('#jobOverlay .jobrow.pkg').first().click(); await w.rest(); await page.dblclick('#pkgAdd'); await w.rest(200);
    r = await ev(() => cur.labor.map(l => l.desc));
    check('1j. a catalog job and a package go on once each', r.length === 4 && r[3] === 'Nut and bolt check', r);
    await w.partRow('Brake pad set').getByLabel('Remove line').dblclick(); await w.rest();
    r = await ev(() => cur.parts.map(p => p.desc));
    check('1k. a double-click on ✕ removes one line, not two', r.length === 7 && r[0] === 'Brake rotor', r);
    await w.hit('#woSheet', '+ From catalog'); await page.locator('.askform .aprow', { hasText: 'Front brake pad set' }).click(); await w.rest(); await w.form({ qty: 1 }, 'twice');
    await w.partRow('Brake wear sensor').locator('[data-f="cost"]').fill('10'); await w.partRow('Brake wear sensor').locator('[data-f="price"]').fill('18');
    await w.partRow('Brake parts cleaner').locator('[data-f="cost"]').fill('3'); await w.partRow('Brake parts cleaner').locator('[data-f="price"]').fill('4.50');
    await w.hit('#woSheet', '+ Tire'); const nT = await ev(() => cur.parts.length - 1);
    await w.line('parts', nT, 'desc').fill('255/40R18 rear'); await w.line('parts', nT, 'cost').fill('150'); await w.line('parts', nT, 'price').fill('200');
    await page.locator('#tireFeeWrap button', { hasText: 'WA tire fee' }).dblclick(); await w.rest();
    await w.hit2('#woSheet', 'Apply shop fees');
    await w.hit('#woSheet', '+ Discount'); const nX = await ev(() => cur.extras.length - 1);
    await page.locator('#extraRows [data-f="mode"]').last().selectOption('percent'); await w.line('extras', nX, 'desc').fill('First visit'); await w.line('extras', nX, 'value').fill('10');
    /* order the rotor: cost 60, no price yet, so 40% markup = $84.00 each, two = $168.00 */
    await (await w.order('Brake rotor')).click(); await w.form({ cost: '60', partNo: 'ROT-9' }, 'twice');
    await (await w.order('Brake wear sensor')).click(); await w.form({}, 'twice');
    await (await w.order('255/40R18 rear')).click(); await w.form({}, 'twice');
    r = await ev(() => Object.values(db.purchaseOrders).map(p => p.status + ':' + p.lines.map(l => l.desc + '=' + l.qty + '@' + l.unitCost).join()));
    check('1l. three parts ordered from the ticket are on one purchase order, once each', r.length === 1 && r[0] === 'Draft:Brake rotor=2@60,Brake wear sensor=1@10,255/40R18 rear=1@150', r);
    /* labor: 187.50 + 62.50 + 120.00 (menu) + 125.00 = 495.00
       parts: 66.00 pads (cost 40, 65% tier) + 168.00 rotors + 18.00 + 4.50 + 5.00 marker + 200.00 tire = 461.50, oil included
       supplies 5% of labor = 24.75; tire fee 5.00, no tax; 10% off 956.50 = 95.65
       subtotal 495 + 461.50 + 24.75 + 5 - 95.65 = 890.60
       taxed: the 981.25 of work and supplies less the 95.65, which comes off the work and never off the tire fee = 885.60; 9% = 79.70 (79.704)
       total 970.30 */
    r = await w.rows();
    check('1m. the ticket adds up as it does by hand', r.labor === '$495.00' && r.parts === '$461.50' && r.sub === '$890.60' && r.tax === '$79.70' && r.total === '$970.30', r);
    await w.hit2('#woSheet .wo-top', 'Save'); await w.reload(); await w.openTicket('Erin Walsh');
    check('1n. and after a restart', (await w.total()) === '$970.30');

    /* the customer's yes, and a deposit */
    await page.selectOption('#o_status', 'Awaiting Approval'); await w.rest();
    await w.hit2('#woSheet', 'Print Estimate');
    r = await w.paper();
    check('1o. the estimate prints the same figures and no cost', /Estimate total\s*\$970\.30/i.test(r) && /\$79\.70/.test(r) && !/\$60\.00|\$40\.00|margin/i.test(r) && await ev(() => window.printed) === 1, [r.slice(0, 900), await ev(() => window.printed)]);
    await w.hit('#authWrap', 'Record approval…'); await w.form({ method: 'Phone' }, 'twice');
    await w.hit('#payWrap', 'Take a deposit or payment…'); await w.form({ kind: 'deposit', amount: '300', method: 'Card' }, 'twice');
    r = await ev(() => { const o = Object.values(db.orders)[0]; return { a: o.auth.entries.map(e => e.amount), p: o.payments.map(p => p.amount + p.type), st: o.status, inv: o.invoiceNo, open: !!cur, asks: document.querySelectorAll('.askform').length }; });
    check('1p. one approval for $970.30 and one $300.00 deposit, and it is still not an invoice', r.a.join() === '970.3' && r.p.join() === '300deposit' && r.st === 'Approved' && !r.inv && r.open && !r.asks, r);

    /* the parts come */
    await w.partRow('Brake rotor').locator('.clk', { hasText: 'PO-' }).click(); await w.rest();
    await w.hit2('#app', 'Mark ordered'); if (await w.forms()) await w.form({}, 'twice');
    await w.hit('#app', 'Receive…'); await w.form({ ref: 'FCP-771' }, 'twice'); while (await w.forms()) await page.keyboard.press('Escape');
    r = await ev(() => { const p = Object.values(db.purchaseOrders)[0], o = Object.values(db.orders)[0]; return { st: p.status, got: p.lines.map(l => l.qtyReceived), t: o.parts.map(x => (x.procurement || 'Needed') + ':' + x.desc), prices: o.parts.map(x => x.price) }; });
    check('1q. received once, the order is complete and the ticket knows', r.st === 'Received' && r.got.join() === '2,1,1' && r.t.filter(x => /^Received:(Brake rotor|Brake wear|255)/.test(x)).length === 3, r);

    /* the floor */
    await w.openTicket('Erin Walsh');
    for (const d of ['Brake parts cleaner', 'Paint marker']) await w.partRow(d).locator('select').first().selectOption('Received');
    for (const d of ['Front brake pad set', 'Brake rotor', 'Brake wear sensor', 'Brake parts cleaner', '255/40R18 rear', 'Paint marker']){ await w.partRow(d).locator('select').first().selectOption('Installed'); await w.rest(60); }
    check('1r. fitting the pads takes one set off the shelf', await w.stock('PAD-1') === 1, await w.stock('PAD-1'));
    const jobs = ['Pads + rotors — one axle', 'Check rattle at idle', 'BMW synthetic oil service — base package', 'Nut and bolt check'];
    for (const j of jobs){
      await w.jobRow(j).locator('button', { hasText: 'START' }).dblclick(); await w.rest(120);
      if (await w.forms()) await w.form({ who: 'Marco' });
      const run = await ev(() => db.timeSessions.filter(s => !s.end).length);
      if (run !== 1) check('1s. one clock at a time: ' + j, false, run);
      const done = w.jobRow(j).locator('.jobctl button', { hasText: /COMPLETE|DONE/i }).first(); await done.click(); await w.form({ work: j === jobs[0] ? 'Replaced front pads and rotors' : '' }, 'twice');
    }
    r = await ev(() => ({ st: Object.values(db.orders)[0].labor.map(l => l.jobState), n: db.timeSessions.length, open: db.timeSessions.filter(s => !s.end).length, os: Object.values(db.orders)[0].status }));
    check('1s. four jobs started and finished with the clock: four sessions, none left running', r.n === 4 && r.open === 0 && r.st.every(s => s === 'QC Required') && r.os === 'In Progress', r);
    await w.jobRow(jobs[0]).locator('summary').click(); await w.jobRow(jobs[0]).locator('button', { hasText: 'Wheel torque' }).click(); await w.rest();
    await page.fill('#tq_spec', '88'); await page.fill('#tq_src', 'Wheel maker card'); await page.fill('#tq_actual', '88'); await page.check('#tq_ok'); await w.hit2('#recSheet', 'Record torque');
    await w.hit('#wos-floor', 'Post-repair road test'); await page.fill('#rt_mileageEnd', '98004'); await page.selectOption('#rt_result', 'Repair verified'); await w.hit2('#recSheet', 'Record road test');
    await w.hit('#wos-floor', 'Quality control (4 waiting)'); await w.hit('#recSheet', 'Everything passes');
    r = await page.locator('#recSheet').innerText(); await w.hit2('#recSheet', 'Record QC');
    r = await ev(() => ({ st: Object.values(db.orders)[0].labor.map(l => l.jobState), q: Object.values(db.qcRecords).map(q => q.result + q.lineIds.length), t: Object.values(db.orders)[0].labor[0].torque.length, rt: Object.keys(db.roadTests).length, open: !!cur }));
    check('1t. torque, road test and QC, once each, pass all four jobs', r.st.every(s => s === 'QC Passed') && r.q.join() === 'Pass4' && r.t === 1 && r.rt === 1 && r.open, [r, w.said]);

    await w.hit('#woSheet .wo-top', 'Close'); await w.go('dash'); r = await page.locator('#app').innerText(); await w.go('board'); const col = await ev(() => boardColumn(Object.values(db.orders)[0]));
    check('1t2. the board and the dashboard both call it ready for pickup', col === 'READY FOR PICKUP' && /1\s*Ready for pickup/.test(r), [col, r.slice(0, 500)]);
    await w.openTicket('Erin Walsh');
    /* the money */
    await page.fill('#o_mOut', '98004');
    await w.hit('#woSheet', 'Print Invoice'); const ask = await w.form({}, 'twice'); await w.rest(200);
    r = await w.paper();
    check('1u. making the invoice says the total, prints it once with the deposit, and holds the figures', /\$970\.30/.test(ask) && /Total labor\s*\$495\.00/.test(r) && /Total parts\s*\$461\.50/.test(r) && /Fees\s*\$29\.75/.test(r) && /Discounts\s*-\$95\.65/.test(r) && /Subtotal\s*\$890\.60/.test(r) && /Sales tax \(9%\)\s*\$79\.70/.test(r) && /Balance due\s*\$670\.30/i.test(r) && /Replaced front pads and rotors/.test(r), [ask, r]);
    await w.hit('#payWrap', 'Record payment…'); await w.form({ amount: '400', method: 'Cash' }, 'twice');
    await w.hit('#woSheet .wo-top', 'Close'); await w.go('dash'); r = await page.locator('#app').innerText();
    /* 970.30 - 300 - 400 = 270.30 still owed; sales are before tax */
    check('1v. the dashboard: $270.30 unpaid, $890.60 sold this month', /\$270\.30\s*Unpaid balance/.test(r) && /\$890\.60\s*Sales this month/.test(r), r.slice(0, 900));
    await w.openTicket('Erin Walsh');
    await w.hit('#payWrap', 'Record payment…'); await w.form({ method: 'Check' }, 'twice');
    r = await ev(() => { const o = Object.values(db.orders)[0]; return { p: o.payments.map(p => p.amount + p.method), st: o.status }; });
    check('1w. the last payment offers exactly what is left, and is taken once', r.p.join() === '300Card,400Cash,270.3Check', r);
    await w.hit2('#payWrap', 'Mark Paid / Closed'); await w.hit('#wos-floor', 'Mark delivered');
    const last = await w.form({ by: 'Marco' }, 'twice');
    r = await ev(() => { const o = Object.values(db.orders)[0]; return { st: o.status, d: !!o.deliveredAt, inv: o.invoiceNo, next: db.settings.nextInvoice, hist: o.history.filter(h => /delivered/.test(h.note)).length }; });
    check('1x. paid, closed and delivered, once, with nothing said to be left undone', r.st === 'Paid / Closed' && r.d && r.inv === 1001 && r.next === 1002 && r.hist === 1 && !/not finished|still due/i.test(last), [r, last]);

    /* the same figures everywhere else */
    await w.reload(); await w.go('reports'); r = await page.locator('#app').innerText();
    await w.hit('#app', 'Sales tax'); const tax = await page.locator('#app').innerText();
    await w.hit('#app', 'Payments'); const pays = await page.locator('#app').innerText();
    check('1y. reports: $890.60 sold, $885.60 taxed at 9% is $79.70, $970.30 taken in by three methods', /\$890\.60/.test(r) && /9%\s+1\s+\$890\.60\s+\$885\.60\s+\$5\.00\s+\$79\.70/.test(tax) && /\$300\.00/.test(pays) && /\$400\.00/.test(pays) && /\$270\.30/.test(pays) && /\$970\.30/.test(pays), [r.slice(0, 500), tax.slice(0, 900), pays.slice(0, 700)]);
    await w.go('customers'); await page.locator('#app tbody tr', { hasText: 'Erin Walsh' }).locator('td').first().click(); await w.rest(); r = await page.locator('#app').innerText();
    check('1z. the customer page: $970.30 billed, nothing owed, one visit', /Lifetime billed\s*\$970\.30/i.test(r) && /Open balance\s*\$0\.00/i.test(r) && /1 visit/.test(r), r.slice(0, 700));
    check('1-end. no page errors', w.errs.length === 0, w.errs);
    await w.page.context().close();
  }]);
  /* ---------- 2. walk-in tires, a no, and the no coming back ---------- */
  days.push(['2', async () => {
    const w = await open(book()), { page, ev } = w; let r;
    await w.go('dash'); await w.hit('#app', 'Walk-in'); await page.keyboard.type('robin'); await w.rest(150); await page.keyboard.press('Enter'); await w.rest(200);
    if (await w.forms()) await page.locator('.askform button', { hasText: '335i' }).first().click();
    await w.rest(150);
    check('2a. a walk-in who is in the book is one ticket in a few keys', await w.count('orders') === 1 && await ev(() => !!cur && cur.vehicleId === 'v2'));
    /* two choices, 225/45R18, four of each: mount and balance 4 x 30.00, disposal 4 x 6.00, tire fee 4 x 5.00 (not taxed)
       A: 4 x 210.00 = 840.00; 840 + 120 + 24 + 20 = 1,004.00; tax 9% of 984.00 = 88.56; 1,092.56
       B: 4 x 180.00 = 720.00; 884.00; tax on 864.00 = 77.76; 961.76 */
    await w.hit('#wos-parts ~ div', 'Tire quote…'); 
    const q = (k, v) => page.locator(`#recSheet [data-p="${k}"]:not([data-c])`).fill(v);
    await q('sizeF', '225/45R18');
    const ch = (i, k, v) => page.locator('#recSheet .cs-choice').nth(i).locator(`[data-p="${k}"]`).fill(v);
    await ch(0, 'brand', 'Michelin'); await ch(0, 'model', 'PS4S'); await ch(0, 'priceF', '210'); await ch(1, 'brand', 'Continental'); await ch(1, 'model', 'ECS02'); await ch(1, 'priceF', '180');
    r = await page.locator('#recSheet .cs-choice').allInnerTexts();
    check('2b. each choice shows its own price out of the door', /\$1,092\.56/.test(r[0]) && /\$961\.76/.test(r[1]), r);
    await w.hit2('#recSheet', 'Print'); r = await w.paper();
    check('2c. the quote prints both', /1,092\.56/.test(r) && /961\.76/.test(r) && await ev(() => window.printed) === 1, [r.slice(0, 500), await ev(() => window.printed)]);
    await page.locator('#recSheet .cs-choice').nth(1).locator('button', { hasText: 'Use this one' }).dblclick(); await w.rest(200);
    if (await w.forms()) await page.locator('.askform button', { hasText: 'ticket that is open' }).dblclick();
    await w.rest(250);
    r = await w.rows();
    check('2d. the one they picked is on the ticket once, at the quoted price', r.total === '$961.76' && await ev(() => cur.parts.filter(p => p.type === 'tire').length === 1 && Object.values(db.carSetups).length === 1), r);
    /* offered beside it: rear brakes, 1.5 hours (187.50) and a $99.99 pad set = 287.49, and 9% on that = 313.36 */
    await w.hit('#optWrap', '+ Optional work'); const o0 = page.locator('#optWrap .wo-optcard').first();
    await o0.locator('[data-of="title"]').fill('Rear brakes'); await w.hit('#optWrap', '+ Labor'); await o0.locator('[data-ok="labor"][data-of="desc"]').fill('Rear pads'); await o0.locator('[data-ok="labor"][data-of="hours"]').fill('1.5');
    await w.hit('#optWrap', '+ Part'); await o0.locator('[data-ok="parts"][data-of="desc"]').fill('Rear pad set'); await o0.locator('[data-ok="parts"][data-of="cost"]').fill('60'); await o0.locator('[data-ok="parts"][data-of="price"]').fill('99.99');
    await page.locator('#o_complaint').click(); await w.hit('#woSheet', '+ Optional work'); const o1 = page.locator('#optWrap .wo-optcard').nth(1);
    await o1.locator('[data-of="title"]').fill('Brake fluid'); await o1.locator('button', { hasText: '+ Labor' }).click(); await o1.locator('[data-ok="labor"][data-of="desc"]').fill('Brake fluid flush'); await o1.locator('[data-ok="labor"][data-of="hours"]').fill('0.8');
    r = [await o0.locator('[data-optprice]').innerText(), await w.total()];
    check('2e. extra work is priced beside the ticket, not in it', r[0] === '+ $313.36' && r[1] === '$961.76', r);
    await o1.locator('button', { hasText: 'Declined' }).dblclick(); await w.rest(150);
    await page.locator('#optWrap .wo-optcard').first().locator('button', { hasText: 'Declined' }).dblclick(); await w.rest(150);
    r = await ev(() => Object.values(db.recommendations).map(x => x.desc + x.status + x.amount));
    check('2f. two no-thank-yous are kept, once each', r.join() === 'Brake fluidDeclined100,Rear brakesDeclined287.49', r);
    await w.hit('#authWrap', 'Record approval…'); await w.form({ method: 'In Person' }, 'twice');
    await w.partRow('Continental ECS02 225/45R18').locator('select').first().selectOption('Received'); await w.partRow('Continental ECS02 225/45R18').locator('select').first().selectOption('Installed');
    await w.reload(); await w.openTicket('Robin Vale');
    for (const i of [0, 1]){ await page.locator('#laborRows .lineblk').nth(i).locator('.linemeta select').first().selectOption('Completed'); await w.rest(60); }
    await w.hit('#payWrap', 'Take a deposit or payment…'); await w.form({ kind: 'final', amount: '1000', method: 'Cash' }, 'twice');
    r = await ev(() => ({ t: document.querySelector('#toasts').innerText, o: Object.values(db.orders).map(o => o.payments.map(p => p.amount).join() + o.status) }));
    /* 1000.00 - 961.76 = 38.24 */
    check('2g. $1,000 in cash: $38.24 change, $961.76 recorded once, invoiced', /Change due: \$38\.24/.test(r.t) && r.o.join() === '961.76Invoiced', r);
    await w.hit2('#payWrap', 'Mark Paid / Closed'); await w.hit('#wos-floor', 'Mark delivered'); await w.form({ by: 'Marco' }, 'twice');

    /* an estimate for the other customer that nobody answers: 2 hours and a pad set from the shelf = 250 + 66 = 316.00, 344.44 with tax */
    await page.click('#newWO'); await page.fill('#o_custq', 'dale'); await page.keyboard.press('Enter'); await w.rest();
    await w.hit('#woSheet', '+ Blank line'); await w.line('labor', 0, 'desc').fill('Front brakes'); await w.line('labor', 0, 'hours').fill('2');
    await w.hit('#woSheet', '+ From catalog'); await page.locator('.askform .aprow').first().click(); await w.rest(); await w.form({ qty: 1 }, 'twice');
    await w.hit2('#woSheet', 'Save and close');
    check('2h. the estimate is saved once at $344.44', await ev(() => Object.values(db.orders).filter(o => o.customerId === 'c1').map(o => orderTotals(o).total).join()) === '344.44');

    /* two months later */
    await page.clock.setSystemTime(Date.now() + 65 * 864e5); await w.reload(); await w.go('followups');
    r = await page.locator('#fuBox').innerText();
    check('2i. both are on the call list, with the price they were given', /Rear brakes, \$287\.49/.test(r) && /\$344\.44/.test(r), r.slice(0, 900));
    const row = who => page.locator('#fuBox .fu-row', { hasText: who }).first();
    await row('Robin Vale').locator('button', { hasText: 'Outcome' }).click(); await w.rest();
    if (await page.locator('.askform #af_outcome').count() === 0){ await page.locator('.askform .afok').click(); await w.rest(); }   /* two on the list: which one was the call about */
    await w.form({ outcome: 'booked', by: 'Marco' }, 'twice'); await w.rest(150);
    r = [await page.locator('#app').innerText(), await page.inputValue('#a_hours')];
    await w.hit2('#app', 'Save appointment');
    check('2j. Booked opens the appointment with the work on it, and saves it once', /Rear brakes/.test(r[0]) && await w.count('appointments') === 2, [r, await w.count('appointments')]);
    await page.locator('#app', { hasText: 'Robin' }).getByText('Robin Vale').first().click(); await w.rest(); await w.hit2('#app', 'Arrive / check in');
    r = await ev(() => ({ l: cur.labor.map(l => l.desc + ':' + lineAmount(l, cur)), p: cur.parts.map(p => p.desc + ':' + p.price + ':' + p.cost), t: orderTotals(cur).subtotal, n: Object.keys(db.orders).length }));
    check('2k. the declined brakes come back as they were quoted: the labor, the pad set and $287.49', r.l.indexOf('Rear pads:187.5') >= 0 && r.p.join() === 'Rear pad set:99.99:60' && r.n === 3 && (r.t === 287.49 || r.t === 387.49), r);
    await w.hit('#woSheet .wo-top', 'Close');

    await w.go('followups'); await row('Dale Hansen').locator('button', { hasText: 'Outcome' }).click(); await w.rest(); await w.form({ outcome: 'booked', by: 'Marco' }, 'twice'); await w.rest(150);
    await page.fill('#a_time', '13:00'); await w.hit2('#app', 'Save appointment'); await w.reload(); await w.go('schedule');
    await page.locator('#app').getByText('Dale Hansen').first().click(); await w.rest(); await w.hit2('#app', 'Arrive / check in');
    r = await ev(() => ({ n: Object.values(db.orders).filter(o => o.customerId === 'c1').length, t: cur && orderTotals(cur).total, l: cur && cur.labor.length, p: cur && cur.parts.map(p => p.desc) }));
    check('2l. a booked estimate IS that ticket when the car comes in: the same number, $344.44, its parts, and no second one', r.n === 1 && r.t === 344.44 && r.l === 1 && r.p.join() === 'Front brake pad set', r);
    await w.hit('#authWrap', 'Record approval…'); await w.form({}, 'twice');
    await w.partRow('Front brake pad set').locator('select').first().selectOption('Installed'); await w.rest();
    await page.locator('#laborRows .linemeta select').first().selectOption('Completed'); await w.rest();
    await w.hit('#payWrap', 'Take a deposit or payment…'); await w.form({ kind: 'final', amount: '344.44' }, 'twice');
    r = await ev(() => Object.values(db.orders).filter(o => o.customerId === 'c1').map(o => o.status + orderTotals(o).balance + ',' + o.payments.length));
    check('2m. and is finished at the quoted price, with one set off the shelf', r.join() === 'Invoiced0,1' && await w.stock('PAD-1') === 3, [r, await w.stock('PAD-1')]);
    check('2-end. no page errors', w.errs.length === 0, w.errs);
    await page.context().close();
  }]);
  /* ---------- 3. a build in three stages, billed stage by stage ---------- */
  days.push(['3', async () => {
    const w = await open(book()), { page, ev } = w; let r;
    const app = () => page.locator('#app').innerText(), stage = n => page.locator('#app .bld-stage', { hasText: n }).first();
    const B = () => ev(() => { const p = Object.values(db.projects)[0], m = buildMoney(buildTickets(p)); return [m.quoted, m.invoiced, m.paid, m.ahead, m.owed].join(); });
    const toBuild = async () => { await w.go('builds'); await page.locator('#app').getByText('Engine rebuild').first().click(); await w.rest(); };
    await w.go('builds'); await w.hit('#app', '+ New build'); await page.keyboard.type('hansen'); await w.rest(150); await page.keyboard.press('Enter'); await w.rest(150);
    await w.form({ name: 'Engine rebuild', budget: '1700', arrived: day(0), target: day(30) }, 'twice');
    for (const [name, finish] of [['Strip down', 2], ['Machine work', 4], ['Assembly', 25]]){ await w.hit('#app', '+ Add stage'); await w.form({ name, finish: day(finish) }, 'twice'); }
    r = await ev(() => Object.values(db.projects).map(p => p.stages.map(s => s.name).join()));
    check('3a. one build, three stages, in order', r.join('|') === 'Strip down,Machine work,Assembly' && !await w.forms(), r);
    /* one ticket a stage, written from the stage: 4 h, 2 h and a $150.00 part, 6 h; 9% on all of it
       500.00 -> 545.00; 400.00 -> 436.00; 750.00 -> 817.50 */
    for (const [n, h] of [['Strip down', '4'], ['Machine work', '2'], ['Assembly', '6']]){
      await stage(n).locator('button', { hasText: '+ New ticket for this stage' }).dblclick(); await w.rest(150);
      await w.hit('#woSheet', '+ Blank line'); await w.line('labor', 0, 'desc').fill(n + ' labor'); await w.line('labor', 0, 'hours').fill(h);
      if (h === '2'){ await w.hit('#woSheet', '+ One-off part'); await w.line('parts', 0, 'desc').fill('Main bearing set'); await w.line('parts', 0, 'cost').fill('100'); await w.line('parts', 0, 'price').fill('150'); }
      if (h !== '6'){ await w.hit('#authWrap', 'Record approval…'); await w.form({}, 'twice'); }
      if (h === '2'){ await (await w.order('Main bearing set')).click(); await w.form({ ven: 'ven1', expected: day(3) }, 'twice'); }
      await w.hit2('#woSheet', 'Save and close');
      if (!/Customer decisions/.test(await app())){ check('3b. closing the ticket goes back to the build: ' + n, false, (await app()).slice(0, 200)); await toBuild(); }
    }
    check('3b. each stage has its one ticket: 545.00 + 436.00 + 817.50 = 1,798.50', await w.count('orders') === 3 && await B() === '1798.5,0,0,0,0', await B());
    r = await app();
    check('3c. it says the work is over the budget by $98.50', /\$98\.50 over the budget/.test(r) && /\$1,798\.50/.test(r), r.slice(0, 900));
    /* the part is ordered, due in three days */
    await w.go('parts'); await w.hit('#app', 'Purchase Orders'); await page.locator('#app tbody tr', { hasText: 'FCP Euro' }).first().click(); await w.rest();
    await w.hit2('#app', 'Mark ordered'); if (await w.forms()) await w.form({}, 'twice');
    r = await ev(() => Object.values(db.purchaseOrders).map(p => p.status + p.lines.length + (p.expected || (p.lines[0] || {}).expected)));
    check('3d. the bearings are on order for ' + day(3), r.join() === 'Ordered1' + day(3), r);
    /* stage one is done, billed and paid */
    const finish = async n => { await toBuild(); await stage(n).locator('.bld-open').click(); await w.rest(); await page.locator('#laborRows .linemeta select').first().selectOption('Completed'); await w.rest(); };
    await finish('Strip down'); await w.hit('#payWrap', 'Take a deposit or payment…'); await w.form({ kind: 'final', amount: '545', method: 'Card' }, 'twice'); await w.hit('#woSheet .wo-top', 'Close');
    await toBuild(); await stage('Strip down').locator('button', { hasText: 'Finish' }).dblclick(); await w.rest();
    r = await app();
    check('3e. stage one billed and paid: $545.00, nothing owed', await B() === '1798.5,545,545,0,0' && /1 of 3/.test(r), [await B(), r.slice(0, 700)]);
    /* a question, a note for the customer and one for the shop */
    await w.hit('#app', '+ Ask'); await w.form({ question: 'Refinish the wheels or buy new?', due: day(2), note: 'NOTEFORSHOP' }, 'twice');
    await w.hit('#app', '+ Add entry'); await w.form({ text: 'Engine is out and apart.', visible: true, author: 'Marco' }, 'twice');
    await w.hit('#app', '+ Add entry'); await w.form({ text: 'SHOPONLY crank is worse than we said', author: 'Marco' }, 'twice');
    await w.reload(); await toBuild();
    r = await ev(() => { const p = Object.values(db.projects)[0]; return [p.decisions.length, p.log.length].join(); });
    check('3f. one question and two entries, still there after a restart', r === '1,2', r);

    /* five days later nothing has come */
    await page.clock.setSystemTime(Date.now() + 5 * 864e5); await w.reload(); await w.go('dash'); const dash = await app(); await toBuild(); r = await app();
    check('3g. five days on: the late part, the late stage and the question are what holds it up', /1 part late/.test(r) && /Machine work is 1 day past its date/.test(r) && /Waiting on the customer: Refinish/.test(r), r.slice(0, 1200));
    await w.hit2('#app', 'Print or save as PDF'); r = await w.paper();
    check('3h. the update: stages, the question and the account; no cost, no shop notes', await ev(() => window.printed) === 1 && /Engine is out and apart/.test(r) && /Refinish the wheels or buy new\?/.test(r) && /Machine work\s*In progress|Machine work\s*Not started/.test(r) && /Owed now\s*\$0\.00/i.test(r) && !/SHOPONLY|NOTEFORSHOP|\$100\.00|\$1,700|FCP/.test(r), [await ev(() => window.printed), r]);
    await page.locator('#toasts button', { hasText: 'Yes, note it' }).last().dblclick(); await w.rest();
    await w.hit('#app', 'Record the answer'); await w.form({ answer: 'Refinish the ones it has' }, 'twice');
    r = await ev(() => { const p = Object.values(db.projects)[0]; return [p.decisions.map(d => d.state + d.answer + d.answeredBy).join(), !!p.lastUpdateAt]; });
    check('3i. the answer is recorded once, with who said so', r[0] === 'AnsweredRefinish the ones it hasDale Hansen' && r[1], r);

    /* it comes */
    await w.go('parts'); await w.hit('#app', 'Purchase Orders'); await page.locator('#app tbody tr', { hasText: 'FCP Euro' }).first().click(); await w.rest();
    await w.hit('#app', 'Receive…'); await w.form({}, 'twice'); while (await w.forms()) await page.keyboard.press('Escape');
    await finish('Machine work'); await w.partRow('Main bearing set').locator('select').first().selectOption('Installed'); await w.rest();
    await w.hit('#woSheet', 'Print Invoice'); await w.form({}, 'twice'); await w.rest(150); r = await w.paper();
    check('3j. stage two\'s invoice is its own $436.00', /Balance due:?\s*\$436\.00/i.test(r) && !/817\.|545\./.test(r), r.slice(0, 900));
    await w.hit('#payWrap', 'Record payment…'); await w.form({ amount: '200', method: 'Cash' }, 'twice'); await w.hit('#woSheet .wo-top', 'Close');
    await toBuild(); await stage('Machine work').locator('button', { hasText: 'Finish' }).click(); await w.rest();
    await stage('Assembly').locator('.bld-open').click(); await w.rest(); await w.hit('#authWrap', 'Record approval…'); await w.form({}, 'twice');
    await w.hit('#payWrap', 'Take a deposit or payment…'); await w.form({ kind: 'deposit', amount: '300', method: 'Card' }, 'twice'); await w.hit('#woSheet .wo-top', 'Close');
    /* invoiced 545 + 436 = 981; paid 545 + 200 + 300 = 1,045, of it 300 ahead; owed 236 */
    check('3k. $981.00 invoiced, $1,045.00 paid with $300.00 of it ahead, $236.00 owed', await B() === '1798.5,981,1045,300,236', await B());
    await toBuild(); await w.hit('#app', '+ Add entry'); await w.form({ text: 'The bearings are in.', visible: true, author: 'Marco' }, 'twice');
    await w.hit('#app', 'Print or save as PDF'); await page.locator('.askform button', { hasText: 'Only what is new' }).dblclick(); await w.rest(200); r = await w.paper();
    check('3l. the next update has only what is new, and the same money', await ev(() => window.printed) === 3 && /The bearings are in/.test(r) && !/Engine is out/.test(r) && /Paid ahead, not invoiced yet\s*\$300\.00/.test(r) && /Owed now\s*\$236\.00/i.test(r), [await ev(() => window.printed), r]);

    /* the last stage: 817.50 - 300 = 517.50, and the 236.00 */
    await finish('Assembly'); await w.hit('#payWrap', 'Take a deposit or payment…'); r = await w.form({ kind: 'final', method: 'Check' }, 'twice'); await w.hit('#woSheet .wo-top', 'Close');
    await toBuild(); await stage('Assembly').locator('button', { hasText: 'Finish' }).click(); await w.rest();
    await w.hit('#app', 'Finish build'); r = await page.locator('.askform').innerText();
    check('3m. finishing says what is still open: $236.00', /\$236\.00 still owed/.test(r) && !/not done|not invoiced|no answer/.test(r), r); await page.keyboard.press('Escape'); await w.rest();
    await stage('Machine work').locator('.bld-open').click(); await w.rest(); await w.hit('#payWrap', 'Record payment…'); await w.form({ method: 'Bank Transfer' }, 'twice'); await w.hit('#woSheet .wo-top', 'Close');
    await toBuild(); await w.hit('#app', 'Finish build'); r = await w.form({}, 'twice'); await w.reload();
    const q = await ev(() => ({ st: Object.values(db.projects)[0].state, inv: Object.values(db.orders).map(o => o.invoiceNo).sort().join() }));
    check('3n. finished, with nothing said to be open: three invoices, $1,798.50 billed and paid', !/Still open/.test(r) && q.st === 'Finished' && q.inv === '1001,1002,1003' && await B() === '1798.5,1798.5,1798.5,0,0', [r, q, await B()]);
    await w.go('customers'); await page.locator('#app tbody tr', { hasText: 'Dale Hansen' }).locator('td').first().click(); await w.rest(); r = await app();
    check('3o. and the customer page agrees', /Lifetime billed\s*\$1,798\.50/i.test(r) && /Open balance\s*\$0\.00/i.test(r), r.slice(0, 600));
    check('3-end. no page errors', w.errs.length === 0, w.errs);
    await page.context().close();
  }]);
  /* ---------- 4. mistakes, and putting them right ---------- */
  days.push(['4', async () => {
    const w = await open(book()), { page, ev } = w; let r;
    const O = f => ev(f), ticket = async (who, desc, hours) => { await page.click('#newWO'); await page.fill('#o_custq', who); await page.keyboard.press('Enter'); await w.rest(); await w.hit('#woSheet', '+ Blank line'); await w.line('labor', 0, 'desc').fill(desc); await w.line('labor', 0, 'hours').fill(hours); };
    const pads = async () => { await w.hit('#woSheet', '+ From catalog'); await page.locator('.askform .aprow').first().click(); await w.rest(); await w.form({ qty: 1 }, 'twice'); };
    const close = () => w.hit('#woSheet .wo-top', 'Close');
    const pick = async t => { await page.locator('.askform button', { hasText: t }).dblclick(); await w.rest(150); };
    /* 2 h and a pad set: 250 + 66 = 316.00, 344.44 with tax */
    await ticket('dale', 'Front brakes', '2'); await pads();
    await close(); await pick('Keep editing');
    check('4a. Close with unsaved typing, Keep editing: still open, nothing lost, nothing stored', await ev(() => !!cur) && await w.total() === '$344.44' && await w.count('orders') === 0);
    await page.reload(); await page.waitForSelector('#nav'); await w.rest(500); r = await page.locator('body').innerText();
    check('4b. a restart in the middle of typing offers it back', /Dale Hansen/.test(r) && (await w.forms()) === 1, r.slice(0, 300));
    r = await page.locator('.askform').innerText(); await page.locator('.askform .afok').dblclick(); await w.rest(200);
    check('4c. and brings back all of it', await ev(() => !!cur && cur.labor.length === 1 && cur.parts.length === 1) && await w.total() === '$344.44', r);
    await close(); await pick('Save');
    check('4d. Close and Save stores it once', await w.count('orders') === 1 && !await ev(() => !!cur));
    await w.openTicket('Dale Hansen'); await w.line('labor', 0, 'hours').fill('9'); await close(); await pick('Discard');
    check('4e. Discard leaves the book as it was', await O(() => orderTotals(Object.values(db.orders)[0]).total) === 344.44);

    /* a line gone by mistake */
    await w.openTicket('Dale Hansen'); await w.partRow('Front brake pad set').getByLabel('Remove line').dblclick(); await w.rest();
    r = await w.total(); await page.locator('#toasts button', { hasText: 'Undo' }).last().dblclick(); await w.rest(150);
    check('4f. a deleted line comes back once with Undo', r === '$272.50' && await w.total() === '$344.44' && await ev(() => cur.parts.length) === 1, [r, await w.total()]);
    await w.partRow('Front brake pad set').locator('select').first().selectOption('Installed'); await w.rest();
    const s1 = await w.stock('PAD-1');
    await w.partRow('Front brake pad set').getByLabel('Remove line').click(); await w.rest(); await w.hit2('#woSheet .wo-top', 'Save');
    const s2 = await w.stock('PAD-1'); await page.locator('#toasts button', { hasText: 'Undo' }).first().click(); await w.rest(150); await w.hit2('#woSheet .wo-top', 'Save');
    check('4g. deleting a fitted part puts it back on the shelf, and Undo takes it again', s1 === 3 && s2 === 4 && await w.stock('PAD-1') === 3, [s1, s2, await w.stock('PAD-1')]);

    /* the wrong payment */
    await w.hit('#authWrap', 'Record approval…'); await w.form({}, 'twice');
    await w.hit('#woSheet', 'Print Invoice'); await w.reload(); 
    check('4h. a restart at the question makes no invoice', await O(() => !Object.values(db.orders)[0].invoiceNo));
    if (await w.forms()) await page.locator('.askform .afok').click(); await w.rest(); if (!await ev(() => !!cur)) await w.openTicket('Dale Hansen');
    await w.hit2('#woSheet', 'Print Invoice'); await w.form({}, 'twice'); await w.rest(150);
    await w.hit2('#payWrap', 'Record payment…'); await w.form({ amount: '244.44', method: 'Card' }, 'twice');
    await w.hit2('#payWrap', 'Remove…'); await page.reload(); await page.waitForSelector('#nav'); await w.rest(300);
    check('4i. a restart in the middle of removing it leaves the payment', await O(() => Object.values(db.orders)[0].payments.map(p => p.amount).join()) === '244.44');
    if (!await ev(() => !!cur)) await w.openTicket('Dale Hansen');
    await w.hit('#payWrap', 'Remove…'); await w.form({ reason: 'typed wrong', by: 'Marco' }, 'twice');
    await w.hit('#payWrap', 'Record payment…'); await w.form({ method: 'Card' }, 'twice');
    r = await O(() => { const o = Object.values(db.orders)[0]; return [o.payments.map(p => p.amount).join(), o.voidedPayments.map(p => p.amount + p.reason).join(), orderTotals(o).balance, o.invoiceNo].join('|'); });
    check('4j. the wrong one removed with its reason, the right one recorded: $0.00 owed', r === '344.44|244.44typed wrong|0|1001', r);
    await w.hit2('#payWrap', 'Mark Paid / Closed'); await w.hit('#payWrap', 'Remove…'); await w.form({ reason: 'card was refused', by: 'Marco' }, 'twice');
    r = await O(() => { const o = Object.values(db.orders)[0]; return [o.status, orderTotals(o).balance]; }); await close(); await w.go('dash'); const dash = await page.locator('#app').innerText();
    check('4k. a refused card on a closed ticket: it is owed again, and the dashboard says so', r[1] === 344.44 && /\$344\.44\s*Unpaid balance/.test(dash), [r, dash.slice(0, 400)]);
    await w.openTicket('Dale Hansen'); await w.hit('#payWrap', 'Record payment…'); await w.form({ method: 'Cash' }, 'twice'); if (await w.b('#payWrap', 'Mark Paid / Closed').count()) await w.hit2('#payWrap', 'Mark Paid / Closed'); await close();

    /* a deposit, a part on order, and they change their mind: 1 h + a $50.00 part = 175.00, 190.75 */
    await ticket('robin', 'Coolant leak', '1'); await w.hit('#woSheet', '+ One-off part'); await w.line('parts', 0, 'desc').fill('Expansion tank'); await w.line('parts', 0, 'cost').fill('30'); await w.line('parts', 0, 'price').fill('50');
    await w.hit('#authWrap', 'Record approval…'); await w.form({}, 'twice'); await w.hit('#payWrap', 'Take a deposit or payment…'); await w.form({ kind: 'deposit', amount: '100', method: 'Card' }, 'twice');
    await (await w.order('Expansion tank')).dblclick(); await w.form({ ven: 'ven1' }, 'twice');
    await w.partRow('Expansion tank').locator('.clk', { hasText: 'PO-' }).click(); await w.rest(); await w.hit2('#app', 'Mark ordered'); if (await w.forms()) await w.form({}, 'twice');
    await w.openTicket('Robin Vale'); await w.hit2('#woSheet', 'Cancel ticket…'); r = await w.form({ reason: 'Selling the car', by: 'Marco' }, 'twice');
    const c = await O(() => { const o = Object.values(db.orders).find(o => o.customerId === 'c2'); return { st: o.status, n: o.history.filter(h => h.to === 'Cancelled').length, po: Object.values(db.purchaseOrders).map(p => p.status).join() }; });
    check('4l. cancelled once, and it says $100.00 was taken and the tank is still on order', c.st === 'Cancelled' && c.n === 1 && /\$100\.00 has been taken/.test(r) && /Expansion tank is still on PO-1000/.test(r), [c, r]);
    await w.hit2('#payWrap', 'Record refund…'); await w.form({ note: 'Changed their mind' }, 'twice'); await w.reload();
    r = await O(() => { const o = Object.values(db.orders).find(o => o.customerId === 'c2'); return o.payments.map(p => p.amount).join(); }); await w.go('dash');
    check('4m. the $100.00 goes back once, and nothing is owed anywhere', r === '100,-100' && /\$0\.00\s*Unpaid balance/.test(await page.locator('#app').innerText()), r);
    await w.go('parts'); await w.hit('#app', 'Purchase Orders'); await page.locator('#app tbody tr', { hasText: 'FCP Euro' }).first().click(); await w.rest(); 
    await w.hit2('#app', 'Receive…'); await w.reload();
    check('4n. a restart in the middle of receiving receives nothing', await O(() => Object.values(db.purchaseOrders)[0].lines[0].qtyReceived || 0) === 0);
    await w.go('parts'); await w.hit('#app', 'Purchase Orders'); await page.locator('#app tbody tr', { hasText: 'FCP Euro' }).first().click(); await w.rest(); await w.hit2('#app', 'Cancel PO'); if (await w.forms()) await w.form({}, 'twice');
    check('4o. and the order is called off once', await O(() => Object.values(db.purchaseOrders).map(p => p.status).join()) === 'Cancelled', w.said);

    /* parts going back: one fitted by mistake to the shelf, one to the vendor */
    await ticket('robin', 'Brakes', '1'); await pads(); await w.partRow('Front brake pad set').locator('select').first().selectOption('Installed'); await w.rest(); await w.hit2('#woSheet .wo-top', 'Save');
    const n0 = await w.stock('PAD-1'); await w.partRow('Front brake pad set').locator('select').first().selectOption('Returned'); await w.rest(); await w.reload();
    if (await w.forms()) await page.locator('.askform .afok').click(); await w.rest(); if (!await ev(() => !!cur)) await w.openTicket('Robin Vale'); 
    check('4p. a restart at the return form returns nothing', await w.stock('PAD-1') === n0 && n0 === 2, [n0, await w.stock('PAD-1')]);
    await w.partRow('Front brake pad set').locator('select').first().selectOption('Returned'); await w.form({ to: 'stock', why: 'wrong side' }, 'twice'); r = await w.toast();
    check('4q. returned to the shelf once, and it says the customer is no longer charged', await w.stock('PAD-1') === 3 && /off the customer's total/.test(r)   /* 2.13: a return comes off the total unless it is unticked */, [await w.stock('PAD-1'), r]);
    await w.partRow('Front brake pad set').getByLabel('Remove line').dblclick(); await w.rest(); await w.hit2('#woSheet .wo-top', 'Save');
    /* 125.00 of labor, 136.25 */
    check('4r. taking the line off leaves $136.25 and does not move the shelf again', await w.total() === '$136.25' && await w.stock('PAD-1') === 3, [await w.total(), await w.stock('PAD-1')]);
    await pads(); await w.partRow('Front brake pad set').locator('select').first().selectOption('Returned'); await w.form({ to: 'vendor', credit: '40', why: 'boxed wrong' }, 'twice'); await w.hit2('#woSheet .wo-top', 'Save');
    check('4s. one sent back to the vendor leaves the shelf once', await w.stock('PAD-1') === 2, await w.stock('PAD-1')); await close();

    /* counting: the book says 2, there are 5 */
    await w.go('parts'); await w.hit('#app', 'Count'); await w.hit2('#app', '+ Start a count'); await page.locator('.askform .aprow', { hasText: 'Everything' }).click(); await w.rest();
    await page.fill('[data-cnt="pads"]', '5'); await w.reload(); await w.go('parts'); await w.hit('#app', 'Count'); await w.hit2('#app', 'Carry on');
    check('4t. a restart in the middle of a count keeps the count and changes nothing', await page.inputValue('[data-cnt="pads"]') === '5' && await w.stock('PAD-1') === 2 && await w.count('stockCounts') === 1);
    await w.hit2('#app', 'Apply the count…'); await w.form({}, 'twice');
    r = await O(() => [db.parts.pads.onHand, db.movements.filter(m => m.qty === 3).length, Object.values(db.stockCounts).map(c => c.state).join()].join('|'));
    check('4u. applied once: 5 on the shelf, one correction of +3', r === '5|1|Applied', r);
    check('4-end. no page errors', w.errs.length === 0, w.errs);
    await page.context().close();
  }]);
  /* ---------- 5. one whole ticket without touching the mouse ---------- */
  days.push(['5', async () => {
    const w = await open(book()), { page, ev } = w, k = page.keyboard; let r;
    /* Tab to a control the way a person would, never more than max stops away */
    const at = () => ev(() => { const e = document.activeElement; return !e || e === document.body ? '' : [(e.innerText || '').trim(), e.getAttribute('aria-label'), e.id, e.dataset && e.dataset.f, e.dataset && e.dataset.v, e.placeholder].filter(Boolean).join('|'); });
    const tab = async (re, max = 60, back) => { for (let i = 0; i <= max; i++){ const a = await at(); if (re.test(a)){ return a; } await k.press(back ? 'Shift+Tab' : 'Tab'); } throw new Error('cannot Tab to ' + re + ', at: ' + await at()); };
    const press = async (re, max, back) => { await tab(re, max, back); await k.press('Enter'); await w.rest(150); };
    /* the ticket: Ctrl+K finds everything */
    await k.press('Control+k'); await w.rest(); await k.type('new work order'); await w.rest(150); await k.press('Enter'); await w.rest(250);
    check('5a. Ctrl+K opens a new ticket with the cursor in the customer box', await ev(() => !!cur) && /o_custq/.test(await at()), await at());
    await k.type('dale'); await w.rest(150); await k.press('Enter'); await w.rest(150);
    check('5b. the customer and the only car are picked', await ev(() => cur.customerId === 'c1' && cur.vehicleId === 'v1'), await at());
    await tab(/o_complaint/, 20); await k.type('Squeal'); 
    await press(/^\+ Blank line/, 60); 
    check('5c. a new line puts the cursor in it', /desc/.test(await at()), await at());
    await tab(/\|?desc/, 5); await k.type('Front brakes'); await tab(/hours/, 8); await k.type('2');
    await press(/^\+ From catalog/, 60); await k.type('pad'); await w.rest(150); await k.press('Enter'); await w.rest(150);
    await tab(/af_qty/, 5); await k.press('Enter'); await w.rest(200);
    check('5d. labor and a shelf part: $344.44', await w.total() === '$344.44', [await w.total(), await at()]);
    await k.press('Control+s'); await w.rest(200);
    check('5e. Ctrl+S saves it', await w.count('orders') === 1);
    await press(/^Record approval/, 90); await tab(/af_by|af_who|afpick|Phone|af_/, 5); await k.press('Enter'); await w.rest(150); if (await w.forms()) { await press(/^Record/, 12); }
    r = await ev(() => cur.auth.entries.map(e => e.amount).join());
    check('5f. approved', r === '344.44' && !await w.forms(), [r, await at()]);
    /* fit it, finish it: the part is above the approval, so back up to it */
    await tab(/^Needed/, 60, true); await k.press('I'); await w.rest(200);
    check('5g. the part is fitted off the shelf, and the cursor stays on it', await w.stock('PAD-1') === 3 && /^Needed/.test(await at()), await at());
    await tab(/^Not Started|^Not started/, 60, true); await k.press('C'); await w.rest(200);
    r = await ev(() => cur.labor[0].jobState);
    check('5h. the job is completed', r === 'Completed', [r, await w.forms()]);
    /* paid in cash, all of it: invoiced, closed, delivered */
    await press(/^Take a deposit or payment/, 90); await tab(/^Final payment/, 6, true); await k.press('Enter'); await w.rest();
    check('5i. a final payment offers the whole balance', await page.inputValue('#af_amount') === '344.44');
    await press(/^Cash/, 6); await press(/^Record it/, 12);
    check('5j. paid once and invoiced', await ev(() => { const o = Object.values(db.orders)[0]; return o.status + o.invoiceNo + o.payments.map(p => p.amount + p.method).join(); }) === 'Invoiced1001344.44Cash');
    await press(/^Mark Paid \/ Closed/, 90); await k.press('Escape'); await w.rest(200);
    check('5k. closed, and Escape goes back to the screen behind it', await ev(() => !cur && Object.values(db.orders)[0].status === 'Paid / Closed') && !await w.forms());
    check('5-end. no page errors', w.errs.length === 0, w.errs);
    await page.context().close();
  }]);
  /*DAYS*/

  try {
    for (const [n, f] of days) if (!only || only.split(',').indexOf(n) >= 0){
      try { await f(); } catch (e){ if (last) await last.screenshot({ path: require('path').join(require('os').tmpdir(), 'test213day-fail.png') }).catch(() => {}); check('day ' + n + ' ran to its end', false, String(e.stack || e).slice(0, 900)); }
    }
  } finally { await browser.close(); }
  console.log('\n' + (failures.length ? failures.length + ' FAILED: ' + failures.join('; ') : 'all passed'));
  process.exit(failures.length ? 1 : 0);
})();

/* 2.13.1: a working day without the snags.

   Every check here is something that got in the way when the program was used
   for a whole day: typing that was lost, a red button that asked for the wrong
   thing, a car that disappeared before it went home. It is clicked and typed
   the way the owner would do it; the book (`db`) is only read, to check what
   the clicks left behind. SHOTS=<folder> also takes pictures. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().split(String.fromCharCode(92)).join('/') + '/index.html';
const KEY = 'jzd.shop.db', SHOTS = process.env.SHOTS || '';
const failures = []; let n = 0;
function check(name, cond, detail){
  n++; console.log((cond ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (cond || detail === undefined ? '' : '\n        ' + JSON.stringify(detail).slice(0, 900)));
  if (!cond) failures.push(name);
}
const p2 = x => String(x).padStart(2, '0');
const day = n => { const t = new Date(); t.setHours(12); t.setDate(t.getDate() + n); return t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate()); };
const line = (id, desc, hours, more) => Object.assign({ id, type: 'manual-labor', desc, hours, rate: 125, bill: 'H', rateSource: 'shop', source: 'MANUAL' }, more);
const order = (id, no, more) => Object.assign({ id, estimateNo: no, customerId: 'c1', vehicleId: 'v1', date: day(0), status: 'Estimate', complaint: '', labor: [], parts: [], extras: [], payments: [], history: [] }, more);
const approved = amount => ({ state: 'Approved', approvedTotal: amount, entries: [{ id: 'a' + amount, at: new Date().toISOString(), decision: 'Approved', who: 'Dale Hansen', method: 'Phone', phone: '509-555-0199', amount, note: '' }] });
const book = more => Object.assign({ settings: { shopName: 'Werksform', addr: '100 Example Ave, Spokane WA', phone: '509-555-0100', laborRate: 125, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, techs: ['Marco'], lastTech: 'Marco', partsMarkup: 40, nextEstimate: 50, nextRO: 50, nextInvoice: 1050, nextPO: 1000 },
  customers: { c1: { id: 'c1', name: 'Dale Hansen', first: 'Dale', last: 'Hansen', phone: '509-555-0101' }, c2: { id: 'c2', name: 'Bo', first: 'Bo', last: '', phone: '' }, c3: { id: 'c3', name: 'Marta Okafor', first: 'Marta', last: 'Okafor', phone: '509-555-0103' }, c4: { id: 'c4', name: 'Lena Castellanos-Whitmore', first: 'Lena', last: 'Castellanos-Whitmore', phone: '509-555-0104' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3', plate: 'ABC1234', vin: 'WBSWD93508PX00001', mileage: '81000' }, v2: { id: 'v2', customerId: 'c2', year: '2009', make: 'BMW', model: 'M3', mileage: '98412' }, v3: { id: 'v3', customerId: 'c3', year: '2016', make: 'Ford', model: 'F-150' } },
  vendors: {}, parts: {}, orders: {}, appointments: {}, catalog: { labor: {}, parts: {}, overrides: {}, disabled: {} }, vinCache: {}, audit: [] }, more);

(async () => {
  const browser = await chromium.launch();
  const errs = [];
  async function open(seed, size){
    const ctx = await browser.newContext({ viewport: size || { width: 1366, height: 768 } }), page = await ctx.newPage();
    page.setDefaultTimeout(6000); page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
    await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
    await page.goto(APP); await page.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, seed]);
    await page.reload(); await page.waitForSelector('#nav', { state: 'attached' }); await page.waitForTimeout(250);
    const w = { page, ev: (f, a) => page.evaluate(f, a), rest: (ms = 90) => page.waitForTimeout(ms) };
    w.at = () => w.ev(() => (document.activeElement || {}).id || (document.activeElement || {}).className || '');
    w.b = (scope, text) => page.locator(`${scope} button:visible`, { hasText: new RegExp('^\\s*' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$') }).first();
    w.hit = async (scope, text) => { await w.b(scope, text).click(); await w.rest(); };
    w.next = () => w.ev(() => (document.querySelector('#woNext') || {}).textContent || '');
    w.form = async o => { const f = page.locator('.askform').last(); await f.waitFor(); const text = await f.innerText();
      for (const k in o || {}){ const el = f.locator('#af_' + k), pick = await el.evaluate(e => e.classList.contains('afpick') ? 'pick' : e.type);
        if (pick === 'pick') await el.locator(`[data-v="${o[k]}"]`).click(); else if (pick === 'checkbox') await el.setChecked(o[k]); else await el.fill(String(o[k])); }
      await f.locator('.afok').click(); await w.rest(130); return text; };
    w.forms = () => page.locator('.askform').count();
    w.toast = () => w.ev(() => (document.querySelector('#toasts') || {}).innerText || '');
    w.quiet = () => w.ev(() => { const t = document.querySelector('#toasts'); if (t) t.innerHTML = ''; });
    w.shot = async name => { if (SHOTS) await page.screenshot({ path: require('path').join(SHOTS, name + '.png') }); };
    return w;
  }

  /* ---------- a new ticket for somebody new ---------- */
  let w = await open(book());
  await w.page.click('#newWO'); await w.rest();
  await w.page.keyboard.type('nadia petrov'); await w.rest();
  await w.hit('#wos-who', '+ New');
  check('the name typed in the customer box is carried into the new customer', await w.ev(() => [$('#c_first').value, $('#c_last').value].join()) === 'Nadia,Petrov' && await w.at() === 'c_phone', await w.at());
  await w.page.keyboard.type('5095550177'); await w.page.keyboard.press('Enter'); await w.rest();
  check('saved, the keyboard is on the vehicle and not on a button behind the ticket', await w.at() === 'o_vehq', await w.at());
  await w.page.keyboard.press('Enter'); await w.rest(); await w.page.keyboard.press('Escape'); await w.rest();
  check('a stray Enter leaves the ticket as it was', await w.ev(() => !!cur && custName(cur.customerId)) === 'Nadia Petrov');
  await w.page.locator('#wos-who button', { hasText: '+ New' }).nth(1).click(); await w.rest();
  await w.page.fill('#v_year', '2013'); await w.page.fill('#v_make', 'BMW'); await w.page.fill('#v_model', '335i'); await w.page.keyboard.press('Enter'); await w.rest();
  check('after the vehicle it is on the concern', await w.at() === 'o_complaint' && await w.ev(() => vehLabel(cur.vehicleId)) === '2013 BMW 335i', await w.at());
  await w.page.keyboard.type('Clunk over bumps'); await w.ev(() => $('#newWO').click()); await w.rest();
  check('New Work Order over an unsaved ticket asks first', await w.forms() === 1 && await w.ev(() => cur.complaint) === 'Clunk over bumps');
  await w.page.keyboard.press('Escape'); await w.rest();
  check('and keeping on editing keeps the typing', await w.ev(() => $('#o_complaint').value) === 'Clunk over bumps');
  await w.page.locator('#woSheet button:text-is("Add it")').count();
  await w.ev(() => { document.activeElement.blur(); }); await w.ev(() => quickVehicle()); await w.rest(); await w.page.keyboard.press('Escape'); await w.rest();
  check('closing a form over a ticket never puts the keyboard on the page behind', await w.ev(() => $('#woOverlay').contains(document.activeElement)), await w.at());
  await w.hit('#woSheet', 'Save'); await w.hit('#woSheet', 'Close');

  await w.page.keyboard.press('Control+k'); await w.page.keyboard.type('walk-in'); await w.rest(); await w.page.keyboard.press('Enter'); await w.rest(150);
  await w.page.keyboard.type('Owen Becker'); await w.rest(); await w.page.locator('#qkList .fr-hit', { hasText: 'New customer' }).click(); await w.rest();
  check('a walk-in nobody knows brings the name along too', await w.ev(() => [$('#c_first').value, $('#c_last').value].join()) === 'Owen,Becker');
  await w.hit('#recSheet', 'Close'); if (await w.forms()) await w.form();
  check('a phone number goes in the phone box, and a plate nowhere', await w.ev(() => JSON.stringify([typedPerson('509 555 0142'), typedPerson('BKX1037'), typedPerson('Jo')])) === '[{"phone":"(509) 555-0142"},{},{"first":"Jo","last":""}]' || await w.ev(() => digits(typedPerson('509 555 0142').phone) === '5095550142' && !Object.keys(typedPerson('BKX1037')).length), await w.ev(() => [typedPerson('509 555 0142'), typedPerson('BKX1037')]));

  /* ---------- Close asks about typing ---------- */
  w = await open(book({ orders: { o1: order('o1', 1, { roNo: 1, status: 'In Progress', auth: approved(136.25), labor: [line('l1', 'Diagnose misfire', '1')], checkin: { at: new Date().toISOString(), by: 'Marco', damage: [] } }), o0: order('o0', 2, { status: 'Paid / Closed', invoiceNo: 2, date: day(-90), labor: [line('l1', 'Plugs', '1')] }) }, parts: { p1: { id: 'p1', desc: 'Spark plug', sku: 'SP-1', cost: 9, onHand: 0, tracked: true, reorderLevel: 0, active: true } } }));
  await w.ev(() => editOrder('o1'));
  const FORMS = [['trouble code', () => openDTC('o1'), 'dtc_desc'], ['measurement', () => openMeasurement('o1'), 'ms_note'], ['damage', () => addDamageDialog(), 'dmg_note'], ['part', () => editPart(null), 'p_brand'], ['vendor', () => editVendor(null), 've_notes'], ['references', () => openRefs('o1', 'l1'), ''], ['wheel torque', () => openTorque('o1', 'l1'), ''], ['road test', () => openRoadTest('o1', 'Pre-Repair'), ''], ['comeback', () => openComeback('o1'), '']];
  const lost = [], nags = [];
  for (const [name, f, id] of FORMS){
    await w.ev(f); await w.rest(50); await w.hit('#recSheet', 'Close'); if (await w.forms()){ nags.push(name); await w.form(); }
    await w.ev(f); await w.rest(50);
    const box = id ? w.page.locator('#' + id) : w.page.locator('#recSheet input[id]:visible:not([type=checkbox]):not([type=datetime-local]):not([type=date]):not([list]), #recSheet textarea[id]:visible').first();
    await box.fill('77'); await w.hit('#recSheet', 'Close'); if (!await w.forms()){ lost.push(name); continue; } await w.form();
  }
  await w.ev(() => editJobParts('GEN-MAINT-003')); await w.rest(50); await w.page.fill('#recSheet [data-jp="0"][data-c="4"]', 'Ask for OEM'); await w.hit('#recSheet', '+ Add a part');
  await w.hit('#recSheet', 'Close'); if (await w.forms()) await w.form(); else lost.push('parts of a service');
  await w.ev(() => editJobParts('GEN-MAINT-003')); await w.rest(50); await w.hit('#recSheet', 'Close'); if (await w.forms()){ nags.push('parts of a service'); await w.form(); }
  await w.ev(() => openQC('o1', 'l1')); await w.rest(50); await w.hit('#recSheet .qcrow', 'Fail'); await w.page.fill('#recSheet [placeholder="what failed"]', 'Oil on the filter'); await w.page.press('#recSheet [placeholder="what failed"]', 'Tab'); await w.hit('#recSheet', 'Everything passes');
  await w.hit('#recSheet', 'Close'); if (await w.forms()) await w.form(); else lost.push('quality control');
  await w.ev(() => openQC('o1', 'l1')); await w.rest(50); await w.hit('#recSheet', 'Close'); if (await w.forms()){ nags.push('quality control'); await w.form(); }
  check('Close asks before throwing typing away, on every form', !lost.length, lost);
  check('and says nothing when nothing was typed', !nags.length, nags);
  check('no form still closes without asking', await w.ev(() => ![...document.scripts].some(s => s.textContent.includes('onclick="closeRec()">' + 'Close<'))));

  /* ---------- trouble codes and measurements ---------- */
  await w.ev(() => woJump('diag')); await w.rest(200); await w.hit('#wos-diag', 'Start diagnosis record');
  await w.hit('#wos-diag', '+ Trouble code'); check('the code form is ready to type in', await w.at() === 'dtc_code', await w.at());
  await w.page.keyboard.type('p0301'); await w.page.keyboard.press('Enter'); await w.rest();
  check('Enter records the code', await w.ev(() => vals(db.diagnostics)[0].dtcs.map(c => c.code).join()) === 'P0301');
  await w.hit('#wos-diag', '+ Trouble code'); await w.page.keyboard.type('p0320'); await w.page.keyboard.press('Enter'); await w.rest();
  await w.shot('codes');
  await w.page.locator('#wos-diag tr', { hasText: 'P0320' }).locator('text=Change…').click(); await w.rest();
  await w.page.fill('#dtc_code', 'P0302'); await w.page.keyboard.press('Enter'); await w.rest();
  check('a code typed wrong is corrected in place', await w.ev(() => vals(db.diagnostics)[0].dtcs.map(c => c.code).join()) === 'P0301,P0302');
  await w.page.locator('#wos-diag tr', { hasText: 'P0301' }).locator('text=Remove').click(); await w.rest();
  check('and can be taken off', await w.ev(() => vals(db.diagnostics)[0].dtcs.map(c => c.code).join()) === 'P0302');
  await w.page.click('.toast >> text=Undo'); await w.rest();
  check('Undo puts it back where it was', await w.ev(() => vals(db.diagnostics)[0].dtcs.map(c => c.code).join()) === 'P0301,P0302');
  await w.hit('#wos-diag', '+ Measurement'); check('the measurement form too', await w.at() === 'ms_label', await w.at());
  await w.page.keyboard.type('at rest'); await w.page.fill('#ms_value', '12.1'); await w.page.keyboard.press('Enter'); await w.rest();
  await w.page.locator('#wos-diag tr', { hasText: '12.1' }).locator('text=Change…').click(); await w.rest();
  check('changing one shows what was written', await w.ev(() => [$('#ms_label').value, $('#ms_value').value].join()) === 'at rest,12.1');
  await w.page.fill('#ms_value', '12.6'); await w.page.keyboard.press('Enter'); await w.rest();
  check('and keeps it one reading', await w.ev(() => vals(db.diagnostics)[0].measurements.map(m => m.value).join()) === '12.6');
  await w.page.locator('#wos-diag tr', { hasText: '12.6' }).locator('text=Remove').click(); await w.rest();
  check('a measurement comes off the same way', await w.ev(() => vals(db.diagnostics)[0].measurements.length) === 0 && /Undo/i.test(await w.toast()));
  await w.ev(() => editVendor(null)); await w.rest(); const v1 = await w.at(); await w.ev(() => closeRec()); await w.ev(() => editPart(null)); await w.rest(); const v2 = await w.at(); await w.ev(() => closeRec());
  check('a new part and a new vendor are ready to type in', v1 === 've_name' && v2 === 'p_desc', [v1, v2]);

  /* ---------- the red button says what is missing ---------- */
  w = await open(book({ orders: {
    o1: order('o1', 1, { labor: [line('l1', 'Front brakes', '')] }),
    o2: order('o2', 2, { labor: [line('l1', 'Front brakes', '2')], parts: [{ id: 'x1', type: 'part', desc: 'Pads', qty: '1', cost: '', price: '' }, { id: 'x2', type: 'part', desc: 'Rotors', qty: '2', cost: '', price: '' }] }),
    o3: order('o3', 3, { labor: [line('l1', 'Warranty recheck', '0')], parts: [{ id: 'x1', type: 'part', desc: 'Bolt, no charge', qty: '1', cost: '2', price: '0' }] }),
    o4: order('o4', 4, { roNo: 4, status: 'Completed', auth: approved(272.5), labor: [line('l1', 'Front brakes', '2', { jobState: 'Completed' })], parts: [{ id: 'x1', type: 'part', desc: 'Clip', qty: '1', cost: '', price: '', procurement: 'Installed' }] }),
    o5: order('o5', 5, { customerId: 'c2', vehicleId: 'v2', labor: [line('l1', 'Front brakes', '2')] }) } }));
  await w.ev(() => editOrder('o1'));
  check('no hours: it asks for the hours, not to send a $0.00 estimate', await w.next() === 'Add the hours', await w.next());
  await w.page.click('#woNext'); await w.rest();
  check('and goes to the box', await w.ev(() => document.activeElement.dataset.f) === 'hours');
  await w.page.keyboard.type('2'); await w.rest(); check('with the hours in, the estimate can go', await w.next() === 'Send estimate…', await w.next());
  await w.ev(() => { cur = null; editOrder('o2'); });
  check('two parts without a price are said by number', await w.next() === 'Price 2 parts', await w.next()); await w.quiet();
  await w.page.click('#woNext'); await w.rest(); await w.shot('price');
  check('it goes to the first one', await w.ev(() => [document.activeElement.dataset.f, document.activeElement.closest('[data-lid]').dataset.lid].join()) === 'price,x1');
  await w.page.keyboard.type('90'); await w.rest(); const one = await w.next(); await w.page.click('#woNext'); await w.rest(); await w.page.keyboard.type('0'); await w.rest();
  check('then the next, and a 0 somebody typed is an answer', one === 'Price 1 part' && await w.next() === 'Send estimate…', [one, await w.next()]);
  await w.ev(() => { cur = null; editOrder('o3'); });
  check('warranty and no charge lines are never asked about', await w.next() === 'Send estimate…', await w.next());
  await w.ev(() => { cur = null; editOrder('o4'); });
  check('a finished ticket asks for the price before the money', await w.next() === 'Price 1 part', await w.next());
  await w.ev(() => { cur = null; editOrder('o2'); askAuthorization('Approved'); }); await w.rest();
  check('recording an approval says the total is not whole yet', /2 parts have no price yet/.test(await w.page.locator('.askform').innerText())); await w.page.keyboard.press('Escape'); await w.rest();

  /* ---------- the number is typed once ---------- */
  await w.ev(() => { cur = null; editOrder('o5'); window.__sendTestOpen = () => Promise.resolve(); });
  await w.page.click('#woNext'); await w.rest(); await w.page.fill('#sendTo', '5095550188'); await w.page.click('#sendGo'); await w.rest(150);
  check('a number typed to send the estimate is kept on a customer who had none', await w.ev(() => digits(db.customers.c2.phone)) === '5095550188', await w.ev(() => db.customers.c2));
  await w.page.click('#sendYes'); await w.rest(150); await w.page.click('#woNext'); await w.rest();
  const form = w.page.locator('.askform').last();
  check('the approval has it filled in, with a star', (await form.locator('#af_phone').inputValue()).replace(/\D/g, '') === '5095550188' && /Number called or texted \*/i.test(await form.innerText()));
  await w.form({ phone: '509-555-0166' });
  await w.ev(() => { pullWO(); cur.labor.push({ id: 'l9', desc: 'Rear brakes', hours: '1', rate: 125, bill: 'H', rateSource: 'shop' }); drawWO(); });
  await w.page.click('#woNext'); await w.rest();
  check('the second approval starts from the number used for the first', (await w.page.locator('.askform #af_phone').inputValue()).replace(/\D/g, '') === '5095550166' && await w.ev(() => digits(db.customers.c2.phone)) === '5095550188');
  await w.page.keyboard.press('Escape'); await w.rest();

  /* ---------- from arriving to going home ---------- */
  w = await open(book({ appointments: { a1: { id: 'a1', customerId: 'c1', vehicleId: 'v1', date: day(0), time: '09:00', hours: 1, status: 'Scheduled', tech: '', bay: '', concern: 'Oil service', notes: '', orderId: '', requested: [], history: [] } },
    orders: { old: order('old', 9, { roNo: 9, invoiceNo: 9, customerId: 'c3', vehicleId: 'v3', status: 'Paid / Closed', date: day(-2), checkin: { at: new Date(Date.now() - 2 * 864e5).toISOString(), by: 'Marco', damage: [] }, labor: [line('l1', 'Alternator', '1')], payments: [{ id: 'p', amount: 136.25, method: 'Card', at: new Date(Date.now() - 2 * 864e5).toISOString() }] }) } }));
  await w.ev(() => { db.settings.qcRequired = false; openAppointment('a1'); }); await w.rest(); await w.ev(() => { arriveNow(); }); await w.rest(150); await w.quiet();
  const shown = () => w.ev(() => { const b = [...document.querySelectorAll('#wos-checkin button')].find(x => /Check vehicle in|Update check-in/.test(x.textContent)); return !!b && b.checkVisibility(); });
  check('arrived: the check-in is open', await shown()); await w.hit('#wos-checkin', 'Check vehicle in'); await w.form();
  await w.shot('checkedin');
  check('checked in: it folds to one line', !await shown() && /checked in/i.test(await w.page.locator('#wos-checkin summary').first().innerText()), [await w.ev(() => [cur.checkin.at, JSON.stringify(woFoldOpen)]), await w.page.innerText('#wos-checkin')]);
  await w.page.click('#wos-checkin summary'); await w.rest(); check('and one press opens all of it again', await shown());
  const oid = await w.ev(() => cur.id);
  await w.ev(() => { addJob('MENU-LOF-004'); }); await w.rest(); await w.ev(() => { cur.parts.forEach(p => { if (partUnpriced(p)) p.price = '0'; p.procurement = 'Received'; }); renderLines(); updateTotals(); });
  await w.ev(() => { askAuthorization('Approved'); }); await w.form(); if (await w.ev(() => cur.status) !== 'Approved'){ await w.ev(() => { changeStatusTo('Approved'); }); await w.rest(); }
  check('one job to do: the next step is to start it', await w.next() === 'Start work', await w.next());
  await w.page.click('#woNext'); await w.rest(150); if (await w.forms()) await w.form(); check('then to finish it', await w.next() === 'Finish job…', await w.next());
  await w.page.click('#woNext'); await w.form(); for (let i = 0; i < 3 && !['Take payment…'].includes(await w.next()); i++){ if (await w.next() === 'Mark completed'){ await w.page.click('#woNext'); await w.rest(150); } else break; }
  check('then to be paid', await w.next() === 'Take payment…', await w.next());
  await w.page.click('#woNext'); await w.form({ method: 'Card' }); await w.rest(); await w.page.click('#woNext'); await w.rest(150);
  check('paid and closed: the next step is to hand the car over', await w.next() === 'Mark delivered…' && await w.ev(() => cur.status) === 'Paid / Closed', await w.next());
  await w.shot('paid');
  check('the car still counts as in the shop and ready', await w.ev(id => [carInShop(db.orders[id]), readyForPickup(db.orders[id]), boardColumn(db.orders[id]), floorOrders().some(o => o.id === id)], oid).then(x => x.join()) === 'true,true,READY FOR PICKUP,true');
  check('one closed before this was written down does not come back', await w.ev(() => [carInShop(db.orders.old), readyForPickup(db.orders.old)].join()) === 'false,false');
  check('and two weeks on it is taken to have gone home', await w.ev(id => { const o = JSON.parse(JSON.stringify(db.orders[id])); o.toDeliver = new Date(Date.now() - 15 * 864e5).toISOString(); return carInShop(o); }, oid) === false);
  check('the booking is still open while the car is here', await w.ev(() => db.appointments.a1.status) === 'Arrived');
  await w.page.click('#woNext'); await w.form(); await w.rest();
  check('delivered: out of the shop, and the booking is finished', await w.ev(id => [carInShop(db.orders[id]), !!db.orders[id].deliveredAt, db.appointments.a1.status].join(), oid) === 'false,true,Completed', await w.ev(() => db.appointments.a1.status));

  /* ---------- work: several jobs, and no clock ---------- */
  w = await open(book({ orders: { o1: order('o1', 1, { roNo: 1, status: 'Approved', auth: approved(408.75), checkin: { at: new Date().toISOString(), by: 'Marco', damage: [] }, labor: [line('l1', 'Front brakes', '2'), line('l2', 'Rear shocks', '1')] }) } }));
  await w.ev(() => editOrder('o1')); check('several jobs and nobody on the clock: nothing is pressed for', await w.next() === '', await w.next());

  /* ---------- picking a job for a finding ---------- */
  await w.ev(() => { const r = addRecommendation({ vehicleId: 'v1', orderId: 'o1', severity: 'Urgent', desc: 'Tire balance — Tires' }); drawWO(); addRecToTicket(r.id); }); await w.rest();
  await w.page.fill('.askform .apq', 'mount & computer balance'); await w.rest();
  const rows = await w.page.locator('.askform .aprow').allInnerTexts(), same = rows.filter(t => /Mount & computer balance/.test(t));
  check('jobs with the same name say what they are for', same.length === 3 && new Set(same.map(t => t.replace(/\$.*/, ''))).size === 3 && same.every(t => /\d+.\d+ in/.test(t)), same);
  await w.page.keyboard.press('Escape'); await w.rest();
  await w.ev(() => { addRecToTicket(vals(db.recommendations)[0].id); }); await w.rest();
  check('nothing is chosen for you, and Enter alone adds nothing', await w.page.locator('.askform .aprow.on').count() === 0); await w.page.keyboard.press('Enter'); await w.rest();
  check('the list is still there', await w.forms() === 1 && await w.ev(() => cur.labor.length) === 2); await w.shot('pick');
  await w.page.keyboard.press('ArrowDown'); check('an arrow starts at the top', await w.page.locator('.askform .aprow').first().evaluate(e => e.classList.contains('on'))); await w.page.keyboard.press('Escape'); await w.rest();

  /* ---------- the closest fit first ---------- */
  const top = (car, q) => w.ev(([c, q]) => searchCatalog(vehicleProfile(c), q).map(h => h.row.svc + ' [' + h.row.scope + ']'), [car, q]);
  const M3 = { year: '2008', make: 'BMW', model: 'M3' }, oil = await top(M3, 'oil service'), pads = await top(M3, 'brake pads');
  check('oil service on a 2008 M3: the V8 package is above the 4 and 6 cylinder one', /V8/.test(oil[0]) && oil.findIndex(t => /4\/6-cyl/.test(t)) > 0, oil.slice(0, 4));
  check('brake pads: the job for this car is above the one for most cars', /E9|E90/.test(pads[0]) && /Pads/.test(pads[0]), pads.slice(0, 3));
  const civ = await top({ year: '2019', make: 'Honda', model: 'Civic' }, 'brake pads'); check('a car with no section of its own is served as before', /^Brake pads — one axle/.test(civ[0]), civ.slice(0, 2));
  check('a service number typed in full is still first', /\[Passenger 15/.test((await top(M3, 'MENU-TIRE-002'))[0]));

  /* ---------- parts a job brings along ---------- */
  w = await open(book({ orders: { o1: order('o1', 1) } }));
  await w.ev(() => { editOrder('o1'); addJob('GEN-BRK-002'); }); await w.rest(); const brought = await w.ev(() => cur.parts.length);
  await w.ev(() => $('#wos-parts').scrollIntoView()); await w.rest(); await w.quiet(); await w.shot('jobparts');
  check('each part says one thing, not four', await w.ev(() => [...document.querySelectorAll('#partsRows .lineblk')].every(r => r.querySelectorAll('.linemeta .badge:not(.b-manual),.linemeta .flfit').length === 1 && !/no cost entered/.test(r.innerText))), await w.ev(() => document.querySelector('#partsRows .lineblk').innerText));
  await w.page.locator('#partsRows [data-f="price"]').first().fill('90'); await w.rest();
  await w.hit('#partsUnused', "Remove the ones I'm not using");
  check('one press clears the ones with no price and keeps the one that has it', await w.ev(() => cur.parts.map(p => p.price).join()) === '90' && brought > 3, await w.ev(() => cur.parts));
  await w.page.click('.toast >> text=Undo'); await w.rest(); check('and Undo brings them all back in order', await w.ev(() => cur.parts.length) === brought && await w.ev(() => cur.parts[0].price) === '90');

  /* ---------- ordering, and back ---------- */
  w = await open(book({ orders: { o1: order('o1', 1, { roNo: 1, status: 'Approved', auth: approved(600), checkin: { at: new Date().toISOString(), by: 'Marco', damage: [] }, labor: [line('l1', 'Front brakes', '2')], parts: [{ id: 'x1', type: 'part', desc: 'Front pads', qty: '1', cost: '60', price: '90' }, { id: 'x2', type: 'part', desc: 'Front rotors', qty: '2', cost: '50', price: '80' }] }) } }));
  await w.ev(() => editOrder('o1')); await w.page.click('#woNext'); await w.rest(150);
  check('the order page has a way back to the ticket', await w.b('#app', '← Back to RO-1').count() === 1);
  await w.page.selectOption('#ov_pick', 'new'); await w.rest();
  check('+ New vendor opens the form there and then', await w.at() === 've_name', await w.at());
  await w.page.keyboard.type('NAPA'); await w.page.keyboard.press('Enter'); await w.rest(150);
  check('and the new vendor is picked', await w.ev(() => $('#ov_pick').selectedOptions[0].textContent) === 'NAPA');
  await w.page.locator('#app input[type=checkbox]').first().click(); await w.rest(); check('ticking a part keeps the vendor', await w.ev(() => $('#ov_pick').selectedOptions[0].textContent) === 'NAPA');
  await w.page.locator('#app input[type=checkbox]').first().click(); await w.rest();
  await w.page.locator('#app button', { hasText: /^Add 2 to a purchase order/ }).click(); await w.form(); await w.shot('ordered');
  await w.hit('#app', 'Mark ordered');
  check('fitment is asked about once, not again at Mark ordered', await w.forms() === 0 && await w.ev(() => vals(db.purchaseOrders)[0].status) === 'Ordered', await w.forms());
  check('the ticket still says nobody has checked it', await w.ev(() => needsFitCheck(db.orders.o1.parts[0], db.orders.o1)) === true);
  await w.page.click('.toast >> text=Back to RO-1'); await w.rest(150); check('and the message leads back to the ticket', await w.ev(() => cur && cur.id) === 'o1');
  await w.ev(() => openPO(vals(db.purchaseOrders)[0].id)); await w.rest(150); await w.shot('po'); await w.hit('#app', '← Back to RO-1'); check('so does the order itself', await w.ev(() => cur && cur.id) === 'o1');

  /* ---------- a bad finding goes straight to the estimate ---------- */
  w = await open(book({ orders: { o1: order('o1', 1, { complaint: 'Look it over', labor: [line('l1', 'Inspection', '1')] }) } }));
  await w.ev(() => { const i = newInspection('o1', 'v1'); const g = i.template.groups[0], k = inspItemKey(g, g.items[0], g.perWheel ? g.positions[0] : null); inspItem(i, k).state = 'Urgent'; save(); editOrder('o1'); }); await w.rest();
  const add = w.b('#wos-insp', 'Add to estimate');
  check('an urgent finding is in sight on the estimate, not in a fold', await add.count() === 1); await w.shot('finding');
  await add.click(); await w.rest(); await w.page.keyboard.press('Escape'); await w.rest();
  check('backing out of the job list leaves nothing behind', await w.ev(() => vals(db.recommendations).length + cur.labor.length) === 1);
  await w.b('#wos-insp', 'Add to estimate').click(); await w.rest(); await w.page.locator('.askform .aprow').last().click(); await w.rest();
  check('one press and a job, and it is on the ticket', await w.ev(() => cur.labor.length) === 2 && await w.ev(() => vals(db.recommendations)[0].status) === 'Awaiting Approval');
  check('then the inspection is one line again', await w.ev(() => { const d = document.querySelector('#wos-insp details.wofold'); return !!d && !d.open; }));

  /* ---------- finding people ---------- */
  w = await open(book({ orders: { o1: order('o1', 1, { customerId: 'c2', vehicleId: 'v2', labor: [line('l1', 'Oil service', '1')] }) } }));
  const find = q => w.ev(q => quickSearch(q).map(r => r.kind + ' ' + r.label), q);
  const bo = await find('bo'), dash = bo.findIndex(t => /Dashboard/.test(t)); check("Ctrl+K bo: Bo and Bo's ticket before Dashboard", /^Customer Bo$/.test(bo[0]) && bo.findIndex(t => /^Ticket/.test(t)) < dash && dash > 0, bo);
  check('the front of a screen name still finds it first', /Dashboard/.test((await find('dash'))[0]), await find('dash'));
  check('one letter missing still finds the person', (await find('okafr')).join() === 'Customer Marta Okafor' && (await find('castelanos')).join() === 'Customer Lena Castellanos-Whitmore', [await find('okafr'), await find('castelanos')]);
  check('two letters wrong, a number or a short word finds nobody', !(await find('okxxr')).length && !(await find('ab12')).length && !(await find('xo')).length);
  check('an exact match is never joined by near ones', (await find('okafor')).every(t => /Okafor|F-150/.test(t)), await find('okafor'));
  await w.ev(() => go('customers')); await w.page.fill('#cf', 'hansin'); await w.rest(); check('the customer list says it is a close spelling', /Dale Hansen/.test(await w.page.innerText('#app')) && /These are close/.test(await w.page.innerText('#app')));
  await w.page.click('#newWO'); await w.page.keyboard.type('okafr'); await w.rest(); check('so does the customer box on a ticket', /Marta Okafor/.test(await w.page.innerText('#o_custlist')));
  await w.page.keyboard.press('Enter'); await w.rest(); check('and Enter takes it', await w.ev(() => cur.customerId) === 'c3'); await w.ev(() => { cur = null; $('#woOverlay').classList.remove('on'); });
  await w.ev(() => openSearch('okafr')); await w.rest(150); check('and the full search page', /Marta Okafor/.test(await w.page.innerText('#app')));

  /* ---------- messages keep out of the way ---------- */
  for (const size of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]){
    w = await open(book({ orders: { o1: order('o1', 1, { labor: [line('l1', 'Front brakes', '2'), line('l2', 'Rear brakes', '2')], parts: [{ id: 'x1', type: 'part', desc: 'Front pads', qty: '1', cost: '60', price: '90' }] }) } }), size);
    await w.ev(() => editOrder('o1')); const hit = [];
    const covered = () => w.ev(() => { const t = document.querySelector('.toast').getBoundingClientRect(); return [...document.querySelectorAll('#woSheet button,#woSheet input,#woSheet select')].filter(e => { const b = e.getBoundingClientRect(); return e.checkVisibility() && b.width && b.left < t.right && b.right > t.left && b.top < t.bottom && b.bottom > t.top; }).map(e => e.textContent || e.id || e.dataset.f); });
    for (const y of [0, 300, 700, 1100]){ await w.quiet(); await w.ev(y => { $('#woOverlay').scrollTop = y; toast('Removed Front brakes.', { action: 'Undo' }); }, y); await w.rest(120); const c = await covered(); if (c.length) hit.push([y, c]); if (y === 700) await w.shot('toast' + size.width); }
    check(`at ${size.width}x${size.height} a message with a button covers no button`, hit.length === 0, hit);
    check('and it is all on the screen', await w.ev(() => { const r = document.querySelector('.toast').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }));
  }

  check('nothing went wrong on the page', !errs.length, errs);
  await browser.close();
  console.log(failures.length ? `\n${failures.length} FAILED of ${n}: ${failures.join('; ')}` : `\nAll ${n} passed`);
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.log('stopped: ' + (e.stack || e)); process.exit(1); });

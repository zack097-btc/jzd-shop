/* 2.13: signatures, approvals by phone, corrections to finished invoices, parts
   sent back, warranty. Every figure is worked by hand in the comment beside it.
   Clock pinned to noon, 20 December 2026, in Spokane. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html', SHOTS = process.env.SHOTS || '';
const fails = []; let n = 0;
const check = (name, ok, d) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(d))); if (!ok) fails.push(name); };
const EVIL = `<img src=x onerror="window.__pwned=1">"'`;
const lock = (at, o) => Object.assign({ at, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, calc: 2 }, o);
const BOOK = { settings: { shopName: 'Werksform', addr: '1 Main St', laborRate: 125, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, techs: ['Sam'], lastTech: 'Sam', nextInvoice: 1010, lastBackupAt: '2026-12-19T20:00:00Z' },
  customers: { c1: { id: 'c1', name: 'Dana Reyes', phone: '509-555-0100' } }, vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3' } },
  orders: {
    /* labor 2 x 125 = 250. Bushings 4 x 33.33 = 133.32. Sublet 80. Together 463.32. Fee 5% of labor 12.50. Discount 10% of 463.32 = 46.33.
       Before tax 250 + 133.32 + 80 + 12.50 - 46.33 = 429.49. Tax 9% = 38.6541 = 38.65. Total 468.14, paid. */
    a: { id: 'a', customerId: 'c1', vehicleId: 'v1', date: '2026-11-10', status: 'Paid / Closed', roNo: 5, invoiceNo: 1001, mileageIn: '80000', mileageOut: '80010', finalized: lock('2026-11-15T20:00:00Z'), history: [{ at: '2026-11-15T20:00:00Z', from: 'Ready', to: 'Invoiced' }],
      labor: [{ id: 'l1', desc: 'Rear bushings', hours: '2', rate: 125, warranty: { months: 12, miles: 12000 } }], parts: [{ id: 'p1', type: 'part', desc: 'Bushing', qty: '4', cost: '20', price: '33.33', procurement: 'Installed' }],
      extras: [{ id: 'x1', type: 'sublet', desc: 'Press work', qty: 1, price: '80', cost: '50' }, { id: 'x2', type: 'fee', mode: 'percent', base: 'labor', value: '5', desc: 'Supplies' }, { id: 'x3', type: 'discount', mode: 'percent', value: '10', desc: 'Club discount' }],
      payments: [{ id: 'pay1', date: '2026-11-15', amount: 468.14, method: 'Cash' }] },
    /* labor 100, not taxed. Gasket 2 x 50 taxed. Fee 10 not taxed. 21 off. Before tax 189. Taxed 100 less its share of the 21, 100/210 = 10: 90. Tax 8.10. Total 197.10, nothing paid. */
    b: { id: 'b', customerId: 'c1', vehicleId: 'v1', date: '2026-12-01', status: 'Invoiced', roNo: 6, invoiceNo: 1002, finalized: lock('2026-12-02T20:00:00Z', { taxLabor: false, taxFees: false }), history: [{ at: '2026-12-02T20:00:00Z', from: 'Ready', to: 'Invoiced' }],
      labor: [{ id: 'bl', desc: 'Reseal', bill: 'F', price: '100' }], parts: [{ id: 'bp', type: 'part', desc: 'Gasket', qty: '2', cost: '12', price: '50' }], extras: [{ id: 'bf', type: 'fee', mode: 'amount', value: '10', desc: 'Disposal' }, { id: 'bd', type: 'discount', mode: 'amount', value: '21', desc: 'Goodwill' }], payments: [] },
    /* labor 125, pads 66, rotors 2 x 93 = 186. Before tax 377, tax 33.93, total 410.93. An old approval with none of the new fields. */
    o: { id: 'o', customerId: 'c1', vehicleId: 'v1', date: '2026-12-19', status: 'In Progress', estimateNo: 2001, roNo: 7, complaint: 'Squeal', mileageIn: '85000',
      labor: [{ id: 'ol', desc: 'Front brakes', hours: '1', rate: 125 }], parts: [{ id: 'op', type: 'part', desc: 'Pads', qty: '1', cost: '40', price: '66' }, { id: 'or', type: 'part', desc: 'Rotor', qty: '2', cost: '60', price: '93', procurement: 'Received', receivedQty: 2 }],
      extras: [], payments: [], auth: { entries: [{ at: '2026-12-01T20:00:00Z', decision: 'Approved', who: 'Dana Reyes', method: 'Phone', amount: 200 }] } },
    /* returned before 2.13 and still charged: 50 + 4.50 */
    old: { id: 'old', customerId: 'c1', vehicleId: 'v1', date: '2026-12-10', status: 'In Progress', roNo: 8, labor: [], parts: [{ id: 'q', type: 'part', desc: 'Sensor', qty: '1', cost: '20', price: '50', procurement: 'Returned', returnedQty: 1 }], extras: [], payments: [] } } };
(async () => {
  const browser = await chromium.launch(), errs = [];
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, timezoneId: 'America/Los_Angeles' });
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept()); await page.clock.setFixedTime(new Date('2026-12-20T20:00:00Z'));
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  await page.goto(APP); await page.evaluate(t => localStorage.setItem('jzd.shop.db', t), JSON.stringify(BOOK)); await page.reload(); await page.waitForTimeout(300);
  const ev = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms || 80), sheet = () => page.innerText('#woSheet');
  const shot = async name => { if (!SHOTS) return; for (const th of ['light', 'dark']) { await ev(t => document.documentElement.setAttribute('data-theme', t), th); await wait(60); await page.screenshot({ path: `${SHOTS}/${name}-${th}.png` }); } await ev(() => document.documentElement.setAttribute('data-theme', 'light')); };
  const fill = async v => { for (const k of Object.keys(v)) { const el = page.locator('.askform #af_' + k), tag = await el.evaluate(e => e.tagName); if (tag === 'DIV') await el.locator(`[data-v="${v[k]}"]`).click(); else if (typeof v[k] === 'boolean') await el.setChecked(v[k]); else await el.fill(String(v[k])); } };
  const ok = async () => { await page.click('.askform .afok'); await wait(); }, err = () => page.innerText('.askform .aferr');
  const clear = () => ev(() => document.querySelectorAll('.toast').forEach(t => t.remove())), tot = id => ev(i => { const t = orderTotals(db.orders[i]); return [t.subtotal, t.tax, t.total, t.balance]; }, id);
  const ink = async () => { const b = await page.locator('.sg-pad').boundingBox(); await page.mouse.move(b.x + 60, b.y + 60); await page.mouse.down(); for (const p of [[120, 20], [180, 90], [240, 30], [300, 80]]) await page.mouse.move(b.x + p[0], b.y + p[1], { steps: 4 }); await page.mouse.up(); };
  const sign = async who => { await ink(); if (who) await fill({ who }); await page.click('.askform .afok'); await page.waitForSelector('#sgOv', { state: 'detached' }); await wait(); };
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const before = await ev(() => JSON.stringify(db.orders.a));

  /* ---- the old book ---- */
  check('an old book opens as it was', eq([await tot('a'), await tot('b'), await tot('o'), await tot('old')], [[429.49, 38.65, 468.14, 0], [189, 8.1, 197.1, 197.1], [377, 33.93, 410.93, 410.93], [50, 4.5, 54.5, 54.5]]), [await tot('a'), await tot('b'), await tot('o'), await tot('old')]);

  /* ---- a part sent back on an open ticket ---- */
  await ev(() => editOrder('old')); check('a part returned before this stays charged, and the ticket says so', /1 RETURNED, STILL CHARGED/.test(await sheet()));
  await page.click('text=Take it off the total'); await wait(); await ev(() => saveWO()); check('one press takes it off', eq(await tot('old'), [0, 0, 0, 0]));
  await page.click('text=Charge it again'); await wait(); await ev(() => saveWO()); check('and puts it back', eq(await tot('old'), [50, 4.5, 54.5, 54.5]) && !await ev(() => 'offQty' in db.orders.old.parts[0])); await ev(() => closeWO());

  /* ---- a signature on the estimate ---- */
  await ev(() => editOrder('o')); await page.click('text=Customer signs here… >> nth=-1'); await wait();
  let t = await page.innerText('#sgOv'); check('the customer sees every line, the total and what is new, and no cost', /Front brakes/.test(t) && /Rotor × 2/.test(t) && /\$410\.93/.test(t) && /\$200\.00 approved before, this adds \$210\.93/.test(t) && !/60\.00|40\.00/.test(t), t);
  await page.click('.askform .afok'); check('an empty box is not a signature', /Sign in the white box/.test(await err()));
  await ink(); await page.click('#sgClear'); await page.click('.askform .afok'); check('nor is a cleared one', /Sign in the white box/.test(await err()));
  await ink(); await shot('sign'); await page.click('#sgClear');
  await sign('Dana ' + EVIL);
  let r = await ev(() => { const a = Object.values(db.attachments).find(a => a.ctx === 'sign'), e = db.orders.o.auth.entries; return { a: a && { k: a.sign.kind, amt: a.sign.amount, o: a.orderId, who: a.sign.who, at: a.at, th: /^data:image\/png/.test(a.thumb) }, e: e[1], n: e.length, first: e[0] }; });
  check('it is kept with who, when and the amount shown', r.a && r.a.k === 'estimate' && r.a.amt === 410.93 && r.a.o === 'o' && /^Dana </.test(r.a.who) && /^2026-12-20/.test(r.a.at) && r.a.th, r);
  check('and counts as approval for what was not approved yet', r.n === 2 && r.e.amount === 210.93 && r.e.method === 'In Person' && r.e.by === 'Sam' && await ev(() => authorizedTotal(db.orders.o)) === 410.93, r);
  check('the approval that was there is untouched', eq(r.first, BOOK.orders.o.auth.entries[0]), r.first);
  const doc = (k, id) => ev(([k, i]) => (k === 'est' ? docEstimate : docInvoice)(db.orders[i]), [k, id]);
  t = await doc('est', 'o'); check('the estimate prints the signature, and hostile text stays text', /class="sgp"/.test(t) && /\$410\.93/.test(t) && !/<img src=x/.test(t) && /Signed for|Signed by/.test(await sheet()) && !await ev(() => window.__pwned));

  /* ---- one rotor goes back: 125 + 66 + 93 = 284, tax 25.56, total 309.56 ---- */
  await ev(() => { returnDialog(1); }); await wait(); await page.click('.askform .afcancel');
  await ev(() => { returnDialog(cur.parts.findIndex(p => p.id === 'or')); }); await wait(); await fill({ qty: 1, why: 'One was enough' }); await ok();
  check('one of two returned comes off the customer\'s total, and stays on the ticket', eq(await tot('o'), [284, 25.56, 309.56, 309.56]) && /1 RETURNED, NOT CHARGED/.test(await sheet()), await tot('o'));
  t = await doc('est', 'o'); check('the estimate shows it as returned, and the old signature is gone from it', /1 returned, not charged/.test(t) && !/class="sgp"/.test(t) && /\$309\.56/.test(t));
  t = await sheet(); check('the ticket says the signature is for another total', /Changed since it was signed/.test(t) && /for \$410\.93/.test(t) && /It is now \$309\.56/.test(t)); await shot('stale');

  /* ---- an approval by phone ---- */
  await ev(() => { addLine('labor', 'manual-labor'); const l = cur.labor[cur.labor.length - 1]; l.desc = 'Bleed brakes'; l.bill = 'F'; l.price = '150'; renderLines(); updateTotals(); saveWO(); });
  /* 284 + 150 = 434, tax 39.06, total 473.06; approved 410.93, so 62.13 more */
  await page.click('text=Record approval…'); await wait(); check('the number starts as the customer\'s, the employee as the last one', await page.inputValue('#af_phone') === '509-555-0100' && await page.inputValue('#af_by') === 'Sam'); await shot('approval');
  await fill({ phone: '' }); await ok(); check('a phone approval needs the number', /number that was called/.test(await err()));
  await fill({ phone: '509-555-0188', by: '' }); await ok(); check('and the employee', /is needed/.test(await err()));
  await fill({ by: 'Sam', when: '2026-12-21T12:00' }); await ok(); check('and is not in the future', /in the future/.test(await err()));
  await fill({ when: '2026-12-20T09:30' }); await ok();
  r = await ev(() => db.orders.o.auth.entries[2]); check('it keeps who, number, employee, time, amount and what was added', r.phone === '509-555-0188' && r.by === 'Sam' && r.at === '2026-12-20T17:30:00.000Z' && /Dana/.test(r.who) && r.amount > 0 && (r.added || []).length === 1 && r.added[0].desc === 'Bleed brakes' && r.added[0].amount === 150, r);
  check('the ticket and the estimate both say it', /509-555-0188.*taken by Sam/s.test(await sheet()) && /509-555-0188/.test(await doc('est', 'o')) && /taken by Sam/.test(await doc('est', 'o')));
  await page.click('.auth-more > summary'); await page.click('text=Record approval…'); await wait(); await fill({ method: 'In Person' }); check('face to face asks for no number', !await page.locator('.askform #af_phone').isVisible()); await page.click('.askform .afcancel');

  /* ---- check-in ---- */
  await ev(() => { document.querySelector('#ci_condition').value = 'Clean'; docSign('checkin'); }); await wait(); await ok(); await page.waitForSelector('#sgOv'); t = await page.innerText('#sgOv').catch(() => ''); check('check-in shows the condition and no money', /85,000/.test(t) && /Clean/.test(t) && /Damage\s*None recorded/.test(t) && !/\$/.test(t), t);
  await sign('Dana Reyes'); t = await ev(() => docCheckin(db.orders.o)); check('it prints on the check-in sheet', /class="sgp"/.test(t));
  await ev(() => { cur.checkin.damage = [{ id: 'd1', area: 'Left door', type: 'Dent', severity: 'Minor' }]; woStore(); drawWO(); });
  t = await ev(() => docCheckin(db.orders.o)); check('damage added later is not covered by it', !/class="sgp"/.test(t) && await ev(() => /Changed since/.test(docSignHtml(db.orders.o, 'checkin')))); await ev(() => closeWO()); await clear();

  /* ---- the finished invoice ---- */
  await ev(() => editOrder('a')); await wait(); t = await sheet(); check('a finished invoice says it is locked, with one way on', /Finished invoice, locked/.test(t) && await page.locator('#docLock .primary').count() === 1);
  await shot('locked');
  check('its lines cannot be typed in, added or removed', await ev(() => [...document.querySelectorAll('#woSheet [data-f=price],#woSheet [data-f=qty],#woSheet [data-f=desc],#woSheet [data-f=hours]')].every(e => e.readOnly || e.disabled) && ![...document.querySelectorAll('#woSheet button')].some(b => b.offsetParent && /^(addLine|delLine)/.test(b.getAttribute('onclick') || ''))));
  await ev(() => { cur.parts[0].price = '1'; cur.parts[0].cost = '21'; cur.labor.push({ id: 'zz', desc: 'sneaked', bill: 'F', price: '5' }); cur.extras = []; cur.intNote = 'mine'; woStore(); });
  check('whatever else tries to change it, the book keeps it; cost and notes pass', eq(await tot('a'), [429.49, 38.65, 468.14, 0]) && await ev(() => { const o = db.orders.a; return o.parts[0].price === '33.33' && o.parts[0].cost === '21' && o.labor.length === 1 && o.extras.length === 3 && o.intNote === 'mine'; }));
  await ev(() => { cur.parts[0].cost = '20'; woStore(); }); await page.selectOption('#o_status', { index: 0 }).catch(() => {}); check('it cannot go back to being open', await ev(() => isFinal(db.orders.a)));
  await ev(() => { closeWO(); editOrder('a'); }); await page.click('text=Customer signs at pickup…'); await wait(); await sign('Dana Reyes'); check('the invoice prints the pickup signature', /class="sgp"/.test(await doc('inv', 'a')));

  /* ---- one bushing back: parts 99.99, sum 429.99, 10% = 43.00, fee 12.50: 399.49, tax 35.95, total 435.44. So -30.00, -2.70, -32.70 ---- */
  await ev(() => { returnDialog(0); }); await wait(); await fill({ qty: 1, why: 'Wrong part ' + EVIL }); await ok(); await page.waitForSelector('#dcOv');
  t = await page.innerText('#dcSum'); check('the correction is filled in and worked out', /-\$30\.00/.test(t) && /-\$2\.70/.test(t) && /\$32\.70/.test(t) && /\$435\.44/.test(t), t); await shot('correct');
  await fill({ by: '' }); await ok(); check('it needs a name', /Who is making/.test(await err())); await fill({ by: 'Sam' }); await ok();
  r = await ev(() => ({ c: Object.values(db.corrections)[0], st: db.orders.a.status, next: db.settings.nextInvoice, stock: db.orders.a.parts[0].returnedQty })); const c1 = r.c;
  check('it has its own number out of the invoice series', r.c.no === 1010 && r.next === 1011 && r.c.orderId === 'a' && r.c.by === 'Sam', r);
  check('the difference is exact: -30.00, tax -2.70, total -32.70, cost -20', eq([c1.t.subtotal, c1.t.tax, c1.t.total, c1.t.parts, c1.t.discounts, c1.t.fees, c1.t.partsCost], [-30, -2.7, -32.7, -33.33, 3.33, 0, -20]), c1.t);
  check('the invoice itself is as it was; the customer is owed 32.70', eq(await tot('a'), [429.49, 38.65, 468.14, -32.7]) && await ev(b => { const o = db.orders.a, p = JSON.parse(b); return JSON.stringify([o.labor[0].desc, o.parts[0].price, o.parts[0].qty, o.extras.length, o.invoiceNo]) === JSON.stringify([p.labor[0].desc, p.parts[0].price, p.parts[0].qty, p.extras.length, p.invoiceNo]); }, before));
  t = await sheet(); check('the ticket lists it and offers the refund', /CR-1010/.test(t) && /comes to \$435\.44/.test(t) && /Record refund/.test(t), t);
  check('the pickup signature no longer covers the account', /Changed since it was signed/.test(t) && !/class="sgp"/.test(await doc('inv', 'a')));
  t = await ev(() => docCorrection(Object.values(db.corrections)[0])); check('its document refers to the original and shows no cost', /CR-1010/.test(t) && /INV-1001/.test(t) && /\$32\.70/.test(t) && /\$435\.44|Invoice total/.test(t) && !/20\.00/.test(t) && !/<img src=x/.test(t), t);
  if (SHOTS) for (const [f, h] of [['doc-correction', t], ['doc-estimate', await doc('est', 'o')], ['doc-invoice', await doc('inv', 'a')]]) { await ev(h => { const d = document.createElement('div'); d.id = 'peek'; d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;overflow:auto;padding:20px'; d.innerHTML = h; document.body.appendChild(d); }, h); await page.setViewportSize({ width: 860, height: 1100 }); await page.screenshot({ path: `${SHOTS}/${f}.png` }); await ev(() => document.querySelector('#peek').remove()); await page.setViewportSize({ width: 1366, height: 768 }); }
  await ev(() => { askRefund(); }); await wait(); check('the refund that exists is used, for the amount owed', /32\.70/.test(await page.innerText('.askform') + await page.inputValue('.askform input')));
  await fill({ note: 'cash back' }); await ok(); check('then the account is even', (await tot('a'))[3] === 0); await clear();

  /* ---- the rest is credited too: -399.49, -35.95, -435.44, and all three come to nothing ---- */
  await ev(() => docCorrect({ all: true })); await wait(); await fill({ reason: 'Car was sold' }); await ok();
  r = await ev(() => docCorrsOf(db.orders.a)[1].t); check('crediting everything left is exact', eq([r.subtotal, r.tax, r.total], [-399.49, -35.95, -435.44]) && r.partsCost === 0 && await ev(() => { const o = db.orders.a, t = orderTotals(o); return r2(t.total + t.corr) === 0; }), r);
  await ev(() => docCorrect()); await wait(); await fill({ reason: 'again' }); await ok(); check('nothing changed makes no correction', /Nothing has been changed/.test(await err())); await page.keyboard.press('Escape'); await wait(); check('Escape closes only the form', await ev(() => !document.querySelector('#dcOv') && !!cur)); await ev(() => closeWO()); await clear();

  /* ---- mixed tax: gasket 100 to 50. Before tax 139. Taxed 50 - 21 x 50/160 = 43.44. Tax 3.91. Total 142.91. So -50, -4.19, -54.19 ---- */
  await ev(() => { db.settings.taxRate = 12; editOrder('b'); }); await page.click('#docLock .primary'); await wait();
  await page.fill('[data-dc=bp] input', '-5'); await fill({ reason: 'x' }); await ok(); check('no line goes below zero', /below zero/.test(await err()));
  await page.fill('[data-dc=bp] input', '0'); await page.fill('[data-dc=bl] input', '0'); await ok(); check('a discount bigger than what is left is stopped', /discount is now more/.test(await err()));
  await page.fill('[data-dc=bl] input', '100'); await page.fill('[data-dc=bp] input', '50'); await fill({ reason: 'One was not used' }); await ok();
  r = await ev(() => docCorrsOf(db.orders.b)[0]); check('the invoice\'s own tax rate and rules are used', eq([r.no, r.rate, r.t.subtotal, r.t.taxable, r.t.tax, r.t.total], [1012, 9, -50, -46.56, -4.19, -54.19]), r);
  check('the customer owes 142.91', (await tot('b'))[3] === 142.91 && await ev(() => db.orders.b.status) === 'Invoiced');
  /* and up again: a correction can also add, 50 to 60 */
  await ev(() => docCorrect()); await wait(); await page.fill('[data-dc=bl] input', '110'); await page.keyboard.press('Escape'); await ev(() => closeWO()); await clear();

  /* ---- reports: November as it was, December its own invoice and three corrections ---- */
  r = await ev(() => { const f = (a, b) => { const s = repSum(repData(), a, b); return [s.sub, s.tax, s.total, s.cost, s.corr, s.n]; }; return [f('2026-11-01', '2026-11-30'), f('2026-12-01', '2026-12-31')]; }).catch(e => String(e));
  /* December: 189 - 30 - 399.49 - 50 = -290.49. Tax 8.10 - 2.70 - 35.95 - 4.19 = -34.74. Total 197.10 - 32.70 - 435.44 - 54.19 = -325.23. Cost 24 - 20 = 4. */
  check('the scorecard counts it the same way', await ev(() => { const c = scoreCalc(repData(), '2026-12-01', '2026-12-31'); return r2(c.s.sub) === -290.49 && r2(c.L.hourly + c.L.menu) === r2(c.s.labor); }));
  check('reports: the invoice stays in November, corrections count once in December', eq(r, [[429.49, 38.65, 468.14, 80, 0, 1], [-290.49, -34.74, -325.23, 4, -479.49, 1]]), r);
  await ev(() => { go('reports'); rep.tab = 'tax'; rep.from = '2026-12-01'; rep.to = '2026-12-31'; rep.period = 'custom'; render(); }); t = await ev(() => JSON.stringify([repTables.taxrate && repTables.taxrate.foot, repTables.taxinv && repTables.taxinv.foot, repTables.taxinv && repTables.taxinv.rows.length]));
  check('the sales tax page adds up to the same', /-34\.74/.test(t) && /-325\.23/.test(t) && /,4\]$/.test(t), t); await shot('tax');
  await ev(() => { rep.tab = 'owed'; render(); }); t = await page.innerText('#app'); check('money owed is the corrected amount', /142\.91/.test(t) && !/197\.10/.test(t), t.slice(0, 900));

  /* ---- warranty ---- */
  r = await ev(() => docWarranties('v1').map(x => x.desc)); check('work that was fully credited is under no warranty', r.length === 0, r);
  await ev(() => { const o = db.orders.b; o.labor[0].warranty = { months: 12, miles: 12000 }; o.mileageOut = '84000'; save(); });
  r = await ev(() => docWarranties('v1').map(x => x.desc + ' ' + x.text)); check('a year from 2 December, or 12,000 miles from 84,000', eq(r, ['Reseal until Dec 2, 2027 or 96,000 miles']), r);
  check('over the miles, or past the day, it is gone', eq(await ev(() => { const a = docWarranties('v1', 96001).length, o = db.orders.b; o.labor[0].warranty = { months: 0, miles: 500 }; const b = docWarranties('v1').length; o.labor[0].warranty = { months: 12, miles: 12000 }; return [a, b]; }), [0, 0]));
  await ev(() => editOrder('o')); await wait(); check('the next ticket for the car says so', /Under shop warranty/.test(await sheet()) && /Reseal until Dec 2, 2027/.test(await sheet()));
  await ev(() => { docWarr('labor', 0); }); await wait(); await fill({ months: '1.5' }); await ok(); check('whole numbers only', /whole numbers/.test(await err())); await fill({ months: '24' }); await ok(); await ev(() => { saveWO(); closeWO(); });
  check('it is kept on the line', eq(await ev(() => db.orders.o.labor[0].warranty), { months: 24, miles: null }));
  check('nobody wrote warranty wording, so none prints', await ev(() => !db.settings.warrantyText) && !/<h4>Warranty/.test(await doc('inv', 'b')) && /Warranty: 12 months or 12,000 miles, whichever comes first/.test(await doc('inv', 'b')));
  await ev(() => go('settings')); await page.locator('#s_warrantyText').fill('Ours. ' + EVIL); await ev(() => saveSettings()); await wait(); t = await doc('inv', 'b');
  check('once written it prints, as text', /<h4>Warranty<\/h4>/.test(t) && /Ours\. &lt;img/.test(t));
  await ev(() => { go('vehicles'); const f = window.openVehicle || window.vehPage || window.showVehicle; if (f) f('v1'); }); t = await ev(() => docWarrCard('v1')); check('the vehicle page has the card', /Under shop warranty/.test(t) && /Reseal/.test(t)); await shot('vehicle');

  /* ---- an invoice from before rates were locked: 2 h at the 100 it was sold at: 200 + 24.00 at 12% (Settings now) = 224. The shop rate is 125 by now ---- */
  await ev(() => { db.orders.z = { id: 'z', customerId: 'c1', vehicleId: 'v1', date: '2025-06-01', status: 'Invoiced', invoiceNo: 900, labor: [{ id: 'zl', desc: 'Old job', hours: '2', rate: 100, rateSource: 'shop' }], parts: [], extras: [], payments: [], history: [] }; save(); });
  const z0 = await tot('z'); await ev(() => { editOrder('z'); docCorrect(); }); await wait(); await page.fill('[data-dc=zl] input', '150'); await fill({ reason: 'Agreed less' }); await ok(); r = await ev(() => docCorrsOf(db.orders.z)[0].t);
  check('correcting a very old invoice does not move the invoice', eq(z0, [200, 24, 224, 224]) && eq(await tot('z'), [200, 24, 224, 168]) && r.total === -56, [z0, await tot('z'), r]);
  await ev(() => { closeWO(); delete db.orders.z; Object.values(db.corrections).filter(c => c.orderId === 'z').forEach(c => delete db.corrections[c.id]); save(); }); await clear();

  /* ---- a second computer, and a 2.12 book ---- */
  await ev(() => { editOrder('b'); cur.intNote = 'typed here'; const c = { id: 'far', no: 1020, orderId: 'b', invoiceNo: 1002, at: '2026-12-20T19:00:00Z', by: 'Lee', reason: 'Far', rate: 9, lines: [{ id: 'f1', lineId: 'bl', k: 'labor', desc: 'Reseal', was: 100, now: 90, diff: -10, back: 0, cost: '' }], t: { labor: -10, parts: 0, sublet: 0, fees: 0, discounts: 0, subtotal: -10, taxable: 0, tax: 0, total: -10, partsCost: 0, subletCost: 0 } }; db.corrections.far = c; db.orders.b.notes = 'theirs'; });
  check('a correction from another computer counts here at once', (await ev(() => orderTotals(cur).balance)) === 132.91);
  await ev(() => docCorrect()); await wait(); check('and the next one starts from it', await page.inputValue('[data-dc=bl] input') === '90.00' && await page.inputValue('[data-dc=bp] input') === '50.00'); await page.keyboard.press('Escape'); await ev(() => closeWO());
  await ev(() => save()); await wait(400); await page.reload(); await wait(300); check('it is all still there after a reload', await ev(() => Object.keys(db.corrections).length) === 4 && (await tot('b'))[3] === 132.91 && await ev(() => Object.values(db.attachments).filter(a => a.ctx === 'sign').length) === 3);
  r = await ev(() => { const d = JSON.parse(localStorage.getItem('jzd.shop.db')); delete d.corrections; return shapeDb(d).corrections; }).catch(e => String(e)); check('a book without corrections opens', eq(r, {}), r);
  /* ---- the shop phone, signed with a finger ---- */
  const px = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), ph = await px.newPage(); ph.on('pageerror', e => errs.push(e.message));
  await ph.addInitScript(() => { window.JZD_PHONE_PREVIEW = true; }); await ph.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  await ph.goto(APP); await ph.evaluate(t => localStorage.setItem('jzd.shop.db', t), JSON.stringify(BOOK)); await ph.reload(); await ph.waitForTimeout(300);
  await ph.evaluate(() => { docSignPhone('o'); }); await ph.locator('.askform button:has-text("The estimate")').tap(); await ph.waitForSelector('#sgOv');
  const q = await ph.locator('.sg-pad').boundingBox(), cdp = await px.newCDPSession(ph), T = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: q.x + p[0], y: q.y + p[1] }] : [] });
  await T('touchStart', [20, 30]); for (const p of [[60, 10], [110, 50], [170, 15]]) await T('touchMove', p); await T('touchEnd');
  if (SHOTS) await ph.screenshot({ path: `${SHOTS}/phone.png` }); await ph.locator('#sgOv .afok').tap(); await ph.waitForSelector('#sgOv', { state: 'detached', timeout: 5000 }).catch(() => {});
  r = await ph.evaluate(() => [Object.values(db.attachments).filter(a => a.ctx === 'sign').map(a => a.sign.amount), authorizedTotal(db.orders.o), !!cur]);
  check('on the phone a finger signs, and the phone goes back to its list', eq(r, [[410.93], 410.93, false]), r); await px.close();
  check('hostile text never ran and nothing threw', !await ev(() => window.__pwned) && !errs.length, errs);
  await browser.close();
  console.log(fails.length ? '\nFAILURES:\n - ' + fails.join('\n - ') : '\nALL PASS'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL  stopped: ' + e.stack); process.exit(1); });

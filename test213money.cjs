/* 2.13: labor rates, customer accounts, statements, expenses, closing the day, QuickBooks files.
   Clock pinned to noon, 20 December 2026, in Spokane. Every expected number is worked out by hand in the comments. */
const { chromium } = require('playwright'); const fs = require('fs');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html', SHOTS = process.env.SHOTS || '';
const fails = []; let n = 0;
const check = (name, ok, d) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(d))); if (!ok) fails.push(name); };
const EVIL = `<img src=x onerror="window.__pwned=1">"'`;
const fz = at => ({ at, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 100, calc: 2 }), hist = at => [{ at, from: 'Completed', to: 'Invoiced' }];
const L = (id, amt) => ({ id, desc: 'Work', hours: '1', rate: amt, rateSource: 'locked', bill: 'H' }), P = (id, price, cost) => ({ id, desc: 'Part', qty: '1', price: String(price), cost: String(cost) });
const BOOK = { settings: { shopName: 'Werksform', addr: '1 Main St', laborRate: 125, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, techs: ['Sam'], lastTech: 'Sam', lastBackupAt: '2026-12-19T20:00:00Z' },
  customers: { c1: { id: 'c1', name: 'Dana', createdAt: '2025-01-01' }, c2: { id: 'c2', name: 'Fleet', company: 'Fleet: ' + EVIL, phone: '509-555-0100', notes: 'SECRETNOTE', createdAt: '2025-01-02' }, c3: { id: 'c3', name: 'Dana', createdAt: '2025-01-03' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3' }, v2: { id: 'v2', customerId: 'c2', year: '2015', make: 'Ford', model: 'Transit' } },
  orders: {
    /* 200 + 100 = 300, tax 27, total 327; 100 cash paid today, 227 owed, 19 days old */
    i1: { id: 'i1', customerId: 'c1', vehicleId: 'v1', date: '2026-12-01', status: 'Invoiced', invoiceNo: 101, finalized: fz('2026-12-01T20:00:00Z'), history: hist('2026-12-01T20:00:00Z'), labor: [L('l1', 200)], parts: [P('p1', 100, 61.37)], internalNotes: 'SECRETNOTE', payments: [{ id: 'y1', at: '2026-12-20T18:00:00Z', amount: 100, method: 'Cash', note: '' }] },
    /* 100 + 50 - 15 = 135, tax 12.15, total 147.15, unpaid, 49 days old */
    i2: { id: 'i2', customerId: 'c2', vehicleId: 'v2', date: '2026-11-01', status: 'Invoiced', invoiceNo: 102, finalized: fz('2026-11-01T20:00:00Z'), history: hist('2026-11-01T20:00:00Z'), labor: [L('l2', 100)], parts: [P('p2', 50, 20)], extras: [{ id: 'x2', type: 'discount', mode: 'amount', value: '15' }], payments: [] },
    /* an open ticket with a 40 deposit by card today, 10 of it handed back in cash */
    d1: { id: 'd1', customerId: 'c1', vehicleId: 'v1', date: '2026-12-20', status: 'In Progress', roNo: 9, labor: [], parts: [], payments: [{ id: 'y2', at: '2026-12-20T19:00:00Z', amount: 40, method: 'Card' }, { id: 'y3', at: '2026-12-20T19:30:00Z', amount: -10, method: 'Cash', type: 'refund' }], voidedPayments: [{ id: 'y9', at: '2026-12-20T19:00:00Z', amount: 500, method: 'Cash' }] },
    e2: { id: 'e2', customerId: 'c2', vehicleId: 'v2', date: '2026-12-10', status: 'Estimate', estimateNo: 20, labor: [{ id: 'l3', desc: 'Brakes', hours: '1', rate: 125, rateSource: 'shop', bill: 'H', source: 'MANUAL' }], parts: [] } },
  vendors: { ve: { id: 've', name: 'NAPA' } },
  /* 2 x 30 arrived of 3, plus 5 freight = 65 */
  purchaseOrders: { po1: { id: 'po1', no: 12, vendorId: 've', status: 'Partially Received', createdAt: '2026-12-02T20:00:00Z', freight: 5, lines: [{ id: 'q1', desc: 'Filter', qty: 3, qtyReceived: 2, unitCost: 30, core: 0, receivedAt: '2026-12-05T20:00:00Z', status: 'Partially Received' }] } },
  catalog: { labor: {}, parts: {} } };
(async () => {
  const browser = await chromium.launch(), errs = [];
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, timezoneId: 'America/Los_Angeles', acceptDownloads: true });
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept()); await page.clock.setFixedTime(new Date('2026-12-20T20:00:00Z'));
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  await page.goto(APP); await page.evaluate(t => localStorage.setItem('jzd.shop.db', t), JSON.stringify(BOOK)); await page.reload(); await page.waitForTimeout(300);
  const ev = (f, a) => page.evaluate(f, a), wait = () => page.waitForTimeout(80), app = () => page.innerText('#app'), sheet = () => page.innerText('#woSheet');
  const fill = async v => { for (const k of Object.keys(v)) { const el = page.locator('#af_' + k), tag = await el.evaluate(e => e.tagName + e.type); if (/^SELECT/.test(tag)) await el.selectOption(v[k]); else if (/^DIV/.test(tag)) await el.locator(`[data-v="${v[k]}"]`).click(); else if (/checkbox/.test(tag)) await el.check(); else await el.fill(String(v[k])); } };
  const form = async v => { await fill(v); await page.click('.askform .afok'); await wait(); };
  const clear = () => ev(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  const shot = async name => { if (!SHOTS) return; await clear(); for (const t of ['light', 'dark']) { await ev(t => document.documentElement.dataset.theme = t, t); await page.waitForTimeout(250); await page.screenshot({ path: SHOTS + '/' + name + '-' + t + '.png' }); } await ev(() => document.documentElement.dataset.theme = 'light'); };
  const paper = async name => { const h = await ev(() => $('#printArea').innerText || $('#printArea').textContent); if (SHOTS) await page.pdf({ path: SHOTS + '/' + name + '.pdf', preferCSSPageSize: true, format: 'Letter' }); return h; };
  const close = async () => { await ev(() => { closeWO(); render(); }); await wait(); };
  await ev(() => { window.print = () => {}; });
  const old = await ev(() => JSON.stringify([db.orders, db.customers]));
  for (const t of ['cash', 'close', 'qb', 'owed', 'tax']) await ev(t => openReports(t), t);
  check('an old book opens every new screen and nothing in it is rewritten', old === await ev(() => JSON.stringify([db.orders, db.customers])) && !(await ev(() => JSON.stringify(db.orders).includes('"account"'))));

  /* ---- labor rates ---- */
  await ev(() => editOrder('e2')); await wait();
  check('with no other rates there is no picker on a line', await page.locator('.ratepick').count() === 0); await close();
  await ev(() => go('settings')); await page.click('text=+ Add rate'); await form({ name: 'Diagnosis', rate: '160' }); await clear();
  check('a rate is added and the shop rate is untouched', await ev(() => db.settings.laborRates.length === 1 && !!db.settings.laborRates[0].id && db.settings.laborRate === 125) && /\$160\.00 an hour/.test(await app()));
  await page.locator('h2:has-text("Other labor rates")').scrollIntoViewIfNeeded(); await shot('rates');
  const rid = await ev(() => db.settings.laborRates[0].id);
  await ev(() => editOrder('e2')); await wait(); await page.selectOption('.ratepick', rid); await wait();
  /* 1 hour at 160, 9% tax: 174.40 */
  check('picking it reprices the line and the line remembers it', await ev(() => cur.labor[0].rateName === 'Diagnosis' && cur.labor[0].rate === 160 && orderTotals(cur).total === 174.4));
  await page.locator('.ratepick').scrollIntoViewIfNeeded(); await shot('line');
  await page.locator('#laborRows [data-f=rate]').fill('99'); check('typing a rate turns it into a typed rate', await ev(() => cur.labor[0].rateSource === 'manual' && !cur.labor[0].rateId && $('.ratepick').value === 'typed'));
  await page.selectOption('.ratepick', rid); await page.click('text=Save and close'); await wait();
  await ev(id => { rateById(id).rate = 170; }, rid);
  check('an open estimate follows the rate; one this version left behind still has an amount', await ev(() => orderTotals(db.orders.e2).labor === 170 && db.orders.e2.labor[0].rate === 160));
  await ev(() => { const o = JSON.parse(JSON.stringify(db.orders.e2)); o.id = 'f1'; o.vehicleId = ''; o.estimateNo = 21; setStatus(o, 'Invoiced'); db.orders.f1 = o; });
  await ev(id => { rateById(id).rate = 999; }, rid); check('a finished ticket does not move', await ev(() => orderTotals(db.orders.f1).labor === 170 && db.orders.f1.labor[0].rateSource === 'locked'));
  await ev(id => { rateById(id).rate = 160; dropRate(id); }, rid); check('a removed rate still prices the tickets that use it', await ev(() => orderTotals(db.orders.e2).labor === 160)); await page.click('.toast >> text=Undo');
  await ev(() => { delete db.orders.f1; save(); }); await clear();

  /* ---- the account ---- */
  await ev(() => openCustomer('c2')); check('a normal customer shows no account', !/Standing discount|Account/.test(await app()));
  await page.click('#app >> text=Edit >> nth=0'); await wait(); check('and it is folded on the form', !(await ev(() => $('#c_acct').open)));
  await page.click('#c_acct summary'); await page.fill('#c_discountPct', '150'); await page.click('#c_save'); check('a discount over 100 is refused', /0 to 100/.test(await page.innerText('#toasts')) && await page.isVisible('#c_save'));
  await page.fill('#c_discountPct', '10'); await page.selectOption('#c_payTerms', '30'); await page.fill('#c_creditLimit', '200'); await page.check('#c_taxExempt'); await page.fill('#c_taxCertNo', 'A12 345 626 ' + EVIL.slice(0, 4)); await page.fill('#c_taxCertUntil', '2026-12-31'); await shot('account-form');
  await page.click('#c_save'); await wait(); await clear();
  check('it is all on the customer page', /A12 345 626/.test(await app()) && /Net 30/.test(await app()) && /10%/.test(await app()), await app()); await shot('customer');
  check('the ticket already there did not change', await ev(() => !db.orders.e2.account && orderTotals(db.orders.e2).total === 174.4));
  await page.click('text=+ Work Order'); await wait();
  check('a new ticket takes the account, and is not dirty from that alone', await ev(() => cur.account.terms === '30' && cur.extras.length === 1 && cur.extras[0].value === '10' && !woDirty()), await ev(() => JSON.stringify(cur)));
  await ev(() => { cur.labor.push({ id: 'n1', type: 'manual-labor', desc: 'Oil', hours: '2', rate: 125, rateSource: 'shop', bill: 'H', source: SRC_MANUAL }); drawWO(); });
  /* 250 - 25 = 225, no tax; owes 147.15, with this 372.15, limit 200 */
  let r = await ev(() => orderTotals(cur)); check('10% off and no tax', r.subtotal === 225 && r.tax === 0 && r.taxable === 0 && r.total === 225, r);
  check('the credit limit speaks up', /\$147\.15/.test(await sheet()) && /\$372\.15/.test(await sheet())); await shot('ticket');
  await page.click('text=Charge tax on this ticket'); await wait(); check('tax can be charged on one ticket', await ev(() => orderTotals(cur).tax === 20.25)); await page.click('#acctWrap >> text=Undo'); await wait();
  await ev(() => { cur.account.tax.until = '2026-12-19'; drawWO(); }); check('a permit that ran out yesterday is flagged and tax comes back', /expired on Dec 19, 2026/.test(await sheet()) && await ev(() => orderTotals(cur).tax === 20.25));
  await page.click('text=Leave the tax off anyway'); await page.click('.askform .afok'); check('leaving it off needs a reason', /is needed/.test(await page.innerText('.aferr'))); await form({ why: 'Renewal on the way' });
  check('then it is off, with who and why', await ev(() => orderTotals(cur).tax === 0 && cur.account.howBy === 'Sam') && /Renewal on the way/.test(await sheet()));
  await page.click('#acctWrap >> text=Undo'); await wait(); check('the customer has a good permit, so the ticket offers it', /account is different now/.test(await sheet())); await page.click('text=Use it on this ticket'); await wait(); await clear();
  check('taken again, with one discount line', await ev(() => orderTotals(cur).total === 225 && cur.extras.filter(x => x.acct).length === 1));
  await page.click('text=Save and close'); await wait();
  const nid = await ev(() => Object.values(db.orders).find(o => o.account).id);
  await ev(id => { editOrder(id); changeStatus; }, nid); await ev(async () => { setStatus(cur, 'Invoiced'); woStore(); drawWO(); await printDoc('Invoice'); }); r = await paper('invoice');
  check('the footer does not say due on receipt to somebody with 30 days', !/due on receipt/i.test(r) && /Payment terms: Net 30/.test(r), r);
  check('the invoice says exempt, the terms and the due date', /Tax exempt: Reseller permit A12 345 626/i.test(r) && /Net 30/i.test(r) && /01\/19\/2027/.test(r), r.slice(0, 900)); await close();
  await ev(id => { const c = db.customers.c2; delete c.taxExempt; c.discountPct = 50; }, nid); check('and never moves again', await ev(id => { const t = orderTotals(db.orders[id]); return t.total === 225 && t.tax === 0; }, nid));
  await ev(() => openReports('tax', 'month')); check('Sales tax lists it with its certificate', /Not taxed because of a certificate/.test(await app()) && /A12 345 626/.test(await app()));
  check('no number on file, no date on a permit, and another kind without a date', await ev(() => [certProblem({ type: CERT_TYPES[0], no: '', until: '' }), certProblem({ type: CERT_TYPES[0], no: '1', until: '' }), certProblem({ type: CERT_TYPES[1], no: '1', until: '' })].map(x => x ? 1 : 0).join('')) === '110');
  r = await ev(() => { db.customers.ma = { id: 'ma', name: 'A', createdAt: 'x' }; db.customers.mb = { id: 'mb', name: 'B', taxExempt: true, taxCertNo: '77', taxCertUntil: '2028-01-01', createdAt: 'x' }; const u = mergeCustomers('ma', 'mb'), c = Object.assign({}, db.customers.ma); undoMerge(u); const back = !db.customers.ma.taxExempt && db.customers.mb.taxCertNo === '77'; delete db.customers.ma; delete db.customers.mb; return [c.taxExempt, c.taxCertNo, c.taxCertUntil, back]; });
  check('a merge carries the whole certificate, and undo takes it back', JSON.stringify(r) === '[true,"77","2028-01-01",true]', r);
  await ev(id => { delete db.orders[id]; const c = db.customers.c2; ['discountPct', 'payTerms', 'creditLimit', 'taxCertNo', 'taxCertType', 'taxCertUntil'].forEach(k => delete c[k]); save(); }, nid);

  /* ---- statements ---- */
  await ev(() => openReports('owed')); await clear(); check('who to send one to, longest waiting first', /2 customers owe you/.test(await app()) && await ev(() => document.querySelector('.mn-row').innerText.includes('49 days')), await app()); await shot('owed');
  await page.click('.mn-row:has-text("Dana") >> text=Print statement'); await wait(); r = await paper('statement');
  check('one statement: 327 less 100 is 227, 19 days, and the 30 held on open work is shown apart', /INV-101/.test(r) && /\$227\.00/.test(r) && /227\.00\s*19/.test(r) && /Deposit on RO-9: \$30\.00/.test(r) && !/INV-102|SECRET|61\.37|In the shop/.test(r), r);
  check('it agrees with Money owed, and the day it was printed is kept', await ev(() => statementOf('c1').total + statementOf('c2').total === 374.15) && /\$374\.15/.test(await app()) && /Last printed Dec 20, 2026/.test(await app()));

  /* ---- expenses ---- */
  await ev(() => openReports('cash', 'month')); check('the empty list says what to do', /No expenses in this period/.test(await app()));
  await page.click('text=+ Add expense >> nth=0'); await wait(); await fill({ vendor: 'Landlord ' + EVIL, amount: 'x' }); await page.click('.askform .afok'); check('an amount that is not a number is said', /not a number/.test(await page.innerText('.aferr')));
  await form({ amount: '1,200', category: 'Rent and utilities', paidWith: 'Check', date: '2026-12-02' });
  await page.click('text=+ Add expense >> nth=0'); await wait(); await form({ vendor: 'Hardware store', amount: '12.50', paidWith: 'Cash' });
  await page.click('text=+ Add expense >> nth=0'); await wait(); await form({ vendor: 'napa', amount: '95', category: 'Parts and materials' }); check('a bill that looks like a purchase order is asked about', /bill for PO-12/.test(await page.innerText('.askform')));
  await page.click('text=Yes, count it once'); await wait(); await clear();
  /* in 100+40-10 = 130; out 1200 + 12.50 + (2 x 30 + 5) = 1277.50; left -1147.50 */
  r = await app(); check('in 130, out 1,277.50: the order counted once, the bill not again', /\$130\.00/.test(r) && /\$1,277\.50/.test(r) && /-\$1,147\.50|\$-1,147\.50|−\$1,147\.50/.test(r) && /counted in PO-12/.test(r) && /\$65\.00/.test(r), r); await shot('cash');
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('tr:has-text("Hardware store") .addphoto')]); await fc.setFiles({ name: 'r.png', mimeType: 'image/png', buffer: fs.readFileSync('icon-192.png') }); await page.waitForTimeout(300);
  check('a receipt photo hangs on it, for the shop only', await ev(() => { const a = Object.values(db.attachments)[0]; return a.ctx === 'expense' && !a.custVisible && !a.orderId; }) && await page.locator('.mn-exp .thumb').count() === 1);
  await page.click('tr:has-text("Hardware store") b'); await wait(); await ev(() => { Object.values(db.expenses).find(e => e.vendor === 'Hardware store').category = 'Other'; }); await form({ note: 'Bolts' });
  check('an edit keeps what another computer changed', await ev(() => { const e = Object.values(db.expenses).find(e => e.vendor === 'Hardware store'); return e.category === 'Other' && e.note === 'Bolts' && e.amount === 12.5; }));
  await page.click('tr:has-text("Hardware store") b'); await wait(); await form({ gone: true }); check('deleting takes the photo', await ev(() => Object.keys(db.expenses).length === 2 && !Object.keys(db.attachments).length)); await page.click('.toast >> text=Undo'); await wait(); await clear();
  check('and undo brings both back', await ev(() => Object.keys(db.expenses).length === 3 && Object.keys(db.attachments).length === 1)); check('hostile text stays text', await ev(() => !window.__pwned && !document.querySelector('img[src=x]')));

  /* ---- closing the day ---- */
  await page.click('[data-rep=close]'); await page.fill('#cl_start', '150');
  /* 150 + 100 - 10 - 12.50 = 227.50; the 500 taken off by mistake is not in it */
  check('150 + 100 taken - 10 back - 12.50 paid out is 227.50', await page.innerText('#clExp') === '$227.50' && /\$30\.00 of this is deposits/.test(await app()), await app());
  await page.fill('#cl_counted', '225'); check('the difference as you type', await page.innerText('#clDiff') === '$2.50 short'); await ev(() => render()); check('a redraw keeps what was typed', await page.inputValue('#cl_counted') === '225' && await page.innerText('#clDiff') === '$2.50 short'); await shot('close');
  await page.click('text=Taking some to the bank?'); await page.fill('#cl_bank', '75'); await page.fill('#cl_note', 'Ok ' + EVIL); await page.press('#cl_note', 'Enter'); await wait();
  r = await ev(() => Object.values(db.dayCloses)[0]); check('kept as a record', r.expected === 227.5 && r.diff === -2.5 && r.total === 130 && r.by === 'Sam' && r.methods.every(m => m.id) && r.methods.length === 2, r); await clear(); await shot('closed');
  await page.click('#app >> text=Print >> nth=0'); await wait(); r = await paper('dayclose'); check('it prints', /\$227\.50/.test(r) && /\$2\.50 short/.test(r) && /Not for customers/.test(r) && await ev(() => !$('#printArea img[src=x]')), r);
  await ev(() => { db.orders.i1.payments.push({ id: 'late', at: '2026-12-20T20:30:00Z', amount: 5, method: 'Cash' }); render(); }); check('money added later is pointed out, and the record stays', /after this day was closed/.test(await app()) && await ev(() => Object.values(db.dayCloses)[0].total === 130));
  await page.click('text=Count again'); await page.fill('#cl_counted', '232.50'); check('a second count starts from the same money', await page.innerText('#clDiff') === 'Exactly right'); await page.click('button:has-text("Close the day") >> nth=-1'); await wait(); check('both counts are kept', await ev(() => Object.keys(db.dayCloses).length === 2) && /counted again/.test(await app()));
  await page.clock.setFixedTime(new Date('2026-12-21T20:00:00Z')); await ev(() => { closeDay('2026-12-21'); }); check('the next day starts with what was left', await page.inputValue('#cl_start') === '232.5', await page.inputValue('#cl_start'));
  await page.clock.setFixedTime(new Date('2026-12-20T20:00:00Z')); await ev(() => { db.orders.i1.payments.pop(); cl = { day: '' }; }); await clear();

  /* ---- QuickBooks ---- */
  await ev(() => openReports('qb', 'ytd')); await shot('qb');
  const down = async text => { const got = [], h = d => got.push(d); page.on('download', h); await page.click(text); await page.waitForTimeout(250); page.off('download', h); const out = {}; for (const d of got) out[d.suggestedFilename()] = fs.readFileSync(await d.path(), 'utf8'); return out; };
  /* reports: 300 + 135 = 435, tax 39.15, total 474.15 */
  r = await app(); check('it matches Reports: 435, 39.15, 474.15', /\$435\.00/.test(r) && /\$39\.15/.test(r) && /\$474\.15/.test(r) && !/Off by/.test(r), r);
  let f = await down('text=Save 2 customers'), t = Object.values(f)[0]; check('customers: names without : or ", no notes', /^Full Name,Company,Email/.test(t) && /509-555-0100/.test(t) && !/SECRET/.test(t) && !/Fleet:/.test(t) && t.trim().split('\r\n').length === 3, t);
  f = await down('text=Save the list'); check('products and services', /Sales tax charged,Service/.test(Object.values(f)[0]));
  f = await down('text=Save 2 invoices'); t = Object.values(f)[0]; const rows = t.trim().split('\r\n').slice(1).map(x => x.split(','));
  check('invoices: 90 + 45 + 12.15 for the discounted one, no minus, no cost, no notes', /INV-102,[^\n]*11\/01\/2026,11\/01\/2026,Labor,[^\n]*,90\.00\r\n/.test(t) && /,45\.00\r\n/.test(t) && /,12\.15\r\n/.test(t) && !/-\d+\.\d\d/.test(t) && !/SECRET|61\.37/.test(t) && Math.abs(rows.reduce((s, x) => s + Number(x[x.length - 1]), 0) - 474.15) < 0.005, t);
  f = await down('text=/Save 3 expenses in 3 files/'); t = Object.values(f).join(''); check('expenses: a file each way of paying, money out is minus, no digits in the words', Object.keys(f).length === 3 && /^Date,Description,Amount/.test(t) && /12\/02\/2026,[^\d\r]*Rent and utilities,-1200\.00/.test(t), t);
  await clear(); check('a second export has nothing left', await page.locator('button:has-text("Nothing new")').count() === 4 && !/Off by/.test(await app())); await shot('qb-after');
  await ev(() => { const o = JSON.parse(JSON.stringify(db.orders.i2)); o.id = 'i3'; o.invoiceNo = 103; db.orders.i3 = o; render(); }); check('a new invoice is the only one offered', await page.locator('button:has-text("Save 1 invoice")').count() === 1); await ev(() => { delete db.orders.i3; });
  await ev(() => { db.orders.i2.parts[0].price = '60'; render(); }); check('one changed after export is named', /INV-102 was \$147\.15, now \$158\.05/.test(await app()), await app()); await ev(() => { db.orders.i2.parts[0].price = '50'; render(); });
  await page.click('.mn-row:has-text("Invoices") >> text=It did not import'); await wait(); check('an import that failed is offered again', await page.locator('button:has-text("Save 2 invoices")').count() === 1); await page.click('.toast >> text=Undo'); await wait(); await clear();
  r = await ev(() => { const g = (n, k) => Array.from({ length: n }, () => Array(k).fill(['x'])); return [qbChunks(g(250, 2), 100).length, qbChunks(g(90, 30), 100).map(c => c.length), qbLines({ labor: 0, parts: 0, sublet: 0, fees: 0, subtotal: -5, tax: 0, total: -5 }), qbLines({ labor: 10, parts: 10, sublet: 10, fees: 0, subtotal: 10, tax: 0.91, total: 10.91 }).map(x => x[1]).reduce((a, b) => a + Math.round(b * 100), 0), Object.values(qbNames())]; });
  check('100 invoices or 998 rows a file; a credit is refused; cents add up; two Danas get two names', r[0] === 3 && r[1].every(x => x <= 998) && r[2] === null && r[3] === 1091 && r[4].includes('Dana') && r[4].includes('Dana 2'), r);

  /* ---- everywhere ---- */
  await page.setViewportSize({ width: 390, height: 800 }); r = await ev(() => ['cash', 'close', 'qb', 'owed'].map(t => { openReports(t); return document.querySelector('#app').scrollWidth; })); check('it fits a phone', r.every(x => x <= 390), r);
  await page.waitForTimeout(300); await page.reload(); await page.waitForFunction(() => window.__booted); check('and it is all in the saved book', await ev(() => Object.keys(db.dayCloses).length === 2 && Object.keys(db.qbExports).length === 4 && Object.keys(db.expenses).length === 3 && !!db.customers.c1.statementAt));
  check('nothing threw', !errs.length, errs);
  await browser.close(); console.log(fails.length ? '\n' + fails.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

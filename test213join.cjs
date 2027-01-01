/* 2.13: where invoice corrections, returned parts and signatures meet accounts, statements,
   the day close, QuickBooks and tire quotes. Every expected number is worked out by hand.
   Clock pinned to noon, 20 December 2026, in Spokane. */
const { chromium } = require('playwright'); const fs = require('fs');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html', SHOTS = process.env.SHOTS || '';
const fails = []; let n = 0;
const check = (name, ok, d) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(d))); if (!ok) fails.push(name); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const fz = (at, x) => Object.assign({ at, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 100, calc: 2 }, x), hist = at => [{ at, from: 'Completed', to: 'Invoiced' }];
const L = (id, amt) => ({ id, desc: 'Work', hours: '1', rate: amt, rateSource: 'locked', bill: 'H' }), P = (id, price, cost, x) => Object.assign({ id, type: 'part', desc: 'Part', qty: '1', price: String(price), cost: String(cost) }, x);
const PERMIT = { type: 'Reseller permit', no: 'A1228', until: '2028-06-30' }, ACCT = { tax: PERMIT, terms: '30', discount: 10 };
const D = id => ({ id, type: 'discount', desc: 'Customer discount', mode: 'percent', value: '10', base: 'labor', acct: true });
const BOOK = { settings: { shopName: 'Werksform', addr: '1 Main St', laborRate: 100, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, techs: ['Sam'], lastTech: 'Sam', nextInvoice: 301, lastBackupAt: '2026-12-19T20:00:00Z' },
  customers: { c1: { id: 'c1', name: 'Dana', createdAt: '2025-01-01' }, c2: { id: 'c2', name: 'Fleet', createdAt: '2025-01-02', taxExempt: true, taxCertType: 'Reseller permit', taxCertNo: 'A1228', taxCertUntil: '2028-06-30', discountPct: 10, payTerms: '30' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3' }, v2: { id: 'v2', customerId: 'c2', year: '2015', make: 'Ford', model: 'Transit' } },
  orders: {
    /* 200 + 100 = 300, tax 27, total 327, 100 paid */
    a: { id: 'a', customerId: 'c1', vehicleId: 'v1', date: '2026-11-20', status: 'Invoiced', invoiceNo: 201, finalized: fz('2026-11-20T20:00:00Z'), history: hist('2026-11-20T20:00:00Z'), labor: [L('al', 200)], parts: [P('ap', 100, 60)], payments: [{ id: 'y1', at: '2026-11-20T21:00:00Z', amount: 100, method: 'Cash' }] },
    /* exempt, 10% off: 300 + 100 - 40 = 360, paid in full */
    b: { id: 'b', customerId: 'c2', vehicleId: 'v2', date: '2026-12-01', status: 'Paid / Closed', invoiceNo: 202, account: ACCT, finalized: fz('2026-12-01T20:00:00Z', { taxRate: 0, exempt: PERMIT }), history: hist('2026-12-01T20:00:00Z'), labor: [L('bl', 300)], parts: [P('bp', 100, 60)], extras: [D('bd')], payments: [{ id: 'y2', at: '2026-12-01T21:00:00Z', amount: 360, method: 'Card' }] },
    /* 100, tax 9, total 109, unpaid */
    c: { id: 'c', customerId: 'c1', vehicleId: 'v1', date: '2026-12-10', status: 'Invoiced', invoiceNo: 203, finalized: fz('2026-12-10T20:00:00Z'), history: hist('2026-12-10T20:00:00Z'), labor: [L('cl', 100)], parts: [], payments: [] },
    /* open: 2 x 50 with 1 returned is 50, tax 4.50, total 54.50; an 80 deposit */
    d: { id: 'd', customerId: 'c1', vehicleId: 'v1', date: '2026-12-15', status: 'In Progress', roNo: 9, labor: [], parts: [P('dp', 50, 20, { qty: '2', offQty: 1, returnedQty: 1 })], payments: [{ id: 'y3', at: '2026-12-15T20:00:00Z', amount: 80, method: 'Card' }] },
    /* open estimate under the account: 100 - 10 = 90, no tax */
    e: { id: 'e', customerId: 'c2', vehicleId: 'v2', date: '2026-12-18', status: 'Estimate', estimateNo: 20, account: ACCT, labor: [Object.assign(L('el', 100), { rateSource: 'manual' })], parts: [], extras: [D('ed')], payments: [] },
    /* was an exempt invoice, moved back to open work */
    r: { id: 'r', customerId: 'c2', vehicleId: 'v2', date: '2026-10-01', status: 'In Progress', invoiceNo: 199, account: ACCT, finalized: fz('2026-10-01T20:00:00Z', { taxRate: 0, exempt: PERMIT }), labor: [L('rl', 10)], parts: [], payments: [] } },
  catalog: { labor: {}, parts: {} } };
(async () => {
  const browser = await chromium.launch(), errs = [];
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, timezoneId: 'America/Los_Angeles', acceptDownloads: true });
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept()); await page.clock.setFixedTime(new Date('2026-12-20T20:00:00Z'));
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  await page.goto(APP); await page.evaluate(t => localStorage.setItem('jzd.shop.db', t), JSON.stringify(BOOK)); await page.reload(); await page.waitForTimeout(300);
  const ev = (f, a) => page.evaluate(f, a), wait = () => page.waitForTimeout(100), app = () => page.innerText('#app'), sheet = () => page.innerText('#woSheet');
  const clear = () => ev(() => document.querySelectorAll('.toast').forEach(t => t.remove())), shut = async () => { await clear(); await ev(() => { closeWO(); render(); }); await wait(); };
  const shot = async name => { if (!SHOTS) return; await clear(); await page.screenshot({ path: SHOTS + '/' + name + '.png', fullPage: true }); };
  const paper = async name => { if (SHOTS) await page.pdf({ path: SHOTS + '/' + name + '.pdf', preferCSSPageSize: true, format: 'Letter' }); return ev(() => $('#printArea').textContent.replace(/\s+/g, ' ')); };
  const tot = id => ev(i => { const t = orderTotals(db.orders[i]); return [t.total, t.corr, t.paid, t.balance]; }, id);
  const fix = async (id, line, now, why) => { await ev(i => { editOrder(i); docCorrect(); }, id); await page.fill(`[data-dc="${line}"] input`, String(now)); await page.fill('#dcOv #af_reason', why); await page.fill('#dcOv #af_by', 'Sam'); await page.click('#dcOv .afok'); await wait(); };
  const down = async text => { const got = [], h = d => got.push(d); page.on('download', h); await page.click(text); await page.waitForTimeout(250); page.off('download', h); return got.length ? fs.readFileSync(await got[0].path(), 'utf8') : ''; };
  await ev(() => { window.print = () => {}; });

  /* ---- three corrections ---- */
  await fix('a', 'ap', 40, 'Used part'); await shut();
  /* -60 and its tax -5.40: 327 - 65.40 - 100 = 161.60 */
  check('a credit on a taxed invoice', eq(await tot('a'), [327, -65.4, 100, 161.6]), await tot('a'));
  await ev(() => editOrder('b')); check('a finished exempt invoice says it was not taxed, and offers nothing to change', /Not taxed\.\s+Reseller permit A1228/.test(await sheet()) && !/Charge tax on this ticket|Use it on this ticket/.test(await sheet()), await sheet()); await shut();
  await fix('b', 'bl', 200, 'Two hours, not three');
  /* 200 + 100 - 30 = 270, no tax: -90, and the discount followed by itself */
  let r = await ev(() => Object.values(db.corrections).find(c => c.orderId === 'b')); check('a credit on an exempt invoice with a standing discount: 100 less its 10 is 90, no tax', r.t.total === -90 && r.t.tax === 0 && r.t.discounts === 10 && r.rate === 0 && eq(await tot('b'), [360, -90, 360, -90]), r);
  await ev(c => docCorrPrint(c), r.id); r = await paper('correction'); check('its paper names the certificate instead of a 0% tax', /Tax exempt: Reseller permit A1228/.test(r) && !/Sales tax \(0%\)/.test(r), r); await shut();
  await fix('c', 'cl', 150, 'Extra hour agreed'); await shut();
  check('a correction that adds: 50 and 4.50', eq(await tot('c'), [109, 54.5, 0, 163.5]), await tot('c'));
  const no = await ev(() => Object.fromEntries(Object.values(db.corrections).map(c => [c.orderId, docCorrNo(c)])));

  /* ---- owed, and the statement ---- */
  check('what they owe counts the corrections: 161.60 + 163.50', await ev(() => custOwes('c1')) === 325.1 && await ev(() => custOwes('c2')) === 0);
  await ev(() => printStatement('c1')); await wait(); r = await paper('statement');
  check('each correction is its own line with its number and date', new RegExp('12/20/2026\\s*' + no.a).test(r) && /Correction to INV-201\s*-\$65\.40\s*-\$65\.40/.test(r), r);
  /* Total 327 + 109 - 65.40 + 54.50 = 425.10, paid 100, owed 325.10 */
  check('the columns add up: 425.10, 100.00, 325.10', /Total\s*\$425\.10\s*\$100\.00\s*\$325\.10/.test(r) && /Please pay\s*\$325\.10/.test(r), r);
  r = await ev(() => { $('#printArea').innerHTML = docStatement('c1'); const m = e => Number(e.textContent.replace(/[$,]/g, '')) || 0, rows = [...$('#printArea table').querySelectorAll('tbody tr')], last = rows.pop(); return [3, 2, 1].map(k => { const at = tr => m(tr.cells[tr.cells.length - 1 - k]); return [Math.round(rows.reduce((s, x) => s + at(x), 0) * 100) / 100, at(last)]; }); });
  check('added down the page, cell by cell', eq(r, [[425.1, 425.1], [100, 100], [325.1, 325.1]]), r);
  check('the 80 on the ticket with a returned part is held, and that ticket is 54.50', /Deposit on RO-9: \$80\.00/.test(await ev(() => docStatement('c1'))) && eq(await tot('d'), [54.5, 0, 80, -25.5]), await tot('d'));
  check('a credit after a correction is not called overpaying', await ev(() => statementOf('c2').credits[0].what) === 'Credit after ' + no.b + ' on ');

  /* ---- tax report ---- */
  await ev(() => openReports('tax', 'month')); r = await ev(() => repTables.taxexempt); check('sales under a certificate: 360 less 90 is 270', r && r.foot[7] === 270 && r.rows.length === 2 && r.rows.some(x => x.c[1] === no.b + ' for INV-202'), r);

  /* ---- the refund and the day ---- */
  const cash = () => ev(() => Math.round(cashData().inn.reduce((s, x) => s + x.amount, 0) * 100) / 100);
  check('a correction by itself moves no cash: 100 + 360 + 80', await cash() === 540 && await ev(() => dayMoney('2026-12-20').total) === 0);
  await ev(() => { recordRefund(db.orders.b, 90, 'Cash', 'Refund'); save(); });
  r = await ev(() => dayMoney('2026-12-20')); check('the refund that follows is cash handed back today, and not a deposit', r.cashBack === -90 && r.total === -90 && r.deposits === 0 && await cash() === 450 && eq(await tot('b'), [360, -90, 270, 0]), r);
  await ev(() => openReports('close')); await page.fill('#cl_start', '200'); check('200 in the drawer should be 110', await page.innerText('#clExp') === '$110.00');

  /* ---- QuickBooks, December ---- */
  await ev(() => openReports('qb', 'month')); r = await app(); await shot('qb-corrections');
  /* before tax 360 + 100 - 60 - 90 + 50 = 360; tax 9 - 5.40 + 4.50 = 8.10; total 368.10 */
  const sum = () => ev(() => { const o = {}; repTables.qbsum.rows.forEach(x => { o[x.c[0]] = x.c.slice(1).map(y => y && typeof y === 'object' ? y.v : y); }); return o; }); let q = await sum();
  check('the month still equals Reports', eq(q['Sales before tax'], [360, 510, 0, -150, 'Equal']) && eq(q['Sales tax'], [8.1, 13.5, 0, -5.4, 'Equal']) && eq(q.Total, [368.1, 523.5, 0, -155.4, 'Equal']) && eq(q.Invoices, [2, 2, 0, 0, 'Equal']) && eq(q.Corrections, [3, 1, 0, 2, 'Equal']), q);
  check('and that is what Reports says', await ev(() => { const R = repRange(), s = repSum(repData(), R.from, R.to); return [s.sub, s.tax, s.total].join(); }) === '360,8.1,368.1');
  r = await ev(() => repTables.qbcredits); check('credits are listed to type in, line by line: 60 and 5.40, 90', r && eq(r.rows.map(x => [x.c[1], x.c[2], x.c[4], x.c[5]]).sort(), [[no.a, 'INV-201', 'Parts', 60], [no.a, 'INV-201', 'Sales tax charged', 5.4], [no.b, 'INV-202', 'Labor', 90]].sort()) && r.foot[5] === 155.4, r);
  let t = await down('text=Save 2 invoices'); check('the invoices go out as they were printed', /INV-202/.test(t) && /INV-203,[^\n]*,100\.00\r\n/.test(t) && !/CR-/.test(t), t);
  await clear(); t = await down('text=Save 1 correction'); check('the one that added money goes in as its own invoice', new RegExp(no.c + ',Dana,12/20/2026,12/20/2026,Labor,[^\\n]*INV-203,1,50\\.00,50\\.00\\r\\n').test(t) && /Sales tax charged,[^\n]*,4\.50\r\n/.test(t) && !/-\d+\.\d\d/.test(t), t);
  await clear(); check('and no file is made for the credits', await down('text=Mark 2 as typed in') === ''); await clear(); q = await sum();
  check('nothing is offered twice, and it still equals Reports', eq(q.Total, [368.1, 0, 368.1, 0, 'Equal']) && eq(q.Corrections, [3, 0, 3, 0, 'Equal']) && !/Credit memos to type in|Changed after export/.test(await app()), q);
  await page.click('.mn-row:has-text("Credits typed in") >> text=Not typed in yet'); await wait(); q = await sum(); check('credits can be put back on the list', eq(q.Total, [368.1, 0, 523.5, -155.4, 'Equal']), q);
  await ev(() => openReports('qb', 'ytd')); q = await sum(); check('the year too: 327 more', eq(q.Total, [695.1, 327, 523.5, -155.4, 'Equal']), q);

  /* ---- a signature, when the account changes the total ---- */
  await ev(() => { const o = db.orders.e, s = docSignFor(o, 'estimate'); db.attachments.s1 = { id: 's1', ctx: 'sign', ctxId: 'e', orderId: 'e', at: '2026-12-20T19:00:00Z', thumb: 'data:image/png;base64,iVBORw0KGgo=', sign: { kind: 'estimate', who: 'Pat', amount: s.total, key: s.key } }; editOrder('e'); });
  const ok = () => ev(() => !!docSigned(cur, 'estimate')); check('signed for 90.00', await ok() && await ev(() => db.attachments.s1.sign.amount) === 90);
  await page.click('text=Charge tax on this ticket'); await wait(); r = await ev(() => docSignHtml(cur, 'estimate')); check('charging tax makes it 98.10 and the signature no longer covers it', !await ok() && /It is now \$98\.10/.test(r) && await ev(() => docSignPaper(cur, 'estimate', 'x')) === '', r);
  await page.click('#acctWrap >> text=Undo'); await wait(); check('taking that back makes it good again', await ok());
  await ev(() => { db.customers.c2.discountPct = 20; drawWO(); }); await page.click('text=Use it on this ticket'); await wait(); check('so does a bigger discount end it', !await ok() && await ev(() => orderTotals(cur).total) === 80); await ev(() => { db.customers.c2.discountPct = 10; }); await shut();
  await ev(() => editOrder('r')); check('an exempt invoice moved back to open work says why it has no tax', /Not taxed\.\s+Reseller permit A1228\. The tax was settled when it was invoiced/.test(await sheet()), await sheet()); await shut();

  /* ---- tire quotes ---- */
  /* 4 x 100 = 400 and a 20 tire fee. Fleet: less 10% of 400 is 380, no tax. Dana: 420 and 36 tax is 456. */
  r = await ev(() => { const Q = (c, v) => ({ id: 'q' + c, kind: 'quote', customerId: c, vehicleId: v, date: '2026-12-20', sizeF: '255/35R19', qtyF: '4', mountF: 'none', fee: true, choices: [{ id: 'k1', brand: 'Brand', model: 'One', priceF: '100' }, { id: 'k2', brand: 'Brand', model: 'Two', priceF: '200' }], menu: {}, totals: {} });
    const a = Q('c2', 'v2'), b = Q('c1', 'v1'); return { a: orderTotals(csTicket(a, a.choices[0])).total, b: orderTotals(csTicket(b, b.choices[0])).total, doc: csQuoteDoc(a), docB: csQuoteDoc(b), text: csQuoteText(a), textB: csQuoteText(b) }; });
  check('a quote counts the exemption and the discount; other people\'s are as before', r.a === 380 && r.b === 456, r);
  check('the paper and the message say so, with one discount row', /Tax exempt: Reseller permit A1228/.test(r.doc) && (r.doc.match(/Customer discount/g) || []).length === 1 && !/with sales tax/.test(r.doc) && /No sales tax is charged/.test(r.text) && /Sales tax \(9%\)/.test(r.docB) && /and sales tax\./.test(r.textB), r);
  await ev(() => { window.__q = { id: 'qq', customerId: 'c2', vehicleId: 'v2', sizeF: '255/35R19', qtyF: '4', mountF: 'none', fee: true, choices: [{ id: 'k1', brand: 'Brand', model: 'One', priceF: '100' }], menu: {} }; editOrder(null, { customerId: 'c2', vehicleId: 'v2' }); }); await ev(() => csPutOn(window.__q, window.__q.choices[0])); await wait();
  check('put on a ticket it is the same figure, with one discount', await ev(() => orderTotals(cur).total === 380 && cur.extras.filter(x => x.type === 'discount').length === 1), await ev(() => JSON.stringify(cur.extras))); await shut();

  check('nothing threw', !errs.length, errs);
  await browser.close(); console.log(fails.length ? '\n' + fails.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

/* Dashboard, work order list and reports.

   Money questions with one right answer: which month an evening invoice belongs
   to, what tax was charged at which rate, who owes what, and that the screen, the
   paper and the spreadsheet agree. The clock is pinned to 7 pm on 31 December in
   Spokane, when it is already 1 January in UTC. The network is never touched. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const results = {}, failures = [];
function check(name, cond, detail) {
  results[name] = cond ? 'PASS' : 'FAIL' + (detail ? ' — ' + detail : '');
  if (!cond) failures.push(name);
}
const near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.005;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, timezoneId: 'America/Los_Angeles' });
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  await page.clock.setFixedTime(new Date('2027-01-01T03:00:00Z'));
  await page.goto(APP, { waitUntil: 'load' }); await page.waitForTimeout(400);

  /* ---- an empty shop ---- */
  let r = await page.evaluate(() => ({ start: !!$('.dash-start'), btns: document.querySelectorAll('.dash-step button').length, att: !!$('.dash-att'), dq: !!$('#dq') }));
  check('1. a brand-new shop gets three first steps and no empty tables', r.start && r.btns === 3 && !r.att && r.dq, JSON.stringify(r));
  r = await page.evaluate(() => ['overview', 'tax', 'owed', 'payments', 'estimates', 'work'].map(t => { openReports(t); return $('#app').innerText; }).filter(t => /NaN|undefined|Infinity/.test(t)).length);
  check('2. every report opens on an empty book', r === 0, String(r));
  await page.evaluate(() => go('orders'));
  check('2b. an empty list says how to start', /No work orders yet/.test(await page.innerText('#app')));

  /* ---- the book ---- */
  await page.evaluate(() => {
    Object.assign(db.settings, { taxRate: 9.1, taxLabor: true, taxParts: true, taxFees: true, laborRate: 125, techs: ['Marco'] });
    db.customers = { a: { id: 'a', name: '=SUM(A1), "Bad" Name', phone: '(509) 555-0101' }, b: { id: 'b', name: 'Dale Hansen', phone: '509-555-0202' } };
    db.vehicles = { v1: { id: 'v1', customerId: 'a', year: '2008', make: 'BMW', model: 'M3', plate: 'ABC-1234', vin: 'WBS8M9C55J5J78069' }, v2: { id: 'v2', customerId: 'b', year: '2003', make: 'Toyota', model: 'Avalon' } };
    const fz = (at, rate) => ({ at, taxRate: rate, taxLabor: true, taxParts: true, taxFees: true, laborRate: 100 });
    const mk = (id, c, date, status, x) => db.orders[id] = shapeOrder(Object.assign({ id, customerId: c, vehicleId: c === 'a' ? 'v1' : 'v2', date, status, complaint: 'x',
      labor: [{ id: 'l' + id, desc: 'Brake job', hours: '1', rate: 100, rateSource: 'manual', bill: 'H' }], parts: [{ id: 'p' + id, desc: 'Rotor', partNo: 'RT-55', qty: '1', cost: '40', price: '100' }],
      payments: [], history: [] }, x));
    const inv = at => [{ at, from: 'Completed', to: 'Invoiced' }];
    /* 9 pm on 30 November in Spokane is 1 December in UTC */
    mk('nov', 'a', '2026-11-20', 'Invoiced', { invoiceNo: 1001, finalized: fz('2026-12-01T05:00:00Z', 9), history: inv('2026-12-01T05:00:00Z') });
    /* 6 pm on 31 December is 1 January in UTC, a different year; opened in November */
    mk('dec', 'b', '2026-11-28', 'Paid / Closed', { invoiceNo: 1002, finalized: fz('2027-01-01T02:00:00Z', 8.9), history: inv('2027-01-01T02:00:00Z'), payments: [{ id: 'y1', amount: 217.8, method: 'Card', at: '2027-01-01T02:05:00Z' }] });
    mk('dec2', 'a', '2026-12-10', 'Invoiced', { invoiceNo: 1003, finalized: fz('2026-12-10T20:00:00Z', 9), history: inv('2026-12-10T20:00:00Z'), parts: [{ id: 'q', desc: 'Exempt core', qty: '1', cost: '', price: '50', taxable: false }], payments: [{ id: 'y2', amount: 9, method: 'Cash', at: '2026-12-10T20:00:00Z' }] });
    mk('void', 'b', '2026-12-05', 'Cancelled', { invoiceNo: 1004, finalized: fz('2026-12-05T20:00:00Z', 9), history: inv('2026-12-05T20:00:00Z') });
    mk('zero', 'b', '2026-12-06', 'Paid / Closed', { invoiceNo: 1005, finalized: fz('2026-12-06T20:00:00Z', 9), history: inv('2026-12-06T20:00:00Z'), labor: [], parts: [] });
    mk('over', 'b', '2026-12-07', 'Paid / Closed', { invoiceNo: 1006, finalized: fz('2026-12-07T20:00:00Z', 9), history: inv('2026-12-07T20:00:00Z'), payments: [{ id: 'y3', amount: 228, method: 'Check', at: '2026-12-07T20:00:00Z' }] });
    /* v2.2: no history, no finalized block; and one like it, opened and saved today */
    mk('old', 'b', '2025-03-04', 'Paid', { invoiceNo: 7 });
    mk('old2', 'b', '2025-03-05', 'Paid', { invoiceNo: 8, finalized: fz('2026-12-30T20:00:00Z', 9) });
    mk('dep', 'b', '2026-12-29', 'In Progress', { payments: [{ id: 'y4', amount: 100, method: 'Cash', at: '2026-12-29T20:00:00Z' }] });
    mk('est', 'a', '2026-12-20', 'Awaiting Approval', { estimateNo: 31 });
    mk('est2', 'a', '2026-12-30', 'Estimate', { estimateNo: 32 });
    mk('no', 'b', '2026-12-15', 'Declined', { estimateNo: 33 });
    mk('late', 'b', '2026-12-28', 'Waiting on Parts', { roNo: 5 }); Object.assign(db.orders.late.parts[0], { procurement: 'Ordered', expected: '2026-12-30' });
    mk('auth', 'a', '2026-12-29', 'Approved', { roNo: 6, auth: { state: 'Approved', entries: [{ decision: 'Approved', amount: 50, at: '2026-12-29T20:00:00Z' }] } });
    mk('done', 'b', '2026-12-28', 'Completed', { roNo: 8, history: [{ at: '2026-12-29T20:00:00Z', from: 'In Progress', to: 'Completed' }] });
    Object.assign(db.orders.dec.labor[0], { tech: 'Marco', jobState: 'Completed', completedAt: '2027-01-01T01:30:00Z' });
    db.timeSessions = [{ id: 's1', orderId: 'dec', lineId: 'ldec', tech: 'Marco', start: '2027-01-01T01:00:00Z', end: '2027-01-01T01:30:00Z' },
      { id: 's2', orderId: 'dep', lineId: 'ldep', tech: 'Marco', start: '2026-12-31T10:00:00Z', end: null }];
    db.appointments.ap = { id: 'ap', customerId: 'a', vehicleId: 'v1', date: '2026-12-31', time: '09:00', status: 'Scheduled', requested: [], history: [] };
    save();
  });
  const bookBefore = await page.evaluate(() => JSON.stringify(db.orders));

  /* ---- dates ---- */
  r = await page.evaluate(() => ({ nov: invoiceDay(db.orders.nov), dec: invoiceDay(db.orders.dec), old: invoiceDay(db.orders.old), old2: invoiceDay(db.orders.old2) }));
  check('3. an evening invoice belongs to the day it was in Spokane', r.nov === '2026-11-30' && r.dec === '2026-12-31', JSON.stringify(r));
  check('4. a very old invoice keeps its ticket date, even when saved again today', r.old === '2025-03-04' && r.old2 === '2025-03-05', JSON.stringify(r));
  r = await page.evaluate(() => { const o = {}; ['month', 'lastmonth', 'quarter', 'lastquarter', 'ytd', 'lastyear'].forEach(p => { rep.period = p; const x = repRange(); o[p] = [x.from, x.to, x.pf, x.pt].join(' '); });
    rep.period = 'custom'; rep.from = '2026-12-20'; rep.to = '2026-12-11'; const x = repRange(); o.custom = [x.from, x.to, x.pf, x.pt].join(' '); rep.period = 'month'; return o; });
  check('5. every period and the one before it', r.month === '2026-12-01 2026-12-31 2026-11-01 2026-11-30' && r.lastmonth === '2026-11-01 2026-11-30 2026-10-01 2026-10-31' &&
    r.quarter === '2026-10-01 2026-12-31 2026-07-01 2026-09-30' && r.lastquarter === '2026-07-01 2026-09-30 2026-04-01 2026-06-30' && r.ytd === '2026-01-01 2026-12-31 2025-01-01 2025-12-31' &&
    r.lastyear === '2025-01-01 2025-12-31 2024-01-01 2024-12-31' && r.custom === '2026-12-11 2026-12-20 2026-12-01 2026-12-10', JSON.stringify(r));

  /* ---- sales tax: December holds dec 200@8.9, dec2 150 (50 exempt)@9, zero, over 200@9 ---- */
  r = await page.evaluate(() => { openReports('tax', 'month'); return { rows: repTables.taxrate.rows.map(x => x.c), foot: repTables.taxrate.foot, off: repTables.taxoff.rows.map(x => x.c[1]), inv: repTables.taxinv.rows.length, text: $('#app').innerText }; });
  check('6. tax is split by the rate locked on each invoice', r.rows.length === 2 && r.rows[0][0] === '9%' && r.rows[0][1] === 3 && near(r.rows[0][2], 350) && near(r.rows[0][3], 300) && near(r.rows[0][4], 50) && near(r.rows[0][5], 27) &&
    r.rows[1][0] === '8.9%' && near(r.rows[1][5], 17.8), JSON.stringify(r.rows));
  check('7. the totals add up and a cancelled invoice is listed but not counted', near(r.foot[2], 550) && near(r.foot[5], 44.8) && r.inv === 4 && r.off.join() === 'INV-1004', JSON.stringify([r.foot, r.off]));
  check('8. the basis is said in words', /invoice date/i.test(r.text) && /not tax advice/.test(r.text) && /cash basis/.test(r.text));
  r = await page.evaluate(() => { db.settings.taxRate = 12; renderReports(); const t = repTables.taxrate.foot[5]; db.settings.taxRate = 9.1; openReports('tax', 'lastyear');
    rep.period = 'custom'; rep.from = '2025-03-01'; rep.to = '2025-03-31'; renderReports(); return { t, warn: /1 old invoice has no locked tax rate/.test($('#app').innerText) }; });
  check('9. changing the tax rate in Settings moves no invoice, and an unlocked old one is pointed out', near(r.t, 44.8) && r.warn, JSON.stringify(r));

  /* ---- overview ---- */
  r = await page.evaluate(() => { openReports('overview', 'month'); const g = n => repTables.numbers.rows.find(x => x.c[0].indexOf(n) === 0).c; return { sub: g('Sales before'), col: g('Money'), n: g('Invoices'), cars: g('Different'), avg: g('Average'), gp: g('Gross profit'), bars: document.querySelectorAll('.rep-bar').length, warn: $('.rep-warn') && $('.rep-warn').innerText, miss: repTables.nocost.rows.length }; });
  check('10. overview: sales, collected, count, cars and average', near(r.sub[1].v, 550) && near(r.sub[2].v, 200) && near(r.col[1].v, 554.8) && r.n[1].v === 4 && r.cars[1].v === 2 && near(r.avg[1].v, 183.33), JSON.stringify(r));
  check('11. gross profit takes off part cost and says when a cost is missing', near(r.gp[1].v, 470) && /incomplete/.test(r.gp[0]) && /1 of 3/.test(r.warn) && r.miss === 1, JSON.stringify([r.gp, r.warn]));
  await page.hover('.rep-bar.in');
  check('12. the chart has 12 months and answers a hover', r.bars === 12 && /\$550\.00/.test(await page.innerText('.rep-tip')) && /4 invoices/.test(await page.innerText('.rep-tip')));
  await page.locator('.rep-bar').nth(10).click();
  check('13. clicking a month opens it', /Nov 1, 2026 to Nov 30, 2026/.test(await page.innerText('#repRange')));

  /* ---- money owed ---- */
  r = await page.evaluate(() => { openReports('owed'); return { c: repTables.owedcust, inv: repTables.owedinv.rows.map(x => [x.order, x.c[7]]), held: repTables.held.rows.map(x => x.order), over: repTables.over.rows.map(x => [x.order, x.c[5]]), nopay: repTables.nopay.rows.map(x => x.order).sort() }; });
  check('14. owed is aged by invoice date and grouped by customer', r.c.rows.length === 1 && near(r.c.rows[0].c[2], 150) && near(r.c.rows[0].c[3], 218) && near(r.c.foot[6], 368) && r.inv[0].join() === 'nov,31' && r.inv[1].join() === 'dec2,21', JSON.stringify(r));
  check('15. deposits, overpayments and old closed tickets are kept apart from debts', r.held.join() === 'dep' && r.over.length === 1 && r.over[0][0] === 'over' && near(r.over[0][1], 10) && r.nopay.join() === 'old,old2', JSON.stringify(r));
  await page.click('#rep_owedinv tbody tr');
  check('16. a row opens its ticket', await page.evaluate(() => $('#woOverlay').classList.contains('on') && cur.id === 'nov'));
  await page.evaluate(() => closeWO());

  /* ---- payments, estimates, work ---- */
  r = await page.evaluate(() => { openReports('payments', 'month'); return { cols: repTables.payday.cols.map(c => c[0]), days: repTables.payday.rows.map(x => x.c), foot: repTables.payday.foot }; });
  check('17. payments by day and method, evening ones on the right day', r.cols.join() === 'Day,Cash,Card,Check,Total' && r.days.length === 4 && r.days[3][0] === '2026-12-31' && near(r.days[3][2], 217.8) && near(r.foot[1], 109) && near(r.foot[4], 554.8), JSON.stringify(r));
  r = await page.evaluate(() => { openReports('estimates', 'month'); return { rows: repTables.est.rows.map(x => x.c), text: $('.dash-tiles').innerText, open: repTables.estopen.rows.map(x => [x.order, x.c[6]]) }; });
  check('18. estimates: open, won, lost, and the win rate', r.rows[0][1] === 7 && r.rows[1][1] === 1 && r.rows[2][1] === 2 && r.rows[3][1] === 1 && /88%/.test(r.text) && r.open[0].join() === 'est,11', JSON.stringify(r));
  r = await page.evaluate(() => { openReports('work', 'month'); return { j: repTables.jobs.rows[0].c, t: repTables.techs.rows[0].c }; });
  check('19. work: top job, and sold against clock hours', r.j[0] === 'Brake job' && r.j[1] === 3 && near(r.j[3], 300) && r.t[0] === 'Marco' && r.t[1] === 1 && near(r.t[2], 1) && near(r.t[3], 0.5) && r.t[4] === 200, JSON.stringify(r));

  /* ---- export and print ---- */
  await page.evaluate(() => openReports('tax', 'month'));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#rep_taxinv button:has-text("Export CSV")')]);
  const csv = require('fs').readFileSync(await dl.path(), 'utf8');
  check('20. the CSV is named for its table and period', dl.suggestedFilename() === 'invoices-behind-these-figures_2026-12-01_to_2026-12-31.csv', dl.suggestedFilename());
  check('21. a name that looks like a formula is defused and quoted, dates are ISO, numbers are plain', csv.charCodeAt(0) === 0xFEFF && csv.indexOf('"\'=SUM(A1), ""Bad"" Name"') > 0 && /\r\n2026-12-10,INV-1003,/.test(csv) && /,150\.00,100\.00,50\.00,9%,9\.00,159\.00\r\n/.test(csv), csv);
  r = await page.evaluate(() => ['@x', '+1 509', '-2', ' =1', '\t=1', 'a\nb', 'plain'].map(x => csvCell(x, 'text')).concat(csvCell(-5, 'money')));
  check('22. every kind of formula start is covered, and a real negative stays a number', r[0] === "'@x" && r[1] === "'+1 509" && r[2] === "'-2" && r[3] === "' =1" && r[4][0] === "'" && r[5] === '"a\nb"' && r[6] === 'plain' && r[7] === '-5.00', JSON.stringify(r));
  r = await page.evaluate(() => { let n = 0; window.print = () => n++; repPrint(); const h = $('#printArea').innerHTML, i = $('#printArea').innerText || $('#printArea').textContent; return { n, i, raw: h.indexOf('"Bad"') >= 0 || h.indexOf('&quot;Bad') >= 0 }; });
  check('23. printing makes one clean page set with the period and the totals', r.n === 1 && /Dec 1, 2026 to Dec 31, 2026/.test(r.i) && /\$44\.80/.test(r.i) && /Sales tax by rate/i.test(r.i) && !/Export CSV/.test(r.i));

  /* ---- dashboard ---- */
  r = await page.evaluate(() => { go('dash'); const t = [...document.querySelectorAll('.dash-tile')].map(x => x.innerText.split('\n')); return { t, att: dashAttention().map(g => g.label + ':' + g.items.map(i => i.o ? i.o.id : i.appt || i.view).join('+')), wrap: $('#app').innerText }; });
  check('24. in the shop counts agreed work, not estimates', r.t[1][0] === '4' && r.t[0][0] === '1', JSON.stringify(r.t));
  check('25. unpaid leaves out old closed tickets, and this month has its sales', r.t[3][0] === '$368.00' && r.t[4][0] === '$550.00', JSON.stringify(r.t));
  check('26. needs attention lists exactly what is stuck', r.att.join(' | ') === "Needs the customer's OK:auth | Not arrived:ap | Part overdue:late | Finished, not picked up:done | Timer left running:dep | Unpaid over 30 days:nov | Estimate waiting:est | Backup:settings", r.att.join(' | '));
  r = await page.evaluate(() => { db.settings.lastBackupAt = '2026-12-30T20:00:00Z'; const a = dashAttention().some(g => g.label === 'Backup'); db.settings.lastBackupAt = '2026-12-10T20:00:00Z'; const b = dashAttention().find(g => g.label === 'Backup'); return { a, b: b && b.items[0].who }; });
  check('27. a recent backup is quiet and an old one is not', !r.a && /21 days/.test(r.b), JSON.stringify(r));
  await page.click('.dash-tile:has-text("Unpaid balance")');
  r = await page.evaluate(() => ({ view, chip: ordView.chip, rows: document.querySelectorAll('#ordResults tbody tr').length, total: $('.ordsum').innerText }));
  check('28. a tile opens the list it counted, with the same total', r.view === 'orders' && r.chip === 'unpaid' && r.rows === 2 && /owed \$368\.00/.test(r.total), JSON.stringify(r));
  r = await page.evaluate(() => { go('dash'); const a = document.querySelectorAll('#dashOpen tbody tr').length; [...document.querySelectorAll('#dashOpen .ordchip')].find(b => /^In Progress/.test(b.innerText)).click(); return { a, b: document.querySelectorAll('#dashOpen tbody tr').length }; });
  check('29. open tickets are one table with status chips', r.a === 8 && r.b === 1, JSON.stringify(r));

  /* ---- the list ---- */
  await page.evaluate(() => openOrdersList('all'));
  const find = async q => { await page.fill('#of', q); return page.evaluate(() => [...document.querySelectorAll('#ordResults tbody tr')].map(x => x.getAttribute('onclick').match(/'(.*)'/)[1])); };
  check('30. finds by plate, phone however typed, VIN, part number, line and invoice number', (await find('abc1234')).length === 5 && (await find('5095550202')).length === 10 && (await find('J5J78069')).length === 5 &&
    (await find('rt-55')).length === 13 && (await find('exempt core')).join() === 'dec2' && (await find('1003')).join() === 'dec2' && (await find('hansen inv-1006')).join() === 'over');
  await page.fill('#of', ''); await page.click('#of'); await page.keyboard.type('hasen'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.type('n');
  r = await page.evaluate(() => { const a = [document.activeElement.id, $('#of').value, $('#of').selectionStart]; render(); return a.concat([document.activeElement.id, $('#of').selectionStart]); });
  check('31. the search box keeps its focus and caret, even across a redraw', r.join() === 'of,hansen,3,of,3', r.join());
  r = await page.evaluate(() => { ordClear(); ordView.chip = 'all'; drawOrders(); ordSort('total'); const v = () => [...document.querySelectorAll('#ordResults tbody tr td:nth-child(6)')].map(x => Number(x.innerText.replace(/[$,]/g, ''))); const d = v(); ordSort('total'); const a = v();
    return { desc: d.every((x, i) => !i || d[i - 1] >= x), asc: a.every((x, i) => !i || a[i - 1] <= x), aria: $('[data-sort=total]').parentElement.getAttribute('aria-sort') }; });
  check('32. columns sort both ways', r.desc && r.asc && r.aria === 'ascending', JSON.stringify(r));
  await page.fill('#ordFrom', '2026-12-01'); await page.fill('#ordTo', '2026-12-10');
  r = await page.evaluate(() => { const n = ordMatches().map(x => x.o.id).sort().join(); go('dash'); go('orders'); return { n, from: $('#ordFrom').value }; });
  check('33. a date range filters, and is remembered on the way back', r.n === 'dec2,over,void,zero' && r.from === '2026-12-01', JSON.stringify(r));

  check('34. looking changed nothing in the book', bookBefore === await page.evaluate(() => JSON.stringify(db.orders)));

  /* ---- the header ---- */
  for (const w of [1366, 1280]) {
    await page.setViewportSize({ width: w, height: 768 });
    /* 2.12: the screens moved from a row across the top to a rail down the left */
    r = await page.evaluate(() => { const n = $('#nav'), b = [...n.querySelectorAll('button')]; return { n: b.length, fit: n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight && document.documentElement.scrollWidth <= innerWidth, line: new Set(b.map(x => x.offsetLeft)).size === 1, end: $('#newWO').getBoundingClientRect().right <= innerWidth }; });
    check('35. all 14 screens fit in the frame at ' + w, r.n === 14 && r.fit && r.line && r.end, JSON.stringify(r));
  }
  await page.click('#nav [data-view=reports]');
  check('36. Reports is on the menu', await page.evaluate(() => view === 'reports' && $('#nav .on').dataset.view === 'reports'));

  /* ---- a big book ---- */
  r = await page.evaluate(() => { const src = JSON.stringify(db.orders.dec), ks = Object.keys(db.orders).length;
    for (let i = 0; i < 5000; i++) { const o = JSON.parse(src); o.id = 'z' + i; o.invoiceNo = 2000 + i; o.labor[0].id = 'lz' + i; db.orders[o.id] = o; db.timeSessions.push({ id: 'zz' + i, orderId: o.id, lineId: 'lz' + i, tech: 'Marco', start: '2026-12-31T20:00:00Z', end: '2026-12-31T21:00:00Z' }); }
    const T = {}, time = (k, f) => { const a = performance.now(); f(); document.body.offsetHeight; T[k] = Math.round(performance.now() - a); };
    ordView.from = ordView.to = ''; ordView.chip = 'all';
    time('dash', () => go('dash')); time('orders', () => go('orders')); time('key', () => { ordFilter = 'brake'; drawOrders(); });
    const rows = document.querySelectorAll('#ordResults tbody tr').length; $('button.ordmore').click(); const more = document.querySelectorAll('#ordResults tbody tr').length;
    ['overview', 'tax', 'owed', 'payments', 'estimates', 'work'].forEach(t => time(t, () => openReports(t, 'ytd'))); return { T, rows, more, ks }; });
  results.timing = JSON.stringify(r.T) + ' ms with 5,000 orders';
  check('37. 5,000 orders draw in well under a second, a page at a time', Object.values(r.T).every(x => x < 1000) && r.rows === 50 && r.more === 150, JSON.stringify(r));
  check('38. nothing threw', !errs.length, errs.join(' | '));

  await browser.close();
  Object.keys(results).forEach(k => console.log(' ' + results[k].padEnd(6) + ' ' + k));
  if (failures.length) { console.log('\n' + failures.length + ' CHECK(S) FAILED'); process.exit(1); }
  console.log('\nALL MONEY CHECKS PASSED');
})().catch(e => { console.error('Error', e); process.exit(1); });

/* The work order sheet and the money behind it (2.11, ticket area).

   What matters: nothing typed or recorded is lost by closing; a blank ticket
   opened and closed is not a ticket; a deposit does not turn an estimate into an
   invoice; money recorded wrong comes off with a reason; a number the program
   cannot read is said, not counted as nothing; and every cent agrees with exact
   decimal arithmetic, while an invoice finalized earlier does not move. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().split(String.fromCharCode(92)).join('/') + '/index.html';
const failures = [];
function check(name, cond, detail){
  console.log((cond ? ' PASS   ' : ' FAIL   ') + name + (cond || detail === undefined ? '' : '\n        ' + JSON.stringify(detail).slice(0, 700)));
  if (!cond) failures.push(name);
}

/* ---------- exact arithmetic: fractions of whole numbers, no floats ---------- */
const frac = v => { const s = String(v), neg = s[0] === '-', [a, b = ''] = s.replace('-', '').split('.'); const n = BigInt((a || '0') + b), d = 10n ** BigInt(b.length); return [neg ? -n : n, d]; };
const mul = (a, b) => [a[0] * b[0], a[1] * b[1]], add = (a, b) => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];
const roundCents = ([n, d]) => { const neg = n < 0n; if (neg) n = -n; const c = (n * 200n + d) / (2n * d); return neg ? -c : c; };   /* half away from zero */
const C = c => [c, 100n];
function exact(o, cfg){
  const pct = v => mul(frac(v), [1n, 100n]);
  let labor = 0n, parts = 0n, sub = 0n, fees = 0n, disc = 0n, taxable = 0n;
  o.labor.forEach(l => { labor += roundCents(l.bill === 'F' ? frac(l.price) : mul(frac(l.hours), frac(l.rate))); });
  if (cfg.taxLabor) taxable += labor;
  o.parts.forEach(p => { const c = roundCents(mul(frac(p.qty), frac(p.price))); parts += c; if (p.taxable == null ? cfg.taxParts : p.taxable) taxable += c; });
  o.extras.filter(x => x.type === 'sublet').forEach(x => { const c = roundCents(frac(x.price)); sub += c; if (x.taxable == null ? cfg.taxParts : x.taxable) taxable += c; });
  const work = taxable;
  const amount = (x, base) => x.mode === 'percent' ? roundCents(mul(C(base), pct(x.value))) : roundCents(frac(x.value));
  o.extras.filter(x => x.type === 'fee').forEach(x => { const c = amount(x, x.base === 'parts' ? parts : x.base === 'laborparts' ? labor + parts : labor); fees += c; if (x.taxable == null ? cfg.taxFees : x.taxable) taxable += c; });
  let pc = 0n; const base = labor + parts + sub;      /* a percentage off comes off the work, so off the taxed share of the work alone */
  o.extras.filter(x => x.type === 'discount').forEach(x => { const a = amount(x, base); disc -= a; if (x.mode === 'percent') pc -= a; });
  const pre = labor + parts + sub + fees; if (disc < -pre) disc = -pre;
  const t = disc && pre > 0n ? disc === -pre || !base ? roundCents([taxable * (pre + disc), pre * 100n]) : roundCents([(taxable * (pre + disc - pc) * base) + pc * work * pre, pre * base * 100n]) : taxable;
  const tax = roundCents(mul(C(t), pct(cfg.taxRate)));
  return { subtotal: pre + disc, taxable: t, tax, total: pre + disc + tax };
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  let dialogs = [], accept = true; page.on('dialog', d => { dialogs.push(d.message()); accept ? d.accept() : d.dismiss(); });
  const ev = (f, a) => page.evaluate(f, a);
  const fill = async (o) => { for (const k in o){ const el = page.locator('.askform #af_' + k); if (await el.evaluate(e => e.classList.contains('afpick'))) await el.locator(`[data-v="${o[k]}"]`).click(); else if (typeof o[k] === 'boolean') await el.setChecked(o[k]); else await el.fill(String(o[k])); } };
  const ok = () => page.click('.askform .afok');
  const formErr = () => ev(() => { const e = document.querySelector('.askform .aferr'); return e && e.style.display !== 'none' ? e.textContent : ''; });
  const seed = async () => { await ev(() => {
    closeWO(); db.orders = {}; db.recommendations = {}; db.audit = []; db.customers = {}; db.vehicles = {};
    Object.assign(db.settings, { laborRate: 125, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, managerPin: '', requireOverrideReason: true });
    saveCustomer({ id: 'c1', first: 'Dana', last: 'Reyes', phone: '509-555-0100' });
    saveCustomer({ id: 'c2', first: 'Sam', last: 'Ortiz', phone: '(509) 555-0177' });
    db.vehicles.v1 = { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3', plate: 'ABC1234', vin: 'WBSWD93508PY40000' };
    db.vehicles.v2 = { id: 'v2', customerId: 'c2', year: '2003', make: 'Toyota', model: 'Avalon', plate: 'XYZ9' };
    db.vehicles.v3 = { id: 'v3', customerId: 'c2', year: '2013', make: 'Subaru', model: 'Forester', plate: '' };
    db.orders.o1 = shapeOrder({ id: 'o1', customerId: 'c1', vehicleId: 'v1', date: '2026-12-01', status: 'Estimate', estimateNo: 2001, complaint: 'Squeal', mileageIn: '81000',
      labor: [{ id: 'l1', type: 'manual-labor', desc: 'Front brakes', hours: '2', rate: 125, bill: 'H', rateSource: 'manual', source: 'MANUAL' }],
      parts: [{ id: 'p1', type: 'part', desc: 'Pads', qty: '1', cost: '40', price: '66', jobLine: 'l1' }, { id: 'p2', type: 'part', desc: 'Rotor', qty: '2', cost: '60', price: '93' }], extras: [], payments: [], history: [] });
    save(); go('orders');
  }); };
  try {
    await page.goto(APP); await ev(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(300);
    await seed();

    /* ---------- 1. leaving ---------- */
    await page.click('#newWO'); await page.keyboard.press('Escape'); await page.waitForTimeout(50);
    let r = await ev(() => ({ n: Object.keys(db.orders).length, open: !!cur, ask: !!document.querySelector('.askform'), next: db.settings.nextEstimate }));
    check('1a. a new ticket opened and closed leaves nothing behind and asks nothing', r.n === 1 && !r.open && !r.ask, r);
    await ev(() => editOrder('o1')); await page.keyboard.press('Escape'); await page.waitForTimeout(50);
    check('1b. an untouched ticket closes on Escape without a question', await ev(() => !cur && !document.querySelector('.askform')));
    await ev(() => editOrder('o1')); await page.fill('#o_complaint', 'Squeal and shudder'); await page.keyboard.press('Escape');
    await page.waitForSelector('.askform');
    await page.click('.askform .afcancel');
    check('1c. Escape with typing in progress asks, and Keep editing keeps it all', await ev(() => !!cur && $('#o_complaint').value === 'Squeal and shudder'));
    await page.click('#woSheet button[title="Esc"]'); await page.click('.askform [data-choice="discard"]'); await page.waitForTimeout(50);
    check('1d. Discard drops it', await ev(() => !cur && db.orders.o1.complaint === 'Squeal'));
    await ev(() => editOrder('o1')); await page.fill('#o_complaint', 'Shudder'); await page.mouse.click(5, 400); await page.waitForSelector('.askform'); await ok(); await page.waitForTimeout(50);
    check('1e. a click outside asks too, and Save saves', await ev(() => !cur && db.orders.o1.complaint === 'Shudder'));
    await ev(() => { editOrder('o1'); addLine('labor'); }); await page.keyboard.press('Escape'); await page.waitForTimeout(50);
    check('1f. an empty line nobody filled in is not a change', await ev(() => !cur));
    await ev(() => editOrder('o1')); await page.fill('[data-k="labor"][data-f="hours"]', '3'); await page.waitForTimeout(450);
    await page.reload(); await page.waitForSelector('.askform');
    const offer = await page.locator('.askform').innerText();
    await page.click('.askform .afok'); await page.waitForTimeout(80);
    check('1g. work open when the app went away is offered back', /EST-2001/.test(offer) && await ev(() => cur && cur.labor[0].hours === '3' && db.orders.o1.labor[0].hours === '2'), offer);
    await ev(() => { closeWO(); });
    r = await ev(() => { editOrder(null); floorSetOrderField(cur.id, 'priority', 'Waiting Customer'); const a = Object.keys(db.orders).length; closeWO(); editOrder(null); leaveSheetFor(() => {}); return [a, Object.keys(db.orders).length]; });
    check('1h. no side door writes a ticket that is nobody\'s', r[0] === 1 && r[1] === 1, r);

    /* ---------- 2. an event is stored when it happens ---------- */
    await seed();
    await ev(() => { editOrder('o1'); askPayment(); }); await fill({ kind: 'deposit', amount: '$1,00', method: 'Cash' }); await ok();
    const e1 = await formErr();
    await fill({ amount: '$100' }); await ok(); await page.waitForTimeout(60);
    r = await ev(() => { closeWO(); const o = db.orders.o1, t = orderTotals(o); return { st: o.status, inv: o.invoiceNo || null, fin: !!o.finalized, paid: t.paid, bal: t.balance, total: t.total, type: o.payments[0].type }; });
    check('2a. a deposit leaves the estimate an estimate, counts, and is in the book without pressing Save', r.st === 'Estimate' && !r.inv && !r.fin && r.paid === 100 && r.bal === Math.round((r.total - 100) * 100) / 100 && r.type === 'deposit', r);
    await ev(() => { editOrder('o1'); askPayment(); }); await fill({ kind: 'final', amount: '9999', method: 'Card' }); await ok();
    const e2 = await formErr();
    check('2b. "$1,00" is refused as a slip, and more than is owed is refused, saying by how much', /not a number/.test(e1) && /more than the \$447\.18 balance/.test(e2), [e1, e2]);
    await fill({ amount: '460', method: 'Cash' }); await ok(); await page.waitForTimeout(60);
    r = await ev(() => ({ st: db.orders.o1.status, inv: !!db.orders.o1.invoiceNo, pays: db.orders.o1.payments.map(p => p.amount), bal: orderTotals(db.orders.o1).balance, toast: $('#toasts').innerText, note: db.orders.o1.payments[1].note }));
    check('2c. choosing the final payment invoices it; cash over the balance gives change and records what was kept', r.st === 'Invoiced' && r.inv && r.pays.join() === '100,447.18' && r.bal === 0 && /Change due: \$12\.82/.test(r.toast) && /12\.82 change/.test(r.note), r);
    await ev(() => { closePaid(); askRemovePayment(cur.payments[0].id); }); await ok();
    const e3 = await formErr();
    await fill({ reason: 'typed twice', by: 'Zack' }); await ok(); await page.waitForTimeout(60);
    r = await ev(() => { const o = db.orders.o1; return { st: o.status, n: o.payments.length, v: o.voidedPayments, bal: orderTotals(o).balance, aud: db.audit.filter(a => a.action === 'payment-removed').length, hist: $('#woSheet .wo-hist').textContent }; });
    check('2d. a mistaken payment needs a reason, leaves the balance, stays on record, and reopens a closed invoice', /Reason is needed/.test(e3) && r.st === 'Invoiced' && r.n === 1 && r.v[0].amount === 100 && r.v[0].reason === 'typed twice' && r.bal === 100 && r.aud === 1 && /typed twice/.test(r.hist), [e3, r]);

    /* ---------- 3. not deleted ---------- */
    /* 2.13: a finished invoice is no longer cancelled, which made it vanish from the month it was sold in. It is credited by a correction. */
    await ev(() => { delOrder('o1'); }); await fill({ reason: 'Customer sold the car', by: 'Zack' }); await ok(); await page.waitForTimeout(60);
    r = await ev(() => { const o = db.orders.o1, c = Object.values(db.corrections)[0], t = orderTotals(o); return o && { st: o.status, why: c && c.reason, inv: o.invoiceNo, owed: r2(t.total + t.corr), refund: /Record refund/.test($('#payWrap').innerText) }; });
    check('3a. an invoiced ticket is credited with a reason, never deleted, and money held on it can be refunded', r && r.st === 'Invoiced' && /sold/.test(r.why) && r.inv && r.owed === 0 && r.refund, r);
    await ev(() => { askRefund(); }); await fill({ note: 'credited' }); await ok(); await page.waitForTimeout(60);
    check('3b. the refund brings what the shop holds to zero', await ev(() => orderTotals(db.orders.o1).paid === 0));
    await seed(); await ev(() => { editOrder('o1'); return delOrder('o1'); });
    const gone = await ev(() => !db.orders.o1); await page.click('.toast button:has-text("Undo")');
    check('3c. deleting an estimate can be undone', gone && await ev(() => db.orders.o1.estimateNo === 2001 && db.orders.o1.labor.length === 1));

    /* ---------- 4. authorization ---------- */
    await seed(); await ev(() => { editOrder('o1'); askAuthorization('Approved'); }); await fill({ method: 'Text' }); await ok(); await page.waitForTimeout(60);
    r = await ev(() => { const e = db.orders.o1.auth.entries[0]; cur.parts.push({ id: 'x', type: 'part', desc: 'Hose', qty: '1', price: '20' }); updateTotals(); const small = $('#authWrap').innerText; cur.parts[2].price = '60'; updateTotals(); return { e, small, big: $('#authWrap').innerText, m: authLimit(cur) }; });
    check('4a. one form records the approval, with the pre-tax figure beside the total', r.e.amount === 547.18 && r.e.snapshot.subtotal === 502 && r.e.method === 'Text' && r.e.who === 'Dana Reyes', r.e);
    check('4b. any overage is flagged; past 110% before tax it names the law', /Additional authorization/.test(r.small) && !/46\.71\.025/.test(r.small) && /RCW 46\.71\.025/.test(r.big) && /\$552\.20/.test(r.big) && r.m.max === 552.2, r);
    r = await ev(() => { delete cur.auth.entries[0].snapshot.subtotal; updateTotals(); return { t: $('#authWrap').innerText, g: authLimit(cur).guessed, tax: orderTotals(cur).subtotal }; });
    check('4c. an approval from before says its pre-tax figure is worked out', r.g && /worked out from its total/.test(r.t), r);
    await ev(() => { askAuthorization('Declined'); }); await fill({ what: 'extra' }); await ok(); await page.waitForTimeout(60);
    check('4d. saying no to the added work does not decline the whole ticket', await ev(() => canonStatus(db.orders.o1.status) !== 'Declined' && db.orders.o1.auth.state === 'Partially Approved'));
    await ev(() => { askEstChoice(); }); await fill({ choice: 'limit' }); await ok(); const e4 = await formErr(); await fill({ limit: '400', returnParts: true, by: 'Dana' }); await ok(); await page.waitForTimeout(60);
    r = await ev(() => ({ c: db.orders.o1.estChoice, t: $('#authWrap').innerText }));
    check('4e. the estimate choice is stored under the agreed names', /limit/.test(e4) && r.c.choice === 'limit' && r.c.limit === 400 && r.c.returnParts === true && r.c.by === 'Dana' && !!r.c.at && /Over the customer's limit/.test(r.t), r);

    /* ---------- 5. optional work ---------- */
    await seed(); await ev(() => { editOrder('o1'); moveToOption('labor', 0); });
    r = await ev(() => ({ l: cur.labor.length, p: cur.parts.map(p => p.desc), opt: cur.options[0], price: optionTotal(cur, cur.options[0]) }));
    check('5a. a line becomes an option with its own parts and price', r.l === 0 && r.p.join() === 'Rotor' && r.opt.title === 'Front brakes' && r.opt.parts.length === 1 && r.price === 344.44, r);
    await ev(() => { recordAuthorization(cur, 'Approved', 'Dana', 'Phone', orderTotals(cur).total, ''); acceptOption(cur.options[0].id); }); await fill({ rec: false }); await ok(); await page.waitForTimeout(60);
    r = await ev(() => { const o = db.orders.o1; return { l: o.labor.length, st: o.options[0].state, need: needsAdditionalAuth(o), hist: o.history.slice(-1)[0].note, open: openOptions(o).length }; });
    check('5b. accepting puts the lines on the ticket, in the history, and approval is asked for the extra', r.l === 1 && r.st === 'Accepted' && r.need && /optional work accepted/.test(r.hist) && r.open === 0, r);
    await ev(() => { addOption(); const p = cur.options[1]; p.title = 'Rear brakes'; p.note = 'Pads at 3 mm'; openJobs(p.id); addJob('GEN-BRK-001'); p.parts.forEach(x => x.price = '10'); declineOption(p.id); });
    r = await ev(() => { closeWO(); const rec = priorDeclined('v1', null)[0]; const sub = rec.amount; editOrder(null, { customerId: 'c1', vehicleId: 'v1' }); const shown = $('#woSheet').innerText.includes('Previously declined'); readdRec(rec.id); return { d: rec.desc, sub, shown, t: orderTotals(cur).subtotal, parts: cur.parts.length, onOld: db.orders.o1.labor.length }; });
    check('5c. declined work comes up at the next visit and goes on at the same price, parts and all', r.d === 'Rear brakes' && r.shown && r.sub > 0 && r.t === r.sub && r.parts > 0 && r.onOld === 1, r);
    r = await ev(() => { closeWO(); editOrder('o1'); addOption(); addOptLine(cur.options[2].id, 'labor'); cur.options[2].labor[0].desc = 'X'; setStatus(cur, 'Invoiced', 'test'); drawWO(); return { inputs: document.querySelectorAll('#optWrap input').length, add: /\+ Optional work/.test($('#optWrap').innerText) }; });
    check('5d. nothing about an option can be edited on a finalized ticket', r.inputs === 0 && !r.add, r);

    /* ---------- 6. again, moving, tires ---------- */
    await seed(); await ev(() => { const o = db.orders.o1; o.payments = [{ id: 'z', amount: 5, method: 'Cash', at: '2026-01-01' }]; o.invoiceNo = 900; o.status = 'Invoiced'; o.finalized = { taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 100 }; o.labor[0].rate = 100; o.labor[0].rateSource = 'locked'; o.labor[0].tech = 'Marco'; o.labor[0].startedAt = 'x'; o.labor[0].jobState = 'Completed'; o.parts[0].procurement = 'Installed'; o.parts[0].poId = 'po1'; editOrder('o1'); dupTicket('o1'); });
    await page.waitForTimeout(80);
    r = await ev(() => { const l = cur.labor[0], n = Object.keys(db.orders).length; saveWO(); return { n, amt: lineAmount(l, cur), tech: l.tech, st: jobState(l), started: l.startedAt, pays: cur.payments.length, inv: cur.invoiceNo, fin: cur.finalized, auth: cur.auth.entries.length, po: cur.parts[0].poId, ps: partState(cur.parts[0]), jl: cur.parts[0].jobLine === l.id, no: cur.estimateNo, status: cur.status }; });
    check('6a. a duplicate is the work at today\'s rate and nothing that happened', r.n === 1 && r.amt === 250 && !r.tech && r.st === 'Not Started' && !r.started && !r.pays && !r.inv && !r.fin && !r.auth && !r.po && r.ps === 'Needed' && r.jl && r.no && r.no !== 2001 && r.status === 'Estimate', r);
    r = await ev(() => { moveLine('parts', 0, 1); const a = cur.parts.map(p => p.desc).join(); saveOrder(); return a; });
    check('6b. lines move', r === 'Rotor,Pads', r);
    r = await ev(() => { editOrder('o1'); closeWO(); db.orders.o2 = shapeOrder({ id: 'o2', customerId: 'c1', vehicleId: 'v1', date: '2026-12-01', status: 'Estimate', estimateNo: 5 }); editOrder('o2');
      const T = (d, q) => { addLine('parts', 'tire'); Object.assign(cur.parts[cur.parts.length - 1], { desc: d, qty: q, price: '100' }); };
      T('215/55R17 new', '4'); T('Studded winter', '2'); T('Used 215/55R17', '1'); T('Studless ice', '1'); updateTotals();
      const chip = $('#tireFeeWrap').innerText, silent = cur.extras.length, before = orderTotals(cur); addTireFee(); const t = orderTotals(cur);
      cur.parts[0].qty = '2'; updateTotals(); const stale = $('#tireFeeWrap').innerText;
      return { chip, silent, fee: t.fees, tax: t.tax - before.tax, stale }; });
    check('6c. the tire fee is offered, never added alone: $5 a new tire, $10 studded, none on used, no sales tax', r.silent === 0 && /7 new tires, \$45\.00/.test(r.chip) && r.fee === 45 && r.tax === 0 && /\$35\.00/.test(r.stale), r);
    r = await ev(() => { const f = d => tireFeeFor({ parts: [{ type: 'tire', desc: d, qty: '1', price: '100' }] }).amount; return ['Non-studded winter', 'Unstudded', 'not studded', 'Studded', 'Non-studded, studded by us'].map(f).join(); });
    check('6d. non-studded is not studded', r === '5,5,5,10,10', r);
    r = await ev(() => { const o = p => shapeOrder({ id: 'z' + p, status: 'Paid / Closed', invoiceNo: 1, labor: [{ id: 'l', desc: 'X', hours: '1', rate: 100, bill: 'H' }], payments: p ? [{ id: 'y', amount: 10, method: 'Cash', at: '2026-01-01' }] : [] }); return [customerMoney([o(0)]).owes, customerMoney([o(1)]).owes > 0, customerMoney([o(0)]).billed > 0]; });
    check('6e. the customer page counts what is owed the way the dashboard and reports do', r[0] === 0 && r[1] && r[2], r);

    /* ---------- 7. numbers as typed ---------- */
    r = await ev(() => [['1,250', 1250], ['$40', 40], ['.5', .5], ['$1,234,567.89', 1234567.89], [' 12 ', 12], ['-5', -5], ['8%', 8], ['7.', 7], [3, 3]].filter(([a, b]) => { const x = readNum(a); return x.bad || x.n !== b; })
      .concat(['1,5', 'abc', '12abc', '1.2.3', '-', '.', '$', '0x10', '1e3', '--5', '1,25,000'].filter(a => !readNum(a).bad)));
    check('7a. what is a number is read, what is not is known not to be', r.length === 0, r);
    await seed(); await ev(() => editOrder('o1'));
    await page.fill('[data-k="parts"][data-i="0"][data-f="price"]', '$1,250'); await page.fill('[data-k="labor"][data-f="hours"]', '.5');
    r = await ev(() => ({ p: cur.parts[0].price, t: orderTotals(cur).subtotal, head: $('#woMoney').innerText }));
    check('7b. "$1,250" and ".5" count for what they say', r.p === '1250' && r.t === 1250 + 186 + 62.5 && /1,633\.37/.test(r.head), r);
    await page.fill('[data-k="parts"][data-i="1"][data-f="qty"]', 'two'); await page.fill('[data-k="labor"][data-f="hours"]', '-2'); dialogs = [];
    r = await ev(() => { changeStatus('Invoiced'); return { st: cur.status, red: document.querySelectorAll('#woSheet .badnum').length, ban: $('#numWrap').innerText }; }); const told = await page.innerText('.au-tell'); await page.click('.au-tell .afok');
    check('7c. an unreadable or negative figure is marked, named, and stops an invoice', r.st === 'Estimate' && r.red === 2 && /"two" is not a number/.test(r.ban) && /cannot be negative/.test(r.ban) && /need fixing/.test(told), [r, told]);
    r = await ev(() => { cur.labor[0].hours = '1'; cur.parts[1].qty = '1'; cur.parts[0].price = '1'; cur.extras.push({ id: 'd', type: 'discount', mode: 'amount', value: '900' }); drawWO(); changeStatus('Invoiced'); const t = orderTotals(cur); return { t: t.total, over: t.overDiscount, st: cur.status, b: $('#numWrap').innerText }; }); await page.evaluate(() => document.querySelectorAll('.au-tell .afok').forEach(b => b.click()));
    check('7d. a discount larger than the ticket stops at nothing, says so, and stops an invoice', r.t === 0 && r.over === 681 && r.st === 'Estimate' && /too large/.test(r.b), r);

    /* ---------- 8. every cent ---------- */
    const N = 4000;
    const made = await ev(N => {
      let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, pick = a => a[Math.floor(rnd() * a.length)], dec = (m, d) => (rnd() * m).toFixed(d);
      const out = []; const keep = Object.assign({}, db.settings);
      for (let n = 0; n < N; n++){
        const cfg = { taxRate: pick([9, 8.9, 8.25, 10.35, 9.05, 7.75]), taxLabor: rnd() < .7, taxParts: rnd() < .9, taxFees: rnd() < .5 }; Object.assign(db.settings, cfg);
        const tx = () => pick([undefined, undefined, true, false]);
        const o = { status: 'Estimate', labor: [], parts: [], extras: [], payments: [] };
        for (let i = Math.floor(rnd() * 12); i >= 0; i--) o.labor.push(rnd() < .3 ? { bill: 'F', price: dec(200, 2) } : { bill: 'H', hours: dec(6, pick([1, 2])), rate: pick([125, 112.5, 137.25, 99.99]), rateSource: 'manual' });
        for (let i = Math.floor(rnd() * 20); i >= 0; i--) o.parts.push({ qty: pick(['1', '4', '1.5', '0.5', '6.5', '.25']), price: dec(300, 2), taxable: tx() });
        if (rnd() < .4) o.extras.push({ type: 'sublet', price: dec(400, 2), taxable: tx() });
        if (rnd() < .6) o.extras.push({ type: 'fee', mode: 'percent', value: pick(['8', '7.5', '3.25']), base: pick(['labor', 'parts', 'laborparts']), taxable: tx() });
        if (rnd() < .4) o.extras.push({ type: 'fee', mode: 'amount', value: dec(30, 2), taxable: tx() });
        if (rnd() < .5) o.extras.push(rnd() < .5 ? { type: 'discount', mode: 'percent', value: pick(['5', '10', '12.5']) } : { type: 'discount', mode: 'amount', value: dec(rnd() < .1 ? 20000 : 80, 2) });
        const t = orderTotals(o), old = orderTotals(Object.assign({}, o, { status: 'Invoiced', finalized: Object.assign({}, cfg) }));
        out.push({ o, cfg, t: { subtotal: t.subtotal, taxable: t.taxable, tax: t.tax, total: t.total }, old: old.total });
      }
      Object.assign(db.settings, keep); return out;
    }, N);
    const off = [], c = v => BigInt(Math.round(v * 100)); let oldOff = 0;
    made.forEach(m => { const x = exact(m.o, m.cfg); if (['subtotal', 'taxable', 'tax', 'total'].some(k => c(m.t[k]) !== x[k])) off.push([m.t, String(x.subtotal), String(x.taxable), String(x.tax), String(x.total), m.o]); if (c(m.old) !== x.total) oldOff++; });
    check(`8a. ${N} random tickets agree with exact decimal arithmetic to the cent (the old rounding missed ${oldOff})`, off.length === 0, [off.length, off[0]]);
    r = await ev(() => { const o = { status: 'Invoiced', finalized: { taxRate: 0, taxParts: true }, labor: [{ bill: 'H', hours: '.25', rate: 112.5 }, { bill: 'H', hours: '.25', rate: 112.5 }], parts: [{ qty: '1.5', price: '0.15' }], extras: [], payments: [] };
      const a = orderTotals(o); const n = JSON.parse(JSON.stringify(o)); n.finalized.calc = 2; const b = orderTotals(n); return { old: a.total, line: partSelling(o.parts[0]), now: b.total, nl: partSelling(n.parts[0]) }; });
    check('8b. an invoice finalized before keeps its cents; a new one adds up line by line', r.old === 56.47 && r.line === 0.22 && r.now === 56.49 && r.nl === 0.23, r);

    /* ---------- 9. finding, keyboard, place on the page ---------- */
    await seed(); await page.click('#newWO');
    const find = async q => { await page.fill('#o_custq', q); return page.locator('#o_custlist .wo-opt b').allInnerTexts(); };
    r = [await find('reyes'), await find('5095550177'), await find('abc12'), await find('WBSWD93'), await find('nobody')];
    check('9a. a customer is found by name, phone, plate or VIN', r[0].join() === 'Dana Reyes' && r[1].join() === 'Sam Ortiz' && r[2].join() === 'Dana Reyes' && r[3].join() === 'Dana Reyes' && r[4].length === 0, r);
    await page.fill('#o_custq', 'dana'); await page.keyboard.press('Enter');
    r = await ev(() => ({ c: $('#o_cust').value, v: $('#o_veh').value, q: $('#o_custq').value }));
    check('9b. Enter picks, and an only vehicle comes with its owner', r.c === 'c1' && r.v === 'v1' && r.q === 'Dana Reyes', r);
    await page.keyboard.press('Control+s'); await page.waitForTimeout(50);
    check('9c. Ctrl+S saves and stays on the ticket', await ev(() => !!cur && !!db.orders[cur.id] && !!cur.estimateNo && !woDirty()));
    await ev(() => { closeWO(); editOrder('o1'); }); await page.click('[data-k="parts"][data-i="1"][data-f="desc"]'); await page.keyboard.press('Enter');
    r = await ev(() => ({ n: cur.parts.length, f: document.activeElement.dataset.f, i: document.activeElement.dataset.i }));
    await page.keyboard.press('Enter');
    check('9d. Enter on the last line adds one with the cursor in it, and not a second empty one', r.n === 3 && r.f === 'desc' && r.i === '2' && await ev(() => cur.parts.length) === 3, r);
    r = await ev(() => { const ov = $('#woOverlay'); ov.scrollTop = 500; const el = $('[data-k="parts"][data-i="1"][data-f="price"]'); el.focus({ preventScroll: true }); el.setSelectionRange(1, 1); const top = ov.scrollTop; drawWO(); const a = document.activeElement; return { top, now: ov.scrollTop, f: a.dataset.f, i: a.dataset.i, s: a.selectionStart }; });
    check('9e. a redraw keeps the page and the cursor where they were', r.top > 0 && r.now === r.top && r.f === 'price' && r.i === '1' && r.s === 1, r);
    r = await ev(() => { $('#woOverlay').scrollTop = 1200; const h = $('.wo-head').getBoundingClientRect(); return { y: h.top, folds: document.querySelectorAll('.wofold').length, open: document.querySelectorAll('.wofold[open]').length, more: document.querySelectorAll('#partsRows .wo-more[open]').length }; });
    check('9f. the header stays at the top; the floor panels and rare fields are folded on an estimate', Math.abs(r.y) < 1 && r.folds === 6 && r.open === 0 && r.more === 0, r);
    r = await ev(() => { cur.parts[0].vendor = 'NAPA'; renderLines(); return $('#partsRows [data-k="parts"][data-i="0"][data-f="vendor"]').closest('details').open; });
    check('9g. More opens by itself when there is something in it', r === true);
    await ev(() => { closeWO(); editOrder('o1'); addJob('GEN-BRK-001'); }); const li = await ev(() => { overrideLine(cur.labor.length - 1); return cur.labor.length - 1; });
    await fill({ n: '4', who: 'Zack' }); await ok(); const e5 = await formErr(); await fill({ reason: 'rusted' }); await ok(); await page.waitForTimeout(50);
    r = await ev(i => ({ h: lineHours(cur.labor[i]), o: db.orders.o1.labor[i] && db.orders.o1.labor[i].override, a: db.audit.length }), li);
    check('9h. an override is one form and still never anonymous', /Reason/.test(e5) && r.h === 4 && r.o && r.o.reason === 'rusted' && r.a === 1, [e5, r]);
    r = await ev(() => { closeWO(); db.orders.old = { id: 'old', customerId: 'gone', vehicleId: 'v2', date: '9/1/2026', status: 'InProgress', labor: [{ desc: 'Oil', hours: 1, rate: 100 }] }; editOrder('old'); pullWO(); const x = { v: cur.vehicleId, d: cur.date, dirty: woDirty() }; closeWO(); return x; });
    check('9i. an old ticket with fields missing opens, keeps its vehicle and date, and is not called changed', r.v === 'v2' && r.d === '9/1/2026' && !r.dirty, r);
    check('10. no script errors', errs.length === 0, errs);
  } catch (e){ failures.push('stopped'); console.log(' FAIL   the run stopped: ' + (e && e.stack || e)); }
  finally { await browser.close(); }
  if (failures.length){ console.log('\nFAILURES:\n - ' + failures.join('\n - ')); process.exit(1); }
  console.log('\nALL TICKET CHECKS PASSED'); process.exit(0);
})();

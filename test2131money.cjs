/* 2.13.1: money. Corrections that were never asked for, deliveries and vendor credits on their own
   day, bills paid before the parts come, tax under a percentage discount, parts sent back after the
   invoice, and a few hundred random invoices added up a second way.
   Clock set by hand in Spokane. Expected numbers are worked out in the comments. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const fails = []; let n = 0;
const check = (name, ok, d) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(d))); if (!ok) fails.push(name); };
const DEC10 = '2026-12-10T20:00:00Z', DEC20 = '2026-12-20T20:00:00Z', JAN5 = '2027-01-05T20:00:00Z';
const lock = x => Object.assign({ at: DEC10, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 100, calc: 2 }, x), hist = [{ at: DEC10, from: 'Completed', to: 'Invoiced' }];
const M = (id, price, desc) => ({ id, desc: desc || 'Work', bill: 'F', price: String(price), rateSource: 'fixed' });
const P = (id, qty, price, cost, x) => Object.assign({ id, type: 'part', desc: 'Pump ' + id, qty: String(qty), price: String(price), cost: String(cost), procurement: 'Installed' }, x);
const O = {}, T = (id, st, x) => { O[id] = Object.assign({ id, customerId: 'c1', vehicleId: 'v1', date: '2026-12-10', status: st, labor: [], parts: [], extras: [], payments: [] }, x); };
const I = (id, no, x) => T(id, 'Invoiced', Object.assign({ invoiceNo: no, roNo: no, finalized: lock(), history: hist }, x));
I('zero', 901, { labor: [M('z', 0, 'Warranty redo')] });
const shutNoPay = { status: 'Paid / Closed', history: hist.concat({ at: '2026-12-12T20:00:00Z', from: 'Invoiced', to: 'Paid / Closed' }) };
I('yes', 902, Object.assign({ labor: [M('y', 100)] }, shutNoPay)); I('no', 903, Object.assign({ labor: [M('o', 100)] }, shutNoPay));
I('late', 904, { parts: [P('lp', 1, 100, 60)], payments: [{ id: 'pl', at: DEC10, amount: 109, method: 'Card' }] });
I('blank', 905, { parts: [P('bp', 1, 200, '')], labor: [M('bl', 100)], payments: [{ id: 'pb', at: DEC10, amount: 100, method: 'Card' }] });
I('void', 906, { labor: [M('v', 300)] });
/* the same tires and discount, one invoiced before this version and one still open */
const tires = { parts: [P('t', 4, 100, 70, { type: 'tire', desc: 'All season' })], extras: [{ id: 'f', type: 'fee', desc: 'WA tire fee, 4 new tires', mode: 'amount', value: '20', taxable: false, tireFee: '4x20' }, { id: 'd', type: 'discount', desc: 'Repeat', mode: 'percent', value: '10' }] }, copy = x => JSON.parse(JSON.stringify(x));
I('told', 907, copy(tires)); I('anc', 908, Object.assign({ finalized: undefined }, copy(tires))); T('tnew', 'Completed', Object.assign({ roNo: 5 }, copy(tires)));
T('pct', 'Estimate', { estimateNo: 6, labor: [M('q', 400)], extras: [{ id: 'qd', type: 'discount', desc: '', mode: 'amount', value: '' }] });
T('dep', 'In Progress', { roNo: 7, labor: [M('dl', 500)], payments: [{ id: 'pd', at: DEC10, amount: 200, method: 'Card', type: 'deposit' }] });
T('ven', 'In Progress', { roNo: 8, parts: [P('c', 2, 80, 50, { vendorId: 've', procurement: 'Received', receivedQty: 2 }), P('alt', 1, 300, 200, { core: { required: true, charge: 45, status: 'Core Due', expectedCredit: null, actualCredit: null, at: null } }),
  P('oldret', 1, 10, 5, { procurement: 'Returned', returnedQty: 1, vendorReturn: { at: '2026-11-03T20:00:00Z', qty: 1, vendorId: 've', note: '', expectedCredit: 7, actualCredit: 7 } })] });

/* ---- random invoices, and the same sums done a second way, in whole cents ---- */
let seed = 7; const R = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % k; };
const C = x => Math.sign(x) * Math.round(Number((Math.abs(x) * 100).toPrecision(12)));
function byHand(o) {
  const g = o.finalized, S = a => a.reduce((x, y) => x + y, 0), lab = o.labor.map(l => l.bill === 'F' ? C(+l.price) : C(l.hours * l.rate)), par = o.parts.map(p => C(p.qty * p.price)), L = S(lab), Q = S(par);
  let U = 0, F = 0, pct = 0, flat = 0, work = g.taxLabor ? L : 0, fee = 0;
  o.parts.forEach((p, i) => { if (p.taxable == null ? g.taxParts : p.taxable) work += par[i]; });
  o.extras.forEach(x => { if (x.type === 'sublet') { U += C(+x.price); if (g.taxParts) work += C(+x.price); } });
  o.extras.forEach(x => { if (x.type !== 'fee') return; const on = x.base === 'parts' ? Q : x.base === 'laborparts' ? L + Q : L, a = x.mode === 'percent' ? C(on / 100 * x.value / 100) : C(+x.value); F += a; if (x.taxable == null ? g.taxFees : x.taxable) fee += a; });
  o.extras.forEach(x => { if (x.type === 'discount') x.mode === 'percent' ? pct += C((L + Q + U) / 100 * x.value / 100) : flat += C(+x.value); });
  const pre = L + Q + U + F, over = pct + flat > pre, off = over ? pre : pct + flat; let tx = work + fee;
  if (pre) tx = g.calc < 3 || over ? tx - off * tx / pre : tx - flat * tx / pre - (L + Q + U ? pct * work / (L + Q + U) : 0);
  tx = g.exempt ? 0 : C(tx / 100); const tax = C(tx * g.taxRate / 10000); return { sub: pre - off, tx, tax, total: pre - off + tax };
}
const RAND = {}, N = 90;
for (let i = 0; i < N; i++) { const id = 'r' + i, o = RAND[id] = { id, customerId: 'c2', vehicleId: '', date: '2026-12-10', status: 'Invoiced', invoiceNo: 3000 + i, finalized: lock({ calc: i % 2 ? 3 : 2, taxRate: [8.9, 9, 10.25, 0][R(4)], taxLabor: R(3) > 0, taxFees: R(2) > 0 }), history: hist, labor: [], parts: [], extras: [], payments: [] };
  if (i % 9 === 8) Object.assign(o.finalized, { taxRate: 0, exempt: { type: 'Reseller permit', no: 'A1', until: '2028-01-01' } });
  for (let k = 0; k < 1 + R(4); k++) o.labor.push(R(3) ? { id: id + 'l' + k, desc: 'L' + k, hours: String((1 + R(40)) / 10), rate: [125, 99.95, 137.5][R(3)], rateSource: 'locked', bill: 'H' } : M(id + 'l' + k, R(20000) / 100));
  for (let k = 0; k < R(9); k++) o.parts.push(P(id + 'p' + k, [1, 2, 3, 1.5, 7][R(5)], (1 + R(900)) / 100, R(300) / 100, R(5) ? {} : { taxable: false }));
  if (R(2)) o.extras.push({ id: id + 's', type: 'sublet', desc: 'Sub', price: String((1 + R(9000)) / 100), cost: '10' });
  if (R(2)) o.extras.push({ id: id + 'f', type: 'fee', desc: 'Supplies', mode: 'percent', base: ['labor', 'parts', 'laborparts'][R(3)], value: '7.5' });
  if (R(2)) o.extras.push({ id: id + 'g', type: 'fee', desc: 'Tire fee', mode: 'amount', value: '15', taxable: false });
  if (R(2)) o.extras.push({ id: id + 'd', type: 'discount', desc: 'Off', mode: 'percent', value: '10' });
  if (R(3) === 0) o.extras.push({ id: id + 'e', type: 'discount', desc: 'Off', mode: 'amount', value: '5.55' }); }

const PO = (id, no, qty, cost) => ({ id, no, vendorId: 've', status: 'Ordered', history: [], createdAt: '2026-11-25T20:00:00Z', orderedAt: '2026-11-25T20:00:00Z', lines: [{ id: id + 'l', desc: 'Filter', qty, qtyReceived: 0, unitCost: cost, core: 0, status: 'Ordered' }] });
const half = PO('pold', 14, 4, 10); half.status = 'Partially Received'; Object.assign(half.lines[0], { qtyReceived: 1, receivedAt: '2026-10-08T20:00:00Z', status: 'Partially Received' });
const BOOK = { settings: { shopName: 'Werksform', addr: '1 Main St', phone: '509-555-0000', laborRate: 125, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, techs: ['Sam'], lastTech: 'Sam', nextInvoice: 5000, lastBackupAt: '2026-12-19T20:00:00Z' },
  customers: { c1: { id: 'c1', name: 'Dana Reyes', phone: '509-555-0100' }, c2: { id: 'c2', name: 'Random' } }, vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3' } }, orders: O,
  vendors: { ve: { id: 've', name: 'NAPA' } }, purchaseOrders: { split: PO('split', 12, 10, 30), pre: PO('pre', 13, 1, 900), pold: half, gone: PO('gone', 15, 1, 70) }, catalog: { labor: {}, parts: {} } };

(async () => {
  const browser = await chromium.launch(), errs = [], page = await browser.newPage({ viewport: { width: 1366, height: 900 }, timezoneId: 'America/Los_Angeles' });
  page.setDefaultTimeout(8000); page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  const at = t => page.clock.setFixedTime(new Date(t)); await at('2026-11-30T20:00:00Z');
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  const load = async b => { await page.goto(APP); await page.evaluate(t => localStorage.setItem('jzd.shop.db', t), JSON.stringify(b)); await page.reload(); await page.waitForTimeout(300); await page.evaluate(() => { window.print = () => {}; }); };
  const ev = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms || 80), clear = () => ev(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  const form = async v => { const f = page.locator('.askform').last(); for (const k of Object.keys(v || {})) { const el = f.locator('#af_' + k), tag = await el.evaluate(e => e.tagName); if (tag === 'DIV') await el.locator(`[data-v="${v[k]}"]`).click(); else if (tag === 'SELECT') await el.selectOption(v[k]); else if (typeof v[k] === 'boolean') await el.setChecked(v[k]); else await el.fill(String(v[k])); } await f.locator('.afok').click(); await wait(); };
  const shut = async () => { await clear(); await ev(() => { if (cur) closeWO(); render(); }); await wait(); }, open = async id => { await shut(); await ev(i => { editOrder(i); }, id); await wait(); };
  const btn = t => page.locator('#woSheet button:visible', { hasText: t }).first().click(), sheet = () => page.innerText('#woSheet'), app = () => page.innerText('#app');
  const tot = id => ev(i => { const t = orderTotals(db.orders[i]); return [t.total, t.corr, t.paid, t.balance, db.orders[i].status]; }, id), is = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const cash = async (a, b) => { await shut(); return ev(([a, b]) => { rep.from = a; rep.to = b; openReports('cash', 'custom'); return repTables.cashlines.rows.reduce((m, r) => (m[r.c[0]] = r.c[1], m), {}); }, [a, b]); };
  const NOV = ['2026-11-01', '2026-11-30'], DEC = ['2026-12-01', '2026-12-31'], JAN = ['2027-01-01', '2027-01-31'];
  const fix = async (line, v, why, more) => { await btn('Correct this invoice'); await page.fill(`[data-dc="${line}"] input`, String(v)); await form({ reason: why }); if (more) { await wait(); await form(more); } };
  const msg = async () => { await btn('Send'); await wait(250); const m = await page.inputValue('#sendMsg'); await page.click('#sendClose'); return m; };
  const paper = async () => { await ev(() => { printDoc('Invoice'); }); await wait(200); return ev(() => $('#printArea').innerText || $('#printArea').textContent); };
  await load(BOOK); const frozen = await ev(() => JSON.stringify(vals(db.orders).filter(isFinal).map(o => [o.id, orderTotals(o).subtotal, orderTotals(o).tax, orderTotals(o).total])));

  /* ---- an order that comes in two deliveries: 6 x 30 = 180, then 4 at a new price, 4 x 35 = 140 ---- */
  const get = async (id, qty, cost) => { await shut(); await ev(i => openPO(i), id); await wait(); await ev(([id, qty, cost]) => { receivePOLine(db.purchaseOrders[id], db.purchaseOrders[id].lines[0], qty, { unitCost: cost }); save(); render(); }, [id, qty, cost]); };
  const arrived = 'Parts that arrived on purchase orders';
  await get('split', 6, 30); let r = await cash(...NOV); check('the first delivery counts in November', r[arrived] === 180, r);
  await at('2026-12-05T20:00:00Z'); await get('split', 4, 35); r = [await cash(...NOV), await cash(...DEC)];
  check('the second counts in December, at its own price, and November does not move', r[0][arrived] === 180 && r[1][arrived] === 140, r);
  /* an order an older version half received: 1 in October, 3 more now */
  await get('pold', 3, 10); r = [await cash('2026-10-01', '2026-10-31'), await cash(...DEC)]; check('one begun on an older version keeps its first day too', r[0][arrived] === 10 && r[1][arrived] === 170, r);
  r = await ev(() => { const l = db.purchaseOrders.pold.lines[0]; const keep = JSON.stringify(l); l.receipts = l.receipts.slice(0, 1); const a = poSpent(db.purchaseOrders.pold).map(x => [x.day, x.amount]); delete l.receipts; const b = poSpent(db.purchaseOrders.pold).map(x => [x.day, x.amount]); Object.assign(l, JSON.parse(keep)); return [a, b]; });
  check('what an older computer takes in is still counted once', is(r, [[['2026-10-08', 10], ['2026-12-05', 30]], [['2026-12-05', 40]]]), r);

  /* ---- a bill paid before the parts come ---- */
  const bill = async (amount, has) => { await shut(); await ev(() => openReports('cash', 'month')); await page.locator('button:visible', { hasText: '+ Add expense' }).first().click(); await wait(); await form({ vendor: 'NAPA', amount }); await wait(); const t = await page.innerText('.askform'); await page.click('text=Yes, count it once'); await wait(); await clear(); return t; };
  await at(DEC20); r = await bill('900'); check('the question does not say the order already counts it', /Nothing on it has arrived yet/.test(r) && !/already counts/.test(r), r);
  r = [await app(), await cash(...DEC)]; check('900 paid is 900 out, though nothing has arrived', r[1]['Money out'] === 900 + 170 && /paid before PO-13 arrived/.test(await app()), r);
  await bill('70'); await ev(() => { cancelPO(db.purchaseOrders.gone, 'never came'); save(); }); r = await cash(...DEC); check('and it stays counted when the order is cancelled', r['Money out'] === 900 + 170 + 70, r);
  await at(JAN5); await get('pre', 1, 900); r = [await cash(...DEC), await cash(...JAN)]; check('the parts arriving in January are not a second 900, and December stands', r[0]['Money out'] === 1140 && r[1]['Money out'] === 0, r);
  r = await ev(() => { db.expenses.tmp = { id: 'tmp', date: '2026-12-20', vendor: 'NAPA', amount: 300, paidWith: 'Card', poId: 'split', createdAt: '2026-12-20T20:00:00Z' }; const a = [expCounts(db.expenses.tmp), cashData().out.reduce((s, x) => s + x.amount, 0)]; delete db.expenses.tmp; return a.concat(cashData().out.reduce((s, x) => s + x.amount, 0)); });
  check('a bill for parts that did arrive still adds nothing', r[0] === false && r[1] === r[2], r);

  /* ---- vendor credits ---- */
  const back = 'Credits back from vendors', send = async () => { await open('ven'); await btn('Return…'); await form({ to: 'vendor', qty: '1', credit: '50', why: 'wrong' }); await btn('Save'); await shut(); };
  const credit = async (v, i) => { await ev(() => healthOpen('returns')); await wait(); await page.locator('#app button:visible', { hasText: 'Credit received' }).nth(i || 0).click(); await wait(); await form({ n: v }); };
  await at('2026-12-28T20:00:00Z'); await send(); await at(JAN5); await send();
  r = await ev(() => healthReturns().map(x => x.r.qty)); check('two returns from one line both wait for their credit', is(r, [1, 1]), r);
  await credit('50'); await at('2027-02-02T20:00:00Z'); await credit('40'); r = [await cash(...DEC), await cash(...JAN), await cash('2027-02-01', '2027-02-28'), await cash(...NOV)];
  check('each credit counts on the day it came: 50 in January, 40 in February', r[0][back] === undefined && r[1][back] === -50 && r[2][back] === -40, r);
  check('one written by an older version is still counted on its day', r[3][back] === -7, r[3]);
  await open('ven'); await btn('Core…'); await form({ actual: '45' }); await btn('Save'); r = [await cash('2027-02-01', '2027-02-28'), await ev(() => db.orders.ven.parts[1].core)];
  check('a core credit counts even if the list beside it was left alone', r[0][back] === -85 && r[1].status === 'Core Credit Received', r);

  /* ---- corrections on an invoice nobody wrote a payment for ---- */
  await at(DEC20); await open('zero'); await page.selectOption('#o_status', 'Paid / Closed'); await wait(); await fix('z', 100, 'forgot to charge');
  check('a free job corrected to 100 is owed: 109', is(await tot('zero'), [0, 109, 0, 109, 'Invoiced']), await tot('zero'));
  await btn('Record payment'); await form({}); check('and can be paid and closed', /Mark Paid/.test(await sheet()) && (await tot('zero'))[3] === 0);
  await open('yes'); await btn('Correct this invoice'); await page.fill('[data-dc="y"] input', '150'); await form({ reason: 'more work' }); await wait(); r = await page.locator('.askform').last().innerText();
  check('closed with no payment: it asks', /Was the first \$109\.00 paid\?/.test(r) && /adds \$54\.50/.test(r), r); await form({}); check('and waits for an answer', /Choose what happened/.test(await page.locator('.askform').last().innerText()));
  await page.locator('.askform .afcancel').last().click(); await wait(); check('cancel makes no correction and uses no number', await ev(() => vals(db.corrections).length === 1 && db.settings.nextInvoice === 5001) && await page.locator('#dcOv').count() === 1);
  await page.locator('#dcOv .afok').click(); await wait(); await form({ paid: 'yes', how: 'Check' });
  r = [await tot('yes'), await ev(() => db.orders.yes.payments)]; check('it was paid: only the 54.50 is owed, and the payment sits on the day it was closed', is(r[0], [109, 54.5, 109, 54.5, 'Invoiced']) && r[1][0].at === '2026-12-12T20:00:00Z' && r[1][0].method === 'Check', r);
  await open('no'); await fix('o', 150, 'more work', { paid: 'no' }); check('nothing was paid: 163.50 is owed', is(await tot('no'), [109, 54.5, 0, 163.5, 'Invoiced']), await tot('no'));
  await shut(); r = await ev(() => statementOf('c1').open.map(x => x.o.id)); check('both are on the statement', r.includes('yes') && r.includes('no'), r);

  /* ---- a percentage off, with a fee that is not taxed: 400 + 20 - 40 = 380, taxed 360, tax 32.40, total 412.40 ---- */
  r = await ev(() => { const f = t => [t.subtotal, t.taxable, t.tax, t.total]; return [f(orderTotals(db.orders.tnew)), f(orderTotals(db.orders.told))]; });
  check('the discount leaves the tire fee alone; the older invoice keeps its 412.57', is(r, [[380, 360, 32.4, 412.4], [380, 361.9, 32.57, 412.57]]), r);
  await open('tnew'); await paper(); await form({}); await wait(200); await shut(); check('a new invoice keeps the new sum', is(await ev(() => [db.orders.tnew.finalized.calc, orderTotals(db.orders.tnew).total]), [3, 412.4]));
  await open('told'); await btn('Credit the whole invoice'); await form({ reason: 'x' }); check('crediting the older one comes to exactly nothing', is((await tot('told')).slice(0, 4), [412.57, -412.57, 0, 0]), await tot('told'));
  await open('anc'); await btn('Save'); await shut(); r = await ev(() => [db.orders.anc.finalized.calc, orderTotals(db.orders.anc).total]); check('one from a book with no snapshot at all keeps its total when it is opened and saved', is(r, [2, 412.57]), r);
  await open('pct'); await page.locator('#extraRows [data-f=value]').pressSequentially('10%'); await wait(); r = await ev(() => [cur.extras[0].mode, cur.extras[0].value, orderTotals(cur).discounts]); check('10% typed where dollars go is ten percent: 40 off 400', is(r, ['percent', '10', -40]), r);

  /* ---- a part that came back after the invoice ---- */
  const costs = () => ev(() => { const s = repSum(repData(), '2026-12-01', '2026-12-31'); return [s.cost, s.missing]; });
  await shut(); const c0 = await costs();
  await open('late'); await btn('Return…'); await form({ why: 'wrong one' }); await wait(200); await page.locator('#dcOv .afcancel').click(); await wait(); await btn('Correct this invoice');
  check('the correction says it came back', /1 came back, still charged/.test(await page.innerText('#dcOv'))); await page.fill('[data-dc="lp"] input', '0'); await form({ reason: 'returned' }); await shut();
  let c = await costs(); check('credited by hand later, its 60 of cost still comes off', c[0] === c0[0] - 60, [c0, c]);
  await open('blank'); await btn('Return…'); await form({ why: 'wrong' }); await wait(200); await form({}); r = await msg();
  check('the message names the corrected total: 327 less 218 is 109, 100 paid, 9 due', /total is now \$109\.00 including tax/.test(r) && /You have paid \$100\.00/.test(r) && /balance due is \$9\.00/.test(r) && !/327/.test(r), r);
  await shut(); const c1 = await costs(); check('a part that went back is not missing a cost', c1[1] === c[1] - 1, [c, c1]);
  await open('blank'); await page.locator('#partsRows [data-f=cost]').fill('120'); await btn('Save'); await shut(); r = await costs(); check('and typing its cost in later changes nothing', r[0] === c1[0], [c1, r]);
  await open('void'); await btn('Credit the whole invoice'); await form({ reason: 'not done' }); r = [await msg(), await paper()];
  check('nobody is told a credited invoice was paid in full', /Nothing is owed/.test(r[0]) && /Nothing is owed/.test(r[1]) && !/paid in full/i.test(r.join(' ')), r);

  /* ---- part of a deposit handed back ---- */
  await open('dep'); await btn('Record refund'); await form({ amount: '250', note: 'x' }); check('not more than was paid', /most there is to give back is \$200\.00/.test(await page.innerText('.askform')));
  await form({ amount: '75', method: 'Cash', note: 'changed their mind' }); check('75 of a 200 deposit goes back: 125 held, 420 left, still open', is(await tot('dep'), [545, 0, 125, 420, 'In Progress']), await tot('dep'));
  r = await ev(() => dayMoney('2026-12-20')); check('and the drawer knows', r.cashBack === -75, r);

  await shut(); r = await ev(() => { const ids = vals(db.orders).filter(o => o.finalized && o.finalized.calc === 2); return JSON.stringify(ids.map(o => [o.id, orderTotals(o).subtotal, orderTotals(o).tax, orderTotals(o).total])); }); check('no finished invoice moved', r === frozen, [frozen, r]);
  const nos = await ev(() => vals(db.corrections).map(c => c.no).concat(vals(db.orders).map(o => o.invoiceNo).filter(Boolean))); check('no number was used twice', new Set(nos).size === nos.length, nos);

  /* ---- random invoices ---- */
  await load(Object.assign({}, BOOK, { orders: RAND, purchaseOrders: {} })); await at(DEC20);
  const all = () => ev(() => vals(db.orders).reduce((m, o) => { const t = orderTotals(o); m[o.id] = [t.subtotal, t.taxable, t.tax, t.total, r2(t.total + t.corr)].map(x => Math.round(x * 100)); return m; }, {}));
  let bad = [], now = {}, got = await all(); Object.values(RAND).forEach(o => { const h = now[o.id] = byHand(o); if (!is(got[o.id].slice(0, 4), [h.sub, h.tx, h.tax, h.total])) bad.push([o.id, got[o.id], h]); });
  check(N + ' random invoices, half under each rule, come to the same as by hand', !bad.length, bad.slice(0, 3));
  bad = []; const lines = copy(RAND);
  for (const id of Object.keys(RAND).slice(0, 14)) { const o = lines[id], l = o.labor[0], v = (R(15000) / 100 + 20).toFixed(2); await open(id); await fix(l.id, v, 'x'); l.bill = 'F'; l.price = v;
    const h = now[id] = byHand(o), g = (await all())[id]; if (g[4] !== h.total) bad.push([id, g, h]); await ev(() => { printDoc('Invoice'); }); await wait();
    const p = await ev(() => { const c = x => Math.round(100 * Number(x.replace(/[$,]/g, ''))), A = $('#printArea'); return [[...A.querySelectorAll('table.lines tbody tr')].reduce((s, r) => s + c(r.lastElementChild.textContent), 0), c(A.querySelector('.total .v').textContent)]; }), b = byHand(RAND[id]); if (!is(p, [b.sub, b.total])) bad.push(['paper', id, p, b]); }
  check('corrected ones too, and the paper adds up to what it was printed with', !bad.length, bad.slice(0, 3));
  await shut(); const want = Object.values(now).reduce((s, h) => { s[0] += h.sub; s[1] += h.tx; s[2] += h.tax; s[3] += h.total; return s; }, [0, 0, 0, 0]);
  r = await ev(() => { const R = { from: '2026-12-01', to: '2026-12-31' }, rows = repData(), c = x => Math.round(x * 100), s = repSum(rows, R.from, R.to), P = qbPlan(rows, R), add = (k, l) => qbFiles(k, l, 'x').map(f => f.text.trim().split('\r\n').slice(1).reduce((a, x) => a + c(x.split(',').pop()), 0)).reduce((a, b) => a + b, 0); repTax(rows, R); const f = repTables.taxinv.foot;
    return { over: [s.sub, s.tax, s.total].map(c), tax: [f[3], f[4], f[7], f[8]].map(c), owed: c(statementOf('c2').total), cust: c(customerMoney(vals(db.orders)).owes), qb: add('invoices', P.fresh.map(r => r.o.id)) + add('extras', P.extras.map(x => x.id)) + P.credits.concat(P.cannot).reduce((a, x) => a + c(x.t.total), 0) }; });
  check('Overview, Sales tax, the statement, the customer and QuickBooks all agree', is(r.over, [want[0], want[2], want[3]]) && is(r.tax, want) && r.owed === want[3] && r.cust === want[3] && r.qb === want[3], [want, r]);
  check('nothing threw', !errs.length, errs);
  await browser.close(); console.log(fails.length ? '\n' + fails.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

/* 2.11, the shop floor and parts: what the counts and clocks must always add up
   to, however the buttons are pressed, and the forms that replaced a chain of
   typed answers. The browser runs in Spokane's time zone, because a day that
   ends at 4 pm is a bug nobody sees on a machine set to UTC. */
const { chromium, devices } = require('playwright');
const failures = [];
const check = (n, ok, d) => { console.log((ok ? ' PASS   ' : ' FAIL   ') + n + (ok || !d ? '' : '\n        ' + String(d).slice(0, 700))); if (!ok) failures.push(n); };
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const book = () => ({
  settings: { shopName: 'Werksform', phone: '509-555-0100', laborRate: 125, taxRate: 9, techs: ['Zack', 'Sam'], lastTech: 'Zack', bays: ['Bay 1', 'Bay 2'], partsMarkup: 50, timerWarnHours: 10 },
  customers: { c1: { id: 'c1', name: 'Sample Customer', phone: '(509) 555-0101' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3', vin: 'WBSWD93508PY12345' }, v2: { id: 'v2', customerId: 'c1', year: '1999', make: 'Ford', model: 'F-250' } },
  vendors: { ve1: { id: 've1', name: 'Parts House', phone: '509-555-0190', email: 'orders@example.com', account: 'A-1', active: true }, ve2: { id: 've2', name: 'Dealer Parts', active: true } },
  parts: { p1: { id: 'p1', desc: 'Oil filter', sku: 'OF-1', cost: 6, tracked: true, onHand: 0, reorderLevel: 0, defaultVendorId: 've1' }, p2: { id: 'p2', desc: 'Belt', sku: 'B-2', cost: 20, tracked: true, onHand: 0, reorderLevel: 4, defaultVendorId: 've1' } },
  orders: {
    o1: { id: 'o1', customerId: 'c1', vehicleId: 'v1', date: '2026-01-05', status: 'In Progress', roNo: 101, complaint: 'Squeal', labor: [{ id: 'l1', type: 'manual-labor', desc: 'Front brakes', hours: '2', rate: 125, bill: 'H' }, { id: 'l2', type: 'manual-labor', desc: 'Oil change', hours: '1', rate: 125, bill: 'H' }],
      parts: [{ id: 'x1', type: 'part', desc: 'Brake pad set', qty: '1', cost: 40, price: 66, vendorId: 've1', partNo: 'BP-9' }, { id: 'x2', type: 'part', desc: 'Front rotor', qty: '2', cost: '', price: '' }] },
    o2: { id: 'o2', customerId: 'c1', vehicleId: 'v2', date: '2026-01-05', status: 'Estimate', estimateNo: 2002, complaint: 'No start', labor: [{ id: 'm1', type: 'manual-labor', desc: 'Starter', hours: '1.5', rate: 125, bill: 'H' }], parts: [{ id: 'y1', type: 'part', desc: 'Starter motor', qty: '1', cost: 90, price: 150 }] } } });

(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (opt, db) => {
    const ctx = await b.newContext(Object.assign({ timezoneId: 'America/Los_Angeles', viewport: { width: 1366, height: 768 } }, opt || {}));
    const p = await ctx.newPage(); p.dialogs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { p.dialogs.push(d.type() + ': ' + d.message()); d.accept(); });
    if (opt && opt.isMobile) await p.addInitScript(() => { window.JZD_PHONE_PREVIEW = true; });
    await p.addInitScript(t => { if (!localStorage.getItem('jzd.shop.db')) localStorage.setItem('jzd.shop.db', t); }, JSON.stringify(db || book()));
    await p.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
    await p.goto(APP); await p.waitForFunction(() => typeof db === 'object' && db && db.orders); await p.waitForTimeout(150);
    return p;
  };
  const p = await open();
  const F = k => '.askform #af_' + k, OK = '.askform .afok';
  const gone = () => p.waitForSelector('.askform', { state: 'detached' });

  /* ---- 1. stock, at random ---- */
  const S = await p.evaluate(async () => {
    const real = { askForm, askConfirm, confirm: window.confirm };
    let seed = 1, ans = {};
    const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); };
    askForm = async cfg => { const v = {}; (cfg.fields || []).forEach(f => { if (f.type === 'copy' || f.type === 'warn') return; let x = f.key in ans ? ans[f.key] : f.value; if (f.type === 'number' || f.type === 'money') x = x === '' || x == null ? null : Number(x); v[f.key] = x == null && f.type !== 'number' && f.type !== 'money' ? '' : x; });
      return cfg.validate && cfg.validate(v) ? null : v; };
    askConfirm = async () => true; window.confirm = () => true;
    const bad = []; let steps = 0, clamps = 0, dels = 0, fits = 0;
    const sum = id => r2(db.movements.filter(m => m.partId === id && !m.offStock).reduce((s, m) => s + m.qty, 0));
    const naive = id => { let n = 0; Object.values(db.orders).forEach(o => { if (['Cancelled', 'Declined', 'Paid / Closed'].includes(o.status)) return; o.parts.forEach(x => { if (x.partId === id && !['Installed', 'Cancelled', 'Returned'].includes(x.procurement || 'Needed')) n += Number(x.qty) - (Number(x.returnedQty) || 0); }); }); return r2(n); };
    for (let run = 1; run <= 30; run++){
      seed = run * 7919; db.movements = []; db.purchaseOrders = {}; db.orders = {}; db.parts.p1.onHand = 0; settledGone.clear();
      const plenty = run % 2 === 0;               /* half the runs never run short, so nothing may be lost or invented */
      moveStock('p1', plenty ? 500 : 6, 'Initial Balance', {});
      let bought = plenty ? 500 : 6, sentBack = 0;
      const mk = () => { const id = uid('o'); db.orders[id] = shapeOrder({ id, customerId: 'c1', vehicleId: 'v1', date: '2026-01-05', status: 'In Progress', roNo: 500 + steps, labor: [], parts: [] }); return id; };
      for (let i = 0; i < 3; i++) mk();
      const log = [];
      for (let i = 0; i < 45; i++){
        steps++; ans = {};
        const ids = Object.keys(db.orders); if (!ids.length) mk();
        const id = Object.keys(db.orders)[rnd(Object.keys(db.orders).length)], o = db.orders[id], k = o.parts.length ? rnd(o.parts.length) : -1, x = o.parts[k];
        const pos = Object.values(db.purchaseOrders).filter(z => z.lines.length), po = pos.length ? pos[rnd(pos.length)] : null, pl = po && po.lines[rnd(po.lines.length)];
        const op = [0, 0, 0, 1, 1, 1, 1, 2, 3, 4, 4, 5, 6, 7, 8, 9, 10, 11, 11, 12][rnd(20)]; log.push(op + ':' + (x ? x.procurement + 'x' + x.qty : ''));
        if (op === 0){ editOrder(id); ans = { qty: 1 + rnd(4) }; await addCatalogPartToOrder('p1'); saveOrder(); }
        else if (op === 1 && x){ editOrder(id); await Promise.all([installPart(k), installPart(k)]); closeWO(); }     /* pressed twice */
        else if (op === 2 && x){ editOrder(id); ans = { to: 'stock', qty: 1 + rnd(partStillOn(x) || 1), why: 'spare' }; await returnDialog(k); closeWO(); }
        else if (op === 3 && x){ const h = partOnHand('p1'); editOrder(id); ans = { to: 'vendor', qty: 1, why: 'wrong' }; const was = partStillOn(x), fit = partState(x) === 'Installed'; await returnDialog(k); if (cur && partStillOn(cur.parts[k]) < was) sentBack += 1 - (!fit && partOnHand('p1') === h ? 1 : 0); closeWO(); }
        else if (op === 4 && x){ editOrder(id); const el = document.querySelector('#woSheet [data-k="parts"][data-i="' + k + '"][data-f="qty"]'); el.value = String(Math.max(Number(x.returnedQty) || 1, 1 + rnd(5))); el.dispatchEvent(new Event('input', { bubbles: true })); rnd(4) ? saveOrder() : closeWO(); }
        else if (op === 5 && x){ editOrder(id); delLine('parts', k); rnd(4) ? saveOrder() : closeWO(); }
        else if (op === 6 && rnd(3) === 0){ dels++; editOrder(id); await delOrder(id); if (cur) closeWO(); }
        else if (op === 7){ editOrder(id); changeStatus(['Cancelled', 'In Progress', 'Waiting on Parts'][rnd(3)]); saveOrder(); }
        else if (op === 8 && x){ editOrder(id); setPartState(k, ['Needed', 'Received', 'Cancelled'][rnd(3)]); saveOrder(); }
        else if (op === 9 && x && !partOnLivePO(x)) { ans = { ven: 've1' }; await orderPartDialog(id, x.id); }
        else if (op === 10){ ans = { ven: 've1', qty: 1 + rnd(5) }; await orderStockDialog('p1'); }
        else if (op === 11 && po){ poId = po.id; if (po.status === 'Draft' && rnd(2)) markPOOrdered(po); const got = pl.qtyReceived || 0; const over = rnd(4) === 0;
          ans = { qty: 1 + rnd(5), over }; await Promise.all([receiveLine(pl.id), receiveLine(pl.id)]); bought += (pl.qtyReceived || 0) - got; }
        else if (op === 12 && po && rnd(3) === 0){ cancelPO(po, 'x'); save(); }
        document.querySelectorAll('.toast').forEach(t => t.remove());
        if (i % 5 === 0) await new Promise(r => setTimeout(r, 0));   /* let the page breathe, as it does between real clicks */
        const h = partOnHand('p1');
        if (h < 0 || h !== sum('p1')) bad.push('run ' + run + ' step ' + i + ' op ' + op + ': on hand ' + h + ' movements ' + sum('p1') + ' ' + log.slice(-6));
        if (partCommitted('p1') !== naive('p1')) bad.push('run ' + run + ' op ' + op + ': committed ' + partCommitted('p1') + ' should be ' + naive('p1'));
        if (bad.length > 5) break;
      }
      if (db.movements.some(m => /below zero/.test(m.note))) clamps++; fits += db.movements.filter(m => m.type === 'Assigned/Consumed').length;
      if (plenty){
        const onCars = Object.values(db.orders).reduce((s, o) => s + o.parts.reduce((t, x) => t + (partState(x) === 'Installed' ? partStillOn(x) : 0), 0), 0);
        if (r2(partOnHand('p1') + onCars + sentBack) !== r2(bought)) bad.push('run ' + run + ': bought ' + bought + ' but shelf ' + partOnHand('p1') + ' + fitted ' + onCars + ' + sent back ' + sentBack);
      }
      if (bad.length > 5) break;
    }
    askForm = real.askForm; askConfirm = real.askConfirm; window.confirm = real.confirm;
    return { bad, steps, clamps, dels, fits };
  });
  check('1. ' + S.steps + ' random receipts, fittings, returns, deletions and edits: on hand is always the sum of its movements, never negative, and committed follows the tickets', !S.bad.length && S.clamps > 3 && S.dels > 10, JSON.stringify(S));

  await p.evaluate(b2 => { localStorage.setItem('jzd.shop.db', b2); dirty = false; }, JSON.stringify(book())); await p.reload(); await p.waitForTimeout(250);
  const St = await p.evaluate(async () => {
    window.confirm = () => true;
    moveStock('p1', 10, 'Initial Balance', {});
    const o = db.orders.o1, line = { id: 'z1', type: 'part', partId: 'p1', desc: 'Oil filter', qty: '2', cost: 6, price: 12, procurement: 'Received' };
    o.parts.push(line); const out = {};
    editOrder('o1'); await installPart(2); out.fitted = partOnHand('p1');
    const q = v => { const el = document.querySelector('#woSheet [data-k="parts"][data-i="2"][data-f="qty"]'); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    q('5'); closeWO(); out.notSaved = partOnHand('p1');
    editOrder('o1'); q('3'); saveOrder(); out.changed = partOnHand('p1');
    const copy = JSON.parse(JSON.stringify(db.orders.o1));
    askConfirm = async () => true; editOrder('o1'); await delOrder('o1'); out.deleted = partOnHand('p1'); out.note = db.movements.slice(-1)[0].note;
    db.orders.o1 = copy; save(); out.undone = partOnHand('p1'); save(); out.steady = partOnHand('p1');
    return out;
  });
  check('2. changing a fitted quantity moves the difference, only when saved; deleting the ticket puts it back; undoing the delete takes it again', St.fitted === 8 && St.notSaved === 8 && St.changed === 7 && St.deleted === 10 && /ticket deleted/.test(St.note) && St.undone === 7 && St.steady === 7, JSON.stringify(St));

  /* ---- 3. purchase orders ---- */
  await p.evaluate(b2 => { localStorage.setItem('jzd.shop.db', b2); dirty = false; }, JSON.stringify(book())); await p.reload(); await p.waitForTimeout(250);
  await p.evaluate(() => { partsTab = 'order'; go('parts'); });
  const T1 = await p.evaluate(() => ({ text: document.querySelector('#app').innerText, on: [...document.querySelectorAll('#app input[type=checkbox]')].map(x => x.getAttribute('aria-label') + ':' + x.checked) }));
  check('3. To order gathers every part still to buy, by vendor, with low stock; work not approved starts unticked', /Parts House/.test(T1.text) && /No vendor picked/i.test(T1.text) && /Not approved yet/.test(T1.text) && T1.on.includes('Order Starter motor:false') && T1.on.includes('Order Brake pad set:true') && T1.on.includes('Order Belt:true') && /WBSWD93508PY12345/.test(T1.text), JSON.stringify(T1));
  await p.click('button:has-text("Add 2 to a purchase order")');
  const warn = await p.$eval('.askform', e => e.innerText);
  await p.click('.askform .afcancel'); await gone();
  const none = await p.evaluate(() => Object.keys(db.purchaseOrders).length);
  await p.click('button:has-text("Add 2 to a purchase order")'); await p.check(F('yes')); await p.click(OK); await gone();
  const T2 = await p.evaluate(() => { const po = Object.values(db.purchaseOrders)[0], x = db.orders.o1.parts[0]; return { n: Object.keys(db.purchaseOrders).length, lines: po.lines.map(l => l.qty + ' ' + l.desc), linked: x.poId === po.id, fit: x.fitVerified, left: orderNeeds().map(n => n.key) }; });
  check('4. ordering a part nobody checked warns with the VIN to copy, Cancel orders nothing, and ticking it records who and how', /Fitment is not checked/i.test(warn) && /WBSWD93508PY12345/.test(warn) && /Copy/.test(warn) && none === 0 && T2.n === 1 && T2.lines.join() === '1 Brake pad set,8 Belt' && T2.linked && T2.fit && T2.fit.at && T2.fit.by === 'Zack' && T2.fit.how && !T2.left.includes('xx1') && !T2.left.includes('pp2'), JSON.stringify([warn, none, T2]));
  await p.evaluate(() => openPO(Object.keys(db.purchaseOrders)[0]));
  await p.click('button:has-text("Copy as text")');
  const txt = await p.inputValue('#po_text'); await p.click('#recSheet button:has-text("Close")');
  check('5. the PO as text carries the vendor, account, quantities, vehicle and VIN, and no customer name or selling price', /To: Parts House/.test(txt) && /Account: A-1/.test(txt) && /1 x Brake pad set {2}\(part # BP-9\)/.test(txt) && /for 2008 BMW M3, VIN WBSWD93508PY12345/.test(txt) && !/Sample Customer/.test(txt) && !/66|\$/.test(txt), txt);
  await p.click('button:has-text("Mark ordered")');
  await p.click('.toolbar button:has-text("Receive…")');
  const pads = await p.evaluate(() => Object.values(db.purchaseOrders)[0].lines.map(l => l.id));
  await p.fill(F(pads[0]), '5'); await p.click(OK);
  const over = await p.$eval('.askform .aferr', e => e.textContent);
  await p.fill(F(pads[0]), '0'); await p.fill(F(pads[1]), '3'); await p.fill(F('ref'), 'PS-7');
  await p.evaluate(() => { const f = document.querySelector('.askform form'); f.requestSubmit(); f.requestSubmit(); }); await gone();
  const R1 = await p.evaluate(() => { const po = Object.values(db.purchaseOrders)[0]; return { st: po.status, ref: po.ref, got: po.lines.map(l => l.qtyReceived), hand: partOnHand('p2'), pad: db.orders.o1.parts[0].procurement, moves: db.movements.length }; });
  check('6. receiving on one form: too many is refused, part of a delivery stays open, and a double press receives once', /enter 0 to 1/.test(over) && R1.st === 'Partially Received' && R1.ref === 'PS-7' && R1.got.join() === '0,3' && R1.hand === 3 && R1.pad === 'Ordered' && R1.moves === 1, JSON.stringify([over, R1]));
  await p.click('button:has-text("Cancel PO")'); await p.fill(F('why'), 'too slow'); await p.click(OK); await gone();
  const C1 = await p.evaluate(() => { const po = Object.values(db.purchaseOrders)[0], x = db.orders.o1.parts[0]; const r = receivePOLine(po, po.lines[0], 1, {}); return { st: po.status, x: x.procurement, poId: x.poId, back: orderNeeds().some(n => n.key === 'xx1'), r, hand: partOnHand('p2'), btn: document.querySelectorAll('#app td button').length, total: poTotal(po) }; });
  check('7. cancelling a PO sends its missing parts back to To order, keeps what arrived, and nothing can be received on it', C1.st === 'Cancelled' && C1.x === 'Needed' && !C1.poId && C1.back && C1.r === null && C1.hand === 3 && C1.btn === 0 && C1.total === 60, JSON.stringify(C1));
  const L = await p.evaluate(() => { const po = newPO('ve1'); const d = new Date(); d.setDate(d.getDate() - 3); addPOLine(po, { desc: 'Late thing', qty: 1, expected: whenLocal(d.toISOString()).slice(0, 10), orderId: 'o1', roLineId: 'zz' }); const nd = addPOLine(po, { desc: 'Future thing', qty: 1, expected: '2999-01-01' }); const draft = expectedLines().length; markPOOrdered(po); partsTab = 'order'; go('parts'); return { draft, n: expectedLines().length, text: document.querySelector('#app').innerText }; });
  check('8. expected today or overdue lists what was really ordered and says how late it is', L.draft === 0 && L.n === 1 && /3 days late/.test(L.text) && !/Future thing/.test(L.text), JSON.stringify(L).slice(0, 500));

  /* ---- order, core and return from the ticket ---- */
  await p.evaluate(() => { editOrder('o1'); });
  const x2 = async () => p.evaluate(() => { const i = cur.parts.findIndex(x => x.id === 'x2'); return document.querySelectorAll('#partsRows .lineblk')[i].innerText; });
  await p.evaluate(() => { orderPartDialog(null, 'x2'); orderPartDialog(null, 'x2'); });
  const forms = await p.$$eval('.askform', x => x.length);
  await p.click(OK); const need = await p.$eval('.askform .aferr', e => e.textContent);
  await p.selectOption(F('ven'), 've2'); await p.fill(F('partNo'), 'R-55'); await p.fill(F('cost'), '$1,060.50'); await p.fill(F('expected'), '2026-02-01'); await p.check(F('fit')); await p.click(OK); await gone();
  const O2 = await p.evaluate(() => { const x = db.orders.o1.parts.find(q => q.id === 'x2'); return { x, lines: Object.values(db.purchaseOrders).filter(z => z.vendorId === 've2').map(z => z.lines.length), badge: fitOk(db.orders.o1, x) }; });
  check('9. ordering from a ticket is one form, opens once on a double click, asks for the vendor, reads "$1,060.50", and prices a part nobody had priced', forms === 1 && /Vendor is needed/.test(need) && O2.x.cost === 1060.5 && O2.x.price === 1590.75 && O2.x.expected === '2026-02-01' && O2.x.vendor === 'Dealer Parts' && O2.lines.join() === '1' && O2.badge && /Fits this VIN/.test(await x2()), JSON.stringify([forms, need, O2, await x2()]));
  const lapse = await p.evaluate(() => { const o = JSON.parse(JSON.stringify(db.orders.o1)), x = o.parts.find(q => q.id === 'x2'); x.partNo = 'R-56'; const byPart = fitOk(o, x); x.partNo = 'R-55'; db.vehicles.v1.vin = 'WBSWD93508PY99999'; const byVin = fitOk(o, x); db.vehicles.v1.vin = 'WBSWD93508PY12345'; return { byPart, byVin, now: fitOk(o, x) }; });
  check('10. a fitment check lapses when the part number or the VIN changes', !lapse.byPart && !lapse.byVin && lapse.now, JSON.stringify(lapse));
  await p.evaluate(() => { const x = cur.parts.find(q => q.id === 'x1'); x.core = { required: true, charge: 35, status: 'Core Due', expectedCredit: null, actualCredit: null, at: null }; coreDialog(cur.parts.indexOf(x)); });
  await p.selectOption(F('status'), 'Core Credit Received'); await p.click(OK); const coreMsg = await p.$eval('.askform .aferr', e => e.textContent);
  await p.fill(F('actual'), '30'); await p.click(OK); await gone();
  const core = await p.evaluate(() => db.orders.o1.parts.find(q => q.id === 'x1').core);
  check('11. a core is one form with its places in a list', /How much credit/.test(coreMsg) && core.status === 'Core Credit Received' && core.actualCredit === 30 && core.expectedCredit === 35, JSON.stringify([coreMsg, core]));
  await p.click('#woSheet button:has-text("+ From catalog")'); await p.fill('.askform .apq', 'belt'); await p.keyboard.press('Enter'); await p.fill(F('qty'), '2'); await p.keyboard.press('Enter'); await gone();
  const added = await p.evaluate(() => { const x = cur.parts[cur.parts.length - 1]; return [x.desc, x.qty, x.partId, x.procurement]; });
  check('12. a part is found by typing and Enter, not by a number from a list', added.join() === 'Belt,2,p2,Received', JSON.stringify(added));
  /* the ticket is closed under an open form */
  await p.evaluate(() => { returnDialog(0); }); await p.fill(F('why'), 'wrong side'); await p.evaluate(() => { saveOrder(); }); await p.click(OK); await gone();
  const late = await p.evaluate(() => ({ cur: cur === null, st: db.orders.o1.parts[0].procurement, back: db.orders.o1.parts[0].returnedQty }));
  check('13. a ticket closed while a form is open still gets the answer, in the saved ticket', late.cur && late.st === 'Returned' && late.back === 1, JSON.stringify(late));

  /* ---- the clock ---- */
  const K = await p.evaluate(() => {
    const at = (d, h, m) => new Date(2026, 0, d, h, m || 0).toISOString(), o = db.orders.o1, [l1, l2] = o.labor, out = {};
    db.timeSessions = [];
    jobStart(o, l1, 'Zack', { at: at(12, 22) }); jobPause(o, l1, { at: at(13, 2) }); jobPause(o, l1, { at: at(13, 3) });
    out.job = clockHours(o, l1); out.mon = techClockBetween('Zack', '2026-01-12', '2026-01-12'); out.tue = techClockBetween('Zack', '2026-01-13', '2026-01-13'); out.both = techClockBetween('Zack', '2026-01-12', '2026-01-13');
    /* two devices, each offline, both started him */
    db.timeSessions.push({ id: 'a', orderId: 'o1', lineId: 'l1', tech: 'Zack', start: at(14, 9), end: at(14, 11) }, { id: 'b', orderId: 'o1', lineId: 'l2', tech: 'Zack', start: at(14, 10), end: at(14, 12) });
    out.twice = techClockBetween('Zack', '2026-01-14', '2026-01-14');
    db.timeSessions.push({ id: 'c', orderId: 'o1', lineId: 'l2', tech: 'Sam', start: at(15, 12), end: at(15, 9) });
    out.back = [clockHours(o, l2, 'Sam'), techClockBetween('Sam', '2026-01-15', '2026-01-15')];
    /* done while on hold */
    l2.jobState = 'Not Started'; jobStart(o, l2, 'Zack', { at: at(16, 9) }); setHold(o, l2, 'Waiting Parts', '', 'Zack', at(16, 10)); jobFinish(o, l2, { at: at(16, 17) });
    out.held = [r2(sessionsFor(o, l2).filter(s => s.start === at(16, 9)).reduce((t, s) => t + hrs(sessionMs(s)), 0)), l2.hold, jobPause(o, l2, {}), jobState(l2)];
    /* 5 pm in Spokane is already tomorrow in Greenwich */
    out.day = dayOf(at(16, 17)); out.sold = shopWorkload('2026-01-16').soldCompletedToday;
    /* handed to somebody else, and a ticket cancelled, with the clock running */
    jobStart(o, l1, 'Zack', {}); assignJob(o, l1, 'Sam'); out.handed = [openSessionsOf('Zack').length, jobState(l1), l1.tech];
    jobStart(o, l1, 'Sam', {}); setStatus(o, 'Cancelled'); out.dead = db.timeSessions.filter(s => !s.end).length; setStatus(o, 'In Progress');
    return out;
  });
  check('14. a timer over midnight is split between the days, and pausing twice or a second overlapping timer adds nothing', K.job === 4 && K.mon === 2 && K.tue === 2 && K.both === 4 && K.twice === 3, JSON.stringify(K));
  check('15. a clock that went backwards counts nothing, and hold time is not work time', K.back.join() === '0,0' && K.held[0] === 1 && K.held[1] === null && K.held[2] === false && K.held[3] === 'QC Required', JSON.stringify(K));
  check('16. a job finished at 5 pm belongs to that day in Spokane', K.day === '2026-01-16' && K.sold === 1, JSON.stringify(K));
  check('17. handing a job over or cancelling the ticket stops the running clock', K.handed.join() === '0,Paused,Sam' && K.dead === 0, JSON.stringify(K));

  await p.evaluate(() => { db.timeSessions = []; const o = db.orders.o1, l = o.labor[0]; l.jobState = 'Not Started'; l.tech = 'Zack'; jobStart(o, l, 'Zack', { at: new Date(Date.now() - 20 * 36e5).toISOString() }); floorTab = 'board'; go('board'); });
  await p.click('button:has-text("Fix the time…")');
  const end = await p.evaluate(() => dtInput(new Date(Date.now() - 17 * 36e5).toISOString()));
  await p.fill(F('end'), end); await p.click(OK); const why = await p.$eval('.askform .aferr', e => e.textContent);
  await p.fill(F('reason'), 'forgot to stop it at closing'); await p.click(OK); await gone();
  const X = await p.evaluate(() => { const s = db.timeSessions[0], l = db.orders.o1.labor[0]; return { h: Math.round(hrs(sessionMs(s)) * 10) / 10, was: s.was, st: jobState(l), sold: lineHours(l), audit: db.audit.slice(-1)[0], banner: /TIMER LEFT/.test(document.querySelector('#app').innerText) }; });
  check('18. a forgotten timer is corrected with a reason; what the clock said is kept, it is in the audit trail, and sold hours do not move', /Why is needed/.test(why) && X.h === 3 && X.was[0].end === null && X.was[0].reason === 'forgot to stop it at closing' && X.st === 'Paused' && Number(X.sold) === 2 && X.audit.action === 'time-corrected' && !X.banner, JSON.stringify(X));
  const orphan = await p.evaluate(async () => { const ask = askConfirm; askConfirm = async () => true; jobStart(db.orders.o2, db.orders.o2.labor[0], 'Sam', {}); window.confirm = () => true; editOrder('o2'); const c = JSON.stringify(db.orders.o2); await delOrder('o2'); askConfirm = ask; const n = db.timeSessions.filter(s => !s.end).length; db.orders.o2 = JSON.parse(c); return n; });
  check('19. deleting a ticket stops its running timer', orphan === 0, orphan);

  /* ---- the board ---- */
  await p.evaluate(() => { const o = db.orders.o1; o.labor.forEach(l => { l.jobState = 'Not Started'; l.tech = ''; l.hold = null; }); o.parts = []; o.checkin = { at: new Date(Date.now() - 3 * 864e5).toISOString(), by: 'Zack', damage: [] }; db.orders.o2.checkin = { at: new Date().toISOString(), by: 'Zack', damage: [] }; save(); go('board'); });
  await p.click('.kcard:has-text("RO-101") button:has-text("Move / assign")');
  await p.click('.askform button[data-v="start"]'); await p.selectOption(F('tech'), 'Sam'); await p.selectOption(F('bay'), 'Bay 2'); await p.click('.askform button[data-v="Urgent"]');
  await p.fill(F('promised'), await p.evaluate(() => dtInput(new Date(Date.now() - 36e5).toISOString()))); await p.click(OK); await gone(); await p.waitForTimeout(80);
  const Q = await p.evaluate(() => { const o = db.orders.o1; return { tech: o.labor.map(l => l.tech), bay: o.bay, pri: o.priority, run: openSessionsOf('Sam').length, iso: /Z$/.test(o.promisedAt), col: boardColumn(o), card: [...document.querySelectorAll('.kcard')].find(c => /RO-101/.test(c.innerText)).innerText }; });
  check('20. one form on a card starts the job, assigns, bays, prioritises and promises; the card shows days here and is flagged overdue', Q.tech.join() === 'Sam,Sam' && Q.bay === 'Bay 2' && Q.pri === 'Urgent' && Q.run === 1 && Q.iso && Q.col === 'IN PROGRESS' && /OVERDUE/.test(Q.card) && /3d/.test(Q.card), JSON.stringify(Q));
  const big = await p.evaluate(() => { for (let i = 0; i < 40; i++) db.orders['n' + i] = shapeOrder({ id: 'n' + i, customerId: 'c1', vehicleId: 'v' + (i % 2 + 1), date: '2026-01-05', status: i % 3 ? 'Approved' : 'Awaiting Approval', estimateNo: 3000 + i, labor: [{ id: 'nl' + i, desc: 'Job', hours: '1', rate: 125, bill: 'H' }], parts: [] });
    renderBoard(); const c = document.querySelector('.kcol[data-col="READY TO WORK"] .kbody'); c.scrollTop = 900; const before = c.scrollTop; renderBoard(); const c2 = document.querySelector('.kcol[data-col="READY TO WORK"] .kbody');
    return { before, after: c2.scrollTop, page: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, own: c2.scrollHeight > c2.clientHeight }; });
  check('21. with 40 cars each column scrolls by itself, a redraw keeps its place, and the page fits 1366', big.own && big.before === 900 && big.after === 900 && big.page < 1300 && big.w <= 1366, JSON.stringify(big));

  /* ---- maintenance, bays, deliver ---- */
  await p.evaluate(() => { for (let i = 0; i < 40; i++) delete db.orders['n' + i]; db.settings.maintItems = [{ id: 'mi', name: 'Coolant', miles: 30000, months: 24, match: 'coolant' }]; recordPastService('v1', 'mi'); });
  await p.fill(F('date'), '2025-05-05'); await p.click(OK); const src = await p.$eval('.askform .aferr', e => e.textContent); await p.fill(F('source'), 'Receipt'); await p.fill(F('mileage'), '80,500'); await p.click(OK); await gone();
  const mr = await p.evaluate(() => db.maintenance.records.slice(-1)[0]);
  check('22. past service needs a source, takes a real date and reads "80,500"', /Where this comes from is needed/.test(src) && mr.date === '2025-05-05' && mr.mileage === '80500', JSON.stringify([src, mr]));
  await p.evaluate(() => { const o = db.orders.o1; moveStock('p1', 5 - partOnHand('p1'), 'Manual Adjustment', {}); o.parts = [{ id: 'w1', type: 'part', partId: 'p1', desc: 'Oil filter', qty: '2', cost: 6, price: 12, procurement: 'Received' }]; floorDeliver('o1'); });
  const dw = await p.$eval('.askform', e => e.innerText); await p.click(OK); await gone();
  const D = await p.evaluate(() => ({ hand: partOnHand('p1'), st: db.orders.o1.parts[0].procurement, bay: db.orders.o1.bay, open: db.timeSessions.filter(s => !s.end).length }));
  check('23. delivering a car warns of unfinished jobs and takes its unfitted shelf parts off the count', /not finished/.test(dw) && /2 × Oil filter/.test(dw) && D.hand === 3 && D.st === 'Installed' && !D.bay && D.open === 0, JSON.stringify([dw, D]));
  await p.evaluate(() => editPart('p1')); await p.fill('#p_cost', 'abc'); await p.click('#p_save'); const badCost = await p.innerText('#toasts'); await p.fill('#p_cost', '$1,250.00'); await p.click('#p_save');
  const cost = await p.evaluate(() => db.parts.p1.cost);
  check('24. a part cost that is not a number is refused, and "$1,250.00" is read as 1250', /Cost is not a number/.test(badCost || '') && cost === 1250, JSON.stringify([badCost, cost]));
  check('25. nothing here asks for typed answers in a browser box any more', !p.dialogs.some(d => /^prompt/.test(d)), JSON.stringify(p.dialogs));

  /* ---- the phone ---- */
  const db2 = book(); db2.orders.o1.labor[0].tech = 'Zack'; for (let i = 0; i < 12; i++) db2.orders['q' + i] = { id: 'q' + i, customerId: 'c1', vehicleId: 'v2', date: '2026-01-0' + (i % 4 + 1), status: 'Approved', estimateNo: 4000 + i, complaint: 'x', labor: [], parts: [] };
  const ph = await open({ ...devices['iPhone 13'] }, db2);
  const H = await ph.evaluate(() => ({ tel: (document.querySelector('[data-order="o1"] a[href^="tel:"]') || {}).href, sms: (document.querySelector('[data-order="o1"] a[href^="sms:"]') || {}).href, w: document.documentElement.scrollWidth <= 390,
    small: [...document.querySelectorAll('.phonehome button,.phonehome a')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 40).map(x => x.innerText) }));
  check('26. the phone can call and text the customer, nothing is wider than the screen, and nothing is too small to press', H.tel === 'tel:5095550101' && H.sms === 'sms:5095550101' && H.w && !H.small.length, JSON.stringify(H));
  await ph.selectOption('.phoneme select', 'Zack');
  await ph.click('[data-order="o1"] .phonejob:has-text("Front brakes") button:has-text("START")');
  const n1 = await ph.$eval('.phonenow', e => e.innerText);
  await ph.click('.phonenow button:has-text("COMPLETE")'); await ph.fill(F('work'), 'Pads and rotors'); await ph.click(OK); await ph.waitForSelector('.askform', { state: 'detached' });
  await ph.click('[data-order="o1"] button:has-text("ADD NOTE")'); await ph.fill(F('text'), 'Wheel lock is in the glovebox'); await ph.click(OK); await ph.waitForSelector('.askform', { state: 'detached' });
  const P = await ph.evaluate(() => { const o = db.orders.o1; return { st: jobState(o.labor[0]), work: o.labor[0].workPerformed, open: db.timeSessions.filter(s => !s.end).length, note: o.internalNotes, pub: o.notes || '' }; });
  check('27. from the phone: start, finish with what was done, and a shop-only note', /On the clock/.test(n1) && P.st === 'QC Required' && P.work === 'Pads and rotors' && P.open === 0 && /Zack: Wheel lock/.test(P.note) && !P.pub, JSON.stringify([n1, P]));
  await ph.evaluate(() => window.scrollTo(0, 1500)); await ph.waitForTimeout(120);
  const top = await ph.evaluate(async () => { const y0 = window.scrollY; openInspection('o1'); await new Promise(r => setTimeout(r, 100)); const y1 = window.scrollY; window.scrollTo(0, 3000); await new Promise(r => setTimeout(r, 100)); const bar = document.querySelector('.iprogress').getBoundingClientRect(), head = document.querySelector('header').getBoundingClientRect();
    const y2 = window.scrollY; const row = [...document.querySelectorAll('.irow')].find(r => r.getBoundingClientRect().top > 200); const key = row.dataset.rowkey, all = document.querySelectorAll('.irow').length; const other = [...document.querySelectorAll('.irow')].pop(); row.querySelector('.sbtn').click(); await new Promise(r => setTimeout(r, 50));
    const same = document.contains(other), y3 = window.scrollY; const st = db.inspections[inspId].items[key].state, done = document.querySelector('#inspProgress').textContent, small = [...document.querySelectorAll('.sbtn')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 44).length;
    backToOrder('o1'); await new Promise(r => setTimeout(r, 100)); const y4 = window.scrollY; openInspection('o1'); await new Promise(r => setTimeout(r, 100));
    return { y0, y1, y2, y3, y4, y5: window.scrollY, under: bar.top - head.bottom, h: bar.height, st, done, same, all, small, w: document.documentElement.scrollWidth, iw: innerWidth }; });
  check('28. an inspection opens at its top, its count stays under the header, a tap changes one row without moving the page, and coming back finds the same place', top.y0 > 1000 && top.y1 === 0 && Math.abs(top.under) <= 2 && top.h < 70 && top.y3 === top.y2 && top.same && top.st !== 'Not Inspected' && /^1 \//.test(top.done) && !top.small && top.y4 === top.y0 && top.y5 === top.y2 && top.w <= 390, JSON.stringify(top));

  check('29. no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(failures.length ? '\n' + failures.length + ' FAILED' : '\nall passed');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error('test stopped:', e); process.exit(1); });

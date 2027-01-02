/* 2.12: what two reviewers found in the finished version. A price once quoted is
   the price, a shelf is corrected once, a new owner is not told the old owner's
   business, and the keyboard goes where the screen goes. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const KEY = 'jzd.shop.db';
const iso = n => new Date(Date.now() + n * 864e5).toISOString();
const day = n => { const t = new Date(Date.now() + n * 864e5), p = x => String(x).padStart(2, '0'); return t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(t.getDate()); };
const T = (id, no, status, more) => Object.assign({ id, customerId: 'c1', vehicleId: 'v1', date: day(-3), status, roNo: no, labor: [], parts: [], extras: [], payments: [], history: [] }, more);
const L = (id, desc, more) => Object.assign({ id, type: 'manual-labor', desc, hours: '1', rate: 125, bill: 'H', rateSource: 'shop', source: 'MANUAL' }, more);
const BOOK = {
  settings: { shopName: 'Werksform', laborRate: 125, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, partsMarkup: 40, nextInvoice: 1010, nextEstimate: 30, nextRO: 20, nextPO: 105, techs: ['Sam'], lastTech: '', markupMatrix: [], fees: [] },
  customers: { c1: { id: 'c1', name: 'Dale Hansen', phone: '509-555-0142' }, c2: { id: 'c2', name: 'Priya Rao', phone: '509-555-0177' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2004', make: 'BMW', model: 'M3', vin: '', plate: 'E46' } },
  orders: {
    o1: T('o1', 11, 'Estimate', { labor: [L('l1', 'Wheel bearing')] }),
    o2: T('o2', 12, 'Completed', { labor: [L('l2', 'Rotate tires')] }),
    o3: T('o3', 13, 'Invoiced', { invoiceNo: 1001, finalized: { at: iso(-3), taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 125, calc: 2 }, labor: [L('l3', 'Diagnosis')], parts: [{ id: 'q3', type: 'part', desc: 'Relay', qty: '1', cost: 5, price: 9, procurement: 'Received' }] })
  },
  recommendations: { r1: { id: 'r1', vehicleId: 'v1', orderId: 'o1', desc: 'Rear shocks', status: 'Declined', amount: 480, custNote: 'Waiting on a bonus', at: iso(-40), decidedAt: iso(-40), severity: 'Needs Attention' } },
  parts: { p1: { id: 'p1', sku: 'A', desc: 'Pad set', cost: 60, price: 100, onHand: 5, tracked: true, active: true, reorderLevel: 0, bin: 'A1' }, p2: { id: 'p2', sku: 'B', desc: 'Filter', cost: 10, price: 20, onHand: 5, tracked: true, active: true, reorderLevel: 0, bin: 'A1' } },
  vendors: { ve1: { id: 've1', name: 'FCP', active: true } },
  projects: { b1: { id: 'b1', name: 'S54 build', customerId: 'c1', vehicleId: 'v1', state: 'On hold', createdAt: iso(-30), stages: [{ id: 's1', name: 'Teardown', state: 'Not started' }], log: [], decisions: [] } },
  movements: [], catalog: { labor: {}, parts: {}, overrides: {}, disabled: {} }, audit: []
};

(async () => {
  const failures = []; let n = 0;
  const check = (name, ok, detail) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(detail))); if (!ok) failures.push(name); };
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  const open = async () => { await page.goto(APP); await page.evaluate(([k, b]) => { window.onbeforeunload = null; localStorage.clear(); localStorage.setItem(k, b); }, [KEY, JSON.stringify(BOOK)]); await page.reload(); await page.waitForFunction(() => typeof db !== 'undefined' && !!db.orders.o1); };
  const wait = ms => page.waitForTimeout(ms || 70), db = (f, a) => page.evaluate(f, a), ok = async () => { await page.click('.askform .afok'); await wait(); };
  const toasts = () => db(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | '));
  let r;

  /* ---- a quoted price stays the price ---- */
  await open();
  r = await db(() => { const seed = SEED.find(s => !isFixed(s)); const o = Object.assign(JSON.parse(JSON.stringify(db.orders.o2)), { id: 'ox', labor: [], parts: [] }); db.orders.ox = o;
    requestedToOrder(o, { requested: [{ id: 'a', desc: 'Rear shocks', amount: 480, fixed: true }, { id: 'b', serviceId: seed.id, desc: seed.svc, amount: 333, fixed: true }, { id: 'c', desc: 'Typed work', amount: 250 }] });
    return { b: o.labor.map(l => [l.bill, r2(lineAmount(l, o))]), t: orderTotals(o).subtotal }; });
  check('planned work arrives on the ticket at the price it was planned at, not re-worked from today\'s rate', r.b[0].join() === 'F,480' && r.b[1].join() === 'F,333' && r.b[2].join() === 'H,250' && r.t === 1063, r);
  await db(() => { fuPlanBook('v1', 'later'); }); await wait();
  r = await db(() => (apptDraft.requested || []).map(x => [x.amount, x.fixed]));
  check('booking from the plan carries the price with it', JSON.stringify(r) === '[[480,true]]', r);

  /* ---- a shelf is put right once ---- */
  await open();
  r = await db(async () => { stockCounts().k = { id: 'k', name: 'A1', state: 'Open', createdAt: new Date().toISOString(), lines: { p1: { counted: '3', book: 5, at: new Date(Date.now() - 6e4).toISOString() }, p2: { counted: '4', book: 5, at: new Date(Date.now() - 6e4).toISOString() } } };
    moveStock('p1', -2, 'Manual Adjustment', { note: 'by hand' }); go('parts'); countApply('k'); return 1; }); await wait(); await ok();
  r = await db(() => [db.parts.p1.onHand, db.parts.p2.onHand]);
  check('a part corrected by hand after it was counted is not corrected twice', r.join() === '3,4', r);
  check('and the count says it was left alone', /1 left alone/.test(await toasts()), await toasts());

  /* ---- a car changes hands ---- */
  await open();
  await db(() => { fuDb().f1 = { id: 'f1', createdAt: new Date().toISOString(), customerId: 'c1', vehicleId: 'v1', outcome: 'no', covers: [{ id: 'mnt|v1|x|start', kind: 'maintenance', until: 'never' }, { id: 'gon|cOLD|2026-01-02', kind: 'gone', until: 'never' }] }; });
  r = await db(() => [...fuHiddenKeys(todayStr())]);
  check('an answer survives two customers being merged', r.indexOf('gon|c1|2026-01-02') >= 0 && r.indexOf('mnt|v1|x|start') >= 0, r);
  await db(() => { changeOwner('v1'); }); await wait(); await page.selectOption('#af_to', 'c2');
  const offered = await page.locator('#af_builds').isChecked(); await ok();
  r = await db(() => ({ b: db.projects.b1.customerId, hid: [...fuHiddenKeys(todayStr())], p: fuPlan('v1').items.map(x => [x.price, x.note, x.why]) }));
  check('the build goes with the car when the owner changes', offered && r.b === 'c2', r);
  check('what the old owner said about service does not silence the new one', r.hid.indexOf('mnt|v1|x|start') < 0, r.hid);
  check('the new owner\'s plan has the work but not the old owner\'s note or price', r.p.length === 1 && r.p[0][0] == null && r.p[0][1] === '' && /earlier owner/.test(r.p[0][2]), r.p);
  await page.click('.toast button'); await wait();
  check('Undo gives the car and the build back', await db(() => db.vehicles.v1.customerId + db.projects.b1.customerId) === 'c1c1');

  /* ---- finishing a build and changing your mind ---- */
  await db(() => { openBuild('b1'); finishBuild('b1'); }); await wait(); await ok(); await page.click('.toast button'); await wait();
  check('undoing Finish puts a build back on hold', await db(() => db.projects.b1.state) === 'On hold');
  await page.selectOption('[data-stage="s1"] select', 'In progress'); await wait();
  check('changing a stage leaves the keyboard on that stage', await db(() => !!document.activeElement.closest('[data-stage="s1"]')));

  /* ---- freight already shared out ---- */
  await open();
  r = await db(() => { const po = newPO('ve1'); addPOLine(po, { partId: 'p1', desc: 'Pad set', qty: 4, unitCost: 60 }); markPOOrdered(po); receivePOLine(po, po.lines[0], 2, {}); po.freight = 10; poFreightApply(po, 10); const one = db.parts.p1.cost;
    receivePOLine(po, po.lines[0], 2, {}); window.__po = po.id; poAfterReceive(po.id); return [one, db.parts.p1.cost]; }); await wait();
  await page.click('.askform .afcancel'); await wait();
  check('leaving out new freight keeps what was already shared: 10 over 2, then over 4', r[0] === 65 && r[1] === 62.5 && await db(() => db.parts.p1.cost) === 62.5, r);
  await db(() => { const po = newPO('ve1'); addPOLine(po, { desc: 'Relay', qty: 1, unitCost: 5 }); openPO(po.id); }); await wait();
  check('a draft order does not say its lines are ordered', /Not ordered yet/.test(await page.innerText('#app')));

  /* ---- what a copy keeps, what an approval does ---- */
  r = await db(() => { const c = copyLines([{ id: 'z', type: 'manual-labor', desc: 'Mount', quoteId: 'Q' }], [{ id: 'y', type: 'tire', desc: 'Tire', quoteId: 'Q' }]); return c.labor[0].quoteId + c.parts[0].quoteId; });
  check('a copied tire quote is still one quote', r === 'QQ', r);
  r = await db(() => { const o = shapeOrder(db.orders.o1) || db.orders.o1; recordAuthorization(o, 'Approved', 'Dale', 'Phone', orderTotals(o).total, ''); const a = o.status; jobStart(o, o.labor[0], 'Sam'); return [a, o.status]; });
  check('approving an estimate approves the ticket, and starting work says so', r.join() === 'Approved,In Progress', r);

  /* ---- quality control does not vouch for what nobody wrote down ---- */
  await db(() => openQC('o1', 'l1')); await wait(); await page.click('text=Everything passes'); await wait();
  r = await db(() => qcDraft.states);
  check('"Everything passes" leaves torque and the road test to a person', r.visual === 'Pass' && !r.torque && !r.roadtest, r);
  check('and says so', /road test and wheels torqued/.test(await toasts()), await toasts());
  await db(() => closeRec());

  /* ---- the same cars counted everywhere ---- */
  r = await db(() => { go('schedule'); const n = +document.querySelector('#app .card:last-child .muted').textContent; return [n, vals(db.orders).filter(carInShop).length, vals(db.orders).filter(onFloor).length, boardColumn(db.orders.o2), healthWaiting().length]; });
  check('the schedule, the board and the dashboard agree on what is in the shop', r[0] === r[1] && r[1] === r[2] && r[3] === 'READY FOR PICKUP', r);
  check('a finished ticket has nothing waiting to be fitted', r[4] === 0, r);

  /* ---- printing a report ---- */
  await db(() => { window.print = () => {}; go('reports'); }); await wait();
  r = await db(() => { const id = Object.keys(repTables).find(k => repTables[k].rows.length); if (!id) return 'none'; repPrint([id]); const b = document.querySelector('#printArea .wf-band'); return !!b.querySelector('svg rect') && b.lastElementChild.innerText !== undefined; });
  check('a printed report has the black band behind its white heading', r === true, r);

  /* ---- the keyboard ---- */
  await db(() => { go('customers'); }); await wait(); await page.locator('#app button').first().focus();
  await db(() => { window.__from = document.activeElement; editOrder('o1'); }); await wait();
  const inside = () => db(() => !!document.activeElement.closest('#woOverlay'));
  const a = await inside(); let stayed = true;
  await page.keyboard.press('Shift+Tab'); stayed = stayed && await inside(); await page.keyboard.press('Tab'); stayed = stayed && await inside();
  check('opening a ticket moves the keyboard into it and Tab stays there', a && stayed);
  await db(() => closeWO()); await wait();
  check('closing it puts the keyboard back', await db(() => document.activeElement === window.__from || !window.__from.isConnected));
  await db(() => { db.vendors = {}; newPODialog(); }); await wait();
  check('the first order says why it asks for a vendor', /Add the vendor first/.test(await page.innerText('#recSheet')));
  await db(() => { closeRec(); });
  check('with one technician their name is filled in', await db(() => { db.settings.lastTech = ''; return csMe(); }) === 'Sam');
  r = await db(() => [partMarkupNow({ priceEdited: true, cost: 50, price: 90 }), partMarkupNow({ priceEdited: true, cost: '', price: 90 }), partMarkupNow({ cost: 50, price: 70 })]);
  check('a price set by hand shows the markup it really has', r[0] === '80' && r[1] === '' && r[2] === 40, r);

  /* ---- a narrow window ---- */
  await page.setViewportSize({ width: 390, height: 800 }); await db(() => { ordView.chip = 'all'; go('orders'); }); await wait();
  r = await db(() => { const w = innerWidth; return [...document.querySelectorAll('#ordResults tbody tr')].every(t => [...t.children].every(c => { const b = c.getBoundingClientRect(); return b.width > 0 && b.left >= 0 && b.right <= w; })) && document.documentElement.scrollWidth <= w; });
  check('at phone width every work order shows its status, total and balance', r === true);

  check('no errors on the page', !errors.length, errors);
  await browser.close();
  console.log(failures.length ? '\n' + failures.length + ' of ' + n + ' FAILED:\n - ' + failures.join('\n - ') : '\nAll ' + n + ' passed');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

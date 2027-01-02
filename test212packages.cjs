/* 2.12: packages (the shop's own one-click jobs), counting stock, what a vendor
   billed on a purchase order, the health of the parts room, and finding a part
   by scanning it. Every figure here is worked out by hand beside it.

   Done the way the owner does it: through the screen. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const KEY = 'jzd.shop.db';
const iso = n => new Date(Date.now() + n * 864e5).toISOString();
const day = n => { const t = new Date(Date.now() + n * 864e5), p = x => String(x).padStart(2, '0'); return t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(t.getDate()); };
const EVIL = `O'Neil "<img src=x onerror=window.__pwned=1>`;
const fin = { at: iso(-20), taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 125, calc: 2 };
const use = (id, partId, orderId, q, ago) => ({ id, at: iso(-ago), partId, orderId, lineId: 'x' + id, qty: -q, claim: q, out: q, type: 'Assigned/Consumed', who: '', note: '' });
/* An old book: no packages, no counts, no charges on its purchase orders. */
const BOOK = {
  settings: { shopName: 'Werksform', laborRate: 125, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, partsMarkup: 40, nextInvoice: 1010, nextEstimate: 30, nextRO: 20, nextPO: 105, techs: ['Sam'], lastTech: 'Sam', markupMatrix: [], fees: [] },
  customers: { c1: { id: 'c1', name: 'Dale Hansen', phone: '509-555-0142' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2004', make: 'BMW', model: 'M3', vin: '', plate: 'E46' }, v2: { id: 'v2', customerId: 'c1', year: '2003', make: 'Toyota', model: 'Avalon' } },
  orders: {
    o1: { id: 'o1', customerId: 'c1', vehicleId: 'v1', date: day(-3), status: 'Estimate', estimateNo: 12, complaint: '', extras: [], payments: [], history: [],
      labor: [{ id: 'l1', type: 'manual-labor', desc: 'Front brakes', hours: '2', rate: 125, bill: 'H', rateSource: 'shop', source: 'MANUAL' }, { id: 'l2', type: 'manual-labor', desc: 'Something else', hours: '1', rate: 125, bill: 'H', rateSource: 'shop', source: 'MANUAL' }],
      parts: [{ id: 'q1', type: 'part', partId: 'p1', desc: 'Pad set', partNo: 'BP-46', qty: '1', cost: 60, price: '99', jobLineId: 'l1', fitVerified: { at: iso(-1), how: 'x' } }, { id: 'q2', type: 'part', desc: 'Pad wear sensor', partNo: 'WS1', qty: '2', cost: '8', price: '15', jobLineId: 'l1' }] },
    o2: { id: 'o2', customerId: 'c1', vehicleId: 'v2', date: day(0), status: 'Estimate', estimateNo: 13, labor: [], parts: [], extras: [], payments: [], history: [] },
    o3: { id: 'o3', customerId: 'c1', vehicleId: 'v1', date: day(-20), status: 'Invoiced', invoiceNo: 1001, finalized: fin, payments: [], history: [], extras: [], labor: [],
      parts: [{ id: 'q3', type: 'part', desc: 'Rotor', qty: '2', cost: 100, price: 150, procurement: 'Installed', poId: 'po1', poLineId: 'pl2', receivedQty: 2, core: { required: true, charge: 45, status: 'Core Removed', expectedCredit: null, actualCredit: null } }, { id: 'q4', type: 'part', desc: 'Wrong hub', qty: '1', cost: 80, price: 0, procurement: 'Returned', returnedQty: 1, vendorReturn: { at: iso(-9), qty: 1, vendorId: 've1', note: 'wrong side', expectedCredit: 72, actualCredit: null } }] }
  },
  parts: {
    p1: { id: 'p1', sku: 'BP-46', desc: 'Pad set', brand: 'Pagid', cost: 60, price: 100, onHand: 3, bin: 'A1', tracked: true, active: true, reorderLevel: 0, unit: 'each', defaultVendorId: 've1', vendorSku: '355-046', createdAt: iso(-400) },
    p2: { id: 'p2', sku: '11-42-7', desc: 'Oil filter', cost: 9, price: 20, onHand: 4, bin: 'A1', tracked: true, active: true, reorderLevel: 0, unit: 'each', createdAt: iso(-400) },
    p3: { id: 'p3', sku: 'OLD-1', desc: EVIL, cost: 50, price: 90, onHand: 2, bin: 'B2', tracked: true, active: true, reorderLevel: 3, unit: 'each', createdAt: iso(-400) },
    p4: { id: 'p4', sku: 'NS-1', desc: 'Special order arm', cost: 30, price: 70, tracked: false, active: true }
  },
  vendors: { ve1: { id: 've1', name: 'FCP', active: true } },
  purchaseOrders: { po1: { id: 'po1', no: 101, vendorId: 've1', status: 'Ordered', orderedAt: iso(-12), createdAt: iso(-12), expected: day(-4), notes: '', ref: '', history: [], lines: [
    { id: 'pl1', partId: 'p1', desc: 'Pad set', vendorSku: '355-046', qty: 4, qtyReceived: 0, unitCost: 60, core: 0, orderId: '', roLineId: '', status: 'Ordered' },
    { id: 'pl2', partId: '', desc: 'Rotor', vendorSku: 'ROT-9', qty: 2, qtyReceived: 0, unitCost: 100, core: 0, orderId: 'o3', roLineId: 'q3', status: 'Ordered' },
    { id: 'pl3', partId: 'p2', desc: 'Oil filter', vendorSku: '11427', qty: 6, qtyReceived: 0, unitCost: 10, core: 0, orderId: '', roLineId: '', status: 'Ordered' }] } },
  movements: [use('m1', 'p2', 'o1', 6, 40), use('m2', 'p2', 'o3', 3, 20), use('m3', 'p1', 'o3', 5, 30), { id: 'm0', at: iso(-300), partId: 'p2', qty: 20, type: 'Initial Balance' }],
  catalog: { labor: {}, parts: {}, overrides: {}, disabled: {} }, audit: [], fromTheFuture: { keep: 1 }
};

(async () => {
  const failures = []; let n = 0;
  const check = (name, ok, detail) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + (detail === undefined ? '' : JSON.stringify(detail)))); if (!ok) failures.push(name); };
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errors = [], native = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => { native.push(d.message()); d.accept(); });
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  const open = async over => { await page.goto(APP); await page.evaluate(([k, b]) => { window.onbeforeunload = null; localStorage.clear(); localStorage.setItem(k, b); }, [KEY, JSON.stringify(Object.assign({}, BOOK, over || {}))]); await page.goto('about:blank'); await page.goto(APP); await page.waitForTimeout(250); };
  const wait = (ms) => page.waitForTimeout(ms || 70);
  const db = (f, a) => page.evaluate(f, a);
  const ok = async () => { await page.click('.askform .afok'); await wait(); };
  const form = async v => { for (const k of Object.keys(v)) await page.fill('#af_' + k, String(v[k])); await ok(); };
  const pick = async (q, text) => { await page.fill('.askform .apq', q); await page.click('.askform .aprow >> text=' + text); await wait(); };
  const toasts = () => db(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | '));
  const clear = () => db(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  const tot = () => db(() => orderTotals(cur));

  /* ==== an old book ==== */
  await open();
  check('an old book opens with nothing lost and nothing invented', await db(() => !!db.orders.o1 && Object.keys(db.packages).length === 0 && db.fromTheFuture.keep === 1 && !('freight' in db.purchaseOrders.po1) && !('partsIdleDays' in db.settings)));
  const inv0 = await db(() => JSON.stringify(orderTotals(db.orders.o3)));
  await db(() => { svcSection = 'Packages'; go('services'); });
  check('with no packages yet the screen says what to do', /No packages yet. Press \+ Package/.test(await page.innerText('#app')));

  /* ==== made from a ticket ==== */
  await db(() => editOrder('o1')); await page.click('#wos-labor ~ div .au-menu > summary'); await page.click('text=Save as package…');
  check('the ticket offers its own lines, ticked', await page.locator('#recSheet [data-pk]:checked').count() === 4);
  await page.uncheck('#recSheet [data-pk="labor"][data-i="1"]'); await page.click('#pkgNext'); await wait();
  await page.fill('#pk_name', EVIL + ' brakes');
  /* 2 h x 125 = 250; catalog pad 100 today, not the 99 on the ticket; sensors 2 x 15 = 30 */
  const sum = await page.innerText('#pk_sum');
  check('it totals at todays rate and todays catalog price: 250 + 100 + 30', /\$380\.00/.test(sum) && /\$76\.00/.test(sum), sum);
  await page.fill('#pk_notes', 'Internal torque note'); await page.click('text=Save package'); await wait();
  const pk = await db(() => vals(db.packages)[0]);
  check('saved with ids on every line, the generation of the car, and no fitment carried over', pk.id && pk.createdAt && pk.updatedAt && pk.labor.length === 1 && pk.parts.length === 2 && pk.labor.concat(pk.parts).every(l => l.id) && pk.fit === 'm3' && pk.fitGens === 'E46' && !JSON.stringify(pk).includes('fitVerified') && pk.parts[0].forId === pk.labor[0].id, pk);
  check('the ticket it came from did not change', await db(() => cur.labor.length === 2 && cur.parts[0].fitVerified && !cur.labor[0].pkgId && !woDirty()));
  await db(() => closeWO()); await clear();

  /* ==== a set price, and the maths ==== */
  await db(() => { const p = vals(db.packages)[0]; window.PK = p.id; pkgEdit(p.id); });
  await page.click('text=One package price'); await page.fill('#pk_price', '$1,3x'); await page.click('text=Save package'); await wait();
  check('a price that is not a number is refused, and the sheet stays', /Enter the package price/.test(await page.innerText('#toasts')) && await page.locator('#pk_price').count() === 1);
  await page.fill('#pk_price', '350'); await page.click('text=Save package'); await wait();
  await db(() => { editOrder('o2'); openJobs(); });
  check('a package for an E46 M3 is not offered on a Toyota', !/package/i.test(await page.$$eval('#jobSheet .jobrow', r => r.map(x => x.innerText).join())));
  await db(() => { closeJobs(); closeWO(); editOrder('o1'); openJobs(); });
  check('on the E46 it is first, above the catalog', await db(() => document.querySelector('#jobSheet .jobrow').classList.contains('pkg')) && /This generation/.test(await page.locator('#jobSheet .jobrow.pkg').innerText()));
  await page.click('#jobSheet .jobrow.pkg');
  const pre = await page.innerText('#jobSheet');
  /* 3 on hand, 1 already claimed by this ticket: 2 free, 1 needed, 0 to order. Sensors are one-off: 2 to order. */
  check('before adding it shows price, stock and what to order', /Pagid Pad set[^\n]*\s*1\s+3\s+2\s+none/.test(pre) && /Pad wear sensor\s+2\s+not kept\s+—\s+2/.test(pre) && /Package discount\s*-\$30\.00/.test(pre) && /\$381\.50/.test(pre), pre);
  const t0 = await tot();
  await page.click('#pkgAdd'); await wait();
  const t1 = await tot();
  /* was 375 labor + 99 + 30 = 504. 350 more is 854.00; tax 9% 76.86; total 930.86 */
  check('the ticket goes up by exactly 350.00 before tax', t0.subtotal === 504 && t1.subtotal === 854 && t1.tax === 76.86 && t1.total === 930.86, [t0, t1]);
  const L = await db(() => ({ l: cur.labor[2], p: cur.parts.slice(2), x: cur.extras }));
  check('its labor holds the rate it was quoted at; the discount is a plain ticket line', L.l.rate === 125 && L.l.rateSource === 'manual' && L.x.length === 1 && L.x[0].type === 'discount' && Number(L.x[0].value) === 30, L);
  check('stock parts are claimed, one-off parts still need ordering, fitment is still unchecked', L.p[0].procurement === 'Received' && await db(() => partState(cur.parts[3]) === 'Needed' && cur.parts.slice(2).every(x => needsFitCheck(x, cur))) && L.p[0].jobLineId === L.l.id);
  check('no cost, no shop note and no margin on the customer estimate', await db(() => { const h = docEstimate(cur); return !/Internal torque note/.test(h) && !/\$60\.00/.test(h) && !/<img src=x/.test(h) && /package price/.test(h); }));
  await page.click('.toast >> text=Undo'); await wait();
  check('one Undo takes the whole package back off', JSON.stringify(await tot()) === JSON.stringify(t0) && await db(() => cur.extras.length === 0 && cur.parts.length === 2));

  /* mixed tax: labor not taxed. 250 labor, 130 parts, price 350: discount 30 falls
     on the taxed parts by their share, 130 - 30 x 130/380 = 119.74; tax 10.78 */
  await db(() => { closeWO(); db.settings.taxLabor = false; editOrder(null, { customerId: 'c1', vehicleId: 'v1' }); pkgHere(PK); }); await page.click('#pkgAdd'); await wait();
  let t = await tot();
  check('where labor is not taxed, tax falls on the parts share of the package price', t.subtotal === 350 && t.taxable === 119.74 && t.tax === 10.78 && t.total === 360.78, t);
  /* price above the lines: 400 over 380 = 20, of which 20 x 130/380 = 6.84 taxed */
  await db(() => { cur.extras.forEach(x => { x.pkgPrice = 400; }); updateTotals(); });
  check('the ticket points out that the lines no longer come to the price', /now comes to \$350\.00\. Set it back to \$400\.00/.test(await page.innerText('#tireFeeWrap')));
  await db(() => pkgRefit(cur.labor[0].pkgAddId));
  t = await tot(); const ex = await db(() => cur.extras.map(x => [x.type, x.value, x.taxable]));
  check('a price above the lines adds the difference, taxed in the same share', t.subtotal === 400 && t.taxable === 136.84 && t.tax === 12.32 && JSON.stringify(ex) === JSON.stringify([['fee', '6.84', true], ['fee', '13.16', false]]), [t, ex]);
  await db(() => { delLine('labor', 0); }); await wait();
  check('taking one line off is pointed out, not silently repriced', /now comes to/.test(await page.innerText('#tireFeeWrap')));
  await db(() => { while (cur.parts.length) cur.parts.pop(); renderLines(); updateTotals(); });
  check('a price line left with no work says so', /its lines are gone/.test(await page.innerText('#tireFeeWrap')));
  await db(() => { cur = null; $('#woOverlay').classList.remove('on'); db.settings.taxLabor = true; });

  /* ==== a ticket already written ==== */
  await db(() => { editOrder('o1'); pkgHere(PK); }); await page.click('#pkgAdd'); await wait();
  await db(() => { saveOrder(); db.settings.laborRate = 150; save(); });
  const before = await db(() => JSON.stringify(db.orders.o1));
  await db(() => { const p = db.packages[PK]; pkgEdit(PK); }); await page.fill('#pk_labor0_hours', '9'); await page.fill('#pk_price', '999'); await page.click('text=Save package'); await wait();
  check('editing the package changes no ticket already written', await db(() => JSON.stringify(db.orders.o1)) === before && await db(() => db.packages[PK].labor[0].hours === 9));
  /* its own line followed the new rate: 3 h x 150 = 450 + 129; the package stayed 350 */
  check('and a new shop rate does not move the package price that was quoted', await db(() => orderTotals(db.orders.o1).subtotal) === 929);
  await db(() => { db.settings.laborRate = 125; dupTicket('o1'); }); await wait();
  check('a duplicated ticket keeps the package whole', await db(() => pkgGroups(cur).length === 1 && pkgGroups(cur)[0].labor.length === 1 && !/gone/.test(pkgChip(cur))));
  await db(() => { woDraftClear(cur.id); cur = null; $('#woOverlay').classList.remove('on'); });

  /* ==== two computers ==== */
  await db(() => pkgEdit(PK)); await page.fill('#pk_labor0_desc', 'Front brakes, both sides');
  await db(() => { const p = db.packages[PK]; p.notes = 'Changed on the laptop'; p.parts[1].qty = 4; p.parts.push({ id: 'pk_new', partId: '', desc: 'Brake cleaner', qty: 1, cost: 2, price: 5, type: 'part' }); });
  await page.click('text=Save package'); await wait();
  check('saving keeps what another computer changed on the same package', await db(() => { const p = db.packages[PK]; return p.labor[0].desc === 'Front brakes, both sides' && p.notes === 'Changed on the laptop' && p.parts[1].qty === 4 && p.parts.length === 3 && p.price === 999; }));
  await db(() => { editOrder('o1'); pkgHere(PK); db.packages[PK].price = 500; }); await page.click('#pkgAdd'); await wait();
  check('a package changed while it is on screen is shown again before it is added', await db(() => cur.parts.length === 4 && !!pkgShow) && /just changed/.test(await toasts()) && /\$500\.00/.test(await page.innerText('#jobSheet')));
  await db(() => { window.__kept = db.packages[PK]; delete db.packages[PK]; }); await page.click('#pkgAdd'); await wait();
  check('one deleted meanwhile is not added, and says so', await db(() => cur.parts.length === 4) && /deleted on another computer/.test(await toasts()));
  await db(() => { db.packages[PK] = __kept; closeJobs(); closeWO(); pkgEdit(PK); delete db.packages[PK]; }); await page.click('text=Save package'); await wait();
  check('saving one deleted elsewhere asks first', /deleted on another computer/.test(await page.innerText('.askform'))); await ok();
  check('and then keeps it whole', await db(() => { const p = vals(db.packages)[0]; window.PK = p.id; return vals(db.packages).length === 1 && p.parts.length === 3; }));
  await db(() => pkgEdit(PK)); await page.click('text=+ Labor'); await page.keyboard.press('Escape'); await wait();
  check('Escape asks before losing a new line, even after a redraw', /not been saved/.test(await page.innerText('.askform'))); await ok();

  /* ==== from a service, options, Ctrl+K ==== */
  await clear(); await db(() => { svcSection = 'Packages'; go('services'); }); await page.click('text=+ Package'); await page.click('.askform >> text=Copy a service…'); await wait();
  const svc = await db(() => { const r = SEED.find(r => r.sec === 'BMW M3' && r.ver && seedM3Gen(r) === 'E46' && jobPartsFor(r.id).length > 1 && r.bill === 'H'); return { id: r.id, svc: r.svc, hrs: r.hrs, parts: jobPartsFor(r.id).length }; });
  await db(id => { document.querySelector('.askform .apq').value = id; document.querySelector('.askform .apq').oninput(); }, svc.id); await page.click('.askform .aprow'); await wait();
  await page.fill('#pk_name', 'Track prep'); await page.click('text=Save package'); await wait();
  const tp = await db(() => vals(db.packages).find(p => p.name === 'Track prep'));
  check('a copied service brings its time, its parts and the cars it suits', tp.labor[0].serviceId === svc.id && Number(tp.labor[0].hours) === svc.hrs && tp.parts.length === svc.parts && tp.fit === 'scope', tp);
  await db(() => editOrder('o1')); await page.keyboard.press('Control+k'); await page.keyboard.type('track prep'); await wait();
  check('Ctrl+K finds it', /Package/i.test(await page.locator('#qkList .fr-hit').first().innerText()));
  await page.keyboard.press('Enter'); await wait();
  check('and opens it over the ticket that is open, without closing it', await db(() => !!cur && cur.id === 'o1' && !!pkgShow)); await page.click('#pkgAdd'); await wait();
  check('its labor still says VERIFY and its parts VERIFY FITMENT, exactly as the service does', await db(id => { const l = cur.labor.find(x => x.serviceId === id); return l && l.verify === true && l.verified === false && l.source === SRC_SEED && l.rateSource === 'shop' && cur.parts.filter(x => x.jobLine === l.id).every(x => x.seedPart && partUnpriced(x) !== x.included); }, svc.id) && /Verify fitment/i.test(await page.innerText('#partsRows')));
  await db(id => { pkgTakeOff(cur.labor.find(x => x.serviceId === id).pkgAddId, true); newOption('While in there', [], []); openJobs(cur.options[0].id); pkgOpen(PK); }, svc.id); await page.click('#pkgAdd'); await wait();
  check('optional work cannot hold a package price, and says so', /cannot carry a package price/.test(await page.innerText('.askform'))); await ok();
  check('then the lines go on the option, not the ticket', await db(() => cur.options[0].labor.length === 1 && cur.options[0].parts.length === 3 && cur.parts.length === 4));
  await db(() => { woDraftClear(cur.id); cur = null; $('#woOverlay').classList.remove('on'); editOrder('o3'); openJobs(); pkgOpen(PK); }); native.length = 0;
  check('the job list does not open on a finished invoice', await db(() => !$('#jobOverlay').classList.contains('on') && /is finished/.test(document.body.innerText)));   /* 2.13: locked */
  await db(() => $('#pkgAdd').click()); await wait();
  check('nothing is added to a finished invoice', /already invoiced/.test(await page.evaluate(() => [...document.querySelectorAll('.toast,.au-tell')].map(x => x.innerText).join())) && await db(() => cur.labor.length === 0)); await db(() => { closeJobs(); closeWO(); });
  await clear(); await db(() => { go('services'); pkgDelete(PK); }); await page.click('.toast >> text=Undo'); await wait();
  check('a deleted package comes back with Undo', await db(() => !!db.packages[PK]));
  await db(() => { vals(db.packages).forEach(p => pkgEdit(p.id)); closeRec(); renderServices(); });
  check('hostile names stay text everywhere', await db(() => !window.__pwned && !document.querySelector('#app img[src=x]')));

  /* ==== counting ==== */
  await open(); await db(() => { partsTab = 'count'; go('parts'); }); await page.click('button:has-text("+ Start a count")'); await pick('bin a', 'Bin A1');
  check('a bin count holds the parts in that bin', await page.locator('[data-cnt]').count() === 2);
  await page.fill('[data-cnt=p1]', '1'); await page.keyboard.press('Enter');
  /* pads: 1 found, book 3: -2 x 60 = -120 */
  check('the difference and its value show as it is typed', /-2/.test(await page.innerText('[data-crow=p1]')) && /-\$120\.00/.test(await page.innerText('[data-crow=p1]')) && await db(() => db.parts.p1.onHand === 3));
  check('Enter moves on to the next part', await db(() => document.activeElement.dataset.cnt === 'p2' || document.activeElement.tagName === 'BODY'));
  await wait(300); await page.goto('about:blank'); await page.goto(APP); await wait(300);
  await db(() => { partsTab = 'count'; go('parts'); });
  check('half a count is still there after the program was closed', /1 of 2 counted/.test(await page.innerText('#app'))); await page.click('button:has-text("Carry on")');
  check('with the number that was typed', await page.inputValue('[data-cnt=p1]') === '1');
  await page.fill('[data-cnt=p2]', 'five'); check('a number that cannot be read is marked and not kept', await page.locator('[data-cnt=p2].badnum').count() === 1 && await db(() => countNow().lines.p2.counted === ''));
  await page.fill('[data-cnt=p2]', '6');                                     /* book says 4: two more */
  await db(() => { moveStock('p2', -1, 'Assigned/Consumed', { orderId: 'o1', note: 'fitted meanwhile' }); moveStock('p1', 5, 'Purchase Receipt', {}); save(); });
  await page.click('button:has-text("Apply the count")'); check('it says what applying will do', /2 parts will be corrected, -\$102\.00 net/.test(await page.innerText('.askform')), await page.innerText('.askform')); await ok();
  /* filter: 6 found when the book said 4, then 1 used: 5. Pads: 1 found, then 5 received: 6. */
  const c1 = await db(() => ({ p1: db.parts.p1.onHand, p2: db.parts.p2.onHand, m: db.movements.slice(-2), sumP1: 0 }));
  check('stock that moved during the count is allowed for', c1.p1 === 6 && c1.p2 === 5, c1);
  check('each correction is a movement with the reason count', c1.m.every(m => m.type === 'Manual Adjustment' && /^count: found/.test(m.note) && m.countId && m.who === 'Sam') && c1.m[0].qty + c1.m[1].qty === 0);
  check('a finished count is kept, and cannot be applied twice', await db(async () => { const id = Object.keys(db.stockCounts)[0], n = db.movements.length; await countApply(id); return db.stockCounts[id].state === 'Applied' && db.movements.length === n; }) && /Finished counts/.test(await page.innerText('#app')));

  /* scanning into a count */
  await page.click('button:has-text("+ Start a count")'); await pick('bin b', 'Bin B2');
  await page.fill('#partScan', 'old-1'); await page.keyboard.press('Enter'); await wait(); await page.keyboard.type('OLD-1'); await page.keyboard.press('Enter'); await wait();
  check('each scan adds one to the count', await page.inputValue('[data-cnt=p3]') === '2' && /matches/.test(await page.innerText('[data-crow=p3]')));
  await page.keyboard.type('11427'); await page.keyboard.press('Enter'); await wait();
  check('a part from another bin joins the count when scanned', await page.inputValue('[data-cnt=p2]') === '1' && await db(() => document.activeElement.id === 'partScan'));
  await page.click('[data-cnt=p3]'); await page.keyboard.type('OLD-1'); await page.keyboard.press('Enter'); await wait();
  check('a scan that lands in a number box counts the part instead of becoming its count', await page.inputValue('[data-cnt=p3]') === '3', await db(() => countNow().lines.p3));
  await db(() => { moveStock('p2', -1, 'Assigned/Consumed', {}); save(); }); await page.fill('#partScan', '11-42-7'); await page.keyboard.press('Enter'); await wait();
  check('if stock moves between two scans of a part it has to be counted again', /Count again/.test(await page.innerText('[data-crow=p2]')) && await db(() => countDiff(countNow().lines.p2) === 0));
  await db(() => { delete db.stockCounts[countId]; }); await page.fill('[data-cnt=p3]', '7'); await wait();
  check('a count removed on another computer says so and changes nothing', /finished or removed/.test(await toasts()) && await db(() => db.parts.p3.onHand === 2));

  /* ==== quick find ==== */
  await clear(); await db(() => { countId = ''; partsTab = 'dash'; renderParts(); document.activeElement.blur(); });
  await page.keyboard.type('355-046'); await page.keyboard.press('Enter'); await wait();
  check('a scan with the cursor nowhere opens the part, by vendor number too', await page.inputValue('#p_sku') === 'BP-46'); await db(() => closeRec());
  await page.fill('#partScan', 'ZZ-404'); await page.keyboard.press('Enter'); await wait();
  check('an unknown number offers to add it', /No part has the number ZZ-404/.test(await toasts())); await page.click('.toast >> text=Add it'); await wait();
  check('with the number filled in', await page.inputValue('#p_sku') === 'ZZ-404'); await db(() => closeRec());

  /* ==== a purchase order ==== */
  await open(); await db(() => openPO('po1'));
  /* 4 x 60 + 2 x 100 + 6 x 10 = 500. Freight 30, tax 45, other 5: 580 */
  await page.fill('#po_freight', '30'); await page.fill('#po_tax', '45.00'); await page.fill('#po_other', '5'); await page.fill('#po_invNo', EVIL); await page.fill('#po_invDate', day(-1)); await page.fill('#po_invTotal', '585');
  check('an invoice that is 5.00 over says so', /Does not match/.test(await page.innerText('#poMatch')) && /\$5\.00 more/.test(await page.innerText('#poMatch')), await page.innerText('#poMatch'));
  await page.fill('#po_invTotal', '$580.00'); check('and one that agrees says it matches', /Matches the invoice/.test(await page.innerText('#poMatch')));
  await page.fill('#po_freight', '3o'); check('a charge that is not a number is marked, and the last good one kept', await page.locator('#po_freight.badnum').count() === 1 && await db(() => db.purchaseOrders.po1.freight === 30)); await page.fill('#po_freight', '30');
  await page.click('button:has-text("Scan to receive")'); await page.keyboard.type('355-046'); await page.keyboard.press('Enter'); await page.keyboard.type('bp-46'); await page.keyboard.press('Enter'); await page.keyboard.type('ROT-9'); await page.keyboard.press('Enter');
  check('scans add up on the delivery', await page.inputValue('#rcv_pl1') === '2' && await page.inputValue('#rcv_pl2') === '1');
  await page.keyboard.type('NOPE'); await page.keyboard.press('Enter'); check('a part that is not on the order is refused in words', /NOPE is not on PO-101/.test(await page.innerText('#rcvSay')));
  await page.fill('#rcv_pl2', '3'); await page.click('text=Receive these'); await wait(); check('more than was ordered is stopped', /only 2 still to come/.test(await page.innerText('#rcvSay')) && await db(() => db.parts.p1.onHand === 3));
  await page.fill('#rcv_pl1', '4'); await page.fill('#rcv_pl2', '2'); await page.fill('#rcv_pl3', '6');
  const cost3 = await db(() => orderTotals(db.orders.o3).partsCost);
  await page.click('text=Receive these'); await wait(120);
  check('received through the same path as always, then asked about freight', await db(() => db.parts.p1.onHand === 7 && db.purchaseOrders.po1.status === 'Received' && db.parts.p1.cost === 60) && /Add freight to part costs\?/.test(await page.innerText('.askform')));
  await ok();
  /* by value over 500: pads 240 -> 14.40, 3.60 each: 63.60. Rotors 200 -> 12.00 (invoiced). Filters 60 -> 3.60, 0.60 each: 10.60 */
  const fr = await db(() => ({ p1: db.parts.p1.cost, p2: db.parts.p2.cost, line: db.purchaseOrders.po1.lines[0].unitCost, o3: db.orders.o3.parts[0].cost, tot: poTotal(db.purchaseOrders.po1) }));
  check('freight is shared by value into the part costs: 63.60 and 10.60', fr.p1 === 63.6 && fr.p2 === 10.6, fr);
  check('the order keeps the vendor price, so it still matches', fr.line === 60 && fr.tot === 500 && await db(() => poCheck(db.purchaseOrders.po1).ok));
  check('the finished invoice keeps the cost and the total it had', fr.o3 === 100 && await db(() => JSON.stringify(orderTotals(db.orders.o3))) === inv0 && cost3 === 280, [fr, cost3]);
  await page.click('text=Add freight to part costs…'); await form({ freight: '50' });
  check('doing it again replaces the freight, it never adds up twice', await db(() => db.parts.p1.cost === 66 && db.parts.p2.cost === 11), await db(() => [db.parts.p1.cost, db.parts.p2.cost]));
  check('the next order starts from the vendor price, without old freight', await db(() => addStockToPO(db.parts.p1, 've1', 1).lines[0].unitCost) === 60);
  check('selling prices never moved', await db(() => db.parts.p1.price === 100 && db.orders.o3.parts[0].price === 150));
  await open(); await db(() => openPO('po1')); await page.click('text=Receive… >> nth=0'); await ok();
  check('with no freight on the order nobody is asked', await page.locator('.askform').count() === 0 && await db(() => db.parts.p1.cost === 60));

  /* ==== health ==== */
  await open(); await db(() => { partsTab = 'dash'; go('parts'); });
  const tile = async k => (await page.innerText(`[data-health=${k}]`)).replace(/\s+/g, ' ');
  /* 3 x 60 + 4 x 9 + 2 x 50 = 316. Only the 2 x 50 part has not moved. */
  check('money on the shelf: 180 + 36 + 100', /\$316\.00/.test(await tile('worth')), await tile('worth'));
  check('not moved in 180 days: the one nobody touched', /\$100\.00 Not moved 1 part/.test(await tile('idle')), await tile('idle'));
  check('late orders: three lines four days late', /^3 Late/.test(await tile('late')), await tile('late'));
  check('cores owed: 2 x 45', /\$90\.00/.test(await tile('cores')), await tile('cores'));
  check('a return waiting for its 72.00', /\$72\.00/.test(await tile('returns')), await tile('returns'));
  const keys = await db(() => [...document.querySelectorAll('[data-health]')].map(b => b.dataset.health)), bad = [];
  for (const k of keys){ await db(() => { partsTab = 'dash'; renderParts(); }); await page.click(`[data-health=${k}]`); await wait(20); if (await page.locator('#app table tbody tr').count() < 1 && k !== 'wait' && k !== 'reorder') bad.push(k); if (await page.locator('.dash-tile').count()) bad.push(k + ' stayed'); }
  check('every tile opens its list', keys.length === 10 && !bad.length, bad);
  await db(() => healthOpen('idle')); await page.selectOption('#app select', '365'); await wait();
  check('the number of days can be changed and is remembered', await db(() => db.settings.partsIdleDays === 365 && healthIdle().length === 1));
  /* filters: 9 used on two tickets in 90 days = 0.1 a day. Six more are coming, so none are short. */
  check('parts already on the way are not suggested again', await db(() => healthReorder().length === 0));
  await db(() => { cancelPO(db.purchaseOrders.po1); db.parts.p2.onHand = 1; save(); healthOpen('reorder'); }); const re = await page.innerText('#app');
  /* 7 days assumed: point ceil(0.1 x 14) = 2, up to ceil(0.1 x 37) = 4, have 1: suggest 3 */
  check('a suggestion shows what it is based on: used 9 on 2 tickets, about 3 a month, suggest 3', /Used 9 on 2 tickets in 90 days, about 3 a month/.test(re) && /assumed, no past orders/.test(re) && await db(() => { const r = healthReorder(); return r.length === 1 && r[0].qty === 3 && r[0].point === 2; }), re);
  check('a part used on one ticket only is not a pattern', !/Pad set/.test(re));
  await page.click('text=Set reorder level to 2'); await wait(); check('the level can be set from there', await db(() => db.parts.p2.reorderLevel === 2));
  await page.click('#app >> text=Order… >> nth=0'); await wait(); check('ordering starts from the suggested number', await page.inputValue('#af_qty') === '3'); await page.keyboard.press('Escape'); await wait();
  const o3 = await db(() => JSON.stringify(orderTotals(db.orders.o3)));
  await db(() => healthOpen('cores')); await page.click('text=Credit received…'); await form({ n: '80' }); await db(() => healthOpen('returns')); await page.click('text=Credit received…'); await form({ n: '72' });
  check('credits can be written down, and the invoice they came from does not move', await db(() => healthCores().length === 0 && healthReturns().length === 0 && db.orders.o3.parts[0].core.actualCredit === 80 && db.orders.o3.parts[1].vendorReturn.actualCredit === 72) && await db(() => JSON.stringify(orderTotals(db.orders.o3))) === o3);

  /* ==== 390 wide ==== */
  await page.setViewportSize({ width: 390, height: 800 }); const wide = [];
  const over = async what => { const w = await db(() => Math.max(document.querySelector('#app').scrollWidth, ...[...document.querySelectorAll('.overlay.on .sheet')].map(s => s.scrollWidth - s.clientWidth + 390))); if (w > 392) wide.push(what + ' ' + w); };
  await db(() => { partsTab = 'count'; const c = { id: 'cntx', name: 'Bin A1', state: 'Open', createdAt: new Date().toISOString(), lines: { p1: { id: 'p1', counted: '' }, p2: { id: 'p2', counted: '' }, p3: { id: 'p3', counted: '' } } }; db.stockCounts = { cntx: c }; countId = 'cntx'; go('parts'); }); await over('count');
  await db(() => { partsTab = 'dash'; renderParts(); }); await wait(); wide.push(...await db(() => document.querySelector('.pkg-tiles').scrollWidth > 380 ? ['tiles'] : []));
  await db(() => pkgEdit(null, pkgFromService(SEED[0]))); await over('package editor'); await db(() => closeRec());
  check('counting and packages fit a phone', !wide.length, wide);

  check('no errors on the page, and nothing hostile ran', !errors.length && await db(() => !window.__pwned), errors);
  await browser.close();
  console.log(failures.length ? `\n${failures.length} of ${n} FAILED:\n  ` + failures.join('\n  ') : `\nAll ${n} checks passed.`);
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

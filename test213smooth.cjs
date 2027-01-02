/* 2.13, smooth: a screen keeps your place. Going into a record and back lands
   where the list was left, a button that redraws the screen keeps the keyboard
   and does not slide the page, an open sheet holds the page behind it still,
   and a big book (6,000 tickets, made below) does not repeat the same scan.
   Speed is checked by counting the work, with one very generous clock. */
const { chromium } = require('playwright');
const APP = 'file://' + (process.argv[2] || process.cwd() + '/index.html').replace(/\\/g, '/');
const fails = []; let n = 0;
const check = (name, ok, d) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(d === undefined ? '' : d))); if (!ok) fails.push(name); };
const EVIL = `<img src=x onerror="window.__pwned=1">"'`;
const ago = d => new Date(Date.now() - d * 864e5).toISOString();

/* 6,000 tickets, 2,500 customers, 3,500 cars, 1,500 parts, nothing random */
function bigBook(){
  const b = { settings: { shopName: 'Werksform', laborRate: 125, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, techs: ['Sam', 'Ana'], bays: ['Bay 1', 'Bay 2', 'Bay 3', 'Bay 4', 'Bay 5', 'Bay 6'] }, customers: {}, vehicles: {}, parts: {}, orders: {}, vendors: {}, timeSessions: [], movements: [], catalog: { labor: {}, parts: {}, overrides: {}, disabled: {} }, audit: [] };
  const F = ['Dale', 'Priya', 'Sam', 'Ana', 'Lee'], L = ['Hansen', 'Rao', 'Smith', 'Lopez'], M = [['BMW', 'M3'], ['Audi', 'S4'], ['Toyota', 'Avalon']], W = ['Front brakes', 'Oil service', 'Wheel bearing', 'Water pump'];
  for (let i = 0; i < 2500; i++) b.customers['c' + i] = { id: 'c' + i, first: F[i % 5], last: L[i % 4] + i, name: F[i % 5] + ' ' + L[i % 4] + i, phone: '509-555-' + (1000 + i) };
  for (let i = 0; i < 3500; i++) b.vehicles['v' + i] = { id: 'v' + i, customerId: 'c' + i % 2500, year: String(2000 + i % 24), make: M[i % 3][0], model: M[i % 3][1], plate: 'P' + i, mileage: '80000' };
  for (let i = 0; i < 1500; i++) b.parts['p' + i] = { id: 'p' + i, sku: 'SKU' + i, desc: W[i % 4] + ' part ' + i, cost: 40, price: 90, onHand: i % 12, tracked: true, active: true, reorderLevel: 2, unit: 'each', bin: 'B' + i % 40 };
  for (let i = 0; i < 6000; i++){
    const paid = i < 5940, at = ago(Math.floor((6000 - i) / 6000 * 1400)), id = 'o' + i, open = ['Estimate', 'Approved', 'In Progress', 'Completed'][i % 4];
    b.orders[id] = { id, customerId: 'c' + i % 3500 % 2500, vehicleId: 'v' + i % 3500, date: at.slice(0, 10), status: paid ? 'Paid / Closed' : open, roNo: 10000 + i, estimateNo: 20000 + i, complaint: W[i % 4], bay: paid || i % 9 ? '' : 'Bay ' + (1 + i % 6),
      labor: [{ id: id + 'l', type: 'manual-labor', desc: W[i % 4], hours: '2', rate: 125, bill: 'H', rateSource: 'shop', source: 'MANUAL', tech: 'Sam' }], parts: [{ id: id + 'p', type: 'part', partId: 'p' + i % 1500, desc: 'Part', qty: '1', cost: 40, price: 90, procurement: paid ? 'Installed' : 'Needed' }], extras: [], history: [{ at, from: 'Estimate', to: open }],
      payments: paid ? [{ id: id + 'y', amount: 370.6, method: 'Card', at }] : [] };      /* 250 + 90 = 340, 9% tax 30.60 */
    if (paid) Object.assign(b.orders[id], { invoiceNo: 30000 + i, deliveredAt: at, finalized: { at, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 125, calc: 2 } });
  }
  return b;
}
function smallBook(){
  const b = bigBook(), keep = (o, k) => Object.fromEntries(Object.entries(o).slice(0, k));
  b.orders = Object.fromEntries(Object.entries(b.orders).slice(5900)); b.parts = keep(b.parts, 150); b.settings.shopName = 'Old book'; b.settings.lastBackupAt = ago(1);
  b.customers.c7.name = b.customers.c7.last = EVIL; b.vehicles.v7.plate = EVIL;
  b.tools = Object.fromEntries([...Array(40)].map((_, i) => ['t' + i, { id: 't' + i, name: 'Tool ' + i, holder: i ? '' : 'Sam', holderSince: ago(1) }]));
  return b;
}

(async () => {
  const errs = [], start = async (opt, book, memory) => {
    const b = await chromium.launch(opt), p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
    if (memory) await p.addInitScript(t => { const m = { 'jzd.shop.db': t }, g = Storage.prototype.getItem;      /* the browser's 5 MB limit does not exist in the installed app */
      Storage.prototype.getItem = function(k){ return k in m ? m[k] : g.call(this, k); }; Storage.prototype.setItem = function(k, v){ m[k] = String(v); }; Storage.prototype.removeItem = function(k){ delete m[k]; }; }, JSON.stringify(book));
    await p.goto(APP); if (!memory){ await p.evaluate(t => localStorage.setItem('jzd.shop.db', t), JSON.stringify(book)); await p.reload(); }
    await p.waitForFunction(() => window.__booted); return p;
  };
  /* scroll bars are hidden in a test browser unless it is told otherwise */
  const page = await start({ ignoreDefaultArgs: ['--hide-scrollbars'] }, smallBook());
  const ev = (f, a) => page.evaluate(f, a), wait = (ms = 90) => page.waitForTimeout(ms), y = () => ev(() => Math.round(scrollY)), on = () => ev(() => document.activeElement.textContent.trim().replace(/\s+/g, ' ').slice(0, 30));
  const nav = v => page.click(`#nav [data-view=${v}]`);

  /* ---- there and back ---- */
  await nav('customers'); await ev(() => scrollTo(0, 2400)); await wait();
  await page.mouse.click(420, 400); await wait(); let r = await ev(() => view);
  check('a customer opens at its top', r === 'custProfile' && await y() === 0, [r, await y()]);
  await nav('customers'); check('and back to the list lands where it was left', Math.abs(await y() - 2400) < 3, await y());
  await nav('vehicles'); check('another screen starts at its top', await y() === 0, await y());
  await ev(() => { partsTab = 'catalog'; go('parts'); scrollTo(0, 1500); poId = 'x1'; db.purchaseOrders.x1 = { id: 'x1', no: 1, status: 'Draft', vendorId: '', lines: [] }; go('po'); });
  check('an order opens at its top', await y() === 0, await y());
  await nav('parts'); check('the parts list comes back where it was', Math.abs(await y() - 1500) < 3, await y());
  await page.evaluate(() => { [...document.querySelectorAll('#app .tabs button')].find(b => /Movements/.test(b.textContent)).click(); }); check('another parts tab starts at its top', await y() === 0, await y());
  await ev(() => { openCustomer('c5'); $('#app').style.paddingBottom = '3000px'; scrollTo(0, 700); openCustomer('c9'); }); r = await y();
  await ev(() => openCustomer('c5')); check('one customer to another starts at the top, and back keeps the place', r === 0 && await y() === 700, [r, await y()]);
  await ev(() => { $('#app').style.paddingBottom = ''; });
  await nav('tools'); await ev(() => scrollTo(0, 500)); await ev(() => openTool('t3')); await nav('tools'); check('tools too', Math.abs(await y() - 500) < 3, await y());
  await ev(() => { go('customers'); scrollTo(0, 900); openCustomer('c5'); go('dash'); go('customers'); }); check('a list reached fresh from somewhere else starts at its top', await y() === 0, await y());

  /* ---- a press that draws the screen again ---- */
  await nav('orders'); await page.locator('.ordchip', { hasText: 'In Progress' }).click(); r = await on();
  await page.keyboard.press('Tab'); check('the keyboard stays on the button that was pressed, and Tab goes on from it', /^In Progress/.test(r) && !/^In Progress/.test(await on()) && await ev(() => !!document.activeElement.closest('#ordResults,#app')), [r, await on()]);
  await nav('schedule'); await page.locator('#app button', { hasText: /^Week$/ }).focus(); await page.keyboard.press('Enter'); await wait(); check('the same from the keyboard', await on() === 'Week', await on());
  await nav('tools'); await ev(() => scrollTo(0, 60)); await wait(); const chip = page.locator('.ordchip', { hasText: 'Checked out' }), was = await chip.boundingBox();
  await chip.click(); await wait(); let now = await chip.boundingBox();
  check('a list that gets shorter does not slide the button from under the pointer', Math.abs(now.y - was.y) < 1.5 && await y() === 60, [was.y, now.y, await y()]);
  await ev(() => scrollTo(0, 0)); await wait(200); check('and the room kept for that is given back', await ev(() => $('#app').style.minHeight === ''), await ev(() => $('#app').style.minHeight));
  await chip.click(); await ev(() => scrollTo(0, 60)); await page.locator('.ordchip', { hasText: 'All' }).first().click(); await nav('dash'); check('or when another screen opens', await ev(() => $('#app').style.minHeight === ''));
  await ev(() => { window.__hit = 0; go('customers'); $('#app').insertAdjacentHTML('afterbegin', '<div id="zz"><button onclick="zz(1)">A</button><button onclick="zz(2)">B</button></div>'); window.zz = i => { __hit++; $('#zz').innerHTML = '<button onclick="zz(' + (3 - i) + ')">other</button>'; }; });
  await page.locator('#zz button').first().focus(); await page.keyboard.press('Enter'); await wait(); await page.keyboard.press('Enter'); await wait();
  check('when the row is gone, the next Enter does not land on somebody else\'s row', await ev(() => __hit) === 1, await ev(() => __hit));
  await nav('settings'); await page.locator('#app button.x[onclick^=delBay]').first().focus(); await page.keyboard.press('Enter'); await wait(); await page.keyboard.press('Enter'); await wait();
  check('and Enter twice on Remove takes one bay away, not two', await ev(() => db.settings.bays.length) === 5, await ev(() => db.settings.bays));
  await nav('customers'); const edit = page.locator('#app button', { hasText: /^Edit$/ }).nth(3); await edit.focus(); await page.keyboard.press('Enter'); await wait(); await page.click('#c_save'); await wait(150);
  check('saving a form puts the keyboard back on the row it came from', await ev(() => document.activeElement === [...document.querySelectorAll('#app button')].filter(b => b.textContent === 'Edit')[3]), await on());

  await nav('customers'); await ev(() => { setArchived('customers', 'c11', true); go('customers'); }); await page.locator('#app .fr-check input').click(); await wait();
  check('a tick box keeps the keyboard too, and that does not count as typing: changes from another computer still come in', await ev(() => document.activeElement.type === 'checkbox' && !syncTyping()), await on());
  await page.keyboard.press('Shift'); check('until somebody uses it', await ev(() => syncTyping()));

  /* ---- folds and typing ---- */
  await ev(() => openVehicle('v5925')); await ev(() => openVehicle('v2430')); const fold = page.locator('#app details summary', { hasText: 'Installed parts' }), open = () => ev(() => [...document.querySelectorAll('#app details')].find(d => /Installed/.test(d.textContent)).open);
  r = await open(); await fold.click(); await ev(() => render()); await wait(); check('a fold stays how it was put when the screen is drawn again', await open() === !r, [r, await open()]);
  for (const [v, id] of [['customers', 'cf'], ['vehicles', 'vf'], ['tools', 'tq'], ['orders', 'of']]){
    await nav(v); await page.click('#' + id); await page.keyboard.type('hnsen'); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft'); await page.keyboard.type('a');
    r = await ev(id => { const e = $('#' + id); return [e.value, document.activeElement === e, e.selectionStart]; }, id); check('typing in the middle of the search on ' + v, r[0] === 'hansen' && r[1] && r[2] === 2, r); await page.fill('#' + id, ''); }

  await ev(() => editOrder('o5941')); await wait(); const cond = page.locator('#woSheet summary', { hasText: 'Condition and belongings' }), copen = () => ev(() => [...document.querySelectorAll('#woSheet details')].find(d => /Condition and/.test(d.textContent)).open);
  r = await copen(); await cond.click(); await wait(); await ev(() => { $('#woOverlay').scrollTop = 600; }); await wait(); const spotY = () => ev(() => Math.round($('#wos-parts').getBoundingClientRect().top)), sy = await spotY(); await ev(() => drawWO()); await wait();
  check('on a ticket a fold stays put too, and nothing below it moves', await copen() === !r && await spotY() === sy, [r, await copen(), sy, await spotY()]); await ev(() => closeWO());

  /* ---- a sheet over the page ---- */
  const left = async v => { await nav(v); return ev(() => [Math.round($('#app').getBoundingClientRect().width), document.documentElement.clientWidth < innerWidth]); };
  const long = await left('customers'), short = await left('builds'); check('a short screen and a long one are the same width', long[0] === short[0] && long[1] === true, [long, short]);
  await nav('customers'); await ev(() => { scrollTo(0, 300); editOrder('o5941'); }); await wait(250); r = await ev(() => Math.round($('#app').getBoundingClientRect().width));
  await page.mouse.move(700, 500); for (let i = 0; i < 12; i++){ await page.mouse.wheel(0, 900); await wait(40); } await wait(300);
  check('scrolling to the end of a ticket leaves the page behind it alone', await y() === 300 && await ev(() => $('#woOverlay').scrollTop > 200), [await y(), await ev(() => $('#woOverlay').scrollTop)]);
  check('and opening it did not shift the page', r === long[0], [r, long]);
  await ev(() => closeWO()); check('the page scrolls again after', await ev(() => { scrollTo(0, 500); return getComputedStyle(document.documentElement).overflowY !== 'hidden' && scrollY === 500; }));
  await page.setViewportSize({ width: 390, height: 800 }); r = await ev(() => ['dash', 'orders', 'customers', 'vehicles', 'parts', 'tools', 'board', 'reports'].filter(v => { go(v); return document.documentElement.scrollWidth > document.documentElement.clientWidth; }));
  check('nothing is wider than a phone', !r.length, r); await page.setViewportSize({ width: 1366, height: 768 });
  check('nothing hostile ran', !await ev(() => window.__pwned));

  /* ---- money is untouched by the faster rounding ---- */
  r = await ev(() => { const slow = n => { n = Number(n) || 0; return Math.sign(n) * Math.round(Number((Math.abs(n) * 100).toPrecision(13))) / 100 || 0; }; const bad = []; let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
    [1.005, 2.675, 0.145, 1.115, -1.005, 8.165, 10.075, 0.005, -0.004, 1e9 + .005, 1e12 + .005, NaN, '3.335'].forEach(x => { if (!Object.is(cents(x), slow(x))) bad.push(x); });
    for (let i = 0; i < 200000; i++){ const x = [R() * 1000, (Math.floor(R() * 1e6) + .5) / 100, -(Math.floor(R() * 1e6) + .5) / 100, Math.floor(R() * 1e6) / 1000, R() * 1e9][i % 5]; if (!Object.is(cents(x), slow(x))) bad.push(x); } return [bad.slice(0, 5), cents(1.005), cents(-2.675)]; });
  check('every amount rounds as before, half a cent included', !r[0].length && r[1] === 1.01 && r[2] === -2.68, r);
  r = await ev(() => drawing(() => { const o = db.orders.o5941, a = orderTotals(o), b = orderTotals(o); return [a === b, a.total]; })); const later = await ev(() => { const o = db.orders.o5941; o.labor[0].hours = '4'; return [orderTotals(o).total, drawing(() => orderTotals(o).total)]; });
  check('a total is kept only while one screen is drawn', r[0] && r[1] === 370.6 && later[0] === 643.1 && later[1] === 643.1, [r, later]);      /* 500 + 90 = 590, tax 53.10 */
  await page.context().browser().close();

  /* ---- 6,000 tickets ---- */
  const big = await start({}, bigBook(), true), bev = (f, a) => big.evaluate(f, a);
  check('the big book is open', await bev(() => Object.keys(db.orders).length) === 6000);
  r = await bev(() => { const count = {}, wrap = k => { const f = window[k]; count[k] = 0; window[k] = function(){ count[k]++; return f.apply(this, arguments); }; }; ['ticketTotals', 'floorOrders', 'everyTech', 'partsCommitted'].forEach(wrap);
    const did = f => { Object.keys(count).forEach(k => count[k] = 0); f(); return Object.assign({}, count); };
    return { dash:did(() => go('dash')), bays:did(() => { floorTab = 'bays'; go('board'); }), dispatch:did(() => { floorTab = 'dispatch'; renderBoard(); }), count:did(() => { partsTab = 'count'; go('parts'); countStart(); }), rows:document.querySelectorAll('.askform .aprow').length }; });
  check('the dashboard totals each ticket once, not three times', r.dash.ticketTotals <= 6100, r.dash);
  check('the bays look through the tickets a few times, not once a bay', r.bays.floorOrders <= 4, r.bays);
  check('dispatch gathers the technicians once, not once a job', r.dispatch.everyTech === 1, r.dispatch);
  check('starting a count works out what is committed once, not once a part', r.count.partsCommitted <= 3 && r.rows > 5, [r.count, r.rows]);
  await big.keyboard.press('Escape');
  await bev(() => { partsTab = 'catalog'; partsQ = ''; go('parts'); }); await big.fill('#pq', 'p'); r = await bev(() => [document.querySelectorAll('#app tr.clk').length, /Showing 200 of 1500/.test($('#app').textContent)]); await big.click('.ordmore');
  check('a long catalog is drawn a piece at a time, and says so', r[0] === 200 && r[1] && await bev(() => document.querySelectorAll('#app tr.clk').length) === 600, r);
  await big.fill('#pq', 'sku1499'); check('and a search still looks at all of it', /part 1499/.test(await big.innerText('#app')));
  r = await bev(() => { go('vehicles'); return [...document.querySelectorAll('#app tr.clk')].slice(0, 200).map(t => t.cells[0].textContent.trim().split(/\s+/).slice(1, 3).join(' ')); }); check('vehicles are still in order of make', r[0] === 'Audi S4' && r.every((x, i) => !i || r[i - 1] <= x), r.slice(0, 3));
  await big.keyboard.press('Control+k'); await big.keyboard.type('hansen'); r = await bev(() => { let c = 0; const f = quickSearch; quickSearch = function(){ c++; return f.apply(this, arguments); }; window.__c = () => c; return $('#qkList .on').textContent; });
  await big.keyboard.press('ArrowDown'); await big.keyboard.press('ArrowDown'); check('the arrows in quick search move without searching again', await bev(() => __c()) === 0 && await bev(() => $('#qkList .on').id === 'qk2' && $('#qkIn').getAttribute('aria-activedescendant') === 'qk2'), await bev(() => __c()));
  await big.keyboard.press('Escape');
  r = await bev(() => { const slow = []; [['dash', () => go('dash')], ['bays', () => { floorTab = 'bays'; go('board'); }], ['vehicles', () => go('vehicles')], ['customers', () => go('customers')], ['orders', () => { ordView.chip = 'all'; go('orders'); }], ['scorecard', () => openReports('score', 'quarter')], ['appointment', () => newAppointmentFor('c5', 'v5')], ['search', () => openSearch('hansen')]].forEach(([k, f]) => { const t = performance.now(); f(); document.body.offsetHeight; const ms = Math.round(performance.now() - t); if (ms > 2500) slow.push([k, ms]); }); return slow; });
  check('no screen takes seconds (generous, for a slow test machine)', !r.length, r);
  await big.context().browser().close();

  check('nothing threw', !errs.length, errs);
  console.log(fails.length ? '\n' + fails.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' SMOOTH CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

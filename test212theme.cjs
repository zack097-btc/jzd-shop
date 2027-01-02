/* 2.12, the look and the frame: the rail, the bar, the menu, light and dark,
   and paper that never changes.

   Nothing here asks what a colour is called. It opens every screen and the main
   sheets, reads the colour each piece of text really has over what is really
   behind it, and works out the contrast by hand. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const KEY = 'jzd.shop.db';
const day = n => { const t = new Date(Date.now() + n * 864e5), p = x => String(x).padStart(2, '0'); return t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(t.getDate()); };
const HOSTILE = '"><img src=x onerror="window.HACK=1"> O\'Neil & Sons';
const fin = { at: new Date(Date.now() - 40 * 864e5).toISOString(), taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 125 };
const STATES = ['Estimate', 'Awaiting Approval', 'Approved', 'In Progress', 'Waiting on Parts', 'Completed', 'Invoiced', 'Paid / Closed', 'Declined', 'Cancelled'];
const book = () => {
  const db = {
    /* an old book: no 2.12 collections, no 2.12 settings */
    settings: { shopName: 'Werksform', addr: '1 Main St', phone: '509-555-0100', laborRate: 125, rateMin: 100, rateMax: 140, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, nextInvoice: 1100, nextEstimate: 300, nextRO: 200, techs: ['Sam', 'Lee'], bays: ['Bay 1', 'Bay 2'], fees: [{ id: 'f1', name: 'Shop supplies', type: 'flat', amount: 10, taxable: true }], dayStart: 8, dayEnd: 18, terms: 'Thank you.' },
    customers: { c1: { id: 'c1', name: HOSTILE, phone: '509-555-0142', email: 'a@example.com' }, c2: { id: 'c2', name: 'Dale Hansen', phone: '509-555-0199' }, c3: { id: 'c3', name: 'Old Friend', archived: true } },
    vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3', vin: 'WBSWD93508PX00000', plate: 'ABC1234', mileage: '81000' }, v2: { id: 'v2', customerId: 'c2', year: '2003', make: 'Toyota', model: 'Avalon' } },
    orders: {}, appointments: {}, parts: { p1: { id: 'p1', sku: 'BP-1', desc: 'Brake pad set', onHand: 1, min: 4, active: true, price: 66, cost: 40 } }, vendors: { n1: { id: 'n1', name: 'Parts House' } },
    purchaseOrders: { u1: { id: 'u1', no: 5, vendorId: 'n1', status: 'Ordered', expected: day(-3), lines: [{ id: 'ul1', desc: 'Front rotor', qty: 2, qtyReceived: 0, cost: 60 }], createdAt: day(-9) } },
    recommendations: { r1: { id: 'r1', at: '2026-01-02T00:00:00Z', status: 'Declined', vehicleId: 'v1', orderId: 'o8', desc: 'Rear shocks', severity: 'Monitor', photos: [] } },
    catalog: { labor: { cl1: { id: 'cl1', desc: 'Brake job', hours: '2', rate: '125' } }, parts: {}, overrides: {}, disabled: {} }, audit: [{ at: fin.at, action: 'override', ref: 'X', from: '1', to: '2', who: 'Sam', reason: 'Rust' }]
  };
  /* one of each new thing, late or overdue so the warning colours show */
  db.projects = { b1: { id: 'b1', name: 'Engine rebuild', customerId: 'c1', vehicleId: 'v1', state: 'Active', budget: 100, arrived: day(-20), stages: [{ id: 's1', name: 'Strip down', state: 'Done' }, { id: 's2', name: 'Machine work', state: 'In progress', finish: day(-3) }, { id: 's3', name: 'Assembly', state: 'On hold' }], log: [{ id: 'e1', at: fin.at, day: day(-2), author: 'Sam', text: 'Apart.', visible: true }], decisions: [{ id: 'd1', question: 'New pump?', due: day(-1), askedAt: fin.at, state: 'Waiting' }] } };
  db.tools = { t1: { id: 't1', name: 'Torque wrench', kind: 'Torque wrench', care: [{ id: 'k1', kind: 'Calibration', name: '', months: 12 }], careLog: [{ id: 'g1', careId: 'k1', what: 'Calibration', on: day(-500), by: 'Lab', at: fin.at }], moves: [] }, t2: { id: 't2', name: 'Jack', kind: 'Lift', out: true, outWhy: 'Leaks', care: [], careLog: [], moves: [] } };
  db.carSetups = { s1: { id: 's1', kind: 'setup', vehicleId: 'v1', customerId: 'c1', date: day(-9), createdAt: fin.at, title: 'Street', units: { toe: 'deg', height: 'in', weight: 'lb', pressure: 'psi', clicks: 'hard', spring: 'lb/in' }, before: {}, after: { weight_LF: '870', weight_RF: '860', weight_LR: '800', weight_RR: '820' } } };
  db.packages = { k1: { id: 'k1', name: 'Front brakes', labor: [{ id: 'kl', desc: 'Pads and rotors', hours: '2' }], parts: [], createdAt: fin.at } };
  STATES.forEach((st, i) => { const id = 'o' + (i + 1), done = i === 6 || i === 7;
    db.orders[id] = { id, customerId: i % 2 ? 'c2' : 'c1', vehicleId: i % 2 ? 'v2' : 'v1', date: day(-45 + i), status: st, estimateNo: 200 + i, roNo: 100 + i, complaint: 'Squeal from the front', mileageIn: '81000', promised: day(-1), priority: i === 3 ? 'Urgent' : i === 4 ? 'High' : 'Normal', bay: i === 3 ? 'Bay 1' : '',
      labor: [{ id: 'l' + i, type: 'manual-labor', desc: 'Front brakes', hours: '2', billedHours: 2, rate: 125, bill: 'H', rateSource: 'manual', source: 'MANUAL', tech: 'Sam' }],
      parts: [{ id: 'p' + i, type: 'part', desc: 'Brake pad set', qty: '1', cost: '40', markup: 65, price: '66' }], extras: [], payments: i === 7 ? [{ id: 'y', amount: 344.44, method: 'Card', at: fin.at }] : [], history: [], notes: '' };
    if (done) Object.assign(db.orders[id], { invoiceNo: 1000 + i, finalized: fin }); });
  ['Scheduled', 'Confirmed', 'Arrived', 'In Shop', 'Completed', 'No Show', 'Cancelled'].forEach((st, i) => { db.appointments['a' + i] = { id: 'a' + i, customerId: 'c1', vehicleId: 'v1', date: day(0), time: String(8 + i).padStart(2, '0') + ':00', hours: 1, status: st, tech: 'Sam', concern: 'Noise', requested: [], history: [] }; });
  return db;
};
const VIEWS = ['dash', 'schedule', 'orders', 'followups', 'customers', 'vehicles', 'board', 'builds', 'tools', 'parts', 'services', 'catalog', 'reports', 'settings'];
/* the rest: screens reached from inside another one, and the sheets */
const MORE = [
  ['week', () => { schedMode = 'week'; go('schedule'); }], ['month', () => { schedMode = 'month'; go('schedule'); }],
  ['bays', () => { floorTab = 'bays'; go('board'); }], ['dispatch', () => { floorTab = 'dispatch'; go('board'); }], ['queue', () => { floorTab = 'queue'; go('board'); }], ['production', () => { floorTab = 'production'; go('board'); }],
  ['to order', () => { floorTab = 'board'; partsTab = 'order'; go('parts'); }], ['part list', () => { partsTab = 'catalog'; go('parts'); }], ['purchase orders', () => { partsTab = 'pos'; go('parts'); }], ['vendors', () => { partsTab = 'vendors'; go('parts'); }], ['movements', () => { partsTab = 'moves'; go('parts'); }],
  ['a purchase order', () => { partsTab = 'dash'; openPO('u1'); }], ['a vendor', () => openVendor('n1')], ['a customer', () => openCustomer('c1')], ['a vehicle', () => openVehicle('v1')], ['an appointment', () => openAppointment('a0')],
  ['search', () => openSearch('brake')], ['technical data', () => openTechData('v1', 'o1')], ['shop floor ticket', () => openTechView('o4')], ['data providers', () => go('providers')], ['shop sync', () => go('shopsync')],
  ['sales tax report', () => openReports('tax', 'year')], ['money owed report', () => openReports('owed', 'year')],
  ['inspection', () => openInspection('o4')],
  ['ticket', () => editOrder('o1')], ['finished ticket', () => editOrder('o7')], ['ticket on the floor', () => { editOrder('o4'); document.querySelectorAll('#woSheet details').forEach(d => { d.open = true; }); }],
  ['job picker', () => { editOrder('o1'); openJobs(); }], ['customer form', () => editCustomer('c1')], ['vehicle form', () => editVehicle('v1')], ['part form', () => editPart('p1')], ['vendor form', () => editVendor('n1')],
  ['quality check', () => openQC('o4', 'l3')], ['road test', () => openRoadTest('o4', 'Post-Repair')], ['torque', () => openTorque('o4', 'l3')], ['measurement', () => openMeasurement('o4')], ['trouble code', () => openDTC('o4')], ['times', () => openTimes('o4', 'l3')],
  ['find anything', () => { openQuick(); }], ['shortcuts', () => showShortcuts()], ['a question', () => { askConfirm('Close without saving?', 'What you typed has not been saved.', 'Close', true); }], ['move a car', () => { quickFloor('o4'); }],
  ['a build', () => openBuild('b1')], ['a tool', () => openTool('t1')], ['scorecard', () => openReports('score', 'quarter')], ['packages', () => { go('services'); [...document.querySelectorAll('#app button')].find(b => /^Packages/.test(b.textContent)).click(); }],
  ['build form', () => { go('builds'); buildForm('v1'); }], ['tool form', () => { go('tools'); editTool('t1'); }], ['tire quote', () => csQuote({ vehicleId: 'v1' })], ['car sheet form', () => csEditCar('v1')], ['setup sheet', () => csSetup('v1', 's1')], ['tire math', () => csFit('v1')],
  ['messages', () => { toast('Saved.', { action: 'Undo', onAction(){} }); toast('Careful.', { kind: 'warn' }); toast('Stopped.', { kind: 'bad' }); }],
  ['data alarm', () => { storageLocked = 'test'; showStorageAlarm(); storageLocked = ''; }]
];
const SMALL = `(() => { const seen = new Set(), bad = [];
  const rgb = c => { const m = /rgba?\\(([^)]+)\\)/.exec(c); if (!m) return [0, 0, 0, 0]; const v = m[1].split(/[,/ ]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const behind = el => { const st = []; for (let e = el; e; e = e.parentElement){ const b = rgb(getComputedStyle(e).backgroundColor); if (b[3] > 0) st.push(b); if (b[3] === 1) break; } let c = [255, 255, 255, 1]; while (st.length) c = over(st.pop(), c); return c; };
  const test = (el, color, what) => { const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || el.closest(':disabled,option,#printArea,video')) return;
    if (rgb(color)[3] === 0) return;   /* a free hour says Book only under the pointer or the keyboard */
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
    const bg = behind(el), f = rgb(color); f[3] *= op; const a = lum(over(f, bg)), b = lum(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    const px = parseFloat(cs.fontSize), big = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700);
    window.__texts = (window.__texts || 0) + 1;
    if (ratio < (big ? 3 : 4.5) - .02){ const k = el.tagName.toLowerCase() + '.' + String(el.className.baseVal === undefined ? el.className : '') + ' ' + ratio.toFixed(2) + ' "' + what.trim().slice(0, 28) + '"'; if (!seen.has(k)){ seen.add(k); bad.push(k); } } };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()){ const t = w.currentNode, el = t.parentElement; if (!t.data.trim() || !el || /^(SCRIPT|STYLE|TEXTAREA)$/.test(el.tagName) || !el.checkVisibility()) continue; const cs = getComputedStyle(el); test(el, el instanceof SVGElement ? cs.fill : cs.color, t.data); }
  document.querySelectorAll('input,select,textarea').forEach(el => { if (!el.checkVisibility() || /^(checkbox|radio|file|hidden)$/.test(el.type)) return; test(el, getComputedStyle(el).color, 'typed in #' + el.id); if (el.placeholder) test(el, getComputedStyle(el, '::placeholder').color, 'hint ' + el.placeholder); });
  return bad.slice(0, 12); })()`;

(async () => {
  const failures = []; let n = 0;
  const check = (name, ok, detail) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(detail === undefined ? '' : detail))); if (!ok) failures.push(name); };
  const browser = await chromium.launch();
  const errors = [];
  const open = async (opt, b) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 768 } }, opt || {}));
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
    await p.goto(APP); await p.evaluate(([k, t]) => localStorage.setItem(k, t), [KEY, JSON.stringify(b || book())]); await p.reload(); await p.waitForTimeout(250);
    return p;
  };
  const clean = p => p.evaluate(() => { document.querySelectorAll('.askform,#keysOverlay,#quickOverlay,#storageAlarm,.toast').forEach(e => e.remove()); document.querySelectorAll('.overlay.on').forEach(e => e.classList.remove('on')); cur = null; });

  /* ---- the frame on a wide screen ---- */
  let p = await open();
  const groups = await p.evaluate(() => { const out = {}; let g = ''; [...$('#nav').children].forEach(e => { if (e.classList.contains('navh')) out[g = e.textContent] = []; else out[g].push(e.textContent.trim()); }); return out; });
  check('the screens are grouped the way the shop works', JSON.stringify(groups) === JSON.stringify({ 'Front desk': ['Dashboard', 'Schedule', 'Work Orders', 'Follow-ups', 'Customers', 'Vehicles'], Shop: ['Shop Floor', 'Builds', 'Tools', 'Guides'], 'Parts and jobs': ['Parts', 'Services', 'Saved'], Office: ['Reports', 'Settings'] }), groups);
  for (const [w, h] of [[1366, 768], [1366, 640], [1920, 1080], [1100, 700]]) {
    await p.setViewportSize({ width: w, height: h });
    const r = await p.evaluate(() => { const rail = $('#rail').getBoundingClientRect(), app = $('#app').getBoundingClientRect(), nw = $('#newWO').getBoundingClientRect(), logo = $('#brandLogo');
      return { left: rail.left, right: rail.right, tall: rail.bottom === innerHeight && rail.top === 0, app: app.left, end: nw.right <= innerWidth && nw.top >= 0, all: [...document.querySelectorAll('#nav button')].every(b => { const q = b.getBoundingClientRect(); return q.height >= 28 && q.right <= rail.right; }), noscroll: $('#nav').scrollHeight <= $('#nav').clientHeight, menu: $('#menuBtn').checkVisibility(), ratio: logo.width / logo.height, side: document.documentElement.scrollWidth - innerWidth }; });
    check('at ' + w + ' by ' + h + ' the rail runs down the left, every screen is on it, and nothing covers anything', r.left === 0 && r.right === 226 && r.tall && r.app >= 226 && r.end && r.all && r.noscroll && !r.menu && r.side <= 0, r);
    if (w === 1366 && h === 768) check('the logo is the approved drawing at its own shape', Math.abs(r.ratio - 832.36 / 137.61) < .15 && await p.evaluate(() => $('#brandLogo').src === WF_LOGO.dark), r.ratio);
  }
  await p.setViewportSize({ width: 1920, height: 1080 });
  const wide = await p.evaluate(() => ({ w: $('.card').getBoundingClientRect().width, p: (go('services'), Math.max(...[...document.querySelectorAll('.wrap p')].map(e => e.getBoundingClientRect().width))) }));
  check('a big monitor is used, and a sentence still stays readable', wide.w > 1080 || (await p.evaluate(() => { go('orders'); return $('.card').getBoundingClientRect().width; })) > 1300 && wide.p < 800, wide);
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.click('#nav button[data-view=reports]');
  const on = await p.evaluate(() => ({ view, on: [...document.querySelectorAll('#nav .on')].map(b => b.dataset.view), cur: [...document.querySelectorAll('#nav [aria-current]')].map(b => b.dataset.view), red: getComputedStyle($('#nav .on')).backgroundImage.includes('rgb(225, 6, 0)') }));
  check('a click opens the screen, and the red slashes and the screen reader mark move with it', on.view === 'reports' && on.on.join() === 'reports' && on.cur.join() === 'reports' && on.red, on);
  await p.evaluate(() => openCustomer('c1'));
  check('a screen inside another keeps its parent marked', await p.evaluate(() => $('#nav .on').dataset.view === 'customers' && $('#nav [aria-current]').dataset.view === 'customers'));
  await p.click('#quickBtn'); const q1 = await p.evaluate(() => !!$('#quickOverlay')); await p.keyboard.press('Escape');
  await p.click('#newWO'); const q2 = await p.evaluate(() => $('#woOverlay').classList.contains('on')); await clean(p);
  await p.click('#brandTop'); check('search, new work order and the logo all work from the frame', q1 && q2 && await p.evaluate(() => view === 'dash'), [q1, q2]);

  /* ---- smaller, and remembered on this computer only ---- */
  const before = await p.evaluate(k => localStorage.getItem(k), KEY);
  await p.focus('#railBtn'); await p.keyboard.press('Enter');
  const sm = () => p.evaluate(() => ({ w: $('#rail').getBoundingClientRect().width, app: $('#app').getBoundingClientRect().left, icon: $('#brandIcon').checkVisibility(), logo: $('#brandLogo').checkVisibility(), tip: $('#nav [data-view=orders]').title, tip2: $('#nav [data-view=followups]').title, name: $('#nav [data-view=orders]').textContent.trim(), exp: $('#railBtn').getAttribute('aria-expanded'), ratio: $('#brandIcon').width / $('#brandIcon').height }));
  let s = await sm();
  check('the rail shrinks to icons that still say their name', s.w === 64 && s.app >= 64 && s.app < 100 && s.icon && !s.logo && s.tip === 'Work Orders' && /^Follow-ups: /.test(s.tip2) && s.name === 'Work Orders' && s.exp === 'false' && Math.abs(s.ratio - 202.37 / 113.76) < .1, s);
  await p.reload(); await p.waitForTimeout(250); s = await sm();
  check('it is still small after the program is opened again, and the book was not touched', s.w === 64 && before === await p.evaluate(k => localStorage.getItem(k), KEY) && await p.evaluate(() => !/jzd\.rail|"rail"|"look"/.test(JSON.stringify(db))), s);
  await p.click('#railBtn'); s = await sm();
  check('and it opens out again', s.w === 226 && s.logo && s.tip === '' && s.exp === 'true', s);

  /* ---- below 1100: a menu ---- */
  for (const w of [1024, 390]) {
    await p.setViewportSize({ width: w, height: 800 });
    const shut = await p.evaluate(() => ({ nav: $('#nav').checkVisibility(), menu: $('#menuBtn').checkVisibility(), app: $('#app').getBoundingClientRect().left, end: $('#newWO').getBoundingClientRect().right <= innerWidth, over: (() => { const r = [...$('header').querySelectorAll('button,#brandLogo')].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect()); return r.some((a, i) => r.some((b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)); })() }));
    await p.click('#menuBtn'); const opened = await p.evaluate(() => $('#nav').checkVisibility() && $('#menuBtn').getAttribute('aria-expanded') === 'true');
    await p.keyboard.press('Escape'); const esc = await p.evaluate(() => !$('#nav').checkVisibility() && document.activeElement.id === 'menuBtn');
    await p.click('#menuBtn'); await p.click('#nav button[data-view=vehicles]');
    check('at ' + w + ' wide the rail is a menu: opens, closes on Escape, and closes when a screen is picked', !shut.nav && shut.menu && shut.app < 30 && shut.end && !shut.over && opened && esc && await p.evaluate(() => view === 'vehicles' && !$('#nav').checkVisibility()), [shut, opened, esc]);
  }

  /* ---- nothing runs off the side ---- */
  for (const w of [1366, 1920, 1100, 390]) {
    await p.setViewportSize({ width: w, height: 800 });
    const off = [];
    for (const v of VIEWS) { const o = await p.evaluate(v => { go(v); return document.documentElement.scrollWidth - innerWidth; }, v); if (o > 0) off.push([v, o]); }
    for (const [name, f] of MORE) { await clean(p); await p.evaluate(f); await p.waitForTimeout(15); const o = await p.evaluate(() => { const l = [...document.querySelectorAll('.overlay.on')].pop(); return Math.max(document.documentElement.scrollWidth - innerWidth, l ? l.scrollWidth - l.clientWidth : 0); }); if (o > 0) off.push([name, o]); }
    await clean(p);
    check('at ' + w + ' wide no screen or sheet runs off the side', !off.length, off);
  }

  /* ---- light and dark ---- */
  await p.setViewportSize({ width: 1366, height: 768 });
  check('a computer that never chose is light', await p.evaluate(() => document.documentElement.dataset.theme === 'light' && lookGet() === 'light'));
  await p.evaluate(() => go('settings'));
  const typed = await p.evaluate(() => { const e = $('#s_tagline'); e.value = 'Half typed'; e.dispatchEvent(new Event('input', { bubbles: true })); return true; });
  await p.click('#lookCard >> text=Dark');
  const dk = await p.evaluate(() => ({ t: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor, card: getComputedStyle($('.card')).backgroundColor, press: [...document.querySelectorAll('#lookCard [aria-pressed=true]')].map(b => b.textContent), kept: $('#s_tagline').value, scheme: getComputedStyle(document.documentElement).colorScheme }));
  check('Dark changes the screen at once and eats nothing half typed', typed && dk.t === 'dark' && dk.bg === 'rgb(16, 16, 18)' && dk.card === 'rgb(25, 25, 28)' && dk.press.join() === 'Dark' && dk.kept === 'Half typed' && dk.scheme === 'dark', dk);
  await p.evaluate(() => discardSettings()); await p.reload();
  check('and it is dark from the first moment next time', await p.evaluate(() => document.documentElement.dataset.theme) === 'dark'); await p.waitForTimeout(250);
  await p.evaluate(() => { go('settings'); lookSet('auto'); });
  const auto = []; for (const c of ['dark', 'light', 'dark']) { await p.emulateMedia({ colorScheme: c }); await p.waitForTimeout(30); auto.push(await p.evaluate(() => document.documentElement.dataset.theme)); }
  check('Match Windows follows Windows, while the program is open', auto.join() === 'dark,light,dark', auto);
  await p.evaluate(() => { localStorage.setItem(LOOK_KEY, 'purple <b>'); lookApply(); });
  check('a choice it does not know is light, not broken', await p.evaluate(() => document.documentElement.dataset.theme === 'light'));
  await p.emulateMedia({ colorScheme: 'light' });

  for (const look of ['light', 'dark']) {
    await p.evaluate(l => { go('settings'); lookSet(l); }, look);
    await p.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
    const bad = []; await p.evaluate(() => { window.__texts = 0; });
    for (const v of VIEWS) { await p.evaluate(v => { repView = null; go(v); }, v).catch(() => p.evaluate(v => go(v), v)); const b = await p.evaluate(SMALL); if (b.length) bad.push([v, b]); }
    for (const [name, f] of MORE) { await clean(p); await p.evaluate(f); await p.waitForTimeout(25); const b = await p.evaluate(SMALL); if (b.length) bad.push([name, b]); }
    await clean(p);
    const texts = await p.evaluate(() => window.__texts);
    check('in ' + look + ', text reads at 4.5 to 1 or better on ' + (VIEWS.length + MORE.length) + ' screens and sheets', !bad.length && texts > 3000, [texts, bad]);
    const pills = await p.evaluate(() => { go('orders'); openOrdersList('all'); return [...document.querySelectorAll('#app .pill')].map(x => x.textContent.trim()); });
    check('in ' + look + ', every ticket state is a word, not only a colour', STATES.every(x => pills.includes(x)), pills);
  }
  const forms = await p.evaluate(() => { editOrder('o1'); const c = s => getComputedStyle($(s)).backgroundColor, save = [...document.querySelectorAll('#woSheet button')].filter(b => /^Save/.test(b.textContent) && b.classList.contains('green')); return { save: save.map(b => getComputedStyle(b).backgroundColor), n: save.length }; });
  check('Save is not red and not green, so it does not fight the main button', forms.n >= 1 && forms.save.every(c => c === 'rgb(236, 236, 239)'), forms);
  await clean(p);

  /* ---- the keyboard, and people who want no movement ---- */
  await p.evaluate(() => { go('dash'); }); await p.focus('#nav [data-view=orders]'); await p.keyboard.press('Tab');
  const ring = await p.evaluate(() => { const c = getComputedStyle(document.activeElement); return [document.activeElement.dataset.view, c.outlineStyle, c.outlineWidth, c.outlineColor]; });
  check('Tab moves along the rail with a ring that shows on black', ring.join('|') === 'followups|solid|2px|rgb(255, 255, 255)', ring);
  await p.reload(); await p.emulateMedia({ reducedMotion: 'reduce' }); await p.waitForTimeout(250);
  check('with reduced motion nothing slides or fades', await p.evaluate(() => { toast('x'); return [...document.querySelectorAll('button,.toast')].every(b => { const c = getComputedStyle(b); return c.transitionDuration.split(',').every(d => parseFloat(d) < .001) && parseFloat(c.animationDuration) < .001; }); }));
  await p.emulateMedia({ reducedMotion: 'no-preference' });

  /* ---- paper ---- */
  const paper = async (look, small) => { await p.evaluate(([l, s]) => { lookSet(l); localStorage.setItem(RAIL_KEY, s ? 'small' : 'full'); railDraw(); window.print = () => {}; }, [look, small]);
    const out = [];
    for (const [id, k] of [['o1', 'Estimate'], ['o4', 'RO'], ['o8', 'Invoice']]) {
      await p.evaluate(([i, k]) => { editOrder(i); printDoc(k); }, [id, k]); await p.waitForTimeout(60); await p.emulateMedia({ media: 'print' });
      out.push(await p.evaluate(() => { const a = $('#printArea'), b = getComputedStyle(document.body); return { hidden: !$('header').checkVisibility() && !$('#rail').checkVisibility() && !$('#app').checkVisibility(), body: [b.backgroundColor, b.paddingLeft], len: a.innerText.length, left: a.getBoundingClientRect().left,
        look: [...a.querySelectorAll('*')].map(e => { const c = getComputedStyle(e); return [e.tagName, c.color, c.backgroundColor, c.borderTopColor, c.fontSize, c.fill].join(); }).join(';') }; }));
      await p.emulateMedia({ media: 'screen' }); await clean(p); }
    return out; };
  const pl = await paper('light', false), pd = await paper('dark', true);
  check('printing hides the frame and starts at the edge of the paper, in light and in dark', pl.concat(pd).every(x => x.hidden && x.body[0] === 'rgb(255, 255, 255)' && x.body[1] === '0px' && x.left === 0 && x.len > 200), pl.concat(pd).map(x => [x.hidden, x.body, x.left, x.len]));
  check('every colour and size on the three documents is the same whatever the screen looks like', pl.every((x, i) => x.look === pd[i].look && x.look.length > 500), pl.map((x, i) => [x.look.length, pd[i].look.length]));
  await p.evaluate(() => { lookSet('dark'); openReports('overview', 'month'); });
  await p.emulateMedia({ media: 'print' });
  check('even a screen printed from Windows itself uses the light colours', await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--card').trim() === '#fff'));
  await p.emulateMedia({ media: 'screen' });

  /* ---- another computer, notices, an old book, hostile text ---- */
  const sync = await p.evaluate(() => { go('dash'); $('#nav').scrollTop = 0; const h = $('#dq'); h.focus(); db.customers.c2.name = 'Renamed Elsewhere'; render(); return { theme: document.documentElement.dataset.theme, on: $('#nav .on').dataset.view, seen: $('#app').textContent.includes('Renamed Elsewhere') }; });
  check('a change from another computer redraws the page and leaves the frame and the look alone', sync.theme === 'dark' && sync.on === 'dash' && sync.seen, sync);
  const note = await p.evaluate(() => { localStorage.setItem(RAIL_KEY, 'full'); railDraw(); $('#notices').innerHTML = '<div class="sync-note bad"><div class="grow">Disk is nearly full</div><button>OK</button></div>'; const r = $('#notices .sync-note').getBoundingClientRect(), h = $('header').getBoundingClientRect(); return { x: r.left, y: r.top >= h.bottom }; });
  check('a notice sits beside the rail and under the bar', note.x >= 226 && note.y, note);
  check('an old book opened with nothing lost, and hostile text stayed text', await p.evaluate(() => !window.HACK && Object.keys(db.orders).length === 10 && db.customers.c1.name.includes('onerror')));

  /* ---- the phone keeps its own screen ---- */
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), ph = await ctx.newPage(); ph.on('pageerror', e => errors.push('phone ' + e.message));
  await ph.addInitScript(([k, t]) => { window.JZD_PHONE_PREVIEW = true; if (!localStorage.getItem(k)) localStorage.setItem(k, t); }, [KEY, JSON.stringify(book())]);
  await ph.goto(APP); await ph.waitForTimeout(300);
  const f = await ph.evaluate(() => ({ home: $('#phoneHome').checkVisibility(), first: $('header').firstElementChild.id, none: ['#nav', '#newWO', '#menuBtn', '#railBtn', '#quickBtn'].filter(x => $(x).checkVisibility()), logo: $('#brandLogo').checkVisibility(), pad: getComputedStyle(document.body).paddingLeft, side: document.documentElement.scrollWidth - innerWidth, state: $('#saveState').checkVisibility(), cards: document.querySelectorAll('.phonecard').length }));
  check('the phone has Home, the logo and the save state, and none of the office frame', f.home && f.first === 'phoneHome' && !f.none.length && f.logo && f.pad === '0px' && f.side <= 0 && f.state && f.cards > 0, f);
  await ph.setViewportSize({ width: 1180, height: 800 });
  check('and still none of it on a tablet in the bay', await ph.evaluate(() => !$('#nav').checkVisibility() && getComputedStyle(document.body).paddingLeft === '0px'));

  check('nothing on any screen threw an error', !errors.length, errors);
  await browser.close();
  console.log(failures.length ? '\n' + failures.length + ' FAILED of ' + n : '\nall ' + n + ' passed');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.log('FAIL  the suite stopped: ' + e.stack); process.exit(1); });

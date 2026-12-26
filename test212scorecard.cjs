/* 2.12: the scorecard, the profit strip on a ticket, and tickets nobody has touched.
   The numbers are worked out by hand in the comments. The clock is pinned to noon
   on 20 December 2026 in Spokane. The network is never touched. */
const { chromium } = require('playwright'); const fs = require('fs');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const fails = []; let n = 0;
const check = (name, ok, d) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(d))); if (!ok) fails.push(name); };
const near = (a, b) => a != null && Math.abs(Number(a) - b) < 0.005;
const EVIL = `<img src=x onerror="window.__pwned=1">"'`;
const fz = at => ({ at, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 100, calc: 2 });
const inv = (id, no, at, x) => Object.assign({ id, customerId: 'c1', vehicleId: 'v1', date: at.slice(0, 10), status: 'Invoiced', invoiceNo: no, finalized: fz(at), history: [{ at, from: 'Completed', to: 'Invoiced' }], labor: [], parts: [], extras: [], payments: [] }, x);
const job = (id, desc, hours, x) => Object.assign({ id, type: 'manual-labor', desc, hours: String(hours), rate: 100, bill: 'H', rateSource: 'manual' }, x);
/* December: a = labor 4h x 100 = 400 + a $150 menu alignment, parts 200 (cost 80), discount 75. Subtotal 675.
                 Labor's share of the discount: hourly 75 x 400/750 = 40, menu 75 x 150/750 = 15.
             b = labor 1h = 100, one part 50 with no cost, sublet 100 (cost 60). Subtotal 250. In shop 2 days.
   November: n = labor 2h = 200, parts 100 (cost 50). Subtotal 300.
   December together: sales 925, labor 650, hours 5, average 462.50. Hourly labor 500 less 40 = 460, so 92.00 an hour.
   With menu work: 650 - 55 = 595, 119.00. Parts 250, cost 80, 68%. Gross profit 925 - 80 - 60 = 785, 157.00 an hour. */
const BOOK = {
  settings: { shopName: 'Werksform', laborRate: 100, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, nextInvoice: 50, techs: ['Sam'], lastBackupAt: '2026-12-19T20:00:00Z' },
  customers: { c1: { id: 'c1', name: 'Dana ' + EVIL } }, vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3' }, v2: { id: 'v2', customerId: 'c1', year: '2011', make: 'BMW', model: '335i' } },
  orders: {
    a: inv('a', 11, '2026-12-05T20:00:00Z', { labor: [job('a1', 'Clutch', 4, { tech: 'Sam', jobState: 'Completed', completedAt: '2026-12-05T19:00:00Z' }), { id: 'a2', type: 'catalog-labor', desc: 'Alignment', bill: 'F', price: 150, hours: '' }],
      parts: [{ id: 'a3', desc: 'Clutch kit', qty: '1', cost: '80', price: '200' }], extras: [{ id: 'a4', type: 'discount', mode: 'amount', value: '75', desc: 'Friend' }] }),
    b: inv('b', 12, '2026-12-10T20:00:00Z', { vehicleId: 'v2', checkin: { at: '2026-12-08T20:00:00Z', by: 'Sam' }, labor: [job('b1', 'Diagnose', 1)], parts: [{ id: 'b2', desc: 'Hose ' + EVIL, qty: '1', cost: '', price: '50' }], extras: [{ id: 'b3', type: 'sublet', desc: 'Machine shop', price: '100', cost: '60' }] }),
    n: inv('n', 10, '2026-11-10T20:00:00Z', { labor: [job('n1', 'Brakes', 2)], parts: [{ id: 'n2', desc: 'Pads', qty: '1', cost: '50', price: '100' }] }),
    no: { id: 'no', customerId: 'c1', vehicleId: 'v1', date: '2026-12-02', status: 'Declined', estimateNo: 5, labor: [job('x1', 'Paint', 9)], parts: [] },
    /* 10 days without a change */
    q: { id: 'q', customerId: 'c1', vehicleId: 'v1', date: '2026-12-01', status: 'In Progress', roNo: 7, history: [{ at: '2026-12-10T20:00:00Z', from: 'Approved', to: 'In Progress' }],
      labor: [job('q1', 'Timing chain', 2), { id: 'q2', desc: 'Oil service', bill: 'F', price: 90, hours: '' }], parts: [{ id: 'q3', desc: 'Tensioner ' + EVIL, qty: '2', cost: '60', price: '70' }, { id: 'q4', desc: 'Gasket', qty: '1', cost: '', price: '20' }], extras: [], payments: [] },
    e: { id: 'e', customerId: 'c1', vehicleId: 'v2', date: '2026-12-11', status: 'Approved', roNo: 8, labor: [job('e1', 'Mounts', 1)], parts: [], history: [] },
    fresh: { id: 'fresh', customerId: 'c1', vehicleId: 'v2', date: '2026-12-01', status: 'In Progress', roNo: 9, labor: [job('f1', 'Wiring', 1)], parts: [], history: [], checkin: {} }
  },
  timeSessions: [{ id: 's1', orderId: 'a', lineId: 'a1', tech: 'Sam', start: '2026-12-05T17:00:00Z', end: '2026-12-05T22:00:00Z' }, { id: 's2', orderId: 'q', lineId: 'q1', tech: 'Sam', start: '2026-12-10T17:00:00Z', end: '2026-12-10T20:00:00Z' },
    { id: 's3', orderId: 'fresh', lineId: 'f1', tech: 'Sam', start: '2026-12-19T17:00:00Z', end: '2026-12-19T18:00:00Z' }],
  comebacks: { cb: { id: 'cb', orderId: 'b', vehicleId: 'v2', at: '2026-12-09T20:00:00Z', finding: 'Undetermined' } },
  catalog: { labor: {}, parts: {} }, audit: []
};
(async () => {
  const browser = await chromium.launch(), errs = [];
  const open = async (book, w, phone) => {
    const p = await browser.newPage({ viewport: { width: w || 1366, height: 768 }, timezoneId: 'America/Los_Angeles', acceptDownloads: true });
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.clock.setFixedTime(new Date('2026-12-20T20:00:00Z'));
    await p.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
    await p.addInitScript(([t, ph]) => { if (ph) window.JZD_PHONE_PREVIEW = true; if (!localStorage.getItem('jzd.shop.db')) localStorage.setItem('jzd.shop.db', t); }, [JSON.stringify(book), phone]);
    await p.goto(APP); await p.waitForTimeout(300); return p;
  };
  const page = await open(BOOK); const ev = (f, a) => page.evaluate(f, a), wait = () => page.waitForTimeout(80);
  const form = async v => { for (const k of Object.keys(v)) await page.fill('#af_' + k, String(v[k])); await page.click('.askform .afok'); await wait(); };

  /* ---- the scorecard ---- */
  let r = await ev(() => ({ s: JSON.stringify([db.settings.scoreTargets, db.settings.marginFloor, db.settings.techHoursWeek]), rate: db.settings.laborRate, before: JSON.stringify(db.orders) }));
  const before = r.before;
  check('an old book opens with nothing set for it', r.s === '[{},null,null]' && r.rate === 100, r.s);
  await ev(() => { rep.period = 'month'; go('reports'); });
  check('Scorecard is the tab after Overview', (await page.locator('[data-rep]').allInnerTexts()).slice(0, 2).join() === 'Overview,Scorecard');
  await page.click('[data-rep=score]');
  const vals = () => ev(() => { const o = {}; SCORE.forEach(m => o[m.k] = scoreNow.now[m.k].v); return o; });
  let v = await vals();
  check('average ticket 462.50 on 2 visits, 2.5 hours each', near(v.avg, 462.5) && v.cars === 2 && near(v.hpt, 2.5), v);
  check('effective rate leaves menu work out and takes off its share of the discount: 92.00', near(v.elr, 92), v.elr);
  check('parts 68%, 157.00 gross profit an hour', near(v.pgp, 68) && near(v.gph, 157), v);
  check('win rate leaves nothing out: 5 of 6 written this month', near(v.win, 83.3), v.win);
  check('efficiency is 4 sold over 5 on the clock', near(v.eff, 80), v.eff);
  check('comebacks 1 in 2, 2 days in the shop', v.back === 50 && v.days === 2, v);
  check('productivity is not known until the hours are', v.prod === null && /Not known/.test(await page.innerText('[data-score=prod]')));
  r = await ev(() => scoreNow.was.avg.v + '|' + scoreNow.was.elr.v);
  check('the period before is alongside', r === '300|100', r);
  r = await ev(() => repTables.scorerate.rows.map(x => typeof x.c[1] === 'object' && x.c[1] ? x.c[1].v : x.c[1]));
  check('the labor rate is shown worked out', JSON.stringify(r) === '[650,-150,-40,460,5,92,119]', r);
  const text = await page.innerText('#app');
  check('missing costs are called incomplete, in both places they count', /1 of 2 part lines has no cost/.test(text) && /1 of 3 part and sublet lines have no cost/.test(text));
  r = await ev(() => { const S = scoreNow.now, R = scoreNow.R, rows = repData(), g = n => repTables.numbers.rows.find(x => x.c[0].indexOf(n) === 0).c[1].v, x = v => v && v.v !== undefined ? v.v : v;
    openReports('overview', 'month'); const o = [g('Average ticket') === S.avg.v, g('Invoices') === S.cars.v, Math.abs(g('Gross profit (') / S.L.h - S.gph.v) < .005, g('Labor') === S.s.labor, g('Parts cost') === S.s.cost];
    openReports('estimates'); const e = repTables.est.rows, w = Math.abs(e[0].c[1] / (e[0].c[1] + e[1].c[1]) * 100 - S.win.v) < .05;
    openReports('work'); return o.concat(w, repTables.techs.foot[4] === S.eff.v, Math.abs(repTables.jobs.rows.reduce((s, x) => s + x.c[2], 0) - S.L.h) < 1e-9, shopMetrics(R.from, R.to).avgDaysInShop === S.days.v); });
  check('it agrees with Overview, Estimates, Work and Shop Floor to the cent', r.every(Boolean), r);

  /* ---- targets ---- */
  await ev(() => openReports('score', 'month'));
  await page.fill('#sc_avg', '$500'); await page.press('#sc_avg', 'Tab'); await wait();
  check('below target, in words, and one field is written', /Below target by \$37\.50/.test(await page.innerText('[data-score=avg]')) && await ev(() => JSON.stringify(db.settings.scoreTargets) === '{"avg":500}'));
  check('tabbing out goes to the next target', await ev(() => document.activeElement.id === 'sc_cars'));
  await page.fill('#sc_cars', '3'); await page.press('#sc_cars', 'Tab');
  /* 3 a month over 20 of 31 days = 1.9 */
  check('a monthly count is judged on the days so far', /On target, 0\.1 above \(1\.9 needed/.test(await page.innerText('[data-score=cars]')), await page.innerText('[data-score=cars]'));
  await page.fill('#sc_back', '10'); await page.press('#sc_back', 'Tab');
  check('fewer is better for comebacks', /Over target by 40 points/.test(await page.innerText('[data-score=back]')));
  await page.fill('#sc_elr', 'lots'); await page.press('#sc_elr', 'Tab');
  check('a target that is not a number is refused', await ev(() => !('elr' in db.settings.scoreTargets) && $('#sc_elr').value === ''));
  await page.fill('#sc_pgp', '6'); await ev(() => { db.settings.scoreTargets.win = 70; render(); }); await wait();
  check('another computer sets a target while one is half typed: both survive', await ev(() => document.activeElement.id === 'sc_pgp' && $('#sc_pgp').value === '6' && $('#sc_win').value === '70'));
  await page.fill('#sc_pgp', '60'); await page.press('#sc_pgp', 'Tab');
  check('on target with a cost missing says to check', /On target, 8 points above\. Costs are missing/.test(await page.innerText('[data-score=pgp]')) && await ev(() => db.settings.scoreTargets.win === 70));
  await page.click('text=Suggested targets…'); await wait();
  const offer = await page.innerText('.askform');
  check('the published targets are named, and the shop\'s own are not ticked', /AutoZone KPI Handbook/.test(offer) && /70 to 75%/.test(offer) && await ev(() => !$('#af_avg').checked && $('#af_elr').checked) && await ev(() => !('elr' in db.settings.scoreTargets)));
  await page.click('.askform .afok'); await wait();
  check('only the ticked ones are set', await ev(() => { const t = db.settings.scoreTargets; return t.avg === 500 && t.elr === 100 && t.hpt === 3.5 && t.eff === 100 && t.prod === 90 && t.win === 70; }));
  await page.click('.toast >> text=Undo'); await wait();
  check('and Undo takes them back', await ev(() => !('elr' in db.settings.scoreTargets) && db.settings.scoreTargets.avg === 500));
  await page.click('text=Enter hours available…'); await form({ n: 21 });
  /* 21 a week is 3 a day, 20 days = 60; the clock had 5 + 3 + 1 = 9 hours, 15% */
  v = await vals(); check('productivity is the clock over the hours available: 15%', v.prod === 15, v.prod);
  r = await ev(() => ({ bars: document.querySelectorAll('[data-score=avg] .sc-spark g').length, m: repTables.scoremoney.rows.map(x => x.c[1]), dash: document.querySelectorAll('[data-score=avg] .b').length }));
  check('12 months, and a month with nothing is not a zero', r.bars === 12 && r.m.length === 12 && r.m[10] === 300 && r.m[9] === null && r.dash === 2, r);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#rep_score >> text=Export CSV')]); const csv = fs.readFileSync(await dl.path(), 'utf8');
  check('the CSV has the figures, the target and the words', /Average ticket,462\.50,300\.00,500\.00,"?Below target by \$37\.50/.test(csv) && dl.suggestedFilename() === 'scorecard_2026-12-01_to_2026-12-20.csv', csv);
  r = await ev(() => { window.print = () => {}; repPrint(['score']); return $('#printArea').textContent; });
  check('it prints as a shop copy', /462\.50/.test(r) && /Not for customers/.test(r));
  check('reading it changed no ticket', before === await ev(() => JSON.stringify(db.orders)));

  /* ---- ticket profit ----
     q: parts 160 sold, 120 cost = 25%; labor 200 + 90 menu; gross profit 450 - 120 = 330, 165 an hour; 3 clock hours on 2 sold. */
  await ev(() => { go('orders'); editOrder('q'); });
  check('the strip is folded, with the short version showing', await ev(() => !$('.pf-strip').open) && /Parts margin 25%.*Labor \$100\.00\/hr.*Gross profit \$330\.00 \(incomplete\).*1 to check/s.test(await page.innerText('.pf-strip summary')), await page.innerText('.pf-strip summary'));
  await page.click('.pf-strip summary'); await wait();
  let t = await page.innerText('.pf-strip');
  check('sold against clock for each job, and profit an hour', /1 hr over/.test(t) && /\$165\.00/.test(t) && /Gasket: no cost entered/.test(t) && /No margin floor/.test(t), t);
  await page.click('text=Set a margin floor…'); await form({ n: 20 });
  check('14.3% is under a 20% floor', /14\.3% margin, your floor is 20%/.test(await page.innerText('.pf-strip')) && await ev(() => db.settings.marginFloor === 20 && $('.pf-strip').open));
  await page.click('.pf-warn button >> nth=1'); check('a warning goes to its line', await ev(() => document.activeElement.dataset.f === 'cost' && document.activeElement.closest('[data-lid]').dataset.lid === 'q4'));
  /* typing a cost on a line nobody priced by hand has always priced it: 5 + 40% = 7. Parts 147, cost 125: 437 - 125 = 312 */
  await page.keyboard.type('5'); t = await page.innerText('.pf-strip');
  check('it keeps up with typing: 312.00, nothing missing', /\$312\.00/.test(t) && !/incomplete/.test(t) && await ev(() => document.activeElement.dataset.f === 'cost'), t);
  r = await ev(() => { const o = cur; return [docEstimate(o), docInvoice(o), docRepairOrder(o)].map(h => /Ticket profit|margin|floor is/i.test(h)); });
  check('it is on no document', !r.some(Boolean), r);
  await page.setViewportSize({ width: 390, height: 800 }); check('not on a narrow screen', !await page.locator('.pf-strip').isVisible()); await page.setViewportSize({ width: 1366, height: 768 });
  await ev(() => { closeWO(); techViewOrder = 'q'; go('techview'); }); t = await page.innerText('#app'); await ev(() => editOrder('q'));
  check('nor in the shop-floor view', !/profit/i.test(t) && await page.locator('.pf-strip').count() === 0); await ev(() => { closeWO(); go('dash'); });
  const ph = await open(BOOK, 390, true); await ph.evaluate(() => editOrder('q')); check('nor on the phone', await ph.locator('.pf-strip').count() === 0); await ph.close();

  /* ---- quiet tickets: q 10 days (limit 3), e 9 days (limit 5), fresh had a clock yesterday ---- */
  r = await ev(() => [staleDays(db.orders.q), staleDays(db.orders.e), staleDays(db.orders.fresh), staleDays(db.orders.a), staleDays(db.orders.no)]);
  check('days are counted from the last thing that happened', r.join() === '10,9,0,0,0', r);
  r = await ev(() => dashAttention().find(g => g.label === 'No change lately').items.map(i => i.o.id + ':' + i.why));
  check('the dashboard lists them, longest first', r.join('|') === 'q:In Progress, no change for 10 days|e:Approved, no change for 9 days', r);
  await ev(() => openOrdersList('open')); await page.click('.ordchip:has-text("No change lately")');
  check('Work Orders has the filter and the mark', await page.locator('#ordResults tbody tr').count() === 2 && /NO CHANGE 10 DAYS/.test(await page.innerText('#ordResults')));
  await ev(() => { go('settings'); }); await page.fill('#s_tagline', 'Half typed'); await page.click('.sc-set:has-text("Quiet tickets") button'); await wait();
  await ev(() => { db.settings.staleDays.Completed = 9; }); await form({ d3: 0, d2: 10 });
  check('each status has its own days, 0 is off, and only what changed is written', await ev(() => JSON.stringify(db.settings.staleDays) === '{"Completed":9,"Approved":10,"In Progress":0}' && staleDays(db.orders.q) === 0 && staleDays(db.orders.e) === 0), await ev(() => db.settings.staleDays));
  check('and the half-typed setting is still there', await page.inputValue('#s_tagline') === 'Half typed'); await ev(() => { discardSettings(); db.settings.staleDays = {}; go('orders'); editOrder('q'); });
  await ev(() => { leaveSheetFor(() => {}); }); check('looking at a ticket is not a change', await ev(() => staleDays(db.orders.q) === 10 && !db.orders.q.updatedAt));
  await ev(() => editOrder('q')); await page.fill('#o_notes', 'Chain is stretched'); await page.keyboard.press('Control+s'); await wait();
  check('saving an edit is', await ev(() => staleDays(db.orders.q) === 0 && !!db.orders.q.updatedAt)); await ev(() => closeWO());

  /* ---- an empty book, a big one, and hostile text ---- */
  check('hostile names stayed text', await ev(() => !window.__pwned && !document.querySelector('img[src=x]')));
  const empty = await open({ customers: {}, vehicles: {}, orders: {} }); t = await empty.evaluate(() => { openReports('score', 'ytd'); return $('#app').innerText; });
  check('an empty shop says not known, never NaN', /Not known/.test(t) && !/NaN|undefined|Infinity/.test(t)); await empty.close();
  r = await ev(() => { const s = JSON.stringify(db.orders.a); for (let i = 0; i < 5000; i++) { const o = JSON.parse(s); o.id = 'z' + i; o.labor[0].id = 'y' + i; db.orders[o.id] = o; db.timeSessions.push({ id: 'w' + i, orderId: o.id, lineId: 'y' + i, tech: 'Sam', start: '2026-12-05T17:00:00Z', end: '2026-12-05T18:00:00Z' }); }
    const T = f => { const a = performance.now(); f(); return Math.round(performance.now() - a); }; return [T(() => openReports('score', 'ytd')), T(() => go('dash')), T(() => openOrdersList('all'))]; });
  check('5,000 tickets: ' + r.join(', ') + ' ms', r.every(x => x < 1500), r);
  check('nothing threw', !errs.length, errs);
  await browser.close(); console.log(fails.length ? '\n' + fails.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' SCORECARD CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

/* 2.13: the full pass. One obvious next step on a ticket, calmer forms, stock
   words that are true, dates and miles that read the same. The book is the made-up
   one from walk213.cjs, clock pinned to 10:20 on 12 January 2027, in Spokane. */
const { chromium } = require('playwright'), { seedBook, grow, NOW, KEY, APP } = require('./walk213.cjs');
const fails = []; let n = 0;
const check = (name, ok, d) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(d))); if (!ok) fails.push(name); };
const EVIL = `<img src=x onerror="window.__pwned=1">"'`;
(async () => {
  const browser = await chromium.launch(), errs = [];
  const open = async (book, phone) => { const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 }, timezoneId: 'America/Los_Angeles', reducedMotion: 'reduce' }), p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('browser box: ' + d.message()); d.accept(); }); await p.clock.setFixedTime(NOW); await p.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
    if (phone) await p.addInitScript(() => { window.JZD_PHONE_PREVIEW = true; });
    await p.goto(APP); await p.evaluate(([k, t]) => localStorage.setItem(k, t), [KEY, JSON.stringify(book)]); await p.reload(); await p.waitForFunction(() => window.__booted); await p.evaluate(() => { window.print = () => {}; window.open = () => null; }); return p; };
  const page = await open(seedBook()), ev = (f, a) => page.evaluate(f, a), wait = (ms = 90) => page.waitForTimeout(ms), sheet = () => page.innerText('#woSheet');
  const next = () => ev(() => { const b = document.querySelector('#woNext'); return b ? b.textContent : ''; }), ok = async () => { await page.click('.askform .afok'); await wait(); };
  const first = st => ev(st => { const o = Object.values(db.orders).find(o => o.status === st); editOrder(o.id); return o.id; }, st), folded = () => ev(() => { const d = [...document.querySelectorAll('#woSheet details')].find(d => /Condition and/.test(d.querySelector('summary').textContent)); return !d || !d.open || !d.checkVisibility() || !!d.closest('.wofold:not([open])'); });

  /* ---- a whole visit, pressing only the next step ---- */
  await page.click('#newWO'); await wait();
  check('a new ticket asks for the customer first and offers no next step yet', await next() === '' && await ev(() => document.activeElement.id === 'o_custq'), await next());
  await page.keyboard.type('Dale Han'); await wait(200); await page.keyboard.press('Enter'); await wait(200);
  check('with a customer on it, the next step is a job', await next() === '+ Add job', await next());
  await page.click('#woNext'); await wait(); check('and the button opens the job list', await page.locator('#jobOverlay.on').count() === 1);
  await ev(() => closeJobs()); await page.click('#woSheet >> text=+ Blank line'); await page.locator('#laborRows [data-f=desc]').fill('Front brakes'); await page.locator('#laborRows [data-f=hours]').fill('2'); await wait();
  check('typing the work turns it into sending the estimate, without a redraw', await next() === 'Send estimate…', await next());
  await page.click('#woSheet >> text=+ One-off part'); await page.locator('#partsRows [data-f=desc]').fill('Pad set ' + EVIL); await page.locator('#partsRows [data-f=price]').fill('100'); await wait();
  /* 2 hours at 125 is 250, and 100 of parts: 350, with 9% tax 381.50 */
  check('the total is 381.50', /\$381\.50/.test(await page.innerText('#woMoney')), await page.innerText('#woMoney'));
  const cls = () => ev(() => ['Print Estimate', 'Print Repair Order', 'Print Invoice'].map(t => [...document.querySelectorAll('#woSheet button')].find(b => b.textContent === t).className === 'primary'));
  await ev(() => drawWO()); check('on an estimate the estimate is the paper to print', (await cls()).join() === 'true,false,false', await cls());
  await page.click('#woNext'); await wait(); await page.click('#sendGo'); await wait(); await page.click('#sendYes'); await wait(200); await ev(() => document.querySelector('#sendOv') && document.querySelector('#sendClose').click()); await wait();
  check('sent, it waits for an answer and the next step records it', await next() === 'Record approval…', [await next(), await ev(() => cur.status)]);
  await page.click('#woNext'); await wait(); await ok();
  check('approved: check the car in, and the check-in is open for it', await next() === 'Check in…' && !await folded(), [await next(), await folded()]);
  check('now the repair order is the paper', (await cls()).join() === 'false,true,false');
  await page.click('#woNext'); await wait(); await ok();
  check('checked in: the panel folds to one line that says when, in words', await folded() && /Jan 12, 2027 10:20 AM by Sam/.test(await sheet()), (await sheet()).match(/Condition and.*/));
  check('a part nobody has ordered is the next step', await next() === 'Order 1 part…', await next());
  await page.click('#woNext'); await wait(200); check('it goes to the parts to order, and the ticket was kept', await ev(() => view === 'parts' && partsTab === 'order' && !$('#woOverlay').classList.contains('on')) && /Front brakes/.test(await ev(() => JSON.stringify(db.orders))));
  const mine = await ev(() => Object.values(db.orders).find(o => o.labor.some(l => l.desc === 'Front brakes')).id);
  await ev(id => { editOrder(id); cur.parts[0].procurement = 'Received'; drawWO(); }, mine); check('with the part here and one job to do, the next step is to start it', await next() === 'Start work', await next());
  await page.click('#laborRows .jobctl >> text=START'); await wait(); if (await page.locator('.askform').count()) await ok(); await page.click('#laborRows .jobctl >> text=COMPLETE'); await wait(); while (await page.locator('.askform').count()) await ok();
  check('the finished job still has its quality check to do', await next() === 'Quality check…', await next());
  await page.click('#woNext'); await page.click('#recSheet >> text=Everything passes'); for (const k of await ev(() => [...document.querySelectorAll('#recSheet .qcrow')].filter(r => !r.querySelector('.on')).map(r => r.querySelector('button').dataset.qckey))) await page.locator(`#recSheet [data-qckey="${k}"]`, { hasText: 'N/A' }).click(); await page.click('#recSheet >> text=Record QC'); await wait(); while (await page.locator('.askform').count()) await ok();
  if (await next() === 'Mark completed'){ await page.click('#woNext'); await wait(); }
  check('all done: take the payment', await next() === 'Take payment…' && await ev(() => cur.status) === 'Completed', [await next(), await ev(() => [cur.status, cur.labor[0].jobState])]);
  check('and the invoice is the paper', (await cls()).join() === 'false,false,true');
  await page.click('#woNext'); await wait();
  const over = () => page.locator('.askform label:has(#af_over)').isVisible();
  const o1 = await over(); await page.fill('#af_amount', '400'); const o2 = await over(); await page.check('#af_over'); await page.fill('#af_amount', '381.50'); const o3 = await over();
  check('the keep-the-extra question shows only while the amount is over the balance, and is not left ticked', !o1 && o2 && !o3 && !await ev(() => document.querySelector('#af_over').checked), [o1, o2, o3]);
  await ok(); check('paid in full: only closing it is left', await next() === 'Mark Paid / Closed' && await ev(() => orderTotals(cur).balance) === 0, await next());
  await page.click('#woNext'); await wait(); check('paid and closed, the car is still here until it is marked delivered', await next() === 'Mark delivered…' && await ev(() => cur.status) === 'Paid / Closed' && await ev(() => carInShop(cur) && readyForPickup(cur)), await next());
  await page.click('#woNext'); await wait(); await ok(); await ev(id => editOrder(id), mine); check('delivered, there is no next step and it is out of the shop', await next() === '' && await ev(() => !!cur.deliveredAt && !carInShop(cur)), await next());
  check('the history says the time in words, and nothing typed became a page', /Jan 12, 2027 10:20 AM/.test(await ev(() => document.querySelector('#woSheet').textContent)) && !await ev(() => window.__pwned));

  /* ---- tickets in every state ---- */
  const seen = {}; for (const st of ['Estimate', 'Awaiting Approval', 'In Progress', 'Waiting on Parts', 'Completed', 'Invoiced', 'Paid / Closed', 'Declined', 'Cancelled']){ await first(st); await wait(40); seen[st] = [await next(), await ev(() => document.querySelectorAll('#woSheet .wo-jump .on,#woNext').length)]; if (!/Estimate|Awaiting/.test(st) && !await folded()) seen[st].push('check-in open'); }
  check('each state has its own step, and finished and dead tickets do not open the check-in', seen['Invoiced'][0] === 'Take payment…' && seen['Completed'][0] === 'Take payment…' && ['Paid / Closed', 'Declined', 'Cancelled'].every(s => seen[s][0] === '') && !JSON.stringify(seen).includes('check-in open'), seen);
  await first('Cancelled'); check('a cancelled ticket does not say it waits on parts on the floor', !/Waiting on parts/.test(await page.innerText('#wos-floor')));
  await ev(() => { const o = Object.values(db.orders).find(o => o.status === 'Approved' && !o.checkin); editOrder(o.id); cur.labor.push({ id: 'x1', desc: 'More work', hours: '9', rate: 125 }); drawWO(); }); check('work past what was approved asks for approval before anything else', await next() === 'Record approval…', await next());

  /* ---- what the shelf says ---- */
  const shelf = (q, hand, state) => ev(([q, hand, state]) => { db.parts.pz = { id: 'pz', sku: 'Z-1', desc: 'Test hose', tracked: true, active: true, onHand: hand, cost: 10 }; const o = Object.values(db.orders).find(o => o.status === 'Estimate'); cur = null; editOrder(o.id); cur.parts = [{ id: 'z1', type: 'part', desc: 'Test hose', qty: String(q), price: '20', cost: '10', partId: 'pz', procurement: state }]; db.orders[o.id] = JSON.parse(JSON.stringify(cur)); drawWO(); return document.querySelector('#partsRows').innerText + ' | ' + document.querySelector('#partsWrap').innerText; }, [q, hand, state]);
  let s = await shelf(2, 5, 'Needed'); check('enough on the shelf', /On the shelf/.test(s) && !/Not enough/i.test(s) && !/to order once/i.test(s), s);
  s = await shelf(6, 2, 'Needed'); check('not enough says how many, never a minus number', /Not enough on the shelf: 2 of 6/.test(s) && /2 free on the shelf/.test(s) && !/-\d/.test(s), s);
  check('an estimate does not claim to be waiting on parts', /Parts to order once it is approved/.test(s) && !/Waiting on parts/.test(s), s);
  s = await shelf(6, 0, 'Received'); check('a part that is here has no stock warning', !/shelf/i.test(s), s);

  /* ---- forms ---- */
  const foot = () => ev(() => { const t = [...document.querySelectorAll('#recSheet .toolbar')].find(t => t.querySelector('button.green')), g = t.querySelector('button.green'), r = g.getBoundingClientRect(), s = document.querySelector('#recSheet').getBoundingClientRect(); return [Math.round(s.right - r.right) < 40, getComputedStyle(g).backgroundColor, Math.round(s.width)]; });
  await ev(() => { closeWO(true); document.querySelectorAll('.overlay.on').forEach(e => e.classList.remove('on')); cur = null; go('customers'); editCustomer('c35'); }); const f1 = await foot(); await ev(() => { closeRec(); go('vehicles'); editVehicle('v1'); }); const f2 = await foot(); await ev(() => { closeRec(); editPart('p1'); }); const f3 = await foot();
  check('every form has its main button bottom right, in red, and room for its fields', [f1, f2, f3].every(f => f[0] && f[1] === f1[1] && /rgb\(2\d\d, \d{1,2}, \d{1,2}\)/.test(f[1]) && f[2] >= 660), [f1, f2, f3]);
  await ev(() => { closeRec(); editVehicle('v1'); }); check('a whole VIN fits its box', await ev(() => { const i = [...document.querySelectorAll('#recSheet input')].find(i => i.value.length === 17); return i.scrollWidth <= i.clientWidth; })); await ev(() => closeRec());

  /* ---- the rest of the shop ---- */
  await ev(() => go('vehicles')); check('miles are written with a comma in the list', /\b\d{2,3},\d{3}\b/.test(await page.innerText('#app')));
  await ev(() => openVehicle('v1')); s = await page.innerText('#app'); check('the car and the customer page use the same words', /\+ Appointment/.test(s) && /\+ Work Order/.test(s) && /38,000/.test(s), s.slice(0, 200));
  await ev(() => { partsTab = 'moves'; go('parts'); }); check('stock movements are dated in words', /Jan 12, 2027 10:15 AM/.test(await page.innerText('#app')));
  const tabs = []; for (const t of ['dash', 'catalog', 'pos', 'vendors', 'moves']) tabs.push(await ev(t => { partsTab = t; renderParts(); return Math.round(document.querySelector('#app .card, #app .pkg-tiles').getBoundingClientRect().top); }, t)); check('the parts tabs do not push the page down', Math.max(...tabs) - Math.min(...tabs) < 3, tabs);
  await ev(() => openPO('u1')); await page.click('#app >> text=+ Line'); await wait(); check('adding to a purchase order shows what a part costs', /costs \$74\.50/.test(await page.innerText('.askform')) && !/\$129\.95/.test(await page.innerText('.askform'))); await page.keyboard.press('Escape');
  await ev(() => openSearch('alternator')); await wait(); check('searching for a job finds the tickets it was done on', await ev(() => searchEverything('alternator').orders.length) >= 5 && /Tickets/i.test(await page.innerText('#app')));
  await ev(() => { floorTab = 'board'; go('board'); }); check('the whole board fits on a 1366 screen', await ev(() => { const k = document.querySelector('.kanban'); return k.scrollWidth <= k.clientWidth + 1; }), await ev(() => { const k = document.querySelector('.kanban'); return [k.scrollWidth, k.clientWidth]; }));
  await ev(() => { floorTab = 'bays'; renderBoard(); }); check('a bay with no time on it does not say "since —"', !/since —/.test(await page.innerText('#app')));

  /* ---- findings on the ticket ---- */
  await grow(page); await ev(() => editOrder(__walk.cp)); await wait(); const many = await ev(() => [inspFindings(db.inspections[__walk.done]).filter(f => f.state === 'Monitor').length, document.querySelector('.au-mon summary').textContent, document.querySelector('.au-mon').open, document.querySelectorAll('.au-mon tbody tr').length]);
  check('items only to watch are folded under the ones that need work, all of them still there', new RegExp('(^|, )' + many[0] + '( more)? to keep an eye on$').test(many[1]) && !many[2] && many[3] === many[0] + (+((many[1].match(/^(\d+) more needs? attention/) || [])[1]) || 0), many);
  await ev(() => { const d = document.querySelector('#wos-insp details.wofold'); if (d) d.open = true; }); await page.click('.au-mon summary'); await page.locator('.au-mon >> text=Recommend >> nth=0').click(); await wait(); check('and stay open after one is recommended', await ev(() => document.querySelector('.au-mon').open));

  /* ---- a change from another computer, and an old book ---- */
  const before = await ev(() => JSON.stringify(Object.keys(db.orders[__walk.cp]).sort())); await ev(() => { drawWO(); closeWO(); }); check('looking at a ticket adds nothing to it', await ev(() => JSON.stringify(Object.keys(db.orders[__walk.cp]).sort())) === before);
  await first('Completed'); await ev(() => { db.orders[cur.id].payments = [{ id: 'far', amount: orderTotals(cur).total, method: 'Card', at: '2027-01-12T18:00:00.000Z' }]; db.orders[cur.id].status = 'Invoiced'; const id = cur.id; cur = null; editOrder(id); }); check('a payment taken on another computer moves the next step on', await next() === 'Mark Paid / Closed', await next());
  const old = await open({ settings: { shopName: 'Werksform', laborRate: 125, techs: ['Sam'] }, customers: { c1: { id: 'c1', name: 'Dana' } }, vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3', mileage: 'about 90k' } }, orders: { o1: { id: 'o1', customerId: 'c1', vehicleId: 'v1', date: '12/20/2024', status: 'Paid', invoiceNo: 7, labor: [{ desc: 'Oil', hours: '1', rate: 100 }], parts: [], history: [{ at: '2024-12-20', from: '', to: 'Paid' }] } }, catalog: { labor: {}, parts: {} } });
  const was = await old.evaluate(() => orderTotals(db.orders.o1).total); await old.evaluate(() => editOrder('o1')); await old.waitForTimeout(90); check('an old invoice opens, keeps its total and its number, and is left alone', /INV-0*7/.test(await old.innerText('#woSheet')) && await old.evaluate(() => orderTotals(cur).total) === was && await old.evaluate(() => whenNice('2024-12-20')) === 'Dec 20, 2024', [was]);
  await old.evaluate(() => { closeWO(); openVehicle('v1'); }); check('miles typed as words stay as they were typed', /about 90k/.test(await old.innerText('#app'))); await old.context().close();
  const ph = await open(seedBook(), true); await ph.evaluate(() => editOrder(Object.values(db.orders).find(o => o.status === 'Invoiced').id)); await ph.waitForTimeout(90); check('on the phone the next step is on the screen, not off to the side', await ph.evaluate(() => { const r = document.querySelector('#woNext').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; }));

  /* ---- the whole program, calmer: only what matters now, the rest one press away ---- */
  await ev(() => { document.querySelectorAll('.askform,.toast').forEach(e => e.remove()); closeWO(); });
  const shows = async st => { await first(st); await wait(40); return ev(() => ({ folds: [...document.querySelectorAll('#woSheet .wofold:not([open])>summary b')].map(b => b.textContent), lend: document.querySelectorAll('#woSheet .toolbar>button:not(.au-menu *)').length, hidden: [...document.querySelectorAll('.wo-jump>button')].filter(b => b.hidden).length })); };
  const w1 = await shows('Estimate'), w2 = await shows('In Progress'), w3 = await shows('Completed');
  check('an estimate folds the floor, the inspection and the diagnosis to one line each; work in the bay shows them', ['On the floor', 'Multipoint inspection', 'Diagnosis'].every(x => w1.folds.includes(x) && w3.folds.includes(x)) && !w2.folds.includes('On the floor'), [w1, w2, w3]);
  await first('Estimate'); await page.click('#woSheet .au-foot .au-menu:last-of-type > summary'); await wait(40); const mn = await ev(() => { const b = document.querySelector('.au-menu[open]>div').getBoundingClientRect(); return [document.querySelectorAll('.au-menu[open]').length, b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight]; });
  await page.keyboard.press('Escape'); const mn2 = await ev(() => [document.querySelectorAll('.au-menu[open]').length, document.activeElement.tagName, !!cur]); check('More opens inside the screen; Escape closes it, not the ticket, and the key focus comes back', mn[0] === 1 && mn[1] && mn2.join() === '0,SUMMARY,true', [mn, mn2]);
  await page.click('#wos-labor ~ div .au-menu > summary'); await page.click('#wos-parts ~ div .au-menu > summary'); await wait(40); const one = await ev(() => document.querySelectorAll('.au-menu[open]').length); await page.click('.wo-head'); check('one menu at a time, and a click elsewhere closes it', one === 1 && await ev(() => document.querySelectorAll('.au-menu[open]').length) === 0, one);
  await ev(() => { tell('Short.'); tell('A long one. ' + 'x'.repeat(200) + '<img src=x onerror="window.__pwned=1">'); }); await wait(); check('the program speaks in its own boxes: short is a note, long waits for OK', /Short\./.test(await page.innerText('#toasts')) && /A long one/.test(await page.innerText('.au-tell')) && await page.locator('.au-tell .afcancel:visible').count() === 0 && !await ev(() => window.__pwned)); await ok();
  await ev(() => closeWO()); await ev(() => go('settings')); await wait();
  check('Settings is in four groups', await ev(() => [...document.querySelectorAll('.set-g')].map(x => x.textContent).join()) === 'The shop,Money,Work and reminders,Data and this computer');
  await page.fill('.set-find', 'tax rate'); const hits = await ev(() => document.querySelectorAll('#setHits button').length); await page.press('.set-find', 'Enter'); await wait(); check('typing finds a setting and Enter goes to it', hits > 0 && await ev(() => { const r = document.activeElement.getBoundingClientRect(); return document.activeElement.matches('input,select,textarea,button') && !document.activeElement.matches('.set-find') && r.top > 0 && r.bottom < innerHeight; }), hits);
  await page.fill('.set-find', '<b>zz'); check('and says so when there is nothing', /Nothing is called that/.test(await page.innerText('#setHits'))); await page.press('.set-find', 'Escape'); check('Escape brings the list back', await page.locator('#setList').isVisible());
  await ev(() => go('reports')); const rp = await ev(() => [[...document.querySelectorAll('.au-repg small')].map(x => x.textContent).join(), document.querySelectorAll('.au-repg [data-rep]').length, REP_TABS.length]); check('every report is in one of three groups', rp[0] === 'The shop,Money,Books' && rp[1] === rp[2], rp);
  const tg = await ev(() => { const all = [].concat(...TECH_GROUPS.map(g => g[1])); openTechData(Object.keys(db.vehicles)[0]); return [TECH_GROUPS.length, TECH_TABS.every(t => all.includes(t)), all.length === TECH_TABS.length, document.querySelectorAll('#app .tabs button').length]; }); check('technical data is four tabs with nothing lost', tg.join() === '4,true,true,4', tg);
  await ev(() => { floorTab = 'board'; go('board'); }); check('the floor has four numbers, and its columns are not shouting', await ev(() => document.querySelectorAll('.au-four .wcell').length) === 4 && /Ready for pickup/.test(await page.textContent('.kanban')) && !/READY FOR PICKUP/.test(await page.textContent('.kanban')));
  await ev(() => { fuQ = ''; fuChip = ''; go('followups'); }); const fg = await ev(() => { const r = [...document.querySelectorAll('#fuBox .fu-row')], ids = r.map(x => fuNow.rows.find(y => y.id === x.dataset.fu).cid); return { n: r.length, all: fuNow.rows.length, people: new Set(ids).size, heads: r.filter(x => !x.matches('.fu-also')).length, side: ids.every((c, i) => ids.indexOf(c) === i || ids[i - 1] === c), red: document.querySelectorAll('#fuBox .fu-also .primary').length }; });
  check('follow-ups list a person once with all their cars, and lose nobody', fg.n === fg.all && fg.heads === fg.people && fg.people < fg.n && fg.side && fg.red === 0, fg);
  await ev(() => { svcQuery = ''; svcSection = 'All'; svcOpen = {}; go('services'); }); const sv = await ev(() => [[...document.querySelectorAll('.svc-cat .muted')].reduce((a, x) => a + +x.textContent, 0), SEED.length, document.querySelectorAll('#app tbody tr:not(.svc-cat)').length]); await page.click('.svc-cat >> text=Brakes'); const sv2 = await ev(() => [document.querySelectorAll('#app tbody tr:not(.svc-cat)').length, document.activeElement.getAttribute('aria-expanded')]); await page.fill('#svcQ', 'brake pads'); const sv3 = await ev(() => [document.querySelectorAll('.svc-cat').length, document.querySelectorAll('#app tbody tr').length]);
  check('services fold by category, open with a press, and a search shows jobs straight away', sv[0] === sv[1] && sv[2] === 0 && sv2[0] > 0 && sv2[1] === 'true' && sv3[0] === 0 && sv3[1] > 0, [sv, sv2, sv3]); await page.fill('#svcQ', '');

  check('no page errors and no browser boxes', !errs.length, errs);
  await browser.close(); console.log(fails.length ? `${fails.length} FAILED of ${n}: ${fails.join('; ')}` : `all ${n} passed`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

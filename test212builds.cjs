/* 2.12, builds: long jobs made of ordinary tickets. The build must add up what
   the tickets say and never hold money itself, never lose a ticket, never tell
   the customer something meant for the shop, and cope with two computers.

   The money, by hand. Tax is 10% on everything, labor is $100 an hour.
     o1 invoiced   2 h + $50 part       250 + 25  =  275   paid 275
     o2 invoiced   5 h                  500 + 50  =  550   paid 200, owes 350
     o3 approved   3 h + 2 x $100       500 + 50  =  550   deposit 100
     o4 cancelled  10 h                                    40 still held
     o5 closed, no payment written down 1 h       =  110   settled
     quoted 275+550+550+110 = 1485   invoiced 275+550+110 = 935
     paid 275+200+100+40 = 615       on invoices 475, ahead 140
     owed 350   sold 2+5+3+1 = 11 h  clock 1.5 h
     budget 1400 -> 85 over; stage 2 budget 500 -> 50 over */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const pad = x => String(x).padStart(2, '0');
const day = n => { const t = new Date(); t.setHours(12); t.setDate(t.getDate() + n); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); };
const fin = { at: '2026-01-02T20:00:00Z', taxRate: 10, taxLabor: true, taxParts: true, taxFees: true, laborRate: 100, calc: 2 };
const T = (n, status, hours, x) => Object.assign({ id: 'o' + n, estimateNo: 10 + n, customerId: 'c1', vehicleId: 'v1', date: day(-20 + n), status, complaint: 'Work ' + n, labor: [{ id: 'l' + n, type: 'manual-labor', desc: 'Job ' + n, hours: String(hours), rate: 100, bill: 'H', rateSource: 'manual', source: 'MANUAL' }], parts: [], extras: [], payments: [], history: [], notes: 'TECHFINDING', internalNotes: 'SECRETTICKET' }, x || {});
const pay = (id, amount) => ({ id, amount, method: 'Card', at: '2026-01-03T20:00:00Z' });
const EVIL = `<img src=x onerror="window.__pwned=1">'"`;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const photo = (id, ctxId, custVisible, caption) => ({ id, name: id + '.png', file: id + '.png', mime: 'image/png', at: '2026-01-02T00:00:00Z', caption, custVisible, ctx: 'build', ctxId, orderId: '', vehicleId: 'v1', thumb: PNG });
const OLD = {
  settings: { shopName: 'Werksform', phone: '509-720-8239', laborRate: 100, rateMin: 50, rateMax: 200, taxRate: 10, taxLabor: true, taxParts: true, taxFees: true, partsMarkup: 77, nextInvoice: 1010, nextEstimate: 30, nextRO: 20, techs: ['Sam'] },
  customers: { c1: { id: 'c1', name: 'Dale Hansen', first: 'Dale', last: 'Hansen', phone: '509-555-0142', email: 'dale@example.com' }, c2: { id: 'c2', name: 'Pat Bold', phone: '509-555-0199' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2003', make: 'BMW', model: 'M3', plate: 'EMM-33' }, v2: { id: 'v2', customerId: 'c2', year: '2015', make: 'Ford', model: 'F-150' } },
  orders: {
    o1: T(1, 'Invoiced', 2, { invoiceNo: 1001, finalized: fin, payments: [pay('p1', 275)], parts: [{ id: 'x1', type: 'part', desc: 'Gasket', qty: '1', cost: '13.37', price: '50', markup: 40 }] }),
    o2: T(2, 'Invoiced', 5, { invoiceNo: 1002, finalized: fin, payments: [pay('p2', 200)] }),
    o3: T(3, 'Approved', 3, { roNo: 7, payments: [pay('p3', 100)], parts: [{ id: 'x3', type: 'part', desc: 'Bearing set', qty: '2', cost: '61.23', price: '100', markup: 40, procurement: 'Ordered', poId: 'po1' }, { id: 'x4', type: 'fluid', desc: 'Shelf oil', qty: '1', cost: '1', price: '', included: true }] }),
    o4: T(4, 'Cancelled', 10, { payments: [pay('p4', 40)] }),
    o5: T(5, 'Paid / Closed', 1, { invoiceNo: 1005, finalized: fin }),
    o6: T(6, 'Estimate', 1), o7: T(7, 'Estimate', 1, { customerId: 'c2', vehicleId: 'v2' })
  },
  vendors: { ve1: { id: 've1', name: 'Vendor' } },
  purchaseOrders: { po1: { id: 'po1', poNo: 1, vendorId: 've1', status: 'Ordered', expected: day(4), lines: [{ id: 'pl', desc: 'Bearing set', qty: 2, qtyReceived: 0, orderId: 'o3', roLineId: 'x3', status: 'Ordered' }] } },
  timeSessions: [{ id: 't1', orderId: 'o3', lineId: 'l3', tech: 'Sam', start: '2026-01-05T17:00:00Z', end: '2026-01-05T18:30:00Z' }],
  catalog: { labor: {}, parts: {}, overrides: {}, disabled: {} }, audit: []
};
const BOOK = JSON.parse(JSON.stringify(OLD));
[['o1', 's1'], ['o2', 's2'], ['o3', 's3'], ['o4', 's3'], ['o5', 's1']].forEach(([o, s]) => { BOOK.orders[o].projectId = 'b1'; BOOK.orders[o].stageId = s; });
BOOK.projects = {
  b1: { id: 'b1', name: 'Engine rebuild', customerId: 'c1', vehicleId: 'v1', state: 'Active', budget: 1400, arrived: day(-12), target: day(9), notes: 'SECRETBUILD', createdAt: '2026-01-01T00:00:00Z',
    stages: [{ id: 's1', name: 'Strip down', state: 'Done', doneOn: day(-6) }, { id: 's2', name: 'Machine work', state: 'In progress', finish: day(-3), budget: 500, notes: 'SECRETSTAGE' }, { id: 's3', name: 'Assembly', state: 'Not started' }],
    log: [{ id: 'e1', at: '2026-01-05T00:00:00Z', day: day(-8), author: 'AUTHORNAME', text: 'Engine is apart.', visible: true, stageId: 's1' }, { id: 'e2', at: '2026-01-06T00:00:00Z', day: day(-2), author: 'Sam', text: 'SECRETLOG', visible: false }],
    decisions: [{ id: 'd1', question: 'New oil pump?', note: 'SECRETASK', due: day(-1), askedAt: '2026-01-05T00:00:00Z', state: 'Waiting' }] },
  bx: { id: 'bx', name: EVIL, customerId: 'c2', vehicleId: 'v2', state: EVIL, budget: EVIL, target: EVIL, arrived: EVIL, notes: EVIL, nextSteps: EVIL, createdAt: EVIL, lastUpdateAt: EVIL, lastUpdateHow: EVIL,
    stages: [{ id: 'sx' + EVIL, name: EVIL, state: EVIL, finish: EVIL, budget: EVIL, notes: EVIL }], log: [{ id: 'ex', at: EVIL, day: EVIL, author: EVIL, text: EVIL, visible: true }], decisions: [{ id: 'dx', question: EVIL, due: EVIL, askedAt: EVIL, note: EVIL }] },
  bare: { id: 'bare', name: 'Bare', customerId: 'c2', vehicleId: 'v2' }
};
BOOK.attachments = { a1: photo('a1', 'b1|e1', true, 'SEEPHOTO'), a2: photo('a2', 'b1|e1', false, 'HIDEPHOTO'), a3: photo('a3', 'b1|e2', true, 'HIDEENTRY') };

(async () => {
  const failures = []; let n = 0;
  const check = (name, ok, detail) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(detail === undefined ? '' : detail))); if (!ok) failures.push(name); };
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  const ev = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms || 80);
  const up = async () => { await page.goto(APP); await page.waitForFunction(() => window.__booted); await ev(() => { window.print = () => {}; window.__opened = []; window.__hubTestOpen = async u => { window.__opened.push(u); }; }); await wait(); };
  const load = async b => { await page.goto(APP); await ev(t => { dirty = false; cur = null; localStorage.clear(); localStorage.setItem('jzd.shop.db', t); }, JSON.stringify(b)); await up(); };
  const fill = async v => { for (const k of Object.keys(v)) { const el = page.locator('.askform #af_' + k); if (typeof v[k] === 'boolean') await el.setChecked(v[k]); else if (await el.evaluate(e => e.tagName) === 'SELECT') await el.selectOption(v[k]); else await el.fill(v[k]); } };
  const ok = async () => { await page.click('.askform .afok'); await wait(); };
  const app = () => page.locator('#app').innerText(), ask = () => page.locator('.askform').last().innerText();
  const toast = () => ev(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | '));
  const act = t => page.locator('.toast button', { hasText: t }).last().click();
  const quiet = () => ev(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  /* what Shop Sync does with another computer's change */
  const remote = ps => ev(ps => { ps.forEach(p => syncApplyPatch(p)); syncRedraw(ps); }, ps);

  /* ---- an old book ---- */
  await load(OLD);
  const before = await ev(() => JSON.stringify([db.settings, db.orders]));
  await ev(() => go('builds')); await wait();
  check('a book from before builds opens, and the empty screen says what to do', /No builds yet/.test(await app()) && await page.locator('#app >> text=+ New build').count() === 2);
  await ev(() => { go('dash'); openVehicle('v1'); quickSearch('m3'); });
  check('looking around writes nothing into it', before === await ev(() => JSON.stringify([db.settings, db.orders])) && await ev(() => db.settings.partsMarkup === 77 && !('buildTemplates' in db.settings)));

  /* ---- start one from a list ---- */
  await ev(() => go('builds')); await page.locator('#app >> text=+ New build').first().click(); await wait();
  await page.fill('#qkIn', 'hansen'); await page.keyboard.press('Enter'); await wait();
  await fill({ name: 'Wheels', tpl: 'bt_wheels', budget: '-5' }); await ok();
  check('a budget below zero is refused with the form still open', /below zero/.test(await ask()));
  await fill({ budget: '1,250.50' }); await ok();
  const made = await ev(() => { const p = vals(db.projects)[0]; return { n: p.stages.length, ids: new Set(p.stages.map(s => s.id)).size, b: p.budget, c: p.customerId, v: p.vehicleId, extra: p.stages.some(s => s.budget || s.start || s.finish || s.notes), view, at: !!p.createdAt && !!p.updatedAt }; });
  check('a build from a list has its stages with their own ids, and no invented money or dates', made.n === 6 && made.ids === 6 && made.b === 1250.5 && made.c === 'c1' && made.v === 'v1' && !made.extra && made.view === 'build' && made.at, made);
  const lists = await ev(() => BUILD_TEMPLATES.map(t => t.name + t.stages).join(' '));
  check('the ready lists hold no numbers and no tuning', !/\d|tun(e|ing)|dyno|remap/i.test(lists), lists);
  await ev(() => { editTemplates(); }); await wait(); await page.locator('.aprow', { hasText: 'Restoration' }).click(); await wait(); await fill({ stages: 'One\n\n  Two  ' }); await ok();
  await page.keyboard.press('Escape'); await wait();
  check('a list can be edited, and the others stay', await ev(() => buildTemplates().length === 5 && templateStages(buildTemplates().find(t => t.id === 'bt_resto')).join('|') === 'One|Two' && BUILD_TEMPLATES[4].stages.length > 20));
  await page.reload(); await up();
  check('the build and the edited list survive a restart', await ev(() => vals(db.projects).length === 1 && db.settings.buildTemplates.length === 5));

  /* ---- the money ---- */
  await load(BOOK);
  const m = await ev(() => { const m = buildMoney(buildTickets(db.projects.b1)); return { q: m.quoted, i: m.invoiced, p: m.paid, pi: m.paidInv, a: m.ahead, o: m.owed, s: m.settled, h: m.sold, c: m.clocked, over: buildOver(db.projects.b1, m) }; });
  check('quoted, invoiced, paid, owed and hours match the figures worked by hand', JSON.stringify(m) === JSON.stringify({ q: 1485, i: 935, p: 615, pi: 475, a: 140, o: 350, s: 110, h: 11, c: 1.5, over: 85 }), m);
  const shot = await ev(() => JSON.stringify(db.orders));
  await ev(() => openBuild('b1')); const pg = await app();
  check('the page shows them, with the budget and stage warnings', ['$1,400.00', '$1,485.00', '$935.00', '$615.00', '$140.00 paid ahead', '$350.00', '1.5 on the clock', '$85.00 over the budget', '$50.00 over'].every(x => pg.indexOf(x) >= 0), pg.slice(0, 900));
  check('12 days in the shop, and what is holding it up', /12 days in the shop/.test(pg) && /Machine work is 3 days past its date/.test(pg) && /Waiting on the customer: New oil pump\?/.test(pg) && /1 part on the way/.test(pg), pg.slice(0, 900));
  check('a part shows the purchase order date; a part off the shelf does not show', await ev(d => { const l = buildParts(db.projects.b1); return l.length === 1 && l[0].x.id === 'x3' && l[0].day === d && !l[0].late; }, day(4)));
  check('looking changed no ticket', shot === await ev(() => JSON.stringify(db.orders)));
  check('with no figure of its own, the budget is what the stages add up to', await ev(() => { const p = JSON.parse(JSON.stringify(db.projects.b1)); p.budget = ''; p.stages[2].budget = 250.25; return buildBudget(p).total === 750.25; }));

  /* ---- stages ---- */
  await page.locator('[data-stage=s3] [data-mv="-1"]').click(); await wait();
  check('a stage moves up, its tickets go with it, and the keyboard stays on the button', await ev(() => db.projects.b1.stages.map(s => s.id).join() === 's1,s3,s2' && db.orders.o3.stageId === 's3' && document.activeElement.dataset.mv === '-1'));
  await page.locator('[data-stage=s3] [data-mv="1"]').click(); await wait();
  await page.locator('[data-stage=s3] >> text=Finish').first().click(); await wait();
  check('finishing a stage says its ticket is not invoiced, and does not invoice it', /RO-7 is not invoiced yet/.test(await toast()) && await ev(() => db.projects.b1.stages[2].state === 'Done' && db.projects.b1.stages[2].doneOn === todayStr() && db.orders.o3.status === 'Approved'), await toast());
  await page.locator('[data-stage=s3] select').selectOption('In progress'); await wait();
  check('and it can be reopened', await ev(() => !db.projects.b1.stages[2].doneOn && db.projects.b1.stages[2].state === 'In progress')); await quiet();
  await page.locator('[data-stage=s2] [title="Remove this stage"]').click(); await wait();
  const gone = await ev(() => db.projects.b1.stages.length === 2 && db.orders.o2.stageId === 's2' && buildMoney(buildTickets(db.projects.b1)).quoted === 1485);
  check('removing a stage keeps its ticket on the build', gone && /Tickets not in a stage/.test(await app()));
  await act('Undo'); await wait();
  check('Undo puts it back in its place', await ev(() => db.projects.b1.stages.map(s => s.id).join() === 's1,s2,s3')); await quiet();
  await ev(() => { editStage('b1', 's2'); }); await wait(); await fill({ start: day(5), finish: day(2) }); await ok();
  check('a finish before the start is refused', /before the start/.test(await ask())); await page.keyboard.press('Escape'); await wait();

  /* ---- tickets ---- */
  await page.locator('[data-stage=s2] >> text=+ New ticket for this stage').click(); await wait();
  check('a new ticket knows its customer, car, build and stage, and is not in the book yet', await ev(() => cur.customerId === 'c1' && cur.vehicleId === 'v1' && cur.projectId === 'b1' && cur.stageId === 's2' && !db.orders[cur.id] && !woDirty()) && /Build: Engine rebuild/.test(await page.locator('.wo-head').innerText()));
  const nid = await ev(() => { cur.labor.push({ id: 'nl', type: 'manual-labor', desc: 'Bore', hours: '1', rate: 100, bill: 'H', rateSource: 'manual' }); saveOrder(); return buildTickets(db.projects.b1).map(o => o.id).find(i => BOOKLESS(i)); function BOOKLESS(i) { return !/^o\d$/.test(i); } });
  check('saved, it counts: 1485 + 110 = 1595', !!nid && await ev(() => buildMoney(buildTickets(db.projects.b1)).quoted === 1595));
  await ev(i => { db.orders[i].status = 'Estimate'; dupTicket(i); }, nid); await wait();
  check('a duplicate of a ticket is not put on the build by itself', await ev(() => !cur.projectId)); await ev(() => closeWO());
  await ev(i => { delete db.orders[i]; }, nid);
  await ev(() => { buildLinkTicket('b1', 's1'); }); await wait();
  const offered = await page.locator('.aplist').innerText();
  check('only this customer\'s free tickets for this car can be linked', /EST-16/.test(offered) && !/EST-17|INV-|RO-7/.test(offered), offered);
  await page.keyboard.press('Enter'); await wait();
  check('linking writes only the link', await ev(b => { const a = JSON.parse(JSON.stringify(db.orders.o6)); const l = a.projectId + a.stageId; delete a.projectId; delete a.stageId; return l === 'b1s1' && JSON.stringify(a) === JSON.stringify(b); }, BOOK.orders.o6));
  await quiet(); await ev(() => { buildMoveTicket('o6'); }); await wait(); await fill({ to: '-' }); await ok();
  check('and it can be taken off again', await ev(() => !('projectId' in db.orders.o6) && !('stageId' in db.orders.o6)));
  await ev(() => editOrder('o3')); await page.click('.bld-chip'); await wait();
  check('the chip on a ticket opens its build', await ev(() => !cur && view === 'build' && buildId === 'b1'));

  /* ---- log, photos, decisions ---- */
  await quiet(); await page.click('text=+ Add entry'); await wait(); await fill({ text: 'Block is back.', visible: true, author: 'Sam' }); await ok();
  const eid = await ev(() => db.projects.b1.log[2].id);
  await ev(id => pickPhotos('build', 'b1|' + id), eid);
  await page.setInputFiles('#attInput', { name: 'block.png', mimeType: 'image/png', buffer: Buffer.from(PNG.split(',')[1], 'base64') }); await wait(400);
  const ph = await ev(id => { const a = attsFor('build', 'b1|' + id)[0]; return a && [a.custVisible, a.vehicleId, a.orderId]; }, eid);
  check('a photo is kept with its entry, on the car, seen by whoever the entry is for', JSON.stringify(ph) === '[true,"v1",""]', ph);
  await ev(id => pickPhotos('build', 'b1|e2'), eid);
  await page.setInputFiles('#attInput', { name: 'inside.png', mimeType: 'image/png', buffer: Buffer.from(PNG.split(',')[1], 'base64') }); await wait(400);
  check('on a shop only entry it starts as shop only', await ev(() => attsFor('build', 'b1|e2').some(a => a.name === 'inside.png' && a.custVisible === false)));
  await quiet(); await ev(() => { answerDecision('b1', 'd1'); }); await wait(); await fill({ answer: 'Yes, new one' }); await ok();
  check('an answer is recorded with who and when', await ev(() => { const d = db.projects.b1.decisions[0]; return d.state === 'Answered' && d.answeredBy === 'Dale Hansen' && d.how === 'Phone' && !!d.answeredAt && d.question === 'New oil pump?'; }) && !/Waiting on the customer/.test(await app()));

  /* ---- what the customer sees ---- */
  await load(BOOK);
  const doc = await ev(() => docBuildUpdate(db.projects.b1, '')), msg = await ev(() => buildMessage(db.projects.b1));
  const said = doc.replace(/<style[\s\S]*?<\/style>/g, '').replace(/(src="data|style=")[^"]*"/g, '');
  for (const [w, t] of [['document', said], ['message', msg]]) check('the ' + w + ' holds nothing meant for the shop', !/SECRET|TECHFINDING|AUTHORNAME|HIDE|13\.37|61\.23|1,400|1,485|budget|margin|markup|clock/i.test(t), t.match(/SECRET\w*|TECHFINDING|AUTHORNAME|HIDE\w*|13\.37|61\.23|1,400|1,485|budget|margin|markup|clock/i));
  check('it has the stages, the visible entry with its photo, the question and what is next', ['1 of 3 stages done', 'Engine is apart.', 'SEEPHOTO', 'New oil pump?', 'We are working on: Machine work. Next: Assembly.'].every(x => said.indexOf(x) >= 0));
  const nums = await ev(h => { const d = document.createElement('div'); d.innerHTML = h; return d.innerText.replace(/\s+/g, ' ') + d.textContent.replace(/\s+/g, ' '); }, doc);
  check('and the money: invoiced 935, settled 110, paid 475, ahead 140, owed 350', ['$935.00', '$110.00', '$475.00', '$140.00', '$350.00'].every(x => nums.indexOf(x) >= 0) && /Invoiced so far \$935.00, paid \$615.00, owed now \$350.00/.test(msg), msg);
  await ev(() => { db.orders.o2.customerId = 'c2'; openBuild('b1'); });
  check('a ticket written for somebody else stays off this customer\'s paper', await ev(() => { const h = docBuildUpdate(db.projects.b1, ''); return h.indexOf('INV-1002') < 0 && h.indexOf('INV-1001') > 0; }) && /different customer/.test(await app()));
  await ev(() => { db.orders.o2.customerId = 'c1'; printBuildUpdate('b1'); }); await wait(300);
  check('it prints through the branded page', await page.locator('#printArea .wf-band').count() === 1 && /Engine is apart/.test(await page.locator('#printArea').textContent()));
  await act('Yes, note it'); await wait();
  check('after an update, only newer entries count as news', await ev(() => { const p = db.projects.b1; return p.lastUpdateHow === 'paper or PDF' && buildNews(p, p.lastUpdateAt).length === 0 && buildMessage(p).indexOf('Latest:') < 0; }));
  await quiet(); await ev(() => { messageBuild('b1'); }); await wait();
  check('nothing is opened until the person says so', await ev(() => window.__opened.length === 0));
  await fill({ text: 'Hi & bye' }); await ok();
  check('the message opens in their own app, addressed, as they left it', await ev(() => window.__opened.length === 1 && window.__opened[0] === 'sms:+15095550142?body=Hi%20%26%20bye'), await ev(() => window.__opened));

  /* ---- finding it ---- */
  await quiet(); await ev(() => go('dash')); const dash = await page.locator('.dash-att').innerText();
  check('the dashboard names the late stage and the open question', /Machine work, 3 days late/.test(dash) && /New oil pump\?/.test(dash), dash);
  await page.locator('.dash-item', { hasText: 'Machine work' }).click(); await wait();
  check('and goes to the build', await ev(() => view === 'build' && buildId === 'b1'));
  await page.keyboard.press('Control+k'); await page.fill('#qkIn', 'engine reb'); await wait(); await ev(() => go('dash')); await page.keyboard.press('Enter'); await wait();
  check('Ctrl+K finds it', await ev(() => view === 'build' && buildId === 'b1'));
  await ev(() => openSearch('engine rebuild')); await wait(); await page.locator('#app .fr-hit', { hasText: 'Engine rebuild' }).first().click(); await wait();
  check('so does the full search page', await ev(() => view === 'build' && buildId === 'b1'));
  await ev(() => openVehicle('v1')); check('the car lists its builds', /Engine rebuild/.test(await app()) && /1 of 3 stages done/.test(await app()));
  await ev(() => { delVehicle('v1'); }); await wait(); check('a car with a build is not deleted', /can.t be deleted/.test(await ask()) && /1 build/.test(await ask()), await ask()); await page.keyboard.press('Escape'); await wait();
  check('merging customers takes the build along', await ev(() => { mergeCustomers('c2', 'c1'); return db.projects.b1.customerId === 'c2'; }));

  /* ---- hostile text ---- */
  await load(BOOK);
  await ev(() => { go('builds'); openBuild('bx'); }); await wait(); const bx = await app();
  await ev(() => { openVehicle('v2'); go('dash'); openSearch('img'); openBuild('bx'); document.querySelector('#printArea').innerHTML = docBuildUpdate(db.projects.bx, ''); }); await wait(200);
  await ev(() => { editBuild('bx'); }); await wait(); await page.keyboard.press('Escape'); await wait();
  await ev(() => { const o = db.orders.o7; o.projectId = 'bx'; editOrder('o7'); }); await wait(200); await ev(() => closeWO());
  await ev(() => { openBuild('bx'); }); await page.locator('[data-stage] >> text=Finish').first().click(); await wait();
  check('hostile text is only text, on every screen and on paper', await ev(() => !window.__pwned && !document.querySelector('#app img[src=x],#printArea img[src=x],#woSheet img[src=x],#toasts img')) && bx.indexOf('<img src=x') >= 0 && await ev(() => db.projects.bx.stages[0].state === 'Done'));
  await ev(() => openBuild('bare')); check('a build with nothing in it still opens', /No stages yet/.test(await app()) && await ev(() => !('stages' in db.projects.bare)));

  /* ---- another computer ---- */
  await load(BOOK); await ev(() => { openBuild('b1'); editStage('b1', 's2'); }); await wait(); await page.fill('#af_notes', 'My note');
  check('while a form is open, other changes wait', await ev(() => syncEditorOpen()));
  await ev(() => { db.projects.b1.stages = db.projects.b1.stages.map(s => s.id === 's2' ? Object.assign({}, s, { name: 'Machine shop', finish: '2027-02-01' }) : Object.assign({}, s)).concat({ id: 's9', name: 'Added elsewhere', state: 'Not started' }); });
  await ok();
  check('saving writes only what was changed here', await ev(() => { const s = db.projects.b1.stages; return s[1].notes === 'My note' && s[1].name === 'Machine shop' && s[1].finish === '2027-02-01' && s.length === 4; }));
  await ev(() => { editLog('b1', 'e1'); }); await wait(); await page.fill('#af_text', 'half typed');
  await ev(() => { db.projects.b1.log = db.projects.b1.log.filter(e => e.id !== 'e1'); }); await ok();
  check('saving an entry somebody else removed says so and brings nothing back', /removed on another computer/.test(await toast()) && await ev(() => db.projects.b1.log.length === 1));
  await quiet(); await remote([{ path: ['projects', 'b1', 'name'], value: 'Renamed there' }]);
  check('a change from another computer shows by itself', /Renamed there/.test(await app()));
  await ev(() => go('builds')); await page.fill('#bq', 'renam'); await remote([{ path: ['projects', 'b1', 'name'], value: 'Renamed again' }]);
  check('it does not disturb a half typed search', await page.locator('#bq').inputValue() === 'renam' && await ev(() => document.activeElement.id === 'bq'));
  await ev(() => { document.activeElement.blur(); openBuild('b1'); editBuild('b1'); }); await wait(); await page.fill('#af_name', 'Typed here'); await ev(() => { delete db.projects.b1; }); await ok();
  check('a build deleted elsewhere is not half brought back, and the page says what happened', await ev(() => !db.projects.b1) && /no longer in the book/.test(await app()) && /removed on another computer/.test(await toast()));
  await ev(() => editOrder('o3')); check('its ticket still opens, with no chip', await page.locator('.bld-chip').count() === 0); await ev(() => closeWO());

  /* ---- finishing and deleting ---- */
  await load(BOOK); await ev(() => { openBuild('b1'); finishBuild('b1'); }); await wait(); const f = await ask();
  check('finishing lists what is still open', /2 stages not done/.test(f) && /RO-7 not invoiced/.test(f) && /\$350.00 still owed/.test(f) && /1 question/.test(f), f);
  await ok(); await ev(() => { go('builds'); buildTab = 'finished'; render(); });
  check('it moves to Finished and leaves the attention list', /Engine rebuild/.test(await app()) && await ev(() => !dashAttention().some(g => g.items.some(i => i.build === 'b1'))));
  const money0 = await ev(() => JSON.stringify(vals(db.orders).map(o => { const c = Object.assign({}, o); delete c.projectId; delete c.stageId; return c; })));
  await quiet(); await ev(() => { openBuild('b1'); delBuild('b1'); }); await wait(); const d = await ask(); await ok();
  check('deleting says the tickets stay, and they do, untouched', /5 tickets stay exactly as they are/.test(d) && await ev(b => !db.projects.b1 && vals(db.orders).length === 7 && !vals(db.orders).some(o => o.projectId === 'b1') && JSON.stringify(vals(db.orders)) === b, money0), d);
  check('its photos move to the car', await ev(() => attsFor('vehicle', 'v1').length === 3));
  await act('Undo'); await wait();
  check('Undo brings back the build, its links and its photos', await ev(() => db.projects.b1.stages.length === 3 && db.orders.o2.stageId === 's2' && buildTickets(db.projects.b1).length === 5 && attsFor('build', 'b1|e1').length === 2 && attsFor('vehicle', 'v1').length === 0));
  await page.reload(); await up(); check('and it is all there after a restart', await ev(() => buildMoney(buildTickets(db.projects.b1)).quoted === 1485));

  await page.setViewportSize({ width: 390, height: 844 }); await ev(() => openBuild('b1')); await wait();
  check('at phone width nothing on the page runs off the side', await ev(() => ![...document.querySelectorAll('#app *')].some(e => e.getBoundingClientRect().right > 391)), await ev(() => [...document.querySelectorAll('#app *')].filter(e => e.getBoundingClientRect().right > 391).map(e => e.className).slice(0, 5)));
  check('no page errors', errors.length === 0, errors);
  await browser.close();
  console.log(failures.length ? `\n${failures.length} of ${n} FAILED:\n  ` + failures.join('\n  ') : `\nAll ${n} checks passed.`);
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

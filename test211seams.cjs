/* 2.11, where the parts of the program meet: leaving a ticket for somewhere
   else, two computers changing the same thing, undoing after something else has
   happened, and closing the window half way through a form. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const line = (id, desc, hours) => ({ id, type: 'manual-labor', desc, hours, rate: 125, bill: 'H', rateSource: 'manual', source: 'MANUAL' });
const ticket = (id, customerId, vehicleId, no) => ({ id, customerId, vehicleId, date: '2026-12-01', status: 'Estimate', estimateNo: no, complaint: 'Squeal', labor: [line('a' + id, 'Front brakes', '2'), line('b' + id, 'Rear brakes', '1')], parts: [], extras: [], payments: [], history: [] });
const BOOK = JSON.stringify({
  settings: { shopName: 'S', addr: '1 A St', laborRate: 125, rateMin: 100, rateMax: 140, partsMarkup: 40, taxRate: 9, taxLabor: true, taxParts: true, nextInvoice: 1010, nextEstimate: 30, nextRO: 20, techs: ['Sam', 'Al'], bays: ['Bay 1'] },
  customers: { c1: { id: 'c1', name: 'Dale Hansen', first: 'Dale', last: 'Hansen', phone: '509-555-0142', archived: true }, c2: { id: 'c2', name: 'Dale Hansen', phone: '509-555-0199' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2015', make: 'Ford', model: 'F-150' }, v2: { id: 'v2', customerId: 'c2', year: '2003', make: 'Toyota', model: 'Avalon' } },
  orders: { o1: ticket('o1', 'c1', 'v1', 11), o2: ticket('o2', 'c2', 'v2', 12), o3: ticket('o3', 'c1', 'v1', 13) },
  appointments: { a1: { id: 'a1', customerId: 'c2', vehicleId: 'v2', date: '2026-12-28', time: '09:00', hours: 1, status: 'Scheduled', tech: 'Sam', bay: '', concern: '', notes: '', requested: [], history: [], orderId: '', reminder: { status: 'Not sent' } } },
  parts: {}, catalog: { labor: { cl1: { id: 'cl1', desc: 'Oil service', hours: '1', rate: '125' } }, parts: {} }, audit: []
});
(async () => {
  const failures = []; let n = 0;
  const check = (name, ok, detail) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(detail === undefined ? '' : detail))); if (!ok) failures.push(name); };
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errors = [], boxes = []; let yes = true;
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => { boxes.push(d.message()); yes ? d.accept() : d.dismiss(); });
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  const ev = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms || 80);
  const up = async () => { await page.goto(APP); await page.waitForFunction(() => window.__booted); await wait(); };
  const fresh = async () => { boxes.length = 0; yes = true; await page.goto(APP); await ev(t => { if (typeof dirty !== 'undefined') dirty = false; cur = null; localStorage.clear(); localStorage.setItem('jzd.shop.db', t); }, BOOK); await up(); };
  const ask = () => ev(() => [...document.querySelectorAll('.askform')].map(x => x.innerText).join('|'));
  const undo = which => page.locator('.toast button', { hasText: 'Undo' })[which || 'first']().click();
  const jump = async words => { await page.keyboard.press('Control+k'); await page.fill('#qkIn', words); await page.keyboard.press('Enter'); await wait(); };

  /* ---- the ticket is on disk before anything else opens ---- */
  await fresh();
  await ev(() => { const i = newInspection('o1', 'v1'); db.inspections[i.id] = i; editOrder('o1'); }); await page.fill('#o_complaint', 'Typed, then inspected');
  await ev(() => openInspection('o1')); await wait(1200); await up();
  check('opening the inspection keeps what was typed on the ticket', await ev(() => db.orders.o1.complaint === 'Typed, then inspected'));
  await ev(() => { editOrder(null, { customerId: 'c2', vehicleId: 'v2' }); openInspection(cur.id); }); await wait(1200); await up();
  check('a new ticket sent to inspection is still there, and its number is used', await ev(() => Object.keys(db.orders).length === 4 && Number(db.settings.nextEstimate) === 31));
  await ev(() => { editOrder(null); cur.parts.push({ id: 'px', type: 'part', desc: 'Belt', qty: '1', cost: '', price: '9' }); drawWO(); });
  for (const act of ['openInspection(cur.id)', 'orderPartDialog(cur.id,"px")', 'installPart(0)', 'returnDialog(0)']) { await ev(a => { document.querySelectorAll('.toast').forEach(t => t.remove()); eval(a); }, act); boxes.push(...await ev(() => [...document.querySelectorAll('.toast')].map(t => t.textContent))); }
  check('nothing on a ticket with no customer is written to the book', await ev(() => Object.keys(db.orders).length === 4 && !!cur && !db.orders[cur.id]) && boxes.length === 4, boxes);

  /* ---- unsaved work kept ---- */
  await fresh();
  await ev(() => editOrder('o1')); await page.fill('#o_complaint', 'Before the crash'); await wait(400); await up();
  await page.click('.askform .afcancel'); await ev(() => editOrder('o2')); await wait(400); await page.keyboard.press('Escape'); await wait();
  await ev(() => editOrder('o3')); await page.fill('#o_complaint', 'A second one'); await wait(400); await up();
  const first = await ask(); await page.click('.askform .afcancel'); await wait(); const second = await ask();
  check('"Not now" keeps the draft through other tickets and other crashes', /EST-13/.test(first) && /EST-11/.test(second), [first, second]);
  await page.click('.askform .afok'); await wait();
  check('and it opens with what was typed', await ev(() => cur.id === 'o1' && cur.complaint === 'Before the crash'));
  await ev(() => saveOrder()); await up(); await page.click('.askform [data-choice=drop]'); await wait(); await up();
  check('and is not offered again once it is saved or thrown away', await ask() === '');
  await ev(() => editOrder('o1')); await page.fill('#o_complaint', 'Late note'); await ev(() => { pullWO(); cur.labor[0].hours = '9'; drawWO(); }); await wait(400);
  await ev(() => { const o = db.orders.o1; setStatus(o, 'Invoiced'); recordPayment(o, 100, 'Card', ''); window.__d = localStorage.getItem(WO_DRAFT_KEY); closeWO(); save(); }); const billed = await ev(() => orderTotals(db.orders.o1).total); await wait(1000); await ev(() => localStorage.setItem(WO_DRAFT_KEY, window.__d)); await up();
  await page.click('.askform .afok'); await wait(); await ev(() => saveOrder());
  check('a draft from before a ticket was invoiced brings back the note, not the lines or the money', await ev(b => { const o = db.orders.o1; return o.status === 'Invoiced' && !!o.invoiceNo && o.payments.length === 1 && orderTotals(o).total === b && o.complaint === 'Late note'; }, billed), await ev(b => { const o = db.orders.o1; return [o.status, o.invoiceNo, o.payments.length, orderTotals(o).total, b, o.complaint]; }, billed));
  await ev(() => { editOrder('o2'); insertCat('labor', 'cl1'); }); await wait(400);
  check('a saved line dropped in counts as unsaved work', await ev(() => !!localStorage.getItem(WO_DRAFT_KEY)));

  /* ---- undo puts back one thing ---- */
  await fresh();
  await ev(() => { editOrder('o1'); delLine('labor', 0); moveToOption('labor', 0); }); await undo();
  check('undoing one removed line does not bill work that is now optional', await ev(() => cur.labor.map(l => l.desc).join() === 'Front brakes' && cur.options.length === 1));
  await ev(() => { closeWO(); document.querySelectorAll('.toast').forEach(t => t.remove()); editOrder('o2'); delLine('labor', 0); delLine('labor', 0); }); await undo();
  check('undoing one of two brings back that one', await ev(() => cur.labor.length === 1 && cur.labor[0].desc === 'Front brakes'));
  await undo('last'); check('and then the other', await ev(() => cur.labor.map(l => l.desc).sort().join() === 'Front brakes,Rear brakes'));
  await ev(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); delLine('labor', 0); changeStatus('Invoiced'); }); const t1 = await ev(() => orderTotals(cur).total); await undo();
  check('a finished invoice does not change because of an old Undo', await ev(t => orderTotals(cur).total === t, t1));
  yes = false; boxes.length = 0; await ev(() => { closePaid(); }); boxes.push(await ask()); await page.click('.askform .afcancel'); await wait();
  check('Mark Paid asks when money is still owed', await ev(() => cur.status === 'Invoiced') && /still owed/.test(boxes[0] || ''), boxes); yes = true;
  await ev(() => recordAuthorization(cur, 'Declined', 'Dale', 'Phone', 1, ''));
  check('a decline noted on an invoice leaves it owed', await ev(() => cur.status === 'Invoiced'));

  /* ---- going somewhere else ---- */
  await fresh();
  for (const o of ['null', '"o1"']){ await ev(x => editOrder(JSON.parse(x)), o); await wait(); await jump('settings'); check('leaving a ' + (o === 'null' ? 'blank' : 'saved') + ' ticket nobody changed asks nothing', await ask() === '' && await ev(() => view === 'settings' && !cur)); await ev(() => go('dash')); }
  await ev(() => newAppointmentFor('c2', 'v2')); await page.fill('#a_concern', 'Noise'); await jump('new appointment');
  check('a second new appointment does not throw away the first', /Keep this appointment/.test(await ask()) && await page.inputValue('#a_concern') === 'Noise');
  await page.click('.askform >> text=Save it'); await wait();
  check('which can be kept on the way', await ev(() => Object.values(db.appointments).some(a => a.concern === 'Noise') && !!apptDraft));
  await ev(() => { apptDraft = null; go('dash'); });

  /* ---- merging ---- */
  await ev(() => { openCustomer('c2'); mergeDialog('c2'); }); await page.selectOption('#fr_other', 'c1'); await page.check('[name=fr_keep][value=c1]');
  check('the merge says which record is archived', /archived/.test(await ev(() => [...document.querySelectorAll('.fr-keep')].map(x => x.innerText).join())));
  await page.click('#fr_merge'); await wait();
  check('and somebody still being worked with is not left archived', await ev(() => activeCustomers().length === 1 && activeVehicles().length === 2));
  await ev(() => { db.customers.c1.notes = 'typed after'; }); await undo();
  check('undoing a merge keeps what was typed since', await ev(() => db.customers.c1.notes === 'typed after' && db.customers.c1.archived === true && !!db.customers.c2 && !db.customers.c1.phone2 && !db.mergedInto.c2));
  await ev(() => { mergeCustomers('c1', 'c2'); db.orders.late = { id: 'late', customerId: 'c2', vehicleId: 'v2', labor: [], parts: [], status: 'Estimate' }; db.customers.c2 = { email: 'new@example.com', phone: '509-555-7777' }; followMerges(); });
  check('work another computer did for the merged record follows it', await ev(() => db.orders.late.customerId === 'c1' && !db.customers.c2 && db.customers.c1.email === 'new@example.com' && db.customers.c1.phone === '509-555-0142' && db.audit.some(a => a.action === 'customer-merge-late' && /7777/.test(a.from))));
  const back = await ev(() => { db.orders.o3.complaint = 'Changed here'; const p = Object.keys(db.orders.o3).filter(k => k !== 'complaint').map(k => ({ path: ['orders', 'o3', k], del: true })); const g = syncHalfGone(p); p.forEach(syncApplyPatch); const half = !db.orders.o3.id; return [half, syncPutBack(g), db.orders.o3.id, db.orders.o3.estimateNo, db.orders.o3.complaint]; });
  check('a ticket deleted elsewhere while it was being changed here goes back whole', JSON.stringify(back) === JSON.stringify([true, 1, 'o3', 13, 'Changed here']), back);

  /* ---- a screen older than the book writes only what was changed on it ---- */
  await fresh();
  await ev(() => openAppointment('a1')); await page.click('#a_notes'); await page.keyboard.type('Bring keys');
  await ev(() => rescheduleAppointment(db.appointments.a1, '2026-12-30', '14:00', 'Al', 'called')); await page.keyboard.press('Tab'); await wait();
  check('a note typed here does not undo a reschedule made elsewhere', await ev(() => { const a = db.appointments.a1; return a.date === '2026-12-30' && a.time === '14:00' && a.tech === 'Al' && a.notes === 'Bring keys'; }));
  await page.fill('#a_notes', ''); await page.keyboard.press('Tab'); await wait();
  check('and typing it back out counts too', await ev(() => db.appointments.a1.notes === ''));
  await ev(() => go('settings')); await page.fill('#s_shopName', 'New name'); await page.fill('#s_rateMin', '200'); await page.fill('#s_partsMarkup', 'abc');
  await ev(() => { db.settings.laborRate = 150; db.settings.addr = '2 B St'; db.settings.timerWarnHours = 7; }); await ev(() => saveAllSettings()); await wait();
  check('saving settings leaves alone what another computer changed', await ev(() => { const s = db.settings; return s.shopName === 'New name' && s.laborRate === 150 && s.addr === '2 B St' && s.timerWarnHours === 7; }));
  check('and says so when something typed could not be used', await ev(() => db.settings.rateMin === 100 && db.settings.partsMarkup === 40 && /Not changed.*rate range.*markup/.test([...document.querySelectorAll('.toast')].map(t => t.innerText).join(' '))));

  /* ---- closing the window ---- */
  await page.fill('#s_shopName', 'Half typed'); check('closing the window knows about unsaved settings', /Settings/.test(await ev(() => typedNotSaved())));
  await ev(() => discardSettings()); check('and says nothing when there is nothing', await ev(() => typedNotSaved()) === '');
  await ev(() => { newAppointmentFor('c2', 'v2'); }); await page.fill('#a_concern', 'x'); check('or about a new appointment', /appointment/.test(await ev(() => typedNotSaved())));
  await ev(() => { apptDraft = null; go('dash'); editCustomer(null); }); await page.fill('#c_first', 'Bob'); check('or about an open form', /form/.test(await ev(() => typedNotSaved())));

  check('nothing threw', errors.length === 0, errors);
  await browser.close();
  console.log(failures.length ? '\n' + failures.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' SEAM CHECKS PASSED');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

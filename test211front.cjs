/* 2.11, the front office: archive instead of orphaning, merging a person who is
   in the book twice, appointments on one form, search from the keyboard, and a
   settings page that does not lose or misread what is typed into it.

   Everything is done the way the owner does it: through the screen. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const KEY = 'jzd.shop.db';
const day = n => { const t = new Date(Date.now() + n * 864e5), p = x => String(x).padStart(2, '0'); return t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(t.getDate()); };
const fin = { at: '2026-01-02T00:00:00Z', taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 125 };
const ticket = (id, customerId, vehicleId, status, extra) => Object.assign({ id, customerId, vehicleId, date: day(-10), status, complaint: 'Brakes', labor: [{ id: 'l' + id, type: 'manual-labor', desc: 'Pads', hours: '2', billedHours: 2, rate: 125, bill: 'H', rateSource: 'manual' }], parts: [], extras: [], payments: [], history: [] }, extra || {});
const BOOK = {
  settings: { shopName: 'Werksform', phone: '509-720-8239', laborRate: 125, rateMin: 100, rateMax: 140, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, nextInvoice: 1010, nextEstimate: 30, nextRO: 20, techs: ['Sam'], fees: [], dayStart: 8, dayEnd: 18 },
  customers: {
    c1: { id: 'c1', name: 'Dale Hansen', first: 'Dale', last: 'Hansen', phone: '509-555-0142', email: '', contactBy: 'Text' },
    c2: { id: 'c2', name: 'Dale Hansen', phone: '509-555-0199', email: 'dale@example.com', notes: 'Gate code on file' },     /* an old record: one name, nothing else */
    c3: { id: 'c3', name: 'Empty Person' },
    c5: { id: 'c5', name: 'Pat <b>Bold</b>', phone: '+44 20 7946 0958' }
  },
  vehicles: {
    v1: { id: 'v1', customerId: 'c1', year: '2015', make: 'Ford', model: 'F-150', vin: '1FTFW1EF5FKD12345', plate: 'ABC 1234', mileage: '88000' },
    v2: { id: 'v2', customerId: 'c2', year: '2003', make: 'Toyota', model: 'Avalon', vin: '', plate: 'TOY-1010' },
    v3: { id: 'v3', customerId: 'c3', year: '1999', make: 'Honda', model: 'Civic' }
  },
  orders: {
    o1: ticket('o1', 'c1', 'v1', 'Paid / Closed', { invoiceNo: 1001, finalized: fin, payments: [{ id: 'p1', amount: 272.5, method: 'Card', at: '2026-01-02' }] }),
    o2: ticket('o2', 'c2', 'v2', 'Invoiced', { invoiceNo: 1002, finalized: fin }),
    o3: ticket('o3', 'c1', 'v1', 'Estimate', { estimateNo: 12 }),
    o4: ticket('o4', 'c1', 'v1', 'Declined', { estimateNo: 13 })
  },
  recommendations: { r1: { id: 'r1', at: '2026-01-02T00:00:00Z', status: 'Declined', vehicleId: 'v2', orderId: 'o2', desc: 'Struts', severity: 'Monitor', photos: [] } },
  appointments: { a1: { id: 'a1', customerId: 'c2', vehicleId: 'v2', date: day(3), time: '09:00', hours: 3, status: 'Scheduled', tech: 'Sam', concern: 'Noise', requested: [], history: [] } },
  parts: { p1: { id: 'p1', sku: 'BP-1010', desc: 'Brake pad set', onHand: 2, active: true, price: 66 } },
  catalog: { labor: { cl1: { id: 'cl1', desc: 'Brake job', hours: '2', rate: '125' } }, parts: {}, overrides: {}, disabled: {} }, audit: []
};

(async () => {
  const failures = []; let n = 0;
  const check = (name, ok, detail) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '   ' + (detail === undefined ? '' : JSON.stringify(detail)))); if (!ok) failures.push(name); };
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errors = [], native = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => { native.push(d.type() + ': ' + d.message()); d.accept(); });
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  const open = async () => { await page.goto(APP); await page.evaluate(([k, b]) => { localStorage.setItem(k, b); }, [KEY, JSON.stringify(BOOK)]); await page.reload(); await page.waitForTimeout(250);
    await page.evaluate(() => { window.__opened = []; window.__hubTestOpen = async u => { window.__opened.push(u); }; }); };
  const wait = () => page.waitForTimeout(60);
  const form = async v => { for (const k of Object.keys(v)) { const el = page.locator('#af_' + k); if (await el.evaluate(e => e.tagName) === 'SELECT') await el.selectOption(v[k]); else await el.fill(v[k]); } await page.click('.askform .afok'); await wait(); };
  const db = f => page.evaluate(f);
  const toastText = () => page.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | '));
  const clearToasts = () => page.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  await open();

  /* ---- nothing with history can be deleted out from under it ---- */
  await db(() => openCustomer('c1')); await page.click('text=Edit >> nth=0'); await page.click('#recSheet >> text=Delete'); await wait();
  check('1. a customer with tickets cannot be deleted; archive is offered instead', await page.locator('.askform >> text=/3 tickets/').count() === 1);
  await page.click('.askform .afok'); await wait(); await page.click('.askform .afok'); await wait();      /* second question: they have an open ticket */
  check('2. archiving marks the record and touches nothing else', await db(() => db.customers.c1.archived === true && !!db.orders.o1 && db.orders.o1.customerId === 'c1' && !('archived' in db.customers.c2)));
  check('3. an archived customer is out of the pickers, with their cars, but the old ticket still names them', await db(() => !activeCustomers().some(c => c.id === 'c1') && !activeVehicles().some(v => v.id === 'v1') && activeCustomers('c1').some(c => c.id === 'c1') && custName('c1') === 'Dale Hansen'));
  await db(() => go('customers'));
  const hiddenRows = await page.locator('#app tbody tr').count(); await page.click('text=/Show archived/'); const shownRows = await page.locator('#app tbody tr').count();
  check('4. the list hides them until Show archived is ticked', hiddenRows === 3 && shownRows === 4, [hiddenRows, shownRows]);
  await page.click('tr.fr-arch >> text=Restore'); await wait();
  check('5. restoring removes the mark completely', await db(() => !('archived' in db.customers.c1)));
  await db(() => { delVehicle('v1'); }); await wait();
  check('6. a vehicle with history cannot be deleted either', await page.locator('.askform >> text=/can.t be deleted/').count() === 1 && await db(() => !!db.vehicles.v1));
  await page.keyboard.press('Escape'); await wait();
  await clearToasts();
  await db(() => { delCustomer('c3'); }); await wait(); await page.click('.askform .afok'); await wait();
  const gone = await db(() => !db.customers.c3 && !db.vehicles.v3);
  await page.click('.toast >> text=Undo'); await wait();
  check('7. one with no history is deleted with their car, and Undo puts both back', gone && await db(() => db.customers.c3.name === 'Empty Person' && db.vehicles.v3.customerId === 'c3'));

  /* ---- merging ---- */
  const before = await db(() => ({ t1: orderTotals(db.orders.o1), t2: orderTotals(db.orders.o2) }));
  await db(() => openCustomer('c1')); await page.click('.toolbar >> text=Merge…'); await wait();
  await page.selectOption('#fr_other', 'c2'); await wait();
  await page.locator('.fr-keep input[value=c1]').check(); await wait();
  const plan = await page.locator('.fr-plan').innerText();
  check('8. the merge says what will move before it happens', /1 ticket, 1 vehicle, 1 appointment/.test(plan) && /recommendation/.test(plan) && /dale@example.com/.test(plan) && await db(() => !!db.customers.c2), plan);
  await page.click('#fr_merge'); await wait();
  check('9. every record that pointed at the old customer now points at the kept one', await db(() => !db.customers.c2 && db.orders.o2.customerId === 'c1' && db.vehicles.v2.customerId === 'c1' && db.appointments.a1.customerId === 'c1' && !JSON.stringify([db.orders, db.vehicles, db.appointments]).includes('"c2"') && priorDeclined('v2', null).length === 1));
  check('10. only blanks are filled: the kept phone stays, the other becomes the second', await db(() => db.customers.c1.phone === '509-555-0142' && db.customers.c1.phone2 === '509-555-0199' && db.customers.c1.email === 'dale@example.com' && db.customers.c1.contactBy === 'Text'));
  check('11. the invoice did not move and the audit says what was merged', await page.evaluate(b => db.orders.o2.invoiceNo === 1002 && orderTotals(db.orders.o2).total === b.t2.total && db.audit.some(a => a.action === 'customer-merge' && /1 ticket/.test(a.reason)), before));
  await page.click('.toast >> text=Undo'); await wait();
  check('12. Undo separates them again', await db(() => db.customers.c2.phone === '509-555-0199' && db.orders.o2.customerId === 'c2' && db.vehicles.v2.customerId === 'c2' && db.orders.o1.customerId === 'c1' && !db.customers.c1.email));
  check('13. an address is never half one record and half the other', await db(() => { db.customers.x1 = { id: 'x1', name: 'A B', address: '1 First St' }; db.customers.x2 = { id: 'x2', name: 'A B', address: '9 Ninth Ave', city: 'Spokane', zip: '99201' }; const p = mergePlan('x1', 'x2'); delete db.customers.x1; delete db.customers.x2; return !p.fill.city && !p.fill.zip && p.lost.some(l => l.key === 'address'); }));

  await clearToasts(); await db(() => openVehicle('v1')); await page.click('text=Change owner…'); await form({ to: 'c5' });
  check('14. a new owner gets the car; its tickets keep the old one', await db(() => db.vehicles.v1.customerId === 'c5' && db.orders.o1.customerId === 'c1' && db.audit.some(a => a.action === 'vehicle-owner')));
  await page.click('.toast >> text=Undo'); await wait();

  /* ---- money on the profile ---- */
  await db(() => openCustomer('c1'));
  const stats = await page.locator('.fr-stats').innerText();
  check('15. lifetime billed counts invoices only, never an unapproved or declined estimate', /Lifetime billed\s+\$272\.50/.test(stats) && /Open estimates\s+1/.test(stats), stats);
  check('16. a customer who owes shows it in the list', await db(() => { go('customers'); return /\$272\.50/.test(document.querySelector('#app').innerText); }));
  check('17. user text stays text on every one of these screens', await db(() => { openCustomer('c5'); return document.querySelectorAll('#app b b').length === 0 && /<b>Bold/.test(document.querySelector('#app h2').textContent); }));

  /* ---- phone numbers ---- */
  const ph = await db(() => ['5095550101', '(509) 555-0101', '+1 509 555 0101', '509.555.0101 ext 12', '+44 20 7946 0958', '555-0101', 'ask for Lee', '1234567890', ''].map(formatPhone));
  check('18. US numbers are tidied; extensions, foreign and odd ones are not damaged', JSON.stringify(ph) === JSON.stringify(['509-555-0101', '509-555-0101', '509-555-0101', '509-555-0101 x12', '+44 20 7946 0958', '555-0101', 'ask for Lee', '1234567890', '']), ph);
  check('19. an extension is never dialled as part of the number', await db(() => dialNumber('509-555-0101 x12') === '+15095550101' && dialNumber('+44 20 7946 0958') === '+442079460958'));
  await page.locator('#app a[data-contact]').first().click(); await wait();
  check('20. clicking a number opens it through the same door as a portal', await db(() => window.__opened.length === 1 && window.__opened[0] === 'tel:+442079460958'), await db(() => window.__opened));

  /* ---- appointments ---- */
  await db(() => { go('schedule'); schedMode = 'month'; renderSchedule(); });
  check('21. there is a month, and the date opens the day', await page.locator('.fr-month .fr-day').count() >= 28 && await page.locator('.fr-month .mini').count() >= 1);
  await page.evaluate(d => goDay(d), day(3));
  await page.click('.fr-book >> text=/10:00am/'); await wait();
  check('22. an empty hour books that hour', await page.inputValue('#a_time') === '10:00' && await page.inputValue('#a_date') === day(3));
  check('23. nothing is in the book until there is something to keep', await db(() => Object.keys(db.appointments).length === 1));
  await db(() => go('schedule'));
  check('24. leaving an empty one just leaves', await db(() => view === 'schedule' && Object.keys(db.appointments).length === 1) && await page.locator('.askform').count() === 0);
  await page.evaluate(d => newAppointmentFor('c1', '', d, '10:00'), day(3)); await wait();
  check('25. a customer with one car gets it filled in', await page.inputValue('#a_veh') === 'v1');
  await page.fill('#a_tech', 'Sam'); await page.locator('#a_tech').blur(); await wait();
  check('26. an overlap for the same technician is pointed out while it can still be changed', /Sam already has Dale Hansen at 9:00am/.test(await page.locator('#a_warn').innerText()), await page.locator('#a_warn').innerText());
  await page.fill('#a_hours', '12'); await page.locator('#a_hours').blur(); await wait();
  check('27. so is a day past what it holds', /15 hours booked/.test(await page.locator('#a_warn').innerText()));
  await page.fill('#a_hours', '1'); await page.fill('#a_concern', 'Squeal');
  await db(() => go('customers')); await wait();
  check('28. leaving a filled one asks first', await page.locator('.askform >> text=/Keep this appointment/').count() === 1 && await db(() => view === 'appt'));
  await page.keyboard.press('Escape'); await wait();
  await page.click('text=Save appointment'); await wait();
  check('29. and saving it warns but never blocks', await db(() => Object.values(db.appointments).some(a => a.customerId === 'c1' && a.concern === 'Squeal' && a.time === '10:00')));
  await page.evaluate(() => openAppointment('a1')); await page.click('text=Reschedule…'); await wait();
  check('30. rescheduling is one form with a date and a time box', await page.locator('#af_date').getAttribute('type') === 'date' && await page.locator('#af_time').getAttribute('type') === 'time');
  await form({ date: day(5), time: '13:30', why: 'Working late' });
  check('31. it moves the same appointment and keeps why', await db(() => { const a = db.appointments.a1; return a.time === '13:30' && a.history.some(h => h.note === 'Working late'); }));
  await page.click('text=+ Add work'); await form({ desc: 'Look at the horn', hours: '0.5' });
  check('32. requested work is one form', await db(() => db.appointments.a1.requested[0].desc === 'Look at the horn' && db.appointments.a1.requested[0].hours === 0.5));
  await page.click('text=Text or email a reminder…'); await wait();
  await page.fill('#af_text', 'Hi Dale & co, see you at 1:30?'); await page.click('.askform .afok'); await wait();
  const sms = await db(() => window.__opened[window.__opened.length - 1]);
  check('33. the reminder can be edited and opens in the person\'s own messages', sms === 'sms:+15095550199?&body=' + encodeURIComponent('Hi Dale & co, see you at 1:30?'), sms);
  check('34. it only claims the message was opened', await db(() => db.appointments.a1.reminder.status === 'Opened') && !/sent/i.test(await toastText()));
  await clearToasts(); await page.click('text=Cancel appointment…'); await form({ why: 'Sold the car' }); await page.click('.toast >> text=Undo'); await wait();
  check('35. a cancelled appointment can be undone', await db(() => db.appointments.a1.status === 'Scheduled'));
  await db(() => { db.vehicles.v2.customerId = 'c5'; renderAppointment(); pullAppt(); });
  check('36. a car that changed hands is not dropped from its appointment', await db(() => { const ok = db.appointments.a1.vehicleId === 'v2'; db.vehicles.v2.customerId = 'c2'; return ok; }));
  await db(() => renderAppointment()); await page.click('text=No longer applies'); await wait();
  check('37. "No longer applies" on an appointment works (it used to throw)', await db(() => db.recommendations.r1.status === 'Completed') && errors.length === 0, errors);
  await db(() => { go('schedule'); newWalkIn(); }); await wait(); await page.keyboard.press('Escape'); await wait();
  check('38. backing out of a walk-in leaves nothing behind', await db(() => Object.keys(db.appointments).length === 2));
  await db(() => newWalkIn()); await page.fill('#qkIn', 'toy1010'); await page.keyboard.press('Enter'); await wait();
  check('39. a walk-in the shop knows is found by plate, not typed in again', await page.locator('.askform >> text=/open ticket/').count() === 1 || await db(() => !!cur && cur.vehicleId === 'v2'));
  await db(() => { document.querySelectorAll('.askform').forEach(x => x.querySelector('[data-i="1"]').click()); }); await wait();
  await db(() => { if (cur) closeWO(); });

  /* ---- search ---- */
  await db(() => go('dash'));
  await page.keyboard.press('Control+k'); await wait();
  check('40. Ctrl K opens search and puts the cursor in it', await db(() => document.activeElement.id === 'qkIn'));
  const first = async q => { await page.fill('#qkIn', q); return page.evaluate(() => document.querySelector('.fr-hit').innerText.replace(/\s+/g, ' ')); };
  const got = { inv: await first('1002'), est: await first('est-12'), plate: await first('abc1234'), vin: await first('D12345'), phone: await first('(509) 555-0142'), sku: await first('bp1010'), screen: await first('sched'), words: await first('hansen f150') };
  check('41. a ticket number, plate, last six of a VIN, phone and part number each come first',
    /INV-1002/.test(got.inv) && /EST-12/.test(got.est) && /F-150/.test(got.plate) && /F-150/.test(got.vin) && /Dale Hansen/.test(got.phone) && /Brake pad/.test(got.sku) && /Schedule/.test(got.screen) && /F-150/.test(got.words), got);
  await page.fill('#qkIn', '1010'); const both = await page.locator('.fr-hit').allInnerTexts();
  check('42. a number that is several things shows them all', both.some(t => /Avalon/.test(t)) && both.some(t => /Brake pad/.test(t)), both);
  await page.fill('#qkIn', 'dale'); await page.keyboard.press('ArrowDown'); const at = await page.locator('.fr-hit.on').innerText(); await page.keyboard.press('Enter'); await wait();
  check('43. arrows move and Enter opens', /Dale Hansen/.test(at) && await db(() => view === 'custProfile'), at);
  await page.keyboard.press('/'); await wait(); const slash = await page.locator('#quickOverlay').count(); await page.keyboard.press('Escape'); await wait();
  check('44. "/" opens it and Escape closes it', slash === 1 && await page.locator('#quickOverlay').count() === 0);
  await page.locator('#cp_notes').click(); await page.keyboard.type('a/b?'); await wait();
  check('45. neither key is stolen while typing', /a\/b\?/.test(await page.inputValue('#cp_notes')) && await page.locator('#quickOverlay,#keysOverlay').count() === 0);
  await page.locator('#cp_notes').blur(); await wait();
  check('46. the note on the profile saves itself', await db(() => /a\/b\?/.test(db.customers[detailCust].notes)));
  await page.keyboard.press('?'); await wait(); const sheet = await page.locator('#keysOverlay').count(); await page.keyboard.press('Escape'); await wait();
  check('47. "?" lists the shortcuts', sheet === 1 && await page.locator('#keysOverlay').count() === 0);
  await db(() => editOrder('o3')); await page.fill('#o_complaint', 'Changed my mind'); await page.keyboard.press('Control+k'); await page.fill('#qkIn', 'customers'); await page.keyboard.press('Enter'); await wait();
  check('48. going elsewhere from a changed ticket asks about the ticket first', await page.locator('.askform >> text=/Save this ticket first/').count() === 1 && await db(() => !!cur));
  await page.click('.askform >> text=Save and go'); await wait();
  check('49. and saves it when told to', await db(() => db.orders.o3.complaint === 'Changed my mind' && !cur && view === 'customers'));

  /* ---- Escape and forms ---- */
  await db(() => editCustomer('c1')); await page.fill('#c_last', 'Hanson'); await page.keyboard.press('Escape'); await wait();
  check('50. Escape asks before throwing away what was typed', await page.locator('.askform >> text=/Close without saving/').count() >= 1 && await db(() => document.querySelector('#recOverlay').classList.contains('on')));
  await page.keyboard.press('Escape'); await wait();
  check('51. and one Escape closes one thing', await db(() => document.querySelector('#recOverlay').classList.contains('on')) && await page.inputValue('#c_last') === 'Hanson' && await page.locator('.askform').count() === 0);
  await page.fill('#c_last', 'Hansen'); await page.keyboard.press('Escape'); await wait();
  check('52. an untouched form just closes', await db(() => !document.querySelector('#recOverlay').classList.contains('on')));
  await db(() => { editOrder('o3'); editCustomer('c1'); }); await page.keyboard.press('Escape'); await wait();
  check('53. Escape on a form over a ticket leaves the ticket open', await db(() => document.querySelector('#woOverlay').classList.contains('on') && !!cur)); await db(() => closeWO());
  await db(() => { db.customers.c4 = { id: 'c4' }; editVehicle(null); }); await wait();
  check('54. a customer with no name does not stop the vehicle form opening', await page.locator('#v_cust option').count() === 6); await db(() => { closeRec(); go('customers'); go('vehicles'); newAppointmentFor(); go('schedule'); delete db.customers.c4; });

  /* ---- reachable without a mouse ---- */
  await db(() => go('customers')); await wait();
  await page.locator('#app tr.clk').first().focus(); await page.keyboard.press('Enter'); await wait();
  check('55. a row opens with Enter', await db(() => view === 'custProfile'));
  const a11y = await db(async () => { const out = []; for (const v of ['dash', 'orders', 'schedule', 'customers', 'vehicles', 'services', 'catalog', 'settings']) { go(v); await new Promise(r => setTimeout(r, 60));
    document.querySelectorAll('#app button,#app input:not([type=file]),#app select,#app textarea').forEach(el => { const name = el.getAttribute('aria-label') || el.title || (el.labels && el.labels.length && el.labels[0].textContent.trim()) || (el.tagName === 'BUTTON' && /[a-z0-9]/i.test(el.textContent)); if (!name) out.push(v + ': ' + el.outerHTML.slice(0, 90)); }); } return out; });
  check('56. every button and field on these screens has a name', a11y.length === 0, a11y.slice(0, 5));

  /* ---- settings ---- */
  await db(() => go('settings')); await wait();
  await page.fill('#s_nextInvoice', '1002'); await page.click('#setBar >> text=Save settings'); await wait();
  check('57. the next invoice number can never go back onto one already used', await db(() => db.settings.nextInvoice === 1010) && /next invoice # stays 1010/.test(await toastText()), await toastText());
  await page.fill('#s_nextInvoice', ''); await page.click('#setBar >> text=Save settings'); await wait();
  check('58. nor does a blank reset it', await db(() => db.settings.nextInvoice === 1010));
  await page.fill('#s_nextInvoice', '1200'); await page.click('#setBar >> text=Save settings'); await wait();
  check('59. it does go forward', await db(() => db.settings.nextInvoice === 1200));
  await page.fill('#s_taxRate', '0.09'); await page.click('#setBar >> text=Save settings'); await wait();
  const asked = await page.locator('.askform').innerText(); await page.click('.askform >> text=/I meant 9%/'); await wait();
  check('60. 0.09 for tax is questioned, and 9% offered', /0\.09%/.test(asked) && await db(() => db.settings.taxRate === 9), asked);
  await page.fill('#s_taxRate', '900'); await page.click('#setBar >> text=Save settings'); await wait(); await page.keyboard.press('Escape'); await wait();
  check('61. so is 900, and going back changes nothing', await db(() => db.settings.taxRate === 9) && await page.inputValue('#s_taxRate') === '900');
  await page.fill('#s_taxRate', '9'); await page.fill('#s_laborRate', 'abc'); await page.click('#setBar >> text=Save settings'); await wait(); await page.click('.askform .afok'); await wait();
  check('62. a labor rate that is not a number keeps the old one', await db(() => db.settings.laborRate === 125));
  await page.fill('#s_laborRate', ''); await page.click('#setBar >> text=Save settings'); await wait(); await page.keyboard.press('Escape'); await wait();
  check('63. a blank rate is never saved as zero', await db(() => db.settings.laborRate === 125));
  await page.fill('#s_laborRate', '125'); await wait();
  const price = await page.locator('#setPrice').innerText(); await page.locator('#s_taxLabor').uncheck(); const price2 = await page.locator('#setPrice').innerText();
  check('64. the example shows what the tax boxes do before saving', /\$245\.25/.test(price) && /\$234\.00/.test(price2) && await db(() => db.settings.taxLabor === true), [price, price2]);
  await page.fill('#s_tagline', 'Half typed'); await page.click('text=+ Add fee'); await page.fill('#af_name', 'Supplies'); await page.fill('#af_value', '8'); await page.click('.askform .afok'); await wait();
  check('65. adding a fee does not lose what was typed elsewhere on the page', await page.inputValue('#s_tagline') === 'Half typed' && !(await page.locator('#s_taxLabor').isChecked()) && await db(() => db.settings.fees.length === 1 && db.settings.fees[0].mode === 'percent' && db.settings.fees[0].base === 'labor' && db.settings.fees[0].value === 8));
  await db(() => go('dash')); await wait();
  check('66. leaving with unsaved changes asks', await page.locator('.askform >> text=/Save your settings/').count() === 1 && await db(() => view === 'settings'));
  await page.click('.askform >> text=Leave without saving'); await wait();
  check('67. and leaving without saving saves nothing', await db(() => view === 'dash' && db.settings.taxLabor === true && db.settings.tagline !== 'Half typed'));
  await db(() => go('settings')); await page.fill('#th_padUrgent', ''); await page.fill('#mi_miles_0', '5000'); await page.fill('#s_tagline', 'All at once'); await page.click('#setBar >> text=Save settings'); await wait();
  check('68. one Save covers every card, and a blank threshold is not zero', await db(() => db.settings.tagline === 'All at once' && db.settings.maintItems[0].miles === 5000 && db.settings.thresholds.padUrgent === 2 && document.querySelector('#setBar').hidden));
  check('69. the index reaches every section', await page.locator('#setIdx button').count() === await page.locator('#setBody > .card').count());
  check('70. the program calls itself by its name', await db(() => { const t = document.querySelector('#verLbl').parentNode.textContent; return /Werksform OS/.test(t) && !/JZD Shop Manager/.test(t); }));
  const typed = await db(() => { go('dash'); return JSON.stringify(db.settings); }); await db(() => go('settings')); await db(() => go('dash'));
  check('71. looking at Settings changes nothing in it', typed === await db(() => JSON.stringify(db.settings)));

  /* ---- services and saved lines ---- */
  await db(() => go('services')); await page.fill('#svcQ', 'rotation tire');
  check('72. services search takes words in any order', /Tire rotation/.test(await page.locator('#app table').innerText()));
  await page.click('text=Change price… >> nth=0'); await form({ value: '35', who: 'Zach', reason: 'Our price' });
  check('73. an override is one form and keeps who and why', await db(() => { const o = db.catalog.overrides['MENU-TIRE-008']; return o && o.price === 35 && o.who === 'Zach' && o.reason === 'Our price' && SEED_BY_ID['MENU-TIRE-008'].fix === 30; }));
  await clearToasts(); await page.click('text=Put back >> nth=0'); await page.click('.toast >> text=Undo'); await wait();
  check('74. putting it back can be undone', await db(() => db.catalog.overrides['MENU-TIRE-008'].price === 35));
  await db(() => go('catalog')); await page.click('.card >> text=Edit'); await form({ hours: '2.5' });
  check('75. a saved line is edited on one form', await db(() => db.catalog.labor.cl1.hours === '2.5' && db.catalog.labor.cl1.desc === 'Brake job'));
  await clearToasts(); await page.click('.card >> text=Delete'); await page.click('.toast >> text=Undo'); await wait();
  check('76. deleting one can be undone', await db(() => !!db.catalog.labor.cl1));

  /* ---- an empty book ---- */
  await page.waitForTimeout(300); await page.evaluate(k => localStorage.removeItem(k), KEY); await page.reload(); await page.waitForTimeout(250);
  await db(async () => { for (const v of ['schedule', 'customers', 'vehicles', 'services', 'catalog', 'settings', 'search']) { go(v); await new Promise(r => setTimeout(r, 20)); } ['week', 'month', 'day'].forEach(m => { schedMode = m; go('schedule'); }); openQuick(); closeQuick(); });
  check('77. an empty book opens every screen', true);
  check('78. nothing threw, and nothing in this area still uses the browser\'s own boxes', errors.length === 0 && native.length === 0, { errors, native });

  await browser.close();
  console.log(failures.length ? '\n' + failures.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' FRONT OFFICE 2.11 CHECKS PASSED');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

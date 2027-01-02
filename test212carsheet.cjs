/* 2.12, the car sheet: what is on a car, setup sheets, wheel and tire math, and
   tire quotes. Every number checked here was worked out by hand first; the sums
   are written beside the check. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const BAD = `Bob's "wheels" <img src=x onerror=window.__pwned=1>`;
const line = (id, desc) => ({ id, type: 'manual-labor', desc, hours: '1', rate: 100, bill: 'H', rateSource: 'manual', source: 'MANUAL' });
const ticket = (id, no, status, extra) => Object.assign({ id, customerId: 'c1', vehicleId: 'v1', date: '2026-12-01', status, estimateNo: no, complaint: 'Look at it', labor: [line('l' + id, 'Diagnosis')], parts: [], extras: [], payments: [], history: [] }, extra || {});
/* a book from before any of this: no carSetups, no carSheet anywhere */
const BOOK = JSON.stringify({
  settings: { shopName: 'Werksform', addr: '1 A St', phone: '509-720-8239', laborRate: 125, rateMin: 100, rateMax: 140, partsMarkup: 40, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, nextInvoice: 1010, nextEstimate: 30, nextRO: 20, techs: ['Sam'], bays: ['Bay 1'] },
  customers: { c1: { id: 'c1', name: 'Dale Hansen', first: 'Dale', last: 'Hansen', phone: '509-555-0142', email: 'dale@example.com' }, c2: { id: 'c2', name: 'Dale Hansen', phone: '509-555-0199' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3', mileage: '81000' }, v2: { id: 'v2', customerId: 'c2', year: '2013', make: 'Subaru', model: 'Forester' } },
  orders: {
    o1: ticket('o1', 11, 'Estimate'),
    o2: ticket('o2', 12, 'Paid / Closed', { invoiceNo: 1001, date: '2026-05-02', finalized: { at: '2026-05-02T18:00:00Z', taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 125, calc: 2 }, mileageOut: '80000',
      labor: [Object.assign(line('lb', 'Fit coilovers'), { tech: 'Al' })], parts: [{ id: 'pa', type: 'part', desc: 'Coilover kit', brand: 'Bilstein', partNo: 'B16', qty: '1', cost: '1500', price: '2100', jobLineId: 'lb' }, { id: 'pt', type: 'tire', desc: 'Michelin Pilot Sport 4S 255/35ZR19', brand: 'Michelin', qty: '4', cost: '200', price: '300' }] })
  },
  parts: {}, catalog: { labor: {}, parts: {} }, audit: []
});
(async () => {
  const failures = []; let n = 0;
  const check = (name, ok, detail) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(detail === undefined ? '' : detail))); if (!ok) failures.push(name); };
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errors = [], boxes = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => { boxes.push(d.message()); d.accept(); });
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  const ev = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms || 80);
  const up = async () => { await page.goto(APP); await page.waitForFunction(() => window.__booted); await wait(); await ev(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; window.__opened = []; window.__hubTestOpen = async u => { window.__opened.push(u); }; }); };
  const fresh = async () => { await page.goto(APP); await ev(t => { dirty = false; cur = null; localStorage.clear(); localStorage.setItem('jzd.shop.db', t); }, BOOK); await up(); };
  const near = (a, b, d) => Math.abs(a - b) < (d || 0.005);
  const txt = sel => page.locator(sel).innerText();
  const q = (k, i) => i == null ? `#recSheet [data-p="${k}"]:not([data-c])` : `#recSheet .cs-choice:nth-child(${i + 1}) [data-p="${k}"]`;
  const act = d => page.locator(`#recSheet [data-do="${d}"]`).last().click();
  await fresh();

  /* ---- an old book ---- */
  check('a book from before this opens with nothing added to its cars', await ev(() => !storageLocked && Object.keys(db.carSetups).length === 0 && !('carSheet' in db.vehicles.v1)));
  await ev(() => openVehicle('v1')); await wait();
  check('an empty car says what to do next, three times', /Press Edit car sheet/.test(await txt('#csCar')) && /Press \+ New setup sheet/.test(await txt('#csSetups')) && /Press \+ New tire quote/.test(await txt('#csQuotes')));
  check('looking at it writes nothing', await ev(() => !('carSheet' in db.vehicles.v1)));

  /* ---- the car sheet ---- */
  await page.click('text=Edit car sheet'); await page.fill('#cs_by', 'Sam');
  await page.fill('#cs_wheels_F_brand', BAD); await page.fill('#cs_wheels_F_et', '+22 mm'); await page.fill('#cs_wheels_F_width', 'nine'); await page.click('#cs_save');
  check('a width that is not a number is refused and says where', /not a number/.test(await txt('#cs_err')) && await ev(() => document.activeElement.id === 'cs_wheels_F_width' && !db.vehicles.v1.carSheet));
  await page.fill('#cs_wheels_F_width', '9.5'); await page.fill('#cs_tires_F_dot', '9923'); await page.click('#cs_save');
  check('there is no week 99', /four digits/.test(await txt('#cs_err')));
  await page.fill('#cs_tires_F_dot', '1423'); await page.fill('#cs_tires_F_tread', '7/32'); await page.fill('#cs_lockkey', 'Glove box'); await page.click('#cs_save'); await wait();
  const f = await ev(() => db.vehicles.v1.carSheet.f);
  check('each value is kept with who and when', f.wheels_F_et.v === '22' && f.wheels_F_et.by === 'Sam' && /^20\d\d-/.test(f.wheels_F_et.at) && f.tires_F_tread.v === '7' && f.lockkey.v === 'Glove box' && Object.keys(f).length === 6, f);
  check('what somebody typed stays text', await ev(() => document.querySelector('#csCar').innerText.includes('<img src=x') && !document.querySelector('#csCar img') && !window.__pwned) && /week 14 of 2023/.test(await txt('#csCar')));
  await page.click('text=Edit car sheet');
  check('and comes back the same in the form', await page.inputValue('#cs_wheels_F_brand') === BAD);
  await page.locator('#recSheet [data-tire="0"][data-ax="F"]').click(); await page.locator('#recSheet [data-tire="0"][data-ax="R"]').click();
  check('tires off a ticket fill in without typing', await page.inputValue('#cs_tires_R_size') === '255/35ZR19' && await page.inputValue('#cs_tires_R_model') === 'Pilot Sport 4S' && await page.inputValue('#cs_tires_R_brand') === 'Michelin' && await page.inputValue('#cs_tires_R_fitted') === '2026-05-02', await page.inputValue('#cs_tires_R_model'));
  /* another computer changes one thing while the form is open */
  await ev(() => { syncApplyPatch({ path: ['vehicles', 'v1', 'carSheet', 'f', 'lockkey'], value: { v: 'Trunk', by: 'Al', at: '2026-12-26T00:00:00Z' } }); syncApplyPatch({ path: ['vehicles', 'v1', 'plate'], value: 'NEW1' }); });
  await page.fill('#cs_wheels_F_et', '25'); await page.click('#cs_save'); await wait();
  check('a change from another computer to something else is kept', await ev(() => csFact(db.vehicles.v1, 'lockkey') === 'Trunk' && db.vehicles.v1.plate === 'NEW1' && csFact(db.vehicles.v1, 'wheels_F_et') === '25'));
  check('replacing a value leaves what it was in the record', await ev(() => db.audit.some(a => a.action === 'car-sheet' && a.from === '22' && a.to === '25' && /offset/.test(a.ref))));
  await page.click('text=Edit car sheet'); await page.fill('#cs_prefs', 'Half typed'); await page.keyboard.press('Escape'); await wait();
  check('Escape asks before dropping what was typed', /has not been saved/.test(await txt('.askform'))); await page.click('.askform .afcancel');
  await ev(() => { window.__v = db.vehicles.v1; delete db.vehicles.v1; }); await page.click('#cs_save');
  check('a car deleted elsewhere is said, and the typing stays', /deleted on another computer/.test(await txt('#cs_err')) && await page.inputValue('#cs_prefs') === 'Half typed');
  await ev(() => { db.vehicles.v1 = window.__v; closeRec(); render(); });

  await page.click('text=Add from tickets…'); await page.fill('.askform .apq', 'coilover'); await page.keyboard.press('Enter'); await wait();
  check('a fitted part arrives with its date, who fitted it and its mileage', await page.inputValue('#af_part') === 'Bilstein Coilover kit (B16)' && await page.inputValue('#af_by') === 'Al' && await page.inputValue('#af_date') === '2026-05-02' && /80,000/.test(await page.inputValue('#af_notes')));
  await page.click('.askform .afok'); await wait();
  check('and is a modification tied to its ticket line', await ev(() => { const m = db.vehicles.v1.carSheet.mods[0]; return m.id && m.lineId === 'pa' && m.orderId === 'o2' && m.who === 'Sam'; }));
  await page.locator('#csCar .cs-acts >> text=Remove').click(); const gone = await ev(() => db.vehicles.v1.carSheet.mods.length); await page.click('.toast >> text=Undo'); await wait();
  check('removing one can be undone', gone === 0 && await ev(() => db.vehicles.v1.carSheet.mods.length === 1));
  check('the history of the car shows it', await ev(() => searchVehicleHistory('v1', 'modification').length === 1));

  /* ---- setup sheets ---- */
  const c = await ev(() => [csCorners({ weight_LF: '900', weight_RF: '850', weight_LR: '700', weight_RR: '750' }), csCorners({ weight_LF: '900', weight_RF: '850', weight_LR: '700' }), csCorners({ weight_LF: '900', weight_RF: '850', weight_LR: '700', weight_RR: '0' })]);
  /* total 3200; front 1750/3200 = 54.6875; left 1600/3200 = 50; cross (850+700)/3200 = 48.4375 */
  check('corner weights: 900 850 700 750 is 3200, 54.7 front, 50.0 left, 48.4 cross', c[0].total === 3200 && c[0].front === 54.7 && c[0].left === 50 && c[0].cross === 48.4, c[0]);
  check('three corners, or a zero, give no balance', c[1] === null && c[2] === null);
  const nums = await ev(() => ['-1.50', '+0.10', '\u22122.0', '1/16', '-1 1/2', '26 1/4 in', '1,250 lb', '0.1.2', 'abc', '-1\u00b030', ''].map(x => { const r = csNum(x); return r.bad ? 'bad' : r.blank ? 'blank' : r.text; }));
  check('numbers are read the way they are written', JSON.stringify(nums) === JSON.stringify(['-1.50', '0.10', '-2.0', '0.0625', '-1.5', '26.25', '1250', 'bad', 'bad', 'bad', 'blank']), nums);
  await page.click('text=+ New setup sheet'); await page.fill('#cs_title', BAD); await page.fill('#cs_mileage', '81000');
  const four = async (side, k, a) => { for (const [i, p] of ['LF', 'RF', 'LR', 'RR'].entries()) if (a[i] != null) await page.fill(`#cs_${side}_${k}_${p}`, a[i]); };
  await page.selectOption('#cs_unit_toe', 'in');
  await four('before', 'toe', ['1/16', '0.03']); await four('before', 'camber', ['-1.5', '-1.6', '-1.8', '-1.8']); await four('before', 'weight', ['900', '850', '700']);
  check('total toe is the two wheels added: 0.0625 + 0.03 = 0.0925', /front 0\.0925/.test(await txt('[data-out=toe]')), await txt('[data-out=toe]'));
  check('no balance until all four corners are in', /all four corners/.test(await txt('[data-out=weight]')) && !/%/.test(await txt('[data-out=weight]')));
  await page.fill('#cs_before_weight_RR', '750');
  check('then it shows', /3,200 lb, front 54\.7%, left 50\.0%, cross 48\.4%/.test(await txt('[data-out=weight]')));
  await page.fill('#cs_before_total_F', '0.2');
  check('a typed total that does not add up is pointed out', /typed as 0\.2, but the two wheels add up to 0\.0925/.test(await txt('[data-out=toe]'))); await page.fill('#cs_before_total_F', '');
  await four('after', 'camber', ['-2.50', '-2.5', '-1.8', '-1.8']); await four('after', 'reb', ['4', '4', '6', '6']); await page.fill('#cs_after_bar_F', 'Hole 2'); await page.fill('#cs_shopNotes', 'SECRET margin'); await page.fill('#cs_notes', 'Check it hot');
  await page.fill('#cs_before_cold_LF', '-3'); await page.click('#cs_save'); check('a pressure below zero is refused', /below zero/.test(await txt('#cs_err'))); await page.fill('#cs_before_cold_LF', '');
  await page.fill('#cs_date', '2026-12-01'); await page.click('#cs_save'); await wait();
  const s1 = await ev(() => vals(db.carSetups)[0]);
  check('the sheet is stored with its unit, its owner and only what was measured', s1.kind === 'setup' && s1.vehicleId === 'v1' && s1.customerId === 'c1' && s1.units.toe === 'in' && s1.before.toe_LF === '0.0625' && !('toe_LR' in s1.before) && s1.createdAt && s1.updatedAt, s1);
  await ev(id => csSetupPrint(id), s1.id); await wait(200);
  const paper = await ev(() => { const a = document.querySelector('#printArea'); return [a.textContent, a.querySelectorAll('img').length, a.innerHTML.includes('onerror=window') && !!a.querySelector('[onerror]')]; });
  check('the printed sheet has the numbers and never the shop note', /54\.7%/.test(paper[0]) && /0\.0925/.test(paper[0]) && /Check it hot/.test(paper[0]) && !/SECRET/.test(paper[0]) && paper[1] === 1 && !paper[2], paper);

  await page.click('text=Start from the last one'); await page.click('.askform >> text=/Settings only/'); await wait();
  check('starting from the last one copies the clicks and leaves the measuring to do', await page.inputValue('#cs_before_reb_LR') === '6' && await page.inputValue('#cs_before_bar_F') === 'Hole 2' && await page.inputValue('#cs_before_camber_LF') === '' && await page.inputValue('#cs_unit_toe') === 'in');
  await four('after', 'camber', ['-2.5', '-3', '-1.8', '-1.8']); await page.fill('#cs_date', '2026-12-20'); await page.click('#cs_save'); await wait();
  await page.click('text=Start from the last one'); await page.click('.askform >> text=/Everything on it/'); await wait();
  check('or everything on it, when asked', await page.inputValue('#cs_before_camber_RF') === '-3'); await page.keyboard.press('Escape'); await wait(); await page.click('.askform .afok'); await wait();

  await page.click('#csSetups >> text=Compare…'); await wait();
  const cmp = await ev(() => [...document.querySelectorAll('#recSheet tbody tr')].map(r => [r.cells[0].textContent, r.classList.contains('cs-diff'), r.cells[3].textContent.trim()]));
  const at = k => cmp.find(r => r[0] === k);
  check('compare marks the real differences: RF camber -2.5 to -3 is -0.5, and -2.50 is -2.5', at('Camber RF')[1] && at('Camber RF')[2] === '-0.5' && !at('Camber LF')[1] && !at('Camber LR')[1], cmp);
  const only = cmp.filter(r => r[1]).length; await page.check('#recSheet [data-only]'); check('and can show only those', await page.locator('#recSheet tbody tr').count() === only);
  check('two units are never subtracted', await ev(() => { const a = { units: { toe: 'in' }, after: { toe_LF: '0.1' } }, b = { units: { toe: 'deg' }, after: { toe_LF: '0.1' } }; const r = csDiff(a, 'after', b, 'after')[0]; return r.units && r.gap === null && r.differs; }));
  await ev(() => closeRec());
  /* two computers and one sheet */
  await ev(id => csSetup('v1', id), s1.id); await page.fill('#cs_notes', 'Mine');
  await ev(id => syncApplyPatch({ path: ['carSetups', id, 'after', 'camber_LR'], value: '-1.9' }), s1.id); await page.click('#cs_save'); await wait();
  check('saving a sheet keeps what the other computer changed on it', await ev(id => db.carSetups[id].after.camber_LR === '-1.9' && db.carSetups[id].notes === 'Mine', s1.id));
  await ev(id => csSetup('v1', id), s1.id); await page.fill('#cs_notes', 'Still mine'); await ev(id => { delete db.carSetups[id]; }, s1.id); await page.click('#cs_save'); await wait();
  check('a sheet deleted elsewhere while open here is kept whole', await ev(id => db.carSetups[id].notes === 'Still mine' && db.carSetups[id].before.weight_RR === '750' && db.carSetups[id].id === id, s1.id));

  /* ---- wheel and tire math ---- */
  const t = await ev(() => ['255/35R19', 'P225/45ZR17', '200/580-15', '31x10.50R15LT', '255/35ZRF19 96Y', '255/35', 'big', '255/35R199'].map(x => csTire(x)));
  /* 19 x 25.4 = 482.6, plus 2 x 255 x .35 = 178.5, is 661.1 mm, 26.028 in. 17 x 25.4 + 2 x 225 x .45 = 431.8 + 202.5 = 634.3 */
  check('255/35R19 stands 661.1 mm and 225/45R17 stands 634.3', near(t[0].mm, 661.1) && near(t[0].inches, 26.0276, 0.001) && near(t[1].mm, 634.3) && near(t[0].wall, 89.25), t);
  check('race and truck sizes are read, nonsense is not', t[2].mm === 580 && t[3].inches === 31 && t[4].rim === 19 && t[5] === null && t[6] === null && t[7] === null, t);
  /* 63360 / (3.14159265 x 26.0276) = 63360 / 81.7682 = 774.87 */
  check('it turns 774.9 times a mile', near(await ev(() => csRevs(csTire('255/35R19'))), 774.87, 0.02), await ev(() => csRevs(csTire('255/35R19'))));
  const m = await ev(() => [csFitMath({ size: '255/35R19', width: '8.5', et: '35' }, { size: '265/35R19', width: '9.5', et: '22' }), csFitMath({ width: '9', et: '30' }, { width: '9', et: '30', spacer: '5' }), csFitMath({ width: '9', et: '-10' }, { width: '9', et: '' })]);
  /* outer: 8.5 x 12.7 - 35 = 72.95, 9.5 x 12.7 - 22 = 98.65, out 25.7. inner: 107.95 + 35 = 142.95, 120.65 + 22 = 142.65, back 0.3
     height: 7 / 661.1 = 1.0588%, and 60 x 668.1 / 661.1 = 60.635 */
  check('8.5 ET35 to 9.5 ET22 is 25.7 mm further out and 0.3 mm less in', near(m[0].out, 25.7) && near(m[0].in, -0.3), m[0]);
  check('and 265 for 255 is 1.06% and 60.6 at 60', near(m[0].dia, 1.0588, 0.001) && near(m[0].at60, 60.635, 0.001));
  check('a 5 mm spacer is 5 out and 5 back; no offset, no answer', near(m[1].out, 5) && near(m[1].in, -5) && m[2].out === undefined, m[1]);
  await page.keyboard.press('Control+k'); await page.fill('#qkIn', 'wheel and tire math'); await page.keyboard.press('Enter'); await wait();
  check('it opens from Ctrl+K with the current tire, and calls itself math', await page.inputValue('#recSheet [data-w=a][data-f=size]') === '255/35ZR19' && /not a promise that anything fits/.test(await txt('#recSheet')));
  await page.fill('#recSheet [data-w=b][data-f=size]', BAD); check('nonsense typed there is only text', /Could not read the new tire size/.test(await txt('#cs_fitout')) && await ev(() => !window.__pwned));
  await page.keyboard.press('Escape'); await wait(); check('and closes without a question', await page.locator('.askform').count() === 0 && await ev(() => !document.querySelector('#recOverlay.on')));

  /* ---- a tire quote ---- */
  await page.keyboard.press('Control+k'); await page.fill('#qkIn', 'new tire quote'); await page.keyboard.press('Enter'); await wait();
  check('a quote starts with the size on the car sheet and no price', await page.inputValue(q('sizeF')) === '255/35ZR19' && await page.inputValue(q('qtyF')) === '4' && await page.inputValue(q('priceF', 0)) === '');
  await page.fill(q('brand', 0), 'Michelin'); await page.fill(q('model', 0), 'PS4S'); await act('print');
  check('it will not print without a price', /price for Michelin PS4S is missing/.test(await txt('#cs_err')) && await ev(() => vals(db.carSetups).every(x => x.kind !== 'quote')));
  await page.fill(q('priceF', 0), '251.13'); await page.fill(q('brand', 1), 'Nokian'); await page.fill(q('model', 1), BAD); await page.fill(q('priceF', 1), '$199.99'); await page.check(q('studded', 1)); await page.check(q('align'));
  /* 1: 4 x 251.13 = 1004.52; mounting 19 in 4 x 35 = 140; disposal 4 x 6 = 24; alignment 120; fee 4 x 5 = 20.
     subtotal 1308.52; tax 9% of 1288.52 = 115.9668, 115.97; total 1424.49
     2: 799.96 + 140 + 24 + 120 + studded fee 40 = 1123.96; tax 9% of 1083.96 = 97.5564, 97.56; total 1221.52 */
  const sum = i => txt(`#recSheet .cs-choice:nth-child(${i}) .otd b`);
  check('out the door: $1,424.49 and, studded, $1,221.52', await sum(1) === '$1,424.49' && await sum(2) === '$1,221.52', [await sum(1), await sum(2)]);
  await page.fill(q('sizeF'), '255/35R14'); await act('print');
  check('a size no menu price covers is asked about, not guessed', /No menu price covers mounting a 14 in tire/.test(await txt('#cs_err')));
  await page.fill(q('sizeF'), '255/35ZR19'); await act('save'); await wait();
  const qid = await ev(() => csQuotes('v1')[0].id);
  check('saving keeps it with its totals', await ev(id => { const x = db.carSetups[id]; return x.kind === 'quote' && x.customerId === 'c1' && x.totals[x.choices[0].id] === 1424.49 && x.choices.every(y => y.id); }, qid));
  await act('print'); await wait(200);
  const qp = await ev(() => { const a = document.querySelector('#printArea'); return [a.textContent, a.querySelectorAll('img').length]; });
  check('the printed quote is the same money with no cost on it', /\$1,424\.49/.test(qp[0]) && /\$1,221\.52/.test(qp[0]) && /Out the door/.test(qp[0]) && !/cost|markup|margin/i.test(qp[0]) && qp[1] === 1);
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
  check('and is one page', (pdf.match(/\/Type\s*\/Page\b/g) || []).length === 1, (pdf.match(/\/Type\s*\/Page\b/g) || []).length);
  await act('send'); await wait();
  const msg = await page.inputValue('#af_text');
  check('the message gives each price and leaves the sending to a person', /1\. Michelin PS4S, \$1,424\.49/.test(msg) && /509-720-8239/.test(msg) && await ev(() => window.__opened.length === 0), msg);
  await page.click('.askform .afok'); await wait(); check('it opens the text app with the right number', await ev(() => window.__opened.length === 1 && /^sms:\+15095550142\?body=/.test(window.__opened[0])));

  /* using it */
  await page.locator('#recSheet [data-use]').first().click(); await wait();
  check('it offers the open estimate or a new one, never the paid ticket', /EST-11/.test(await txt('.askform')) && !/INV-1001/.test(await txt('.askform'))); await page.click('.askform >> text=A new estimate'); await wait(150);
  check('a new estimate comes to the same cent', await ev(() => cur && cur.vehicleId === 'v1' && cur.customerId === 'c1' && orderTotals(cur).total === 1424.49) && /1,424\.49/.test(await txt('#tTotal')), await ev(() => cur && orderTotals(cur)));
  check('the fee is the ticket\u2019s own, so it offers nothing more to add', await ev(() => { const x = cur.extras.find(y => y.tireFee); return x.value === '20' && x.taxable === false && x.tireFee === '4x20' && tireFeeChip(cur) === ''; }));
  /* the same work added by hand: Add job four times over, a tire, and the fee button */
  const byHand = await ev(() => { const keep = cur; cur = shapeOrder({ id: 'hand', status: 'Estimate', customerId: 'c1', vehicleId: 'v1', labor: [], parts: [] }); for (let i = 0; i < 4; i++){ addJob('MENU-TIRE-003'); addJob('MENU-TIRE-007'); } addJob('MENU-ALIGN-001'); const l = cur.labor[0]; cur.parts = cur.parts.filter(p => p.included); cur.parts.push({ id: 'h', type: 'tire', desc: 'Michelin', qty: '4', price: '251.13' }); addTireFee(); const r = orderTotals(cur).total; cur = keep; drawWO(); return [r, Object.keys(l).sort().join(), Object.keys(cur.labor[0]).filter(k => k !== 'quoteId').sort().join()]; });
  check('and to what the same ticket comes to built by hand', byHand[0] === 1424.49 && byHand[1] === byHand[2], byHand);
  await ev(() => saveOrder()); await wait(); const made = await ev(id => csUsedOn(db.carSetups[id]).map(o => o.id), qid);
  check('the quote then says which ticket it is on', made.length === 1 && /EST-30/.test(await txt('#csQuotes')), await txt('#csQuotes'));
  await ev(id => editOrder(id), made[0]); await page.click('#wos-parts ~ div .au-menu > summary'); await page.click('#woSheet >> text=Tire quote…'); await wait(); await page.locator('.askform .aprow').first().click(); await wait();
  await page.locator('#recSheet [data-use]').nth(1).click(); await wait(); await page.click('.askform >> text=/The ticket that is open/'); await wait(); await page.click('.askform .afok'); await wait(150);
  check('changing their mind swaps the tires instead of adding more, with the studded fee', await ev(() => cur.parts.filter(p => p.type === 'tire').length === 1 && cur.extras.filter(x => x.tireFee).length === 1 && cur.extras[0].value === '40' && orderTotals(cur).total === 1221.52), await ev(() => [cur.parts, orderTotals(cur).total]));
  check('a hostile tire name is text on the ticket', await ev(() => !document.querySelector('#woSheet img[src=x]') && !window.__pwned));
  await ev(id => { saveOrder(); const o = db.orders[id]; o.parts.find(p => p.type === 'tire').procurement = 'Ordered'; editOrder(id); csPutOn(db.carSetups[vals(db.carSetups).find(x => x.kind === 'quote').id], db.carSetups[vals(db.carSetups).find(x => x.kind === 'quote').id].choices[0]); }, made[0]); await wait();
  check('tires already on order are not swapped out', /already being worked on/.test(await txt('.askform'))); await page.click('.askform .afok'); await ev(() => closeWO());
  await ev(id => csQuote({ id }), qid); await page.locator('#recSheet [data-use]').first().click(); await wait(); await page.click('.askform >> text=/EST-11/'); await wait(150);
  /* 100.00 already there: subtotal 1408.52, taxable 1388.52, tax 124.9668, total 1533.49 */
  check('on an estimate that has work, the work stays: $1,533.49', await ev(() => cur.id === 'o1' && cur.labor[0].desc === 'Diagnosis' && orderTotals(cur).total === 1533.49), await ev(() => orderTotals(cur).total));
  await ev(() => closeWO());

  /* front and rear, sensors, stems, and prices that move */
  await ev(() => { db.carSetups = {}; db.vehicles.v1.carSheet.f.tires_R_size = { v: '285/30R20' }; csQuote({ vehicleId: 'v1' }); }); await wait();
  check('two sizes on the car start a quote with two', await page.inputValue(q('sizeR')) === '285/30R20' && await page.inputValue(q('qtyR')) === '2');
  await page.fill(q('sizeR'), '305/30R21'); await page.fill(q('brand', 0), 'Pirelli'); await page.fill(q('priceF', 0), '100'); await page.fill(q('priceR', 0), '200'); await page.fill(q('stemPrice'), '3.33'); await page.uncheck(q('disposal'));
  await page.selectOption(q('tpms'), 'sensors'); await wait(); await act('print'); check('sensors need a price before anyone is shown it', /price for the sensors/.test(await txt('#cs_err')));
  await page.fill(q('sensorPrice'), '45.50');
  /* tires 600; mounting 2 x 35 + 2 x 40 = 150; sensor labor 4 x 25 = 100; sensors 182; stems 13.32; fee 20
     subtotal 1065.32; tax 9% of 1045.32 = 94.0788, 94.08; total 1159.40 */
  check('19 front and 21 rear mount at their own prices: $1,159.40', await sum(1) === '$1,159.40', await sum(1));
  await act('save'); await wait(); await ev(() => { closeRec(); db.catalog.overrides['MENU-TIRE-003'] = { price: 50, who: 'Sam', reason: 'up', active: true }; csQuote({ id: csQuotes()[0].id }); }); await wait();
  check('a menu price that goes up does not move a quote already given', await sum(1) === '$1,159.40' && /Menu prices have changed/.test(await txt('#recSheet')));
  /* 2 x 15 more, with 9%: 32.70 */
  await page.click('text=Use today\u2019s prices').catch(() => {}); if (await page.locator('[data-do=menu]').count()) await act('menu'); await wait(); check('until somebody says so: $1,192.10', await sum(1) === '$1,192.10', await sum(1));
  await page.keyboard.press('Escape'); await wait(); check('and that counts as unsaved', /has not been saved/.test(await txt('.askform'))); await page.click('.askform .afok'); await wait();
  await ev(() => { db.settings.taxRate = 10; csQuote({ id: csQuotes()[0].id }); }); await wait(); check('a new tax rate is pointed out with the old total', /different now/.test(await txt('#recSheet')) && /1,159\.40/.test(await txt('#recSheet .verifynote >> nth=1').catch(() => '') + await txt('#recSheet')));
  await ev(() => { db.settings.taxRate = 9; closeRec(); });
  /* the other computer adds a note to the first choice while a third is being added here */
  await ev(() => csQuote({ id: csQuotes()[0].id })); await wait(); await page.fill(q('brand', 1), 'Falken'); await page.fill(q('priceF', 1), '90'); await page.fill(q('priceR', 1), '95');
  await ev(() => { csQuotes()[0].choices[0].notes = 'From the laptop'; }); await act('save'); await wait();
  check('two computers on one quote both keep their work', await ev(() => { const x = csQuotes()[0]; return x.choices[0].notes === 'From the laptop' && x.choices[1].brand === 'Falken'; }));
  await ev(() => { closeRec(); csQuote({ id: csQuotes()[0].id }); }); await wait(); await act('del'); await wait(); await page.click('.askform .afok'); await wait(); const del = await ev(() => csQuotes().length); await page.locator('.toast button', { hasText: 'Undo' }).last().click(); await wait();
  check('a deleted quote comes back with Undo', del === 0 && await ev(() => csQuotes().length === 1 && csQuotes()[0].choices[1].brand === 'Falken'));

  /* no car, no customer; then merging and archiving find these records */
  await ev(() => { go('dash'); csQuote({}); }); await wait(); await page.fill(q('sizeF'), '205/55R16'); await page.fill(q('brand', 0), 'Kumho'); await page.fill(q('priceF', 0), '80'); await act('save'); await wait();
  check('a price over the phone needs no customer', await ev(() => csQuotes().length === 2)); await ev(() => { closeRec(); csQuoteList(); }); check('and is found again under Tire quotes', /No car/.test(await txt('#recSheet')) && /205\/55R16/.test(await txt('#recSheet'))); await ev(() => closeRec());
  check('merging a customer brings their quotes, and a car with them is not deleted', await ev(() => { mergeCustomers('c2', 'c1'); return csQuotes('v1')[0].customerId === 'c2' && vehicleHistory('v1').some(x => x.name === 'carSetups'); }));
  check('invoice 1001 never moved', await ev(() => { const o = db.orders.o2; return orderTotals(o).total === 3706 && !o.parts.some(p => p.quoteId); }), await ev(() => orderTotals(db.orders.o2).total));
  await wait(1500); await up(); check('it is all there after a restart', await ev(() => csQuotes().length === 2 && db.vehicles.v1.carSheet.mods.length === 1));
  for (const w of [390, 1366]){ await page.setViewportSize({ width: w, height: 800 });
    const wide = []; for (const open of ['openVehicle("v1")', 'csEditCar("v1")', 'csSetup("v1")', 'csFit("v1")', 'csQuote({id:csQuotes("v1")[0].id})']){ await ev(o => { eval(o); }, open); await wait(); const over = await ev(() => { const s = document.querySelector('#recOverlay.on'); return Math.max(...(s ? [s] : ['csCar', 'csSetups', 'csQuotes'].map(i => document.getElementById(i))).map(el => el.scrollWidth - el.clientWidth)); });   /* on the vehicle page, this suite's own cards: the older tables there have always scrolled on a phone */ if (over > 1) wide.push([open, over]); await ev(() => closeRec()); }
    check('nothing runs off the side at ' + w + ' wide', !wide.length, wide); }
  check('no errors and no stray boxes', !errors.length && !boxes.length, [errors, boxes]);
  await browser.close();
  console.log(`\n${n - failures.length} of ${n} passed`); process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

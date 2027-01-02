/* 2.12.2: a WERKSFORM TS scan file read onto the diagnosis, and readings
   recorded one after the other. Made-up car and codes. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().split(String.fromCharCode(92)).join('/') + '/index.html';
const failures = [];
function check(name, cond, detail){
  console.log((cond ? ' PASS   ' : ' FAIL   ') + name + (cond || detail === undefined ? '' : '\n        ' + JSON.stringify(detail).slice(0, 900)));
  if (!cond) failures.push(name);
}
const VIN = 'WAUZZZ8DZYA000001';
const scan = o => JSON.stringify(Object.assign({ format: 'werksform-ts-scan/1', car: '2000 Audi S4', when: '2026-12-30 19:40:11', vin: '', codes: [], modules: [
  { address: 1, name: 'Engine (01)', codes: [{ code: 'p0103', text: 'Air mass meter signal too high', kind: 'module' }, { code: 'P1127', text: "Audi's own code, number 17535. Its meaning is not in the app yet.", kind: 'module' }], error: '' },
  { address: 3, name: 'ABS brakes (03)', codes: [], error: '' },
  { address: 8, name: 'Climate control (08)', codes: [], error: 'The module answers, but not clearly.' },
  { address: 21, name: 'Airbags (15)', codes: [{ code: '00588', text: '<img src=x onerror=window.bad=1>', kind: 'module' }], error: '' }] }, o));
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(), errs = [];
  p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  await p.goto(APP);
  await p.evaluate(v => localStorage.setItem('jzd.shop.db', JSON.stringify({ settings: { shopName: 'Werksform' }, customers: { c1: { id: 'c1', name: 'Dale Hansen', first: 'Dale', last: 'Hansen' } },
    vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2000', make: 'Audi', model: 'S4', vin: v } }, orders: { o1: { id: 'o1', roNo: 7, customerId: 'c1', vehicleId: 'v1', date: '2026-12-30', status: 'In Progress', complaint: 'No heat', labor: [], parts: [], extras: [] } } })), VIN);
  await p.reload(); await p.waitForTimeout(400);
  const btn = (s, t) => p.locator(`${s} button:visible`, { hasText: new RegExp('^\\s*' + t + '\\s*$') }).first();
  const dx = () => p.evaluate(() => Object.values(db.diagnostics));
  const read = async text => { const [f] = await Promise.all([p.waitForEvent('filechooser'), btn('#woSheet', 'Read a scan file…').click()]); await f.setFiles({ name: 'scan.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await p.waitForTimeout(200); };
  const openDx = () => p.evaluate(() => document.querySelectorAll('#woSheet details').forEach(d => { if (/Diagnosis/.test(d.querySelector('summary').textContent)) d.open = true; }));
  await p.evaluate(() => { editOrder('o1'); }); await p.fill('#o_internalNotes', 'half typed'); await openDx();
  await btn('#woSheet', 'Start diagnosis record').click(); await p.waitForTimeout(150); await openDx();

  await read(scan()); let form = await p.locator('.askform').innerText();
  check('1. it says what is in the file, for which car, and which module was silent, before anything is added', /3 codes/.test(form) && /2000 Audi S4/.test(form) && /Not read: Climate control \(08\)/.test(form) && (await dx())[0].dtcs.length === 0, form);
  await p.click('.askform .afcancel'); await p.waitForTimeout(100);
  check('2. Cancel adds nothing', (await dx())[0].dtcs.length === 0 && !(await dx())[0].tests);
  await read(scan()); await p.click('.askform .afok'); await p.waitForTimeout(250);
  let d = (await dx())[0];
  check('3. every code goes on with its module; a meaning the scan tool does not have stays blank', d.dtcs.map(c => c.module + ' ' + c.code + ' ' + c.phase).join() === 'Engine (01) P0103 Before repair,Engine (01) P1127 Before repair,Airbags (15) 00588 Before repair' && d.dtcs[1].description === '' && d.dtcs[0].description === 'Air mass meter signal too high', d.dtcs);
  check('4. the tests say which modules were clean and which did not answer', /ABS brakes \(03\): no codes/.test(d.tests) && /Climate control \(08\): NOT READ/.test(d.tests), d.tests);
  check('5. a code is not a root cause, and what was being typed on the ticket is kept', d.rootCause === '' && await p.inputValue('#o_internalNotes') === 'half typed');
  await openDx(); await read(scan()); await p.click('.askform .afok'); await p.waitForTimeout(250); d = (await dx())[0];
  check('6. the same scan again adds nothing', d.dtcs.length === 3 && d.tests.split('Scan 2026').length === 2, [d.dtcs.length, d.tests]);
  await openDx(); await read(scan({ when: '2026-12-31 10:00:00' })); await p.click('.askform [data-v="After repair"]'); await p.click('.askform .afok'); await p.waitForTimeout(250); d = (await dx())[0];
  check('7. a scan after the repair is kept beside the first', d.dtcs.length === 6 && d.dtcs.filter(c => c.phase === 'After repair').length === 3, d.dtcs.length);
  await openDx(); await read(scan({ vin: 'WBSWL93568P000002' })); form = await p.locator('.askform').innerText(); await p.click('.askform .afcancel');
  check('8. a scan from another car is called out', /different car/.test(form), form);
  await openDx(); await read(scan({ when: '2026-12-31 11:00:00', modules: [], codes: [{ code: 'P0420', text: '', kind: 'stored' }], errors: { modules: 'Only the engine computer was read, through the adapter.' } })); form = await p.locator('.askform').innerText(); await p.click('.askform .afcancel');
  check('8b. a scan of the engine computer alone says the other modules were not read', /Not read: Every module but the engine/.test(form) && /1 code/.test(form), form);
  const bad = [];
  for (const t of ['not json', '{}', 'null', JSON.stringify({ format: 'werksform-ts-scan/1', modules: 'x', codes: [null, 5] })]){ await p.waitForTimeout(100); await openDx(); await read(t); if (await p.locator('.askform').count()){ bad.push('form'); await p.click('.askform .afcancel'); } else bad.push('no'); }
  check('9. a file that is not a scan is refused, and a broken one does no harm', bad.join() === 'no,no,no,form' && (await dx())[0].dtcs.length === 6, bad);
  check('10. text in the file is shown as text', !await p.evaluate(() => window.bad));

  await openDx(); await btn('#woSheet', '\\+ Measurement').click(); await p.click('#msTypes [data-type="Temperature"]');
  await p.fill('#ms_label', 'Driver vent'); await p.fill('#ms_value', '68'); await p.fill('#ms_src', 'infrared'); await btn('#recSheet', 'Record and add another').click(); await p.waitForTimeout(200);
  const st = await p.evaluate(() => [document.querySelector('#recOverlay').classList.contains('on'), document.querySelector('#msTypes .on').dataset.type, ms_value.value, ms_label.value, ms_src.value, ms_unit.value, document.activeElement.id]);
  check('11. the next reading keeps its kind and source, and starts empty', st.join('|') === 'true|Temperature|||infrared|°F|ms_label', st);
  await p.fill('#ms_label', 'Center vent'); await p.fill('#ms_value', '55'); await btn('#recSheet', 'Record it').click(); await p.waitForTimeout(200); d = (await dx())[0];
  check('12. both readings are on the ticket, once each', d.measurements.map(m => m.label + m.value).join() === 'Driver vent68,Center vent55', d.measurements);
  await openDx(); await btn('#woSheet', '\\+ Trouble code').click(); await p.fill('#dtc_code', '22.3'); await p.fill('#dtc_module', 'Climate panel'); await btn('#recSheet', 'Record and add another').click(); await p.waitForTimeout(200);
  await p.fill('#dtc_code', '9.2'); await btn('#recSheet', 'Record code').click(); await p.waitForTimeout(200); d = (await dx())[0];
  check('13. codes one after the other keep the module', d.dtcs.slice(-2).map(c => c.module + c.code).join() === 'Climate panel22.3,Climate panel9.2', d.dtcs.slice(-2));
  await btn('#woSheet', 'Save').click(); await p.waitForTimeout(300); await p.reload(); await p.waitForTimeout(400); d = (await dx())[0];
  check('14. all of it is there after a restart', d.dtcs.length === 8 && d.measurements.length === 2, [d.dtcs.length, d.measurements.length]);
  await p.setViewportSize({ width: 390, height: 800 }); await p.evaluate(() => { editOrder('o1'); }); await openDx();
  check('15. nothing runs off a narrow screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check('16. no page errors', !errs.length, errs);
  await b.close(); console.log(failures.length ? '\n' + failures.length + ' FAILED' : '\nALL PASS'); process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

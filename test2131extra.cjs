/* 2.13.1: copies through the day, guides for Mercedes and Porsche, scan files in
   six digits, Data Providers cards, and names on the dashboard. Guides here are made up. */
const { chromium } = require('playwright');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const fails = []; let n = 0;
const check = (name, ok, d) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + String(JSON.stringify(d)).slice(0, 900))); if (!ok) fails.push(name); };
const g = (id, title, fits, codes, symptoms, warnings) => ({ id, title, rev: 'A', updated: '2026-12-01', kind: 'repair', system: 'engine', answer: 'Made-up.', summary: '', fits, symptoms: symptoms || [], causes: [], confirm: [{ text: 'Look.', src: [] }], warnings: (warnings || []).map(text => ({ text, src: [] })), tools: [], parts: [], tables: [], steps: [], photos_wanted: [], links: [], unverified: [], sources: [], photos: [],
  codes: codes.map(code => ({ address: null, code, meaning: 'Made-up', role: 'main', points_to: '', src: [] })) });
const mb = (model, chassis, years, engine) => ({ make: 'Mercedes-Benz', model, chassis, engine: engine || [], years: years || [] });
const PACK = { format: 'werksform-guides/1', built: '2027-01-01T10:00:00Z', photos: {}, guides: [
  g('mb-classes', 'Cam plugs', [mb('C, E, CLK, ML with M272 V6', ['W204', 'W211', 'W164'])], ['P0016']),
  g('mb-c250', 'Chain', [mb('C-Class C250 sedan (W204)', ['W204'], [2012, 2014])], ['P0016']),
  g('mb-e63', 'Head bolts', [mb('E63 AMG (W211)', ['W211'], [2007, 2011])], ['P0300']),
  g('bmw-x6', 'Made-up X6 job', [{ make: 'BMW', model: 'X6 M', chassis: ['E71', 'E63'], engine: [], years: [] }], ['P0300']),
  g('por-997', 'Water pump and coolant leaks', [{ make: 'Porsche', model: '911 Carrera (997.1)', chassis: ['997'], engine: [], years: [2005, 2008] }], []),
  g('por-v8', 'Cam screws', [{ make: 'Porsche', model: 'Cayenne S (958)', chassis: ['958'], engine: ['V8'], years: [2011, 2011] }], ['P0011'], [], ['Made-up recall 17V-368. Dealers repair it free.'])] };
(async () => {
  const browser = await chromium.launch(), errs = [];
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, timezoneId: 'America/Los_Angeles' });
  page.on('pageerror', e => errs.push(e.message));
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  await page.goto(APP); await page.evaluate(() => localStorage.clear()); await page.reload();
  const ev = (f, a) => page.evaluate(f, a);

  const find = await ev(p => { gdPack = gdRead(JSON.stringify(p)); const t = q => gdSearch(q).hits.map(h => h.g.id).sort().join();
    const car = (year, make, model, code, complaint) => { db.vehicles.v = { id: 'v', year, make, model }; const o = { id: 'o', vehicleId: 'v', complaint: complaint || '', labor: [], parts: [] }; db.orders.o = o; db.diagnostics = { d: { id: 'd', orderId: 'o', dtcs: code ? [{ code, module: '' }] : [] } }; return gdForTicket(o).map(h => h.g.id).sort().join(); };
    return { c300: t('2010 Mercedes C300 P0016'), noMake: t('C250 2013 P0016'), e63: t('2008 E63 AMG P0300'), bmw: t('E63 P0300'), body: t('997 coolant'),
      tC: car('2010', 'Mercedes-Benz', 'C300', 'P0016'), tSpace: car('2013', 'Mercedes', 'C 250', 'P0016'), tClass: car('2009', 'Mercedes-Benz', 'E-Class', 'P0300'), tHonda: car('2010', 'Honda', 'Civic', 'P0016'), tGl: car('2010', 'Mercedes-Benz', 'GL450', 'P0016'), t911: car('2006', 'Porsche', '911 Carrera S', '', 'coolant leak'), tBrake: car('2006', 'Porsche', '911', '', 'brakes squeal'),
      recall: (car('2011', 'Porsche', 'Cayenne S', 'P0011'), gdTicketInner(db.orders.o)) }; }, PACK);
  check('a typed C300 is a car, not a code, and finds the class guide', find.c300 === 'mb-classes', find);
  check('a model the guides know needs no make', find.noMake === 'mb-c250,mb-classes' || find.noMake === 'mb-c250', find.noMake);
  check('an E63 is a Mercedes when AMG is typed, and a BMW body when it is not', find.e63 === 'mb-e63' && find.bmw === 'bmw-x6', [find.e63, find.bmw]);
  check('a Porsche body number is understood', find.body === 'por-997', find.body);
  check('tickets: C300, "C 250" and a bare E-Class find their guides', find.tC === 'mb-classes' && /mb-c250/.test(find.tSpace) && find.tClass === 'mb-e63', find);
  check('tickets: other cars and other classes do not', find.tHonda === '' && find.tGl === '' && find.tBrake === '', find);
  check('a complaint in the words of the guide title finds it', find.t911 === 'por-997', find.t911);
  check('a named recall is said on the ticket before a quote', /Check for a recall before quoting\.<\/b> Made-up recall 17V-368/.test(find.recall), find.recall);

  const scan = await ev(() => readScan(JSON.stringify({ format: 'werksform-ts-scan/1', car: 'x', when: 'y', vin: '', codes: [{ code: 'P0301', text: 'Cylinder 1' }, { code: 'P0171', text: 'Lean' }],
    modules: [{ address: 2016, name: 'Engine', codes: [{ code: '030100', text: 'confirmed, P0301-00' }] }, { address: 1812, name: 'Module at 714', codes: [{ code: 'C12345', text: 'stored' }] }, { address: 18, name: 'DME', codes: [{ code: '2B15', text: 'Throttle' }] }],
    errors: { modules: 'Through this adapter the app asked the eight standard module addresses.' } })));
  check('six digits become the code people know, once, with the module\'s own digits kept', scan.codes.filter(c => c.code === 'P0301').length === 1 && /030100/.test(scan.codes.find(c => c.code === 'P0301').description) && scan.codes.some(c => c.code === 'P0171'), scan.codes);
  check('digits with no standard form, and BMW codes, stay as read', scan.codes.some(c => c.code === 'C12345') && scan.codes.some(c => c.code === '2B15'), scan.codes);
  check('the ticket says which modules were never asked', scan.modules.some(m => m.error && /outside the eight/i.test(m.name)), scan.modules);

  const due = await ev(() => { const at = m => { secondCopy = { folder: 'D:\\x', lastOkAt: new Date(Date.now() - m * 60000).toISOString() }; return secondCopyDue(); }; const r = {};
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0); const room = (Date.now() - midnight) / 60000 > 50;
    localStorage.setItem(COPY_MARK, copyMark()); r.same = room ? at(46) : false; db.settings.lastBackupAt = new Date().toISOString(); r.onlyDate = room ? at(46) : false;
    db.customers.z = { id: 'z', name: 'New' }; r.soon = at(0.05); r.changed = room ? at(46) : true; r.yesterday = at(60 * 24); secondCopy = { folder: 'D:\\x' }; r.never = secondCopyDue(); return r; });
  check('another copy is made after a change, not sooner than 45 minutes, and not for nothing', !due.same && !due.onlyDate && !due.soon && due.changed && due.yesterday && due.never, due);

  await ev(() => go('providers')); await page.waitForTimeout(400);
  const card = await page.innerText('#prov_nhtsa_complaints');
  check('a free source says so once, with the rest behind More', (card.match(/free/gi) || []).length === 1 && !/Test connection/.test(card), card);
  await page.click('#prov_nhtsa_complaints summary');
  check('More has the buttons', /Test connection/.test(await page.innerText('#prov_nhtsa_complaints')));
  check('no errors on the page', !errs.length, errs);
  await browser.close();
  if (fails.length){ console.log('\n' + fails.length + ' FAILED'); process.exit(1); }
  console.log('\nAll ' + n + ' checks passed.');
})().catch(e => { console.log('FAIL  ' + e.stack); process.exit(1); });

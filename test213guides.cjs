/* 2.13: the shop's repair guides. The guides here are made up; the real ones are
   not in this repository. Clock pinned to noon, 31 December 2026, in Spokane. */
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const fails = []; let n = 0;
const check = (name, ok, d) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + String(JSON.stringify(d)).slice(0, 900))); if (!ok) fails.push(name); };
const EVIL = `<img src=x onerror="window.__pwned=1">"'`;
const guide = o => Object.assign({ format: 1, id: 'x', title: 'X', rev: 'A', updated: '2026-12-01', kind: 'repair', system: 'engine', answer: 'Made-up answer.', summary: '', fits: [], codes: [], symptoms: [], causes: [], confirm: [{ text: 'Look at it.', src: [] }], warnings: [], tools: [], parts: [], torques: [], tables: [], steps: [], photos: [], photos_wanted: [], links: [], unverified: [], sources: [] }, o);
const M3 = { make: 'BMW', model: 'M3', chassis: ['E90', 'E92', 'E93'], engine: ['S65'], years: [2008, 2013] };
const GUIDES = [
  guide({ id: 'seat-plug', title: 'Airbag light: made-up seat plug', rev: 'B', system: 'airbag', answer: 'The made-up seat plug is loose. Push it home.', fits: [Object.assign({}, M3, { model: '3 Series and M3', engine: [], built: ['2008-03-01', '2008-07-30'] })],
    codes: [{ address: 1, code: '93A9', meaning: 'Driver belt circuit', role: 'main', points_to: 'Driver seat plug', src: ['s1'] }], symptoms: ['Airbag light is on', 'Seat will not move'],
    confirm: [{ text: 'Check the plug is locked.', src: ['s1'] }, { text: 'Read the codes again.', src: [] }], warnings: [{ text: 'Battery off first.', src: [] }],
    parts: [{ name: 'Repair cable', number: '61 12 345', qty: 2, note: 'One per side', src: ['s1'] }, { name: 'Seat bolts', number: '', qty: '8, confirm', note: '', src: [] }], torques: [{ fastener: 'Seat bolt', value: '44 Nm', note: '', src: ['s1'] }],
    steps: [{ group: 'Removal', text: 'Unplug it.', src: [] }, { group: 'Refit', text: 'Plug it in.', src: ['s1'], photo: 'photos/a.png' }], photos: [{ file: 'photos/a.png', caption: 'The plug', credit: 'Shop', licence: 'Own' }],
    tables: [{ title: 'Pins', columns: ['Pin', 'Wire'], rows: [['16', 'Yellow']], src: [] }], links: [{ title: 'A page', url: 'https://example.com/a' }, { title: 'Bad link', url: 'javascript:window.__pwned=1' }], unverified: ['The bolt count.'], sources: [{ id: 's1', title: 'Made-up bulletin', publisher: 'Nobody', url: 'https://example.com/b', read: '2026-12-01', grade: 'bmw' }] }),
  guide({ id: 'throttle', title: 'Limp mode: made-up throttle', fits: [M3], codes: [{ address: 18, code: '2B15', meaning: 'Throttle', role: 'main', points_to: '', src: [] }, { address: 1, code: '93A9', meaning: 'Driver belt circuit', role: 'related', points_to: '', src: [] }], symptoms: ['Car goes into limp mode', 'Rough idle'] }),
  guide({ id: 'twin-turbo', title: 'Made-up injector job', fits: [{ make: 'BMW', model: '135i, 335i', chassis: ['E82', 'E92'], engine: ['N54'], years: [2007, 2013] }], symptoms: ['Rough idle'] }),
  guide({ id: 'audi-heat', title: 'Made-up heat job', system: 'heating', fits: [{ make: 'Audi', model: 'S4', chassis: ['B5'], engine: ['2.7T'], years: [1997, 2002] }], codes: [{ address: null, code: 'P2015', meaning: 'Flap', role: 'main', points_to: '', src: [] }], symptoms: ['No heat'] }),
  guide({ id: 'hostile', title: 'Hostile ' + EVIL, answer: EVIL, system: EVIL, symptoms: [EVIL, 'Purple smoke'], codes: [{ address: EVIL, code: 'P0999', meaning: EVIL, role: 'main', points_to: EVIL, src: [] }], confirm: [{ text: EVIL, src: [] }], parts: [{ name: EVIL, number: EVIL, qty: EVIL, note: EVIL, src: [] }], steps: [{ group: EVIL, text: EVIL, src: [] }], tables: [{ title: EVIL, columns: [EVIL], rows: [[EVIL]], src: [] }], torques: [{ fastener: EVIL, value: EVIL, note: EVIL, src: [] }], sources: [{ id: 'q', title: EVIL, publisher: EVIL, url: 'https://example.com/"onmouseover="x', read: EVIL, grade: EVIL }] })];
const BOOK = { settings: { shopName: 'Werksform', addr: '1 Main St', laborRate: 125, partsMarkup: 40, techs: ['Sam'], lastTech: 'Sam', lastBackupAt: '2026-12-30T20:00:00Z' }, customers: { c1: { id: 'c1', name: 'Dana' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3' }, v2: { id: 'v2', customerId: 'c1', year: '2008', make: 'BMW', model: '328i' }, v3: { id: 'v3', customerId: 'c1', year: '2000', make: 'Audi', model: 'S4' } },
  orders: { o1: { id: 'o1', customerId: 'c1', vehicleId: 'v1', date: '2026-12-31', status: 'In Progress', roNo: 3, complaint: 'Oil change', labor: [], parts: [] }, o2: { id: 'o2', customerId: 'c1', vehicleId: 'v1', date: '2026-12-31', status: 'Estimate', estimateNo: 4, complaint: 'The airbag light is on', labor: [], parts: [] } }, catalog: { labor: {}, parts: {} } };
(async () => {
  /* the file is made by the real script, from a made-up library */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'guides-')), lib = path.join(tmp, 'lib'), out = path.join(tmp, 'pack.json');
  GUIDES.concat(guide({ id: 'no-answer', answer: '' })).forEach(g => { fs.mkdirSync(path.join(lib, 'guides', g.id, 'photos'), { recursive: true }); fs.writeFileSync(path.join(lib, 'guides', g.id, 'guide.json'), JSON.stringify(g)); });
  fs.copyFileSync('icon-192.png', path.join(lib, 'guides/seat-plug/photos/a.png'));
  const mk = ['python3', 'python'].map(py => spawnSync(py, ['make_guide_pack.py', lib, out], { encoding: 'utf8' })).find(r => !r.error && r.status === 0), pack = mk && JSON.parse(fs.readFileSync(out, 'utf8'));
  check('the script makes one file, and says which guide it left out', pack && pack.count === 5 && pack.format === 'werksform-guides/1' && /LEFT OUT no-answer: missing answer/.test(mk.stdout), mk && mk.stdout);
  if (pack && !Object.keys(pack.photos).length){ pack.photos = { k: { mime: 'image/png', b64: fs.readFileSync('icon-192.png').toString('base64') } }; pack.guides.find(g => g.id === 'seat-plug').photos = [Object.assign({ key: 'k' }, GUIDES[0].photos[0])]; }   /* no Pillow here */
  const file = (built, guides, name) => ({ name: name || 'werksform-guides.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(Object.assign({}, pack, { built }, guides ? { guides } : {}))) });

  const browser = await chromium.launch(), errs = [];
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, timezoneId: 'America/Los_Angeles' });
  page.setDefaultTimeout(8000); page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept()); await page.clock.setFixedTime(new Date('2026-12-31T20:00:00Z'));
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  await page.goto(APP); await page.evaluate(t => localStorage.setItem('jzd.shop.db', t), JSON.stringify(BOOK)); await page.reload(); await page.waitForTimeout(300);
  const ev = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms || 100), app = () => page.innerText('#app'), clear = () => ev(() => document.querySelectorAll('.toast').forEach(t => t.remove())), toasts = () => ev(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|'));
  const give = async (f, btn) => { await clear(); const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click(btn || 'text=Add newer guides file…')]); await fc.setFiles(f); await wait(250); };
  const find = async q => { await page.fill('#gdq', q); return page.$$eval('.gd-row .gd-main > b', l => l.map(b => b.textContent)); };

  /* ---- the file ---- */
  await page.click('#nav [data-view=guides]');
  check('an old book opens the page, and it says how to start', /No guides yet/.test(await app()) && await ev(() => JSON.stringify(db.guideNotes) === '{}'));
  for (const bad of ['nonsense', '{}', JSON.stringify({ format: 'werksform-guides/2', built: '2026-01-01', guides: [] }), JSON.stringify({ format: 'werksform-guides/1', built: '2026-01-01', guides: [5, null] })]) await give({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(bad) }, 'text=Add guides file');
  check('a file that is not a guides file is refused, and nothing is stored', /no guides in that file/i.test(await toasts()) && await ev(() => !gdPack && !Object.keys(db.attachments).length), await toasts());
  await give(file('2026-12-20T10:00:00Z'), 'text=Add guides file');
  check('the guides are in, sorted, and the page says how many and from when', /5 guides, file from Dec 20, 2026/.test(await app()) && await page.locator('.gd-row').count() === 5, await app());
  await page.waitForTimeout(300);
  let r = await ev(() => { const a = Object.values(db.attachments); return { n: a.length, ctx: a[0].ctx, file: a[0].file, vis: a[0].custVisible, book: localStorage.getItem('jzd.shop.db').indexOf('made-up seat plug'), size: a[0].size }; });
  check('one file beside the book, of a kind that syncs, and none of it in the book', r.n === 1 && r.ctx === 'guidepack' && /\.txt$/.test(r.file) && r.vis === false && r.book < 0 && r.size > 1000, r);

  /* ---- finding ---- */
  r = { code: await find('93a9'), addr: await find('1:93A9'), other: await find('18:93A9'), car: await find('E92 M3 2008'), m335: await find('335i rough idle'), m3: await find('E93 M3 2008 rough idle'), year: await find('M3 2016'), sym: await find('car is on limp mode'), part: await find('smok'), p: await find('S4 P2015') };
  check('a code finds the guide that explains it, and the module counts', r.code.length === 1 && /seat plug/.test(r.code[0]) && r.addr.length === 1 && r.other.length === 0, r);
  check('a car alone lists what fits it; an M3 is not a 335i, and the year counts', r.car.length === 3 && r.m335.join() === 'Made-up injector job' && r.m3.join() === 'Limp mode: made-up throttle' && r.year.length === 1, r);
  check('a symptom in plain words, half a word, and an Audi code', /throttle/.test(r.sym[0]) && /Hostile/.test(r.part[0]) && r.p.join() === 'Made-up heat job', r);
  await find('E93 93A9 4444'); check('it says why, and which code no guide covers', /Matches code 93A9 in the airbag module: Driver belt circuit/.test(await app()) && /No guide covers 4444/.test(await app()), await app());
  await find('zzzz'); check('nothing found says so and offers the way back', /No guide matches that/.test(await app())); await page.click('text=Show all guides'); check('all of them again', await page.locator('.gd-row').count() === 5);

  /* ---- one guide ---- */
  await page.fill('#gdq', '93A9'); await page.keyboard.press('Enter'); await wait(); let t = await app();
  const at = ['Likely fix', 'Prove it first', 'Warnings', 'Parts', 'Torques', 'Shop notes', 'Not verified yet'].map(x => t.toLowerCase().indexOf(x.toLowerCase()));
  check('Enter opens it: the answer first, then the rest', at.every(x => x >= 0) && at[0] < at[1] && /loose\. Push it home/.test(t) && /61 12 345/.test(t) && /44 Nm\s+Car maker/.test(t) && /shop practice/.test(t) && /The bolt count/.test(t), [at, t]);
  check('the photo shows by its step', await page.locator('.gd-steps figure img').count() === 1 && await ev(() => document.querySelector('.gd-steps figure img').naturalWidth > 0));
  await page.check('.gd-steps .gd-tick input >> nth=0'); check('a step ticks off', /1 of 2 done/.test(await page.innerText('.gd-steps')));
  await page.click('.gd-more summary'); await ev(() => { window.__opened = []; window.__hubTestOpen = u => window.__opened.push(u); }); await page.click('.gd-link:has-text("A page")');
  check('a web link opens outside; anything else is only text', await ev(() => window.__opened.join() === 'https://example.com/a' && ![...document.querySelectorAll('.gd-link')].some(b => !/^https:/.test(b.dataset.url))) && /Bad link/.test(await app()));
  await page.click('text=+ Add note'); await page.fill('#af_text', 'Seen twice ' + EVIL); await page.click('.askform .afok'); await wait();
  check('a shop note is kept apart from the guide', await ev(() => { const x = db.guideNotes['seat-plug']; return x.id === 'seat-plug' && x.notes.length === 1 && !!x.notes[0].id && x.notes[0].by === 'Sam'; }) && /Seen twice/.test(await app()));
  await page.click('.gd-notes >> text=Edit'); await ev(() => { db.guideNotes['seat-plug'].notes.push({ id: 'far', text: 'From the laptop', by: 'Lee', at: '2026-12-31T21:00:00Z' }); }); await page.fill('#af_text', 'Seen three times'); await page.click('.askform .afok'); await wait();
  check('an edit leaves a note from another computer alone', await ev(() => db.guideNotes['seat-plug'].notes.map(x => x.text).join('|') === 'Seen three times|From the laptop'));
  await clear(); await page.click('.gd-note:has-text("laptop") >> text=Remove'); await wait(); const gone = await ev(() => db.guideNotes['seat-plug'].notes.length); await page.click('.toast >> text=Undo'); await wait(); check('a removed note comes back with Undo', gone === 1 && await ev(() => db.guideNotes['seat-plug'].notes.length === 2));
  await ev(() => openGuide('hostile')); await wait(); await page.click('.gd-more summary'); await wait(); check('hostile text in a guide stays text', await ev(() => !window.__pwned && !document.querySelector('#app img[src=x]')) && /<img src=x/.test(await app()));

  /* ---- a newer file ---- */
  await page.click('text=← Guides'); await give(file('2026-12-01T10:00:00Z')); check('an older file does not replace it', /older/.test(await toasts()) && /Dec 20, 2026/.test(await app()), await toasts());
  await give(file('2026-12-20T10:00:00Z')); check('the same file twice is not stored twice', /already in use/.test(await toasts()) && await ev(() => Object.keys(db.attachments).length === 1));
  const g2 = pack.guides.map(g => g.id === 'seat-plug' ? Object.assign({}, g, { rev: 'C', answer: 'The newer made-up answer.' }) : g).concat(guide({ id: 'brand-new', title: 'Brand new guide' }));
  await give(file('2026-12-30T10:00:00Z', g2)); check('a newer one does, the old file is gone, and the notes stay', /6 guides ready, 1 new/.test(await toasts()) && await ev(() => Object.keys(db.attachments).length === 1 && Object.keys(localStorage).filter(k => /^jzd\.att\./.test(k)).length === 1 && db.guideNotes['seat-plug'].notes.length === 2 && /newer made-up/.test(gdGet('seat-plug').answer)), await toasts());
  await page.waitForTimeout(300); await page.reload(); await page.waitForFunction(() => window.__booted && gdPack); await page.click('#nav [data-view=guides]');
  check('it opens again with no network', await page.locator('.gd-row').count() === 6);
  await page.keyboard.press('Control+k'); await page.fill('#qkIn', '93a9'); await wait(); check('Ctrl+K takes a code straight to its guide', /^Guide\s*Airbag light/i.test(await page.innerText('#qk0')), await page.innerText('#qk0')); await page.keyboard.press('Enter'); await wait(); check('and opens it', await ev(() => view === 'guide' && guideId === 'seat-plug'));

  /* ---- on a ticket ---- */
  await ev(() => { go('orders'); editOrder('o1'); }); await wait();
  check('an oil change brings up no guide', await page.locator('.dxg').count() === 0);
  await page.fill('#o_internalNotes', 'half typed'); await page.click('text=Start diagnosis record'); await wait();
  for (const [c, m] of [['93A9', 'Airbag'], ['7777', 'Kombi']]){ await page.click('#woSheet >> text=+ Trouble code'); await page.fill('#dtc_code', c); await page.fill('#dtc_module', m); await page.click('#recSheet >> text="Record code"'); await wait(); }
  t = await page.innerText('.dxg'); check('a code on the ticket brings up the guide for this car, with the reason and what to check', /Matches code 93A9 in the airbag module/.test(t) && /Points to: Driver seat plug/.test(t) && /built Mar 1, 2008 to Jul 30, 2008/.test(t) && !/throttle/.test(t), t);
  check('finding one changes nothing on the diagnosis', await ev(() => { const d = Object.values(db.diagnostics)[0]; return !d.tests && !d.rootCause && !d.recommendedRepair && !d.guidesUsed; }));
  r = await ev(() => { const o = { id: 'z', vehicleId: 'v2', complaint: '' }, run = (veh, complaint, codes) => { db.diagnostics.z = { id: 'z', orderId: 'z', dtcs: codes || [], concern: '' }; const x = gdForTicket({ id: 'z', vehicleId: veh, complaint }).map(h => h.g.id + (h.why[0].ask ? '?' : '')).join(); delete db.diagnostics.z; return x; };
    return [run('v2', '', [{ code: '2B15', module: 'DME' }]), run('v2', 'airbag light on'), run('v3', 'No heat, and a noise'), run('v1', '', [{ code: '93A9', module: 'Engine' }]), run('v1', '', [{ code: '2b15', module: '' }]), run('v1', '', [{ code: '2B15', module: 'Mystery box' }])]; });
  check('another car, a complaint alone, the wrong module, no module, a module it does not know', r.join('|') === '|seat-plug|audi-heat||throttle|throttle?', r);
  await page.click('.dxg-row >> nth=0 >> text=Open guide'); await wait(); check('it opens over the ticket in one press', /Push|newer made-up/.test(await page.innerText('#recSheet')) && await page.isVisible('#recSheet'));
  await page.focus('#recSheet .gd-steps .gd-tick input >> nth=1'); await page.keyboard.press('Space'); await wait();
  check('ticks are kept on the ticket, and the keyboard stays where it was', await ev(() => Object.keys(Object.values(db.diagnostics)[0].guideTicks['seat-plug']).length === 1 && document.activeElement.matches('#recSheet .gd-steps input')), await ev(() => document.activeElement.outerHTML.slice(0, 200)));
  await page.click('#recSheet >> text=Use this…'); await wait(); check('it asks first, and every word can be changed', /1\. Check the plug is locked\.\n2\. Read the codes again\./.test(await page.inputValue('#af_tests')) && await page.inputValue('#af_repair') === 'The newer made-up answer.');
  await page.click('.askform .afcancel'); await wait(); check('Cancel puts in nothing', await ev(() => !Object.values(db.diagnostics)[0].tests));
  await page.click('#recSheet >> text=Use this…'); await page.click('.askform .afok'); await wait();
  r = await ev(() => Object.values(db.diagnostics)[0]); check('the tests go in as to do, the repair as a suggestion, and the root cause stays empty', /TO DO, not done yet:\n1\. Check the plug/.test(r.tests) && r.recommendedRepair === 'The newer made-up answer.' && r.rootCause === '' && r.guidesUsed.length === 1 && r.guidesUsed[0].rev === 'C' && !!r.guidesUsed[0].id, r);
  check('the guide\'s own words cannot go on the estimate', await page.locator('text=Add recommended repair to the estimate').count() === 0 && /Still the guide's words/.test(await page.innerText('#woSheet')) && await ev(() => { dxRecommend(Object.keys(db.diagnostics)[0]); return !Object.keys(db.recommendations).length; }));
  const rep = page.locator('.dxbox textarea').nth(5 - 1); await rep.fill('Lock the driver seat plug'); await rep.press('Tab'); await wait(200);
  check('once changed they can', await page.locator('text=Add recommended repair to the estimate').count() === 1 && await ev(() => Object.values(db.diagnostics)[0].recommendedRepair === 'Lock the driver seat plug'), await ev(() => Object.values(db.diagnostics)[0]));
  await page.click('.dxg-row >> nth=0 >> text=Use this…'); await wait(); check('using it again does not repeat the tests or touch the repair', await page.inputValue('#af_tests') === '' && await page.inputValue('#af_repair') === 'Lock the driver seat plug');
  await ev(() => { Object.values(db.diagnostics)[0].recommendedRepair = 'Changed on the laptop'; }); await page.fill('#af_repair', 'Mine'); await page.click('.askform .afok'); await wait(); check('a repair changed on another computer meanwhile is left alone', await ev(() => Object.values(db.diagnostics)[0].recommendedRepair === 'Changed on the laptop') && /left alone/.test(await toasts()));

  /* ---- parts ---- */
  await page.click('.dxg-row >> nth=0 >> text=Open guide'); await page.click('#recSheet >> text=Add parts…'); await page.click('.askform .afok'); check('no part is picked for you', /Tick at least one/.test(await page.innerText('.aferr')));
  await page.check('#af_p0'); await page.check('#af_p1'); await page.click('.askform .afok'); await wait(); r = await ev(() => db.orders.o1.parts);
  check('parts go on with no cost or price, the quantity, and a note to verify by VIN', r.length === 2 && r[0].partNo === '61 12 345' && r[0].qty === '2' && r[0].price === '' && r[0].cost === '' && r[1].qty === '8' && /Verify by VIN/.test(r[0].intNote) && /8, confirm/.test(r[1].intNote) && r.every(x => x.id), r);
  check('the ticket asks for the fitment check, will not invoice them, and the note stays off the estimate', await page.locator('#partsRows >> text=Fitment not checked…').count() === 2 && await ev(() => !!invoiceProblem(db.orders.o1) && !/repair guide|Verify by VIN|made-up/i.test(docEstimate(db.orders.o1)) && /price to follow/.test(docEstimate(db.orders.o1))));
  await page.click('.dxg-row >> nth=0 >> text=Open guide'); await page.click('#recSheet >> text=Add parts…'); check('a second time it says they are there', (await page.innerText('.askform')).split('Already on this ticket').length === 3); await page.click('.askform .afcancel');
  await ev(() => { window.print = () => { window.__paper = $('#printArea').textContent; }; }); await page.click('#recSheet >> text=Print'); await page.waitForFunction(() => window.__paper); t = await ev(() => window.__paper);
  check('the bench print has the work on it and says it is not for customers', /RO-3/.test(t) && /44 Nm/.test(t) && /Unplug it/.test(t) && /Seen three times/.test(t) && /Not for customers/.test(t) && !/Dana/.test(t), t);
  await ev(() => gdPrint('hostile')); await wait(200); check('and hostile text stays text there too', await ev(() => !document.querySelector('#printArea img[src=x]') && !window.__pwned));
  await ev(() => closeRec()); check('what was being typed on the ticket is still there', await page.inputValue('#o_internalNotes') === 'half typed');
  await ev(() => { db.orders.o1.status = 'Paid / Closed'; db.orders.o1.invoiceNo = 9; db.orders.o1.finalizedAt = '2026-12-31T20:00:00Z'; cur = JSON.parse(JSON.stringify(db.orders.o1)); gdOnTicket('seat-plug', 'o1'); });
  check('a finished invoice takes no parts from a guide', await ev(() => isFinal(cur)) && await page.locator('#recSheet >> text=Add parts…').count() === 0 && await ev(async () => { const b = JSON.stringify(db.orders.o1.parts); await gdParts('seat-plug', 'o1'); return JSON.stringify(db.orders.o1.parts) === b && !document.querySelector('.askform'); }));
  await ev(() => { closeRec(); closeWO(); editOrder('o2'); }); await wait(); check('on an estimate the folded line says a guide matches, before any diagnosis is started', /not started · 1 guide matches/.test(await page.innerText('#wos-diag summary')), await page.innerText('#wos-diag'));

  /* ---- a second computer, and a file that is not here ---- */
  await ev(() => closeWO()); await wait(300); const book = await ev(() => JSON.stringify(db));
  const two = await browser.newPage({ viewport: { width: 390, height: 800 } }); two.on('pageerror', e => errs.push('two: ' + e.message)); await two.route('**/*', x => x.request().url().startsWith('http') ? x.abort() : x.continue());
  await two.goto(APP); const bytes = await ev(() => localStorage.getItem('jzd.att.' + gdMeta().id));
  await two.evaluate(([b, k]) => { Object.keys(localStorage).forEach(x => localStorage.removeItem(x)); localStorage.setItem('jzd.shop.db', b); }, [book]); await two.reload(); await two.waitForTimeout(300); await two.evaluate(() => go('guides')); await two.waitForTimeout(100);
  check('the record without its file says so, and the record is not harmed', /is not on this computer yet/.test(await two.innerText('#app')) && await two.evaluate(() => { const m = gdMeta(); return !!m && !m.missing; }), await two.innerText('#app'));
  await two.evaluate(b => localStorage.setItem('jzd.att.' + gdMeta().id, b), bytes); await two.click('text=Try again'); await two.waitForSelector('.gd-row'); r = [await two.evaluate(() => $('#app').scrollWidth)]; await two.evaluate(() => openGuide('seat-plug')); r.push(await two.evaluate(() => $('#app').scrollWidth));
  const ord = await two.evaluate(() => ['.gd-warnings', '.gd-prove', '.gd-parts', '.gd-steps'].map(s => document.querySelector(s).getBoundingClientRect().top)); check('when it arrives it opens, and it fits a phone with the warnings before the steps', r.every(x => x <= 390) && ord.every((x, i) => !i || x > ord[i - 1]), [r, ord]);
  const real = await ev(({ M3 }) => { const was = gdPack, g = o => Object.assign({ format: 1, answer: 'Made up.' }, o); gdPack = gdRead(JSON.stringify({ format: 'werksform-guides/1', built: '2026-12-01', guides: [
      g({ id: 'flap', title: 'No heat', fits: [{ make: 'Audi', model: 'S4', chassis: ['B5'], years: [1997, 2001] }], symptoms: ['No heat from the vents'], confirm: [{ text: 'Climate code 00600 (made-up sensor): read it.', src: [] }] }),
      g({ id: 'mis', title: 'S65 misfire', fits: [M3], symptoms: ['Engine runs rough'] }), g({ id: 'inj', title: 'Injectors', fits: [Object.assign({}, M3, { model: '335i and others', engine: [] })], symptoms: ['Rough idle', 'Misfire'] })] }));
    db.vehicles.vx = { id: 'vx', year: '2000', make: 'Audi', model: 'S4' }; const t = c => gdForTicket({ id: 'ox', vehicleId: 'vx', complaint: c, labor: [], parts: [] }).map(h => h.g.id).join(), s = q => gdSearch(q).hits.map(h => h.g.id)[0];
    const r = [s('2000 Audi S4 00600'), t('No heat'), t('Brakes squeal'), s('E90 M3 misfire')]; gdPack = was; delete db.vehicles.vx; return r; }, { M3 });
  check('an Audi five digit code and plain "no heat" find the guide; the guide for this model comes before one for others', real.join('|') === 'flap|flap||mis', real);
  check('nothing threw', !errs.length, errs);
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(fails.length ? '\n' + fails.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' GUIDES CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

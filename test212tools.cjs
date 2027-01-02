/* 2.12: tools and equipment. Clock pinned to noon, 20 December 2026, in Spokane. */
const { chromium } = require('playwright'); const fs = require('fs');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const fails = []; let n = 0;
const check = (name, ok, d) => { n++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + '. ' + name + (ok ? '' : '   ' + JSON.stringify(d))); if (!ok) fails.push(name); };
const EVIL = `<img src=x onerror="window.__pwned=1">"'`;
const BOOK = { settings: { shopName: 'Werksform', addr: '1 Main St', laborRate: 125, techs: ['Sam'], lastTech: 'Sam', lastBackupAt: '2026-12-19T20:00:00Z' }, customers: { c1: { id: 'c1', name: 'Dana' } }, vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3' } },
  orders: { o1: { id: 'o1', customerId: 'c1', vehicleId: 'v1', date: '2026-12-20', status: 'In Progress', roNo: 3, labor: [{ id: 'l1', desc: 'Front brake pads', hours: '1', rate: 125, tech: 'Sam', torque: [{ id: 'tq0', position: 'LF', spec: '88', unit: 'ft-lb', actual: '88', confirmed: true, tech: 'Sam', at: '2026-12-01T20:00:00Z' }] }], parts: [] } }, catalog: { labor: {}, parts: {} } };
(async () => {
  const browser = await chromium.launch(), errs = [];
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, timezoneId: 'America/Los_Angeles', acceptDownloads: true });
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept()); await page.clock.setFixedTime(new Date('2026-12-20T20:00:00Z'));
  await page.route('**/*', r => r.request().url().startsWith('http') ? r.abort() : r.continue());
  await page.goto(APP); await page.evaluate(t => localStorage.setItem('jzd.shop.db', t), JSON.stringify(BOOK)); await page.reload();   /* seeded like this, not by an init script: see test211sync */
  await page.waitForTimeout(300);
  const ev = (f, a) => page.evaluate(f, a), wait = () => page.waitForTimeout(80), app = () => page.innerText('#app');
  const fill = async v => { for (const k of Object.keys(v)) { const el = page.locator('#af_' + k), tag = await el.evaluate(e => e.tagName); if (tag === 'SELECT') await el.selectOption(v[k]); else if (tag === 'DIV') await el.locator(`[data-v="${v[k]}"]`).click(); else await el.fill(String(v[k])); } };
  const form = async v => { await fill(v); await page.click('.askform .afok'); await wait(); };
  const clear = () => ev(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  await page.click('#nav [data-view=tools]');
  check('an old book opens the page, and it says how to start', /No tools yet/.test(await app()) && await ev(() => JSON.stringify(db.tools) === '{}'));
  await page.click('text=+ Add tool >> nth=0'); await wait();
  await fill({ name: '1/2 torque wrench', value: 'abc' }); await page.click('.askform .afok');
  check('a value that is not a number is said, and nothing typed is lost', /not a number/.test(await page.innerText('.aferr')) && await page.inputValue('#af_name') === '1/2 torque wrench');
  await form({ kind: 'Torque wrench', brand: 'Snap-on', serial: 'TW-10442', home: 'Red box, drawer 1', value: '1,250.50', boughtOn: '2024-02-10' });
  let id = await ev(() => toolId), r = await ev(i => db.tools[i], id);
  check('it is kept with an id and dates, and opens', r.value === 1250.5 && r.kind === 'Torque wrench' && r.id === id && !!r.createdAt && !!r.updatedAt && /TW-10442/.test(await app()), r);

  /* ---- care ---- */
  await page.click('text=+ Add care >> nth=0'); await wait();
  check('the interval starts empty: none is suggested', await page.inputValue('#af_months') === '' && /does not suggest/.test(await page.innerText('.askform')));
  await fill({ months: '1.5' }); await page.click('.askform .afok'); check('whole months only', /whole months/.test(await page.innerText('.aferr')));
  await form({ months: 6, on: '2026-05-31', by: 'Cal Lab' });
  /* six months after 31 May is 30 November: 20 days ago */
  check('six months from 31 May is 30 November, and that is overdue', /Overdue since Nov 30, 2026/.test(await app()), await app());
  r = await ev(() => { const mk = (on, m) => toolCare({ care: [{ id: 'c', kind: 'Service', months: m }], careLog: on ? [{ id: 'g', careId: 'c', on }] : [] })[0].state; return [mk('2026-11-20', 1), mk('2026-11-19', 1), mk('2026-12-19', 1), mk('2026-12-20', 2), mk('', 3), mk('2020-01-01', '')]; });
  check('due today, overdue, due soon at 30 days, fine, never recorded, no interval', r.join() === 'soon,over,soon,ok,none,off', r);
  await ev(() => go('dash')); check('the dashboard says so and opens Tools', /Tool care overdue/.test(await app()) && /Calibration: overdue since Nov 30, 2026/.test(await app()));
  await page.click('.dash-item:has-text("torque wrench")'); check('from there it is one press to mark it done', await ev(() => view === 'tools') && await page.locator('.tl-due').count() === 1);

  /* ---- which wrench ---- */
  await ev(() => openTorque('o1', 'l1')); await page.selectOption('#tq_tool', id);
  check('picking an overdue wrench warns', /overdue since Nov 30, 2026/i.test(await page.innerText('#tq_toolsay')));
  await page.fill('#tq_actual', '88'); await page.click('text=Record torque'); await wait();
  r = await ev(() => db.orders.o1.labor[0].torque); check('the record keeps the wrench and that it was overdue; the old one is untouched', r.length === 2 && r[1].toolId === id && r[1].toolName === '1/2 torque wrench, TW-10442' && r[1].toolOverdue === true && !('toolId' in r[0]) && r[1].specUnknown === true, r);
  await ev(() => openTorque('o1', 'l1')); check('and says so in the list', /calibration was overdue/.test(await page.innerText('#recSheet'))); await page.click('text=Record torque'); await wait();
  check('it is optional', await ev(() => { const t = db.orders.o1.labor[0].torque; return t.length === 3 && !('toolId' in t[2]); }));

  /* ---- marking done, with another computer at work ---- */
  await page.click('.tl-due >> text=Mark done…'); await wait();
  await fill({ on: '2027-01-02' }); await page.click('.askform .afok'); check('not in the future', /in the future/.test(await page.innerText('.aferr')));
  await ev(i => { db.tools[i].home = 'Truck'; db.tools[i].careLog.push({ id: 'far', careId: 'other', what: 'Service', on: '2026-12-01', by: 'Lee', at: '2026-12-01T20:00:00Z' }); }, id);
  await form({ on: '2026-12-18', by: 'Cal Lab', note: 'Cert 9' });
  check('done moves the next date, and the other computer\'s work stays', /Good until Jun 18, 2027/.test(await app()) && await ev(i => db.tools[i].home === 'Truck' && db.tools[i].careLog.length === 3 && db.tools[i].careLog.every(x => x.id), id), await app());
  await page.setInputFiles('#attInput', []); const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('.tl-cert .addphoto >> nth=0')]);
  await fc.setFiles({ name: 'cert.png', mimeType: 'image/png', buffer: fs.readFileSync('icon-192.png') }); await page.waitForTimeout(300);
  r = await ev(i => { const a = Object.values(db.attachments)[0]; return a && [a.ctx, db.tools[i].careLog.some(x => x.id === a.ctxId && x.note === 'Cert 9'), a.custVisible, a.orderId]; }, id);
  check('the certificate hangs on that date, inside the shop only', JSON.stringify(r) === '["toolcert",true,false,""]' && await page.locator('.tl-cert .thumb').count() === 1, r);

  await page.click('.toolbar >> text=Edit >> nth=0'); await wait(); await ev(i => { db.tools[i].serial = 'NEW-1'; db.tools[i].holder = 'Lee'; }, id); await form({ name: 'Big wrench ' + EVIL });
  check('an edit writes only the field that changed', await ev(i => db.tools[i].serial === 'NEW-1' && db.tools[i].holder === 'Lee' && db.tools[i].home === 'Truck' && /^Big wrench/.test(db.tools[i].name), id));
  check('hostile text stays text', await ev(() => !window.__pwned && !document.querySelector('img[src=x]')) && /<img src=x/.test(await app()));
  await ev(i => { db.tools[i].holder = ''; render(); }, id);

  /* ---- check out and return ---- */
  await page.click('text=Check out…'); await form({ who: 'Sam', note: 'M3 in bay 1' });
  check('Sam has it, and the history says why', /Sam has it/.test(await app()) && /Sam took it, M3 in bay 1/.test(await app()));
  await page.click('text=Hand to someone else…'); await form({ who: 'Lee' }); await clear(); await page.click('text=Return it'); await wait();
  check('handed on and brought back: three lines of history', await ev(i => { const t = db.tools[i]; return !t.holder && t.moves.map(m => m.type + m.who).join() === 'outSam,outLee,inLee'; }, id));
  await page.click('.toast >> text=Undo'); await wait(); check('Undo gives it back to Lee', await ev(i => db.tools[i].holder === 'Lee' && db.tools[i].moves.length === 2, id)); await ev(i => toolBack(i), id);

  /* ---- out of service ---- */
  await ev(i => { db.tools.t2 = { id: 't2', name: 'Lift', kind: 'Lift', serial: 'RL-9', value: 5000, care: [{ id: 'k', kind: 'Inspection', months: 12 }], careLog: [], moves: [] }; openTool('t2'); }, id);
  check('a schedule with no date yet asks for one', await ev(() => toolsDue().length === 1 && toolsDue()[0].state === 'none'));
  await page.click('text=Out of service…'); await form({ why: 'Leaks' });
  check('out of service says do not use, cannot be taken, and stops asking', /Do not use\. Leaks/.test(await app()) && await page.locator('button:has-text("Check out")').isDisabled() && await ev(() => toolsDue().length === 0));
  await page.click('text=Back in service'); check('and back', await ev(() => db.tools.t2.out === false && toolsDue().length === 1)); await clear();

  /* ---- finding, listing, paper ---- */
  await page.keyboard.press('Control+k'); await page.fill('#qkIn', 'rl9'); await wait(); check('Ctrl+K finds it by serial, first', /^Tool\s*Lift/i.test(await page.innerText('#qk0')), await page.innerText('#qk0'));
  await page.keyboard.press('Enter'); await wait(); check('and opens it', await ev(() => view === 'tool' && toolId === 't2'));
  await ev(() => openSearch('new-1')); check('the search page finds one too', /Big wrench/.test(await app()));
  await ev(() => go('tools')); await page.fill('#tq', 'lif'); await ev(() => { db.tools.t3 = { id: 't3', name: 'Lifting eye' }; render(); });
  check('a record from elsewhere appears without losing the search', await page.locator('.tl-table tbody tr').count() === 2 && await ev(() => document.activeElement.id === 'tq' && $('#tq').value === 'lif'));
  await page.fill('#tq', ''); await page.click('.ordchip:has-text("Care due")'); check('the filter for care due', await page.locator('.tl-table tbody tr').count() === 1);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('text=Export CSV')]); const csv = fs.readFileSync(await dl.path(), 'utf8');
  check('the CSV has every tool, whatever the filter', csv.trim().split('\r\n').length === 4 && /,1250\.50,/.test(csv) && /""1""|window\.__pwned/.test(csv) && dl.suggestedFilename() === 'tools-and-equipment_as-of_2026-12-20.csv', csv);
  await ev(() => { window.print = () => {}; toolPrint(); }); r = await page.evaluate(() => $('#printArea').textContent);
  check('the printed list adds up and says what has no value', /\$6,250\.50/.test(r) && /1 item has no value entered/.test(r) && /1 Main St/.test(r) && await ev(() => !$('#printArea img[src=x]')), r);

  /* ---- gone ---- */
  await ev(i => { openTool(i); editTool(i); }, id); await wait(); const kept = await ev(i => { const s = db.tools[i]; delete db.tools[i]; return JSON.stringify(s); }, id); await form({ name: 'Ghost' });
  check('deleted elsewhere while open: nothing comes back to life, and it says so', await ev(i => !db.tools[i] && view === 'tools' && /deleted on another computer/.test(document.querySelector('#toasts').textContent), id));
  await clear(); await ev(([i, s]) => { db.tools[i] = JSON.parse(s); openTool(i); }, [id, kept]); await page.click('.toolbar >> text=Delete'); await wait(); await page.click('.askform .afok'); await wait();
  check('deleting takes its photos, keeps the torque record, and can be undone', await ev(i => !db.tools[i] && !Object.keys(db.attachments).length && /^1\/2/.test(db.orders.o1.labor[0].torque[1].toolName), id));
  await page.click('.toast >> text=Undo'); await wait(); check('all of it back', await ev(i => !!db.tools[i] && Object.keys(db.attachments).length === 1, id));
  await page.setViewportSize({ width: 390, height: 800 }); r = await ev(i => { const w = []; go('tools'); w.push(document.querySelector('#app').scrollWidth); openTool(i); w.push(document.querySelector('#app').scrollWidth); return w; }, id); check('it fits a phone', r.every(x => x <= 390), r);
  await page.waitForTimeout(300); await page.reload(); await page.waitForFunction(() => window.__booted); check('and it is all in the saved book', await ev(i => db.tools[i].careLog.length === 3, id));
  check('nothing threw', !errs.length, errs);
  await browser.close(); console.log(fails.length ? '\n' + fails.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' TOOLS CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

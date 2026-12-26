/* Keeping the shop's data safe: saves that fail and recover, closing with a
   change still unwritten, backups and putting them back, versions between
   computers, the problem list, and text from outside never running as code.
   The desktop shell is stood in for by a stub that can be told to fail. */
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html';
const fails = []; let n = 0;
const check = (name, ok, detail) => { n++; console.log((ok ? 'PASS   ' : 'FAIL   ') + name + (ok ? '' : ' — ' + String(detail === undefined ? '' : detail).slice(0, 700))); if (!ok) fails.push(name); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const BOOK = {
  settings: { shopName: 'Main St. Garage', laborRate: 131.5, taxRate: 9, nextInvoice: 1050, techs: ["Pat O'Brien"] },
  customers: { c1: { id: 'c1', name: 'Dana Reyes', phone: '509-555-0100' }, c2: { id: 'c2', name: 'Lee Park' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2019', make: 'Honda', model: 'Accord', vin: '1HGCV1F30KA000001' } },
  orders: { o1: { id: 'o1', customerId: 'c1', vehicleId: 'v1', date: '2026-12-01', status: 'In Progress', estimateNo: 12, labor: [{ id: 'l1', desc: 'Brakes', hours: '2', rate: 131.5, tech: "Pat O'Brien" }], parts: [], extras: [], payments: [], history: [] } },
  catalog: { labor: {}, parts: {} }, maintenance: { records: [], overrides: {}, fromNewer: { a: 1 } }, oemMaint: { fromNewer: 7 }, newerSection: { x: { id: 'x', y: 2 } }
};
/* runs in the page before anything else */
const STUB = book => {
  const S = window.__S = { disk: book, saves: [], fail: '', slow: 0, answers: [], on: {}, second: { folder: '', keep: 14, lastOkAt: '', error: '' }, files: {}, wrote: [], sync: null, copies: 0, attFail: 0, restored: [] };
  let writing = 0;
  window.__TAURI__ = { core: { invoke: async (c, a) => {
    if (c === 'db_load') return { text: S.disk, existed: true, path: 'C:\\shop\\shop.json', sync: S.sync ? S.sync.mode : 'local' };
    if (c === 'db_save'){
      if (++writing > 1) S.overlap = true;
      try { if (S.slow) await new Promise(r => setTimeout(r, S.slow)); if (S.fail) throw S.fail; S.disk = a.text; S.saves.push({ n: a.n, load: a.load }); return { path: 'C:\\shop\\shop.json' }; } finally { writing--; }
    }
    if (c === 'sync_status') return S.sync || { mode: 'local' };
    if (c === 'sync_att_status') return {};
    if (c === 'sync_take_patches') return S.patches ? S.patches.splice(0) : [];
    if (c === 'sync_confirm_patches') return null;
    if (c === 'close_answer'){ S.answers.push(a.answer); return; }
    if (c === 'db_safety_copy'){ S.copies++; S.safety = S.disk; return 'before-restore-1.json'; }
    if (c === 'db_backups') return [{ name: 'shop-1766000000.json', bytes: 900, modified: '1766000000' }];
    if (c === 'db_read_backup') return S.old;
    if (c === 'db_where') return 'C:\\shop';
    if (c === 'backup_places') return [{ label: 'Drive E:', path: 'E:\\Werksform backups' }];
    if (c === 'backup_write'){ if (S.fail) throw S.fail; S.wrote.push(a); return { path: (a.folder || 'C:\\Users\\shop\\Downloads') + '\\' + a.name, bytes: 5000, photos: 0, missing: [] }; }
    if (c === 'second_copy_status') return S.second;
    if (c === 'second_copy_set'){ S.second = Object.assign({}, S.second, { folder: a.folder, keep: a.keep }); return S.second; }
    if (c === 'second_copy_run'){ S.wrote.push(a); S.second = Object.assign({}, S.second, S.fail ? { error: S.fail } : { error: '', lastOkAt: new Date().toISOString() }); return S.second; }
    if (c === 'att_save'){ if (S.attFail && S.attFail-- > 0) throw 'disk full'; const id = 'att-new' + Object.keys(S.files).length; S.files[id] = a.dataB64; return { id, file: id + '.' + a.ext, bytes: 3 }; }
    if (c === 'att_read'){ if (!(a.id in S.files)) throw 'missing'; return S.files[a.id]; }
    if (c === 'att_exists') return a.id in S.files;
    if (c === 'att_delete'){ delete S.files[a.id]; return; }
    throw 'unknown command ' + c;
  } }, event: { listen: async (name, cb) => { S.on[name] = cb; return () => {}; } } };
};
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jzd211-'));
  const browser = await chromium.launch();
  const open = async (book, desktop, opts) => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
    const p = await ctx.newPage();
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    p.dialogs = []; p.on('dialog', d => { p.dialogs.push(d.type() + ':' + d.message()); d.accept().catch(() => {}); });
    p.net = []; await p.route('**/*', r => { const u = r.request().url(); if (/^https?:/.test(u)){ p.net.push(u); return r.abort(); } return r.continue(); });
    const text = typeof book === 'string' ? book : JSON.stringify(book);
    if (desktop) await p.addInitScript(STUB, text);
    if (opts && opts.init) await p.addInitScript(opts.init);
    await p.goto(APP, { waitUntil: 'load' });
    /* Not with an init script: a file: page whose storage was first written by one finds it empty after about a third of
       reloads, whether or not the app wrote anything (45 of 134 against 0 of 400 seeded like this). */
    if (!desktop){ await p.evaluate(t => localStorage.setItem('jzd.shop.db', t), text); await p.reload({ waitUntil: 'load' }); }
    await p.waitForFunction(() => window.__booted); await wait(100);
    return p;
  };
  const text = (p, sel) => p.evaluate(s => (document.querySelector(s) || {}).innerText || '', sel);
  const toasts = p => p.evaluate(() => Array.from(document.querySelectorAll('.toast')).map(t => t.textContent).join(' | '));
  const file = (name, body) => { const f = path.join(tmp, name); fs.writeFileSync(f, body); return f; };
  try {
    /* ---------------- 1. saving */
    let p = await open(BOOK, true);
    const kept = await p.evaluate(async () => { save(); await persistNowAsync(); const d = JSON.parse(__S.disk); return { m: d.maintenance.fromNewer, o: d.oemMaint.fromNewer, s: d.newerSection, rate: d.settings.laborRate, lb: d.settings.lastBackupAt }; });
    check('1a. what a newer version added survives being saved by this one, and settings stay as they were', kept.m && kept.m.a === 1 && kept.o === 7 && kept.s && kept.s.x.y === 2 && kept.rate === 131.5 && kept.lb === '', JSON.stringify(kept));
    const during = await p.evaluate(async () => { __S.slow = 250; db.customers.c1.name = 'A'; save(); await new Promise(r => setTimeout(r, 180)); const was = saving; for (const x of ['B', 'C', 'D']){ db.customers.c1.name = x; save(); persist(); await new Promise(r => setTimeout(r, 15)); } await persistNowAsync(); __S.slow = 0;
      const ns = __S.saves.map(s => s.n); return { was, name: JSON.parse(__S.disk).customers.c1.name, overlap: !!__S.overlap, inOrder: ns.every((v, i) => !i || v > ns[i - 1]) }; });
    check('1b. a change typed while a save is running is saved after it: one at a time, in order', during.was && during.name === 'D' && !during.overlap && during.inOrder, JSON.stringify(during));
    await p.evaluate(async () => { __S.fail = 'There is not enough space on the disk.'; for (let i = 0; i < 12; i++){ db.customers.c1.name = 'typed ' + i; save(); await new Promise(r => setTimeout(r, 140)); } });
    await wait(300);
    const f1 = { bar: await text(p, '#saveBar'), bars: await p.locator('#saveBar').count(), state: await text(p, '#saveState'), dirty: await p.evaluate(() => dirty) };
    check('1c. a disk that refuses shows one bar with the reason, Retry and Export, and no box for every keystroke', f1.bars === 1 && /NOT SAVED/.test(f1.bar) && /enough space/.test(f1.bar) && /Retry now/.test(f1.bar) && /Export backup/.test(f1.bar) && /FAILED/i.test(f1.state) && f1.dirty && p.dialogs.length === 0, JSON.stringify(f1) + p.dialogs);
    await p.evaluate(() => { __S.fail = ''; });
    await p.waitForFunction(() => !saveFailed, null, { timeout: 35000 });
    const f2 = await p.evaluate(() => ({ bar: !!document.getElementById('saveBar'), name: JSON.parse(__S.disk).customers.c1.name, dirty }));
    check('1d. when the disk is back it saves by itself, with nothing pressed and nothing typed', !f2.bar && f2.name === 'typed 11' && !f2.dirty, JSON.stringify(f2));

    /* ---------------- 2. closing */
    const c1 = await p.evaluate(async () => { __S.slow = 300; db.customers.c1.name = 'last word'; save(); await __S.on.closing({ payload: { quit: false } }); __S.slow = 0; return { a: __S.answers.splice(0), name: JSON.parse(__S.disk).customers.c1.name }; });
    check('2a. closing with a change not yet written waits for it, then closes', c1.a.join() === 'wait,close' && c1.name === 'last word', JSON.stringify(c1));
    await p.evaluate(() => { __S.fail = 'drive gone'; db.customers.c1.name = 'not written'; save(); window.__c = __S.on.closing({ payload: { quit: true } }); });
    await p.waitForSelector('.askform'); const ask = await text(p, '.askform');
    await p.click('.askform .afcancel'); await p.evaluate(() => window.__c);
    const c2 = await p.evaluate(() => __S.answers.splice(0));
    check('2b. when it cannot be written, closing asks first, and Cancel keeps the window', /not saved/i.test(ask) && /drive gone/.test(ask) && c2.join() === 'wait,ask,stay', ask + c2);
    await p.evaluate(async () => { __S.fail = ''; await persist(); });
    check('2c. nothing waiting closes at once', (await p.evaluate(async () => { await __S.on.closing({ payload: {} }); return __S.answers.splice(0).join(); })) === 'close');

    /* ---------------- 3. export and the second copy */
    await p.evaluate(() => { window.__t0 = Date.now(); go('settings'); return exportData(); });
    const x1 = await p.evaluate(() => ({ w: __S.wrote.splice(0), at: db.settings.lastBackupAt, card: document.getElementById('backupCard').innerText }));
    check('3a. Export is named after the shop and the local time, and the time is remembered', x1.w.length === 1 && /^main-st-garage-backup-\d{4}-\d\d-\d\d-\d{4}\.json$/.test(x1.w[0].name) && !isNaN(Date.parse(x1.at)) && /^\d{4}-.*Z$/.test(x1.at) && !/never/.test(x1.card.split('Second copy')[0]), JSON.stringify(x1));
    await p.click('text=Set up second copy…'); await p.fill('#af_folder', 'backups'); await p.click('.askform .afok');
    const badPath = await text(p, '.askform .aferr');
    await p.fill('#af_folder', 'E:\\Werksform backups'); await p.fill('#af_keep', '10'); await p.click('.askform .afok'); await p.waitForFunction(() => __S.second.lastOkAt);
    const x2 = await p.evaluate(() => ({ s: __S.second, name: (__S.wrote.splice(0)[0] || {}).name }));
    check('3b. a second copy is set up in one form, refuses half a path, and copies at once', /whole path/.test(badPath) && x2.s.folder === 'E:\\Werksform backups' && x2.s.keep === 10 && /-daily-/.test(x2.name), JSON.stringify(x2) + badPath);
    const x3 = await p.evaluate(async () => { await secondCopyTick(); const same = __S.wrote.length; __S.second.lastOkAt = new Date(Date.now() - 864e5).toISOString(); await secondCopyTick(); const next = __S.wrote.splice(0).length; await persistNowAsync(); __S.second.lastOkAt = new Date(Date.now() - 864e5).toISOString(); __S.fail = 'the drive is not plugged in'; await secondCopyTick(); __S.fail = ''; go('dash'); return { same, next, note: document.getElementById('notices').innerText }; });
    check('3c. it runs once a day by itself, and a failure stays on screen on every page', x3.same === 0 && x3.next === 1 && /second copy/i.test(x3.note) && /not plugged in/.test(x3.note), JSON.stringify(x3));
    check('3d. none of this used an alert box or the network', p.dialogs.length === 0 && p.net.length === 0 && p.errs.length === 0, p.dialogs + p.net + p.errs);

    /* ---------------- 4. import and restore */
    const pkg = await p.evaluate(async () => { await persistNowAsync(); const b = JSON.parse(JSON.stringify(db)); b.settings.nextInvoice = 1010; b.customers = { z1: { id: 'z1', name: 'From backup' } };
      b.attachments = { 'att-a': { id: 'att-a', name: 'a.jpg', mime: 'image/jpeg' }, 'att-b': { id: 'att-b', name: 'b.jpg', mime: 'image/jpeg' } }; b.recommendations = { r1: { id: 'r1', orderId: 'o1', photos: ['att-a', 'att-b'] } };
      return backupBlob({ format: BACKUP_FORMAT, at: '2026-12-20T18:00:00Z', version: '2.10.0', shop: 'x', counts: {}, book: b, files: { 'att-a': 'QUJD', 'att-b': 'REVG' } }).text(); });
    check('4a. the export is one plain JSON file that says how many photos it holds', JSON.parse(pkg).end.files === 2 && JSON.parse(pkg).files['att-b'] === 'REVG' && pkg.split('\n').length === 5);
    await p.evaluate(() => go('settings'));
    const before = await p.evaluate(() => __S.disk);
    const refuse = async (name, body, want) => { await p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove())); await p.setInputFiles('#impFile', file(name, body)); await p.waitForFunction(() => document.querySelector('.toast.t-bad')); const t = await toasts(p); return want.test(t) && /Nothing was changed/.test(t) && await p.evaluate(b => __S.disk === b && !document.querySelector('.askform'), before) ? '' : name + ': ' + t; };
    const r = [await refuse('cut.json', pkg.slice(0, pkg.length - 60), /cut short or damaged/), await refuse('foreign.json', '{"settings":{"theme":"dark"},"editor":1}', /not a Werksform backup/), await refuse('text.json', 'hello', /not a Werksform backup/),
      await refuse('lost.json', pkg.replace('"files":2}', '"files":5}'), /damaged/), await refuse('list.json', '[1,2]', /not a Werksform backup/), await refuse('rows.json', JSON.stringify({ settings: {}, orders: { a: null }, customers: {} }), /damaged/), await refuse('newer.json', JSON.stringify({ format: 'jzd-backup-9', book: {} }), /newer version/)].filter(Boolean);
    check('4b. cut short, foreign, damaged and too-new files are each refused in words, and nothing changes', !r.length, r.join('\n'));
    await p.setInputFiles('#impFile', file('good.json', pkg)); await p.waitForSelector('#backupPreview');
    const prev = await text(p, '#backupPreview'); await p.click('.askform .afcancel'); await wait(100);
    check('4c. what is in the file is shown beside what is here, and Cancel changes nothing', /Customers\s+1\s+2/.test(prev) && /Tickets\s+1\s+1/.test(prev) && /Photos\s+2\s+0/.test(prev) && /2\.10\.0/.test(prev) && /holds less/.test(prev) && await p.evaluate(b => __S.disk === b && __S.copies === 0, before), prev);
    /* the disk fails at the last step: the old book stays and the new photos are taken back out */
    await p.setInputFiles('#impFile', file('good2.json', pkg)); await p.waitForSelector('#backupPreview');
    await p.evaluate(() => { const real = window.__TAURI__.core.invoke; window.__real = real; window.__TAURI__.core.invoke = (c, a) => c === 'db_save' ? Promise.reject('disk full') : real(c, a); });
    await p.click('.askform .afok'); await p.waitForFunction(() => /could not be saved/.test(document.body.innerText));
    const half = await p.evaluate(b => ({ same: __S.disk === b, files: Object.keys(__S.files).length, cust: Object.keys(db.customers).join(), dirty, bar: !!saveFailed }), before);
    check('4d. an import that cannot be saved leaves the old book and no stray photos', half.same && half.files === 0 && half.cust === 'c1,c2' && !half.dirty && !half.bar, JSON.stringify(half));
    await p.evaluate(() => { window.__TAURI__.core.invoke = window.__real; __S.attFail = 1; document.querySelectorAll('.toast').forEach(t => t.remove()); });
    await p.setInputFiles('#impFile', file('good3.json', pkg)); await p.waitForSelector('#backupPreview'); await p.click('.askform .afok'); await p.waitForSelector('.askform h2:has-text("photos are missing")');
    const imp = await p.evaluate(() => ({ t: document.querySelector('.askform').innerText, cust: Object.keys(JSON.parse(__S.disk).customers).join(), photos: db.recommendations.r1.photos, files: Object.keys(__S.files), inv: db.settings.nextInvoice, safe: __S.safety === undefined ? '' : Object.keys(JSON.parse(__S.safety).customers).join() }));
    await p.click('.askform .afok');
    check('4e. an import says which photos could not be stored, points the rest at their new files, and kept a copy first', /1 could not be stored: a\.jpg/.test(imp.t) && imp.cust === 'z1' && imp.photos[0] === 'att-a' && imp.photos[1] === imp.files[0] && imp.safe === 'c1,c2', JSON.stringify(imp));
    check('4f. an old backup never winds the next invoice number back', imp.inv === 1050, imp.inv);
    const again = await p.evaluate(async () => { const pkg = (await buildBackup()).pkg; const n = Object.keys(__S.files).length; const res = await restoreBackupPackage(JSON.parse(JSON.stringify(pkg))); return { n, after: Object.keys(__S.files).length, res }; });
    check('4g. importing the same backup twice does not store its photos twice', again.n === again.after && again.res.files === 1 && again.res.absent === 1, JSON.stringify(again));
    const big = await p.evaluate(async t => { const was = backupStreamOver; backupStreamOver = 10; try { const f = new File([t], 'big.json'); const got = checkBackup(await readBackupFile(f)); const a = await got.files['att-a'].text(), b = await got.files['att-b'].text(); let cut = ''; try { await readBackupFile(new File([t.slice(0, -40)], 'x')); } catch(e){ cut = e.message; } return { a, b, n: Object.keys(got.files).length, c: Object.keys(got.book.customers).join(), cut }; } finally { backupStreamOver = was; } }, pkg);
    check('4h. a very big backup is read a photo at a time, and a cut one is still caught', big.a === 'QUJD' && big.b === 'REVG' && big.n === 2 && big.c === 'z1' && /cut short/.test(big.cut), JSON.stringify(big));
    await p.evaluate(b => { __S.old = b; __S.copies = 0; openRestore(); }, before); await p.click('#restoreWrap td button'); await p.waitForSelector('#backupPreview'); await p.click('.askform .afok'); await p.waitForFunction(() => /Restored the copy/.test(document.body.innerText));
    const rs = await p.evaluate(() => ({ c: Object.keys(JSON.parse(__S.disk).customers).join(), copies: __S.copies, open: !!document.getElementById('restoreWrap') }));
    check('4i. an earlier copy is looked at, then restored, with a copy of now kept first', rs.c === 'c1,c2' && rs.copies === 1 && !rs.open, JSON.stringify(rs));
    await p.close();

    /* ---------------- 5. starting with a book that cannot be read */
    p = await open('{"settings":{"shopName":"X"},"cust', true);
    const l1 = await p.evaluate(async () => { db.customers.q = { id: 'q' }; save(); await wait2(500); function wait2(ms){ return new Promise(r => setTimeout(r, ms)); } return { saves: __S.saves.length, alarm: document.getElementById('storageAlarm').innerText, state: document.getElementById('saveState').textContent }; });
    check('5a. an unreadable book is never written over, and the screen says what to do', l1.saves === 0 && /could not be read/.test(l1.alarm) && /Try again/.test(l1.alarm) && /NOT SAVING/.test(l1.state), JSON.stringify(l1));
    await p.evaluate(() => exportData()); check('5b. exporting then is refused rather than giving an empty backup', /nothing to back up/i.test(await toasts(p)) && await p.evaluate(() => !__S.wrote.length));
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.click('#storageAlarm >> text=Import a backup file')]);
    await chooser.setFiles(file('good4.json', pkg)); await p.waitForSelector('#backupPreview'); await p.click('.askform .afok'); await p.waitForFunction(() => /Backup imported/.test(document.body.innerText));
    const l2 = await p.evaluate(async () => { db.customers.z1.name = 'after'; save(); await persistNowAsync(); return { lock: storageLocked, alarm: !!document.getElementById('storageAlarm'), name: JSON.parse(__S.disk).customers.z1.name, copies: __S.copies }; });
    check('5c. importing from that screen works, and saving works again afterwards', !l2.lock && !l2.alarm && l2.name === 'after' && l2.copies === 1, JSON.stringify(l2));
    await p.close();

    /* ---------------- 6. the browser version */
    p = await open(BOOK, false);
    const quota = await p.evaluate(async () => { const real = Storage.prototype.setItem; Storage.prototype.setItem = function(k, v){ if (k === 'jzd.shop.db') throw new DOMException('x', 'QuotaExceededError'); return real.call(this, k, v); }; db.customers.c1.name = 'full'; save(); await new Promise(r => setTimeout(r, 400)); const bar = (document.getElementById('saveBar') || {}).innerText || ''; Storage.prototype.setItem = real; await persist(); return { bar, after: JSON.parse(localStorage.getItem('jzd.shop.db')).customers.c1.name, gone: !document.getElementById('saveBar') }; });
    check('6a. a browser with no room says so and recovers', /no room left/.test(quota.bar) && quota.after === 'full' && quota.gone, JSON.stringify(quota));
    await p.evaluate(() => { db.customers.c1.name = 'just typed'; save(); }); await p.reload(); await p.waitForFunction(() => window.__booted);
    check('6b. reloading straight after typing keeps the change, with no warning box', await p.evaluate(() => db.customers.c1.name) === 'just typed' && p.dialogs.length === 0, p.dialogs.join());
    const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => exportData())]);
    const dlText = fs.readFileSync(await dl.path(), 'utf8');
    check('6c. the browser downloads the same kind of file, properly named', /^main-st-garage-backup-.*\.json$/.test(dl.suggestedFilename()) && JSON.parse(dlText).book.customers.c1.name === 'just typed' && JSON.parse(dlText).end.files === 0, dl.suggestedFilename());

    /* ---------------- 7. the problem list */
    await p.evaluate(() => { setTimeout(() => { null.x; }, 0); setTimeout(() => { JSON.parse('Dana Reyes 509-555-0100'); }, 5); Promise.reject(new Error('Dana Reyes could not be found')); Promise.reject('dana@example.com refused'); });
    await wait(300);
    const pr = await p.evaluate(() => ({ list: problems(), raw: localStorage.getItem('jzd.problems'), text: problemText() }));
    check('7a. problems are kept with where they happened and no customer details', pr.list.length === 4 && /TypeError/.test(pr.raw) && pr.list.some(x => x.at.length) && !/Dana|Reyes|509|example\.com/.test(pr.raw + pr.text), pr.raw);
    check('7b. the message is calm and offers the details once, not four times', (await toasts(p)).match(/did not work/g).length === 1 && /Copy details/.test(await toasts(p)), await toasts(p));
    check('7c. only the last 50 are kept, and nothing went out', await p.evaluate(() => { for (let i = 0; i < 80; i++) problemNote({ name: 'TypeError', message: 'm' + String.fromCharCode(65 + i % 26) + i, stack: '' }, 'error'); return problems().length; }) === 50 && p.net.length === 0);
    await p.close();

    /* ---------------- 8. versions and changes from other computers */
    const client = (hub, extra) => Object.assign({ mode: 'client', version: '2.10.0', client: Object.assign({ deviceId: 'd2', deviceName: 'Laptop', online: true, pending: 0, hubVersion: hub, devices: [] }, extra || {}) });
    p = await open(BOOK, true);
    const say = s => p.evaluate(async x => { __S.sync = x; await syncRefresh(); return document.getElementById('notices').innerText; }, s);
    const v1 = await say(client('2.11.0')), v2 = await say(client('2.10.0')), v3 = await say(client('')), v4 = await say(client(null));
    check('8a. a laptop behind the hub is told which one to update, and why; the same version says nothing', /This computer runs 2\.10\.0, the hub runs 2\.11\.0: update this computer/.test(v1) && /kept but not shown/.test(v1) && !v2 && /older version.*update the Shop Hub/.test(v3) && !v4, [v1, v2, v3, v4].join('\n'));
    await say(client('2.11.0')); await p.click('#notices button'); const v5 = await say(client('2.11.0')), v6 = await say(client('2.12.0'));
    check('8b. it can be hidden, and comes back only for a different version', !v5 && /2\.12\.0/.test(v6), v5 + v6);
    const host = { mode: 'host', version: '2.11.0', port: 1, hub: { running: true, addresses: [], devices: [{ id: 'd1', name: 'Office', host: true, online: true, version: '2.11.0' }, { id: 'd2', name: "Zack's \"old\" laptop", online: true, version: '' }, { id: 'd3', name: 'Tablet', online: false, version: '' }] }, client: { deviceId: 'd1', online: true, pending: 0, hubVersion: '2.11.0' } };
    const v7 = await say(host); await p.evaluate(() => go('shopsync')); await wait(200); const page8 = await text(p, '#shopSyncBody');
    check('8c. the host lists each device with its version, and a computer too old to say is called older', /laptop runs an older version/.test(v7) && !/Tablet/.test(v7) && /Version 2\.11\.0/.test(page8) && /Older, version unknown/.test(page8) && /Version not known yet/.test(page8), v7 + page8);
    await p.click('#shopSyncBody button:has-text("REVOKE") >> nth=0'); const rv = await text(p, '.askform'); await p.click('.afcancel');
    check('8d. a device name with quotes in it does not break its buttons', rv.includes('Revoke Zack\'s "old" laptop?'), rv);
    const cl = await p.evaluate(async x => { __S.sync = x; await syncRefresh(); document.querySelectorAll('.toast').forEach(t => t.remove()); await openRestore(); return Array.from(document.querySelectorAll('.toast')).map(t => t.textContent).join() + !!document.getElementById('restoreWrap'); }, client('2.10.0'));
    check('8e. a laptop on the hub does not restore over the shop; it says where to do it', /on the Shop Hub computer/.test(cl) && /false$/.test(cl), cl);
    const evil = await p.evaluate(async () => { const id = "c9');window.__xss=1;('"; __S.patches = [{ id: 1, path: ['customers', id], value: { id, name: 'Evil' } }]; await syncPull(); go('customers'); await new Promise(r => setTimeout(r, 50)); document.querySelectorAll('#app tr.clk').forEach(t => { if (/Evil/.test(t.innerText)) t.click(); }); return { x: window.__xss, got: Object.values(db.customers).filter(c => c.name === 'Evil').map(c => c.id) }; });
    check('8f. an id made to run as code, sent by another computer, does nothing', !evil.x && evil.got.length === 1 && !/['()]{2}|'/.test(evil.got[0]), JSON.stringify(evil));
    check('8g. nothing threw', p.errs.length === 0, p.errs.join(' | '));
    await p.close();

    /* ---------------- 9. text from outside never runs */
    const BAD = `"><img src=x onerror="window.__xss=(window.__xss||0)+1">'\\`;
    p = await open(BOOK, false);
    await p.evaluate(() => { const v = db.vehicles.v1; const i = newInspection('o1', 'v1'); i.tech = 'x'; Object.assign(inspItem(i, 'tires.tire.LF').meas, { tread: '2', psi: '35' }); setInspState(i, 'tires.tire.LF', 'Urgent'); inspItem(i, 'tires.tire.LF').note = 'n';
      db.orders.o1.parts.push({ id: 'p1', type: 'part', desc: 'Pad', qty: '1', price: '10', cost: '5', status: 'Needed' }); db.orders.o1.extras.push({ id: 'e1', type: 'Fee', desc: 'f', amount: '3' }); db.orders.o1.payments.push({ id: 'y1', amount: 5, method: 'Cash', at: new Date().toISOString() });
      db.parts.p9 = { id: 'p9', name: 'Oil', partNo: '1', qty: 3 }; db.vendors.w1 = { id: 'w1', name: 'V' }; db.purchaseOrders.q1 = { id: 'q1', vendorId: 'w1', poNo: 5, status: 'Open', lines: [{ id: 'k1', desc: 'd', qty: 1, cost: 2 }], history: [] };
      db.appointments.a1 = { id: 'a1', customerId: 'c1', vehicleId: 'v1', date: todayStr(), time: '09:00', status: 'Scheduled', reason: 'r', tech: 't' };
      db.recommendations.r1 = { id: 'r1', orderId: 'o1', vehicleId: 'v1', customerId: 'c1', title: 't', desc: 'd', severity: 'Urgent', status: 'Open', photos: [] }; v.notes = 'n'; v.externalRefs = [{ id: 'xr1', providerId: 'bmw_techinfo', reference: 'r', note: 'n' }];
      db.audit.push({ at: 't', action: 'a', ref: 'r', from: '1', to: '2', who: 'w', reason: 'r' }); save(); return persistNowAsync(); });
    const run = await p.evaluate(async bad => {
      const KEEP = /^(id|status|state|type|bill|date|time|at|severity|positions|.*Ids?|kind|unit|k)$/;
      const poison = o => { for (const k in o){ const v = o[k]; if ((typeof v === 'string' || typeof v === 'number') && !KEEP.test(k)) o[k] = v + bad; else if (v && typeof v === 'object' && k !== 'template' && k !== 'thresholds') poison(v); } };
      poison(db); db.settings.techs = [bad, "O'Brien"]; db.settings.bays = [bad]; db.orders.o1.bay = bad;
      const did = [], broke = [], skipped = []; let shown = 0; const look = async w => { await new Promise(r => setTimeout(r, 15)); did.push(w); if (document.body.textContent.includes('<img src=x')) shown++; if (window.__xss){ broke.push(w + ' x' + window.__xss); window.__xss = 0; } };
      const step = async (w, f) => { try { await f(); } catch(e){ skipped.push(w + ': ' + e.message); } await look(w); };
      for (const v of ['dash','orders','schedule','board','customers','vehicles','parts','services','catalog','settings','providers','shopsync']) await step(v, () => go(v));
      for (const t of ['queue','bays','workload','times','floor']) await step('floor ' + t, () => { floorTab = t; view = 'board'; renderBoard(); });
      await step('customer', () => openCustomer('c1')); await step('vehicle', () => openVehicle('v1')); await step('edit customer', () => editCustomer('c1')); await step('edit vehicle', () => editVehicle('v1')); closeRec();
      for (const t of TECH_TABS) await step('tech ' + t, () => { techVehicleId = 'v1'; techTab = t; go('techdata'); });
      await step('ticket', () => editOrder('o1')); await step('jobs', () => openJobs()); closeJobs(); closeWO();
      await step('inspection', () => { inspId = Object.keys(db.inspections)[0]; go('insp'); }); await step('note', () => openItemDetail('tires.tire.LF')); closeRec();
      await step('po', () => openPO('q1')); await step('vendor', () => openVendor('w1')); await step('search', () => typeof openSearch === 'function' && openSearch());
      window.print = () => {}; for (const k of ['Estimate','Repair Order','Invoice']) await step('print ' + k, () => { editOrder('o1'); printDoc(k); closeWO(); });
      await new Promise(r => setTimeout(r, 200)); await look('the last of them');
      /* every handler written into the page must still be a whole piece of script */
      const badCode = []; for (const v of ['dash','board','customers','settings','insp']){ try { go(v); } catch(e){} document.querySelectorAll('*').forEach(el => { for (const a of el.attributes) if (/^on/.test(a.name)) try { new Function(a.value); } catch(e){ badCode.push(v + ': ' + a.value.slice(0, 80)); } }); }
      return { did: did.length, broke, skipped, shown, badCode: badCode.slice(0, 6) };
    }, BAD);
    check('9a. text holding code, in every field, runs on none of the ' + run.did + ' screens and documents', run.did > 35 && run.shown > 30 && !run.skipped.length && !run.broke.length, run.shown + ' shown; ' + run.broke.concat(run.skipped).join('\n'));
    check('9b. and leaves every button a working button', !run.badCode.length, run.badCode.join('\n'));
    await p.close();
  } catch (e){ check('the run finished', false, e.stack); }
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fails.length ? '\n' + fails.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' DATA SAFETY CHECKS PASSED');
  process.exit(fails.length ? 1 : 0);
})();

/* Two computers that work apart, and a disk that fails. A finished invoice keeps
   its lines whatever arrives later, a deletion stays a deletion, no number is
   given out twice, work waits out a full disk, and a backup or second copy that
   is not complete says so. Real pages on real Shop Hub programs where two
   computers are needed (set SHOPHUB_SIM); the data is invented. */
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn, execSync } = require('child_process');
const APP = 'file://' + process.cwd().replace(/\\/g, '/') + '/index.html', SIM = process.env.SHOPHUB_SIM;
const fails = []; let n = 0;
const check = (name, ok, detail) => { n++; console.log((ok ? 'PASS   ' : 'FAIL   ') + name + (ok ? '' : ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail === undefined ? '' : detail)).slice(0, 900))); if (!ok) fails.push(name); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const ord = (id, m) => Object.assign({ id, invoiceNo: null, customerId: 'c1', vehicleId: 'v1', date: '2026-12-30', status: 'In Progress', complaint: '', notes: '', recommendation: '', custNotes: '', internalNotes: '', mileageIn: '', mileageOut: '', labor: [{ id: id + 'l1', type: 'manual-labor', desc: 'Brakes', bill: 'H', hours: '2', rate: 125, rateSource: 'shop' }], parts: [{ id: id + 'p1', type: 'part', desc: 'Pads', qty: '1', price: 80, cost: 40 }], extras: [], payments: [], history: [] }, m);
const IDS = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7', 'o8', 'd1', 'd2', 'd3'];
const BOOK = () => ({ settings: { shopName: 'Test', laborRate: 125, taxRate: 9, taxLabor: true, taxParts: true, taxFees: false, nextRO: 41, nextEstimate: 60, nextInspection: 5, nextInvoice: 1002, nextPO: 7, techs: ['Sam', 'Ann'], lastBackupAt: new Date().toISOString() },
  customers: { c1: { id: 'c1', first: 'Pat', last: 'One', name: 'Pat One', phone: '509-555-0100' }, c2: { id: 'c2', first: 'Lee', last: 'Two', name: 'Lee Two', phone: '509-555-0101' }, c3: { id: 'c3', first: 'Kim', last: 'Three', name: 'Kim Three' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2019', make: 'Honda', model: 'Accord', mileage: '1000', plate: 'AAA' }, v2: { id: 'v2', customerId: 'c1', year: '2019', make: 'Honda', model: 'Accord', vin: '1HGCV1F30KA000001', plate: 'BBB' } },
  orders: Object.fromEntries(IDS.map((id, i) => [id, ord(id, { roNo: 10 + i, estimateNo: 10 + i })]).concat([['old', ord('old', { invoiceNo: 900, roNo: 9, vehicleId: 'v2', status: 'Invoiced', finalized: { at: '2026-11-01T00:00:00Z', taxRate: 8.25, taxLabor: false, taxParts: true, taxFees: false, laborRate: 112.5 } })]])),
  appointments: { a1: { id: 'a1', customerId: 'c1', vehicleId: 'v1', date: '2027-02-01' }, a2: { id: 'a2', customerId: 'c2', date: '2027-02-02' } },
  attachments: {}, catalog: { labor: {}, parts: {} } });
const shimFor = port => `(()=>{const b='http://127.0.0.1:${port}';window.__TAURI__={core:{invoke:async(cmd,args)=>{const j=await(await fetch(b+'/invoke',{method:'POST',body:JSON.stringify({cmd,args:args||{}})})).json();if('err'in j)throw j.err;return j.ok;}},event:{listen:async(name,cb)=>{let after=0;try{after=(await(await fetch(b+'/events-len')).json()).n;}catch(e){}(async()=>{for(;;){try{const l=await(await fetch(b+'/events?after='+after)).json();for(const e of l){after=e.n+1;if(name==='shopsync')cb({payload:{kind:e.kind,data:e.data}});}}catch(e){await new Promise(r=>setTimeout(r,300));}}})();return()=>{};}}};})();`;
/* stands in for the installed program, for what only one computer needs */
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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jzd2131-')), browser = await chromium.launch(), errs = [];

  /* ---- one computer, with a stand-in for the installed program ---- */
  const solo = async init => { const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(STUB, JSON.stringify(BOOK())); if (init) await p.addInitScript(init); await p.goto(APP); await p.waitForFunction(() => window.__booted); return p; };
  let p = await solo();
  let r = await p.evaluate(async () => { const was = orderTotals(db.orders.old).total; __S.second = { folder: 'E:\\x', keep: 14, lastOkAt: '2026-12-01T00:00:00Z', error: '' }; const real = __TAURI__.core.invoke;
    __TAURI__.core.invoke = async (c, a) => { const x = await real(c, a); if (c === 'second_copy_run'){ __S.second.last = { path: 'x', bytes: 1, photos: 10, missing: ['att-1', 'att-2', 'att-3'] }; return __S.second; } return x; };
    await secondCopyRefresh(); await secondCopyRun(false); const toast1 = document.getElementById('toasts').innerText; go('settings'); const out = { toast1, notice: document.getElementById('notices').innerText, card: document.getElementById('backupCard').innerText, was };
    document.querySelector('#notices button').click(); out.hidden = document.getElementById('notices').innerText; return out; });
  check('a second copy that lacks photos says so in the message, the card and a notice that can be hidden', [r.toast1, r.notice, r.card].every(x => /3 photos could not be read/.test(x)) && !/3 photos/.test(r.hidden), r);
  r = await p.evaluate(async () => { const real = __TAURI__.core.invoke; __TAURI__.core.invoke = (c, a) => c === 'second_copy_status' ? Promise.reject("the second copy's settings cannot be read: EOF while parsing") : real(c, a);
    await secondCopyTick(); go('settings'); return [document.getElementById('notices').innerText, document.getElementById('backupCard').innerText]; });
  check('settings of the second copy that cannot be read are a fault, not "off"', /second copy of the shop is not being made/.test(r[0]) && /cannot be read/.test(r[1]) && !/Off\. Turn it on/.test(r[1]), r);
  r = await p.evaluate(async () => { __TAURI__.core.invoke = (c, a) => c === 'second_copy_status' ? Promise.reject('Command second_copy_status not found') : Promise.resolve(null); await secondCopyTick(); return [secondCopy, document.getElementById('notices').innerText]; });
  check('a program without a second copy is not a fault', r[0] === null && !/second copy/.test(r[1]), r);
  p = await solo();
  r = await p.evaluate(() => { const o = db.orders.o1, was = JSON.stringify(db.orders.old); editOrder('old'); woStore(); closeWO(); const old = JSON.parse(was), kept = orderTotals(old).total === orderTotals(db.orders.old).total && db.orders.old.finalized.lines === undefined;
    setStatus(o, 'Invoiced', ''); const a = JSON.parse(o.finalized.lines); setStatus(o, 'Cancelled', ''); setStatus(o, 'In Progress', ''); o.labor[0].hours = '3'; setStatus(o, 'Invoiced', ''); const b = JSON.parse(o.finalized.lines);
    const same = JSON.stringify(o), none = docPutBack(o, docSnapOf(o), null); return { kept, a: a.labor[0].hours, b: b.labor[0].hours, none, same: same === JSON.stringify(o), no: db.orders.o2.invoiceNo, next: db.settings.nextInvoice }; });
  check('an old invoice is left exactly as it was, and one invoiced again keeps its new lines', r.kept && r.a === '2' && r.b === '3' && !r.none.length && r.same && r.next === 1003, r);

  if (!SIM || !fs.existsSync(SIM)) console.log('SKIPPED: the two-computer part (set SHOPHUB_SIM)');
  else await twoComputers();
  check('nothing threw', !errs.length, errs);
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fails.length ? '\n' + fails.length + ' CHECK(S) FAILED' : '\nALL ' + n + ' CHECKS PASSED'); process.exit(fails.length ? 1 : 0);

  async function pair(tag, C, HUBP, laptopPage){
    const dirs = ['office', 'laptop'].map(d => { const x = path.join(tmp, tag + d); fs.mkdirSync(x); return x; }), procs = []; fs.writeFileSync(path.join(dirs[0], 'shop.json'), JSON.stringify(BOOK()));
    for (let i = 0; i < 2; i++) await new Promise((ok, no) => { const q = spawn(SIM, ['--dir', dirs[i], '--ctl', String(C[i])].concat(i ? [] : ['--hub-port', String(HUBP)]), { stdio: ['ignore', 'pipe', 'pipe'] }); procs.push(q); let out = ''; const t = setTimeout(() => no(new Error('no start: ' + out)), 20000), g = x => { out += x; if (/READY/.test(out)){ clearTimeout(t); ok(); } }; q.stdout.on('data', g); q.stderr.on('data', g); });
    const ctl = async (i, cmd, args) => { const j = await (await fetch('http://127.0.0.1:' + C[i] + '/invoke', { method: 'POST', body: JSON.stringify({ cmd, args: args || {} }) })).json(); if ('err' in j) throw new Error(j.err); return j.ok; };
    const comp = async (i, url) => { const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }); await ctx.addInitScript(shimFor(C[i])); const q = await ctx.newPage(); q.on('pageerror', e => { if (!/used up the ticket numbers/.test(e.message)) errs.push(tag + i + ': ' + e.message); }); q.on('dialog', d => d.accept()); await q.goto(url || APP); await q.waitForFunction(() => window.__booted && !!syncStatus, null, { timeout: 20000 }); return q; };
    const H = await comp(0); await H.evaluate(() => go('shopsync')); await H.waitForSelector('#ss_shop'); await H.click('text=HOST THIS SHOP'); await H.click('.askform .afok'); await H.waitForFunction(() => window.__booted && syncMode === 'host', null, { timeout: 25000 });
    await H.evaluate(() => go('shopsync')); await H.click('text=PAIR DEVICE'); await H.waitForFunction(() => /^\d{3} \d{3}$/.test(($('#ss_paircode') || {}).textContent || '')); const code = (await H.textContent('#ss_paircode')).trim();
    const L = await comp(1, laptopPage); await L.evaluate(() => go('shopsync')); await L.waitForSelector('#ss_addr'); await L.fill('#ss_addr', '127.0.0.1:' + HUBP); await L.fill('#ss_code', code); await L.click('text=CONNECT TO SHOP HUB'); await H.waitForSelector('[data-pairreq]', { timeout: 15000 }); await H.click('[data-pairreq] >> text=Approve');
    await L.waitForFunction(() => syncMode === 'client' && db.orders.o1 && ['nextEstimate', 'nextRO', 'nextInvoice', 'nextInspection', 'nextPO'].every(k => (syncNumbers[k] || []).length >= 5), null, { timeout: 30000 });
    await H.waitForFunction(() => ['nextRO', 'nextInvoice'].every(k => (syncNumbers[k] || []).length >= 5), null, { timeout: 30000 });
    await H.evaluate(() => go('dash')); await L.evaluate(() => go('dash'));
    const asked = [], S = { H, L, dirs, ctl, asked };
    S.away = async on => { await ctl(1, 'sync_debug_pause', { on }); await L.waitForFunction(on => !!syncStatus.client.online !== on, on, { timeout: 20000 }); };
    /* both have everything, nothing waits, and both books are the same. A question is answered with this computer's value. */
    S.settle = async () => { const end = Date.now() + 40000; let calm = 0; const text = q => q.evaluate(() => { const f = x => Array.isArray(x) ? x.map(f) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, f(x[k])])) : x; return JSON.stringify(f(db)); });
      while (Date.now() < end){ let busy = false; for (const q of [H, L]){ const s = await q.evaluate(() => { const c = document.getElementById('syncConflict'), k = (syncStatus || {}).client || {}; return { c: c && c.classList.contains('on') ? c.innerText : '', busy: dirty || saving || syncPatching || k.pending > 0 || (k.conflicts || []).length > 0 || !k.online }; }); if (s.c){ asked.push(s.c.replace(/\s+/g, ' ').slice(0, 160)); await q.click('#syncKeepMine').catch(() => {}); } busy = busy || s.busy || !!s.c; }
        calm = !busy && await text(H) === await text(L) ? calm + 1 : 0; if (calm > 4) return true; await wait(250); }
      /* what keeps them apart, for whoever reads the log */
      const [x, y] = [JSON.parse(await text(H)), JSON.parse(await text(L))], out = [], diff = (a, b, at) => { if (out.length > 8 || JSON.stringify(a) === JSON.stringify(b)) return; if (a && b && typeof a === 'object' && typeof b === 'object') new Set(Object.keys(a).concat(Object.keys(b))).forEach(k => diff(a[k], b[k], at + '/' + k)); else out.push([at, a, b]); };
      diff(x, y, ''); console.log('       not settled: ' + JSON.stringify([out, await H.evaluate(() => [dirty, saving, syncStatus.client.pending, syncStatus.client.conflicts]), await L.evaluate(() => [dirty, saving, syncStatus.client.pending, syncStatus.client.conflicts])]).slice(0, 1500)); return false; };
    S.close = () => procs.forEach(q => q.kill());
    return S;
  }
  async function twoComputers(){
    let S; const look = (q, id) => q.evaluate(i => { const o = db.orders[i]; return o && o.id ? { no: o.invoiceNo, st: o.status, total: orderTotals(o).total, lines: o.labor.length + o.parts.length, notes: o.notes || '', paid: orderTotals(o).paid, kept: (o.history || []).filter(h => /not kept/.test(h.note || '')).map(h => h.note), shown: woHistory(o) } : null; }, id);
    try {
      S = await pair('a', [48931, 48932], 48933); const { H, L } = S;

      /* ---- a finished invoice ---- */
      const bill = (q, id, old) => q.evaluate(([i, old]) => { editOrder(i); setStatus(cur, 'Invoiced', ''); if (old) delete cur.finalized.lines; woStore(); closeWO(); return orderTotals(db.orders[i]).total; }, [id, old]);
      const change = (q, id) => q.evaluate(i => { editOrder(i); cur.labor[0].hours = '5'; cur.parts.push({ id: i + 'new', type: 'part', desc: 'Caliper', qty: '1', price: 300, cost: 100 }); cur.parts[0].cost = 55; cur.notes = 'from away'; woStore(); closeWO(); }, id);
      await S.away(true);
      const total = await bill(H, 'o1'); await bill(H, 'o2', true); await bill(L, 'o3');
      await change(L, 'o1'); await change(L, 'o2'); await change(H, 'o3');
      await bill(H, 'o5'); await bill(L, 'o5');
      await S.away(false); let ok = await S.settle(), a = [], b = [];
      for (const id of ['o1', 'o2', 'o3']){ a.push(await look(H, id)); b.push(await look(L, id)); }
      check('invoiced on one computer, changed on the other that was away: the invoice stays, both ways round, with and without its own copy of the lines', ok && a.concat(b).every(x => x.total === total && x.lines === 2 && x.no), [ok, total, a, b]);
      check('what was not kept can be read in the ticket history, once, and the rest of the work is there', a.every(x => x.kept.length === 1 && /Brakes” hours 2 to 5/.test(x.kept[0]) && /Caliper” added, 1 at \$300/.test(x.kept[0]) && /Caliper/.test(x.shown) && x.notes === 'from away'), a.map(x => [x.kept, x.notes, /Caliper/.test(x.shown)]));
      r = [await H.evaluate(() => db.orders.o1.parts[0].cost), await L.evaluate(() => document.getElementById('toasts').innerText), await H.evaluate(() => document.getElementById('toasts').innerText)];
      check('the shop\'s own cost is kept, and the person is told what to do', r[0] === 55 && /Correct this invoice/i.test(r[1] + r[2]), r);
      a = [await look(H, 'o5'), await look(L, 'o5')]; check('one ticket invoiced on both computers ends as one invoice, without a question', ok && a[0].no === a[1].no && a[0].st === 'Invoiced' && a[0].total === total && !S.asked.length, [S.asked, a]);
      check('and it says which number is not used', await H.evaluate(() => db.orders.o5.history.some(h => /Also made an invoice on another computer/.test(h.note))));
      /* online, with the ticket open on the other computer */
      await L.evaluate(() => { editOrder('o4'); cur.labor[0].hours = '7'; const n = document.getElementById('o_notes'); n.value = 'typed while open'; n.dispatchEvent(new Event('change')); woDraftKeep(); }); await bill(H, 'o4'); await L.waitForFunction(() => syncHeld, null, { timeout: 15000 });
      await L.evaluate(() => { woStore(); closeWO(); }); ok = await S.settle(); a = [await look(H, 'o4'), await look(L, 'o4')];
      check('the same with both online and the ticket open', ok && a.every(x => x.st === 'Invoiced' && x.total === total && x.kept.length === 1 && x.notes === 'typed while open'), [ok, a]);
      /* a status read just before a conflict was settled still lists it */
      r = await L.evaluate(async () => { const real = syncInvoke, sent = [], one = (id, path, mine, theirs) => ({ op_id: id, path, mine, theirs, their_device: 'x', their_time: '' }), on = () => !!(document.getElementById('syncConflict') || { classList: { contains: () => false } }).classList.contains('on'), tick = () => new Promise(r => setTimeout(r, 30));
        syncInvoke = async (c, a) => { if (c !== 'sync_resolve') return c === 'sync_status' ? syncStatus : c === 'sync_take_patches' ? [] : {}; sent.push(a.opId); if (a.opId === 'bad' && sent.filter(x => x === 'bad').length === 1) throw 'disk'; };
        const say = async c => { syncEvent({ kind: 'conflicts', data: c }); await tick(); };
        const n = one('n', ['settings', 'nextRO'], 5, 9), t = one('t', ['orders', 'o4', 'updatedAt'], '2027-01-01T00:00:00Z', '2027-01-02T00:00:00Z'), ask = one('q', ['customers', 'c1', 'phone'], '1', '2'), bad = one('bad', ['settings', 'nextPO'], 5, 9);
        try { await say([n]); await say([n]); await say([t]); await say([t]); await say([ask]); const first = on(); document.getElementById('syncKeepMine').click(); await tick(); const shut = !on(); await say([ask]); const again = on(); await say([ask, bad]); await say([bad]); await say([bad]); return { sent: sent.join(), first, shut, again }; } finally { syncInvoke = real; } });
      check('a settled conflict is not asked or settled a second time, and one that could not be settled is', r.sent === 'n,t,q,bad,bad' && r.first && r.shut && !r.again, r); await S.settle();

      /* what may still change on a finished invoice */
      await L.evaluate(() => { editOrder('o4'); recordPayment(cur, 50, 'Card', ''); cur.parts[0].cost = 61; woStore(); closeWO(); });
      await H.evaluate(() => { const o = db.orders.o4; db.corrections = db.corrections || {}; db.corrections.k1 = { id: 'k1', no: nextNumber('credit'), orderId: 'o4', invoiceNo: o.invoiceNo, at: new Date().toISOString(), by: 'Sam', reason: 'x', rate: 9, lines: [], t: { total: -10, subtotal: -10 } }; save(); });
      ok = await S.settle(); r = await Promise.all([H, L].map(q => q.evaluate(() => { const o = db.orders.o4, t = orderTotals(o); return [t.total, t.paid, t.corr, o.parts[0].cost, o.history.filter(h => /not kept/.test(h.note)).length]; })));
      check('payments, corrections and costs on a finished invoice still go through', ok && r.every(x => JSON.stringify(x) === JSON.stringify([total, 50, -10, 61, 1])), r);

      /* ---- deletions ---- */
      await L.evaluate(() => { document.getElementById('toasts').innerHTML = ''; }); await H.evaluate(() => { document.getElementById('toasts').innerHTML = ''; });
      await H.evaluate(() => { delete db.orders.d1; delete db.customers.c3; delete db.appointments.a1; save(); }); await L.evaluate(() => { delete db.orders.d2; save(); }); ok = await S.settle();
      r = await Promise.all([H, L].map(q => q.evaluate(() => [Object.keys(db.orders).filter(k => /^d/.test(k)).join(), 'c3' in db.customers, Object.keys(db.appointments).join(), document.getElementById('toasts').innerText])));
      check('something deleted on one computer is gone on both, and nothing says it was kept', ok && r.every(x => x[0] === 'd3' && !x[1] && x[2] === 'a2' && !/has been kept/.test(x[3])), r);
      await S.away(true); await H.evaluate(() => { delete db.orders.d3; save(); }); await L.evaluate(() => { db.orders.d3.notes = 'still working on it'; save(); }); await S.away(false); ok = await S.settle();
      r = await Promise.all([H, L].map(q => q.evaluate(() => db.orders.d3 && [db.orders.d3.id, db.orders.d3.notes, db.orders.d3.labor.length]))); check('but one being worked on elsewhere is kept whole', ok && r.every(x => x && x[0] === 'd3' && x[1] === 'still working on it' && x[2] === 1), r);
      await H.evaluate(() => { window.__u = mergeVehicles('v1', 'v2', {}); }); ok = await S.settle(); await H.evaluate(() => undoVehicleMerge(__u)); ok = ok && await S.settle();
      r = await L.evaluate(() => ['printedCar' in db.orders.old, db.orders.old.vehicleId, !!db.vehicles.v2.id]); check('two cars merged and separated again leave nothing half behind on the other computer', ok && !r[0] && r[1] === 'v2' && r[2], r);

      /* ---- numbers ---- */
      await L.waitForFunction(() => syncNumbers.nextInvoice.length >= 50 && syncNumbers.nextRO.length >= 50, null, { timeout: 20000 });
      r = await H.evaluate(() => { const was = Math.max(...vals(db.orders).map(o => o.invoiceNo || 0).filter(x => x < 1027)), o = shapeOrder({ id: 'hn', customerId: 'c1', vehicleId: 'v1', date: todayStr(), status: 'Estimate', labor: [], parts: [] }); setStatus(o, 'Invoiced', ''); db.orders.hn = o; save(); return [o.invoiceNo, syncNumbers.nextInvoice.length]; });
      check('the main computer\'s own invoice numbers follow on without a jump', r[0] < 1002 + 10, r);
      await S.settle(); await S.away(true);
      r = await L.evaluate(async () => { const had = syncNumbers.nextInvoice.length; let made = 0, said = ''; for (let i = 0; i < had + 3; i++){ const o = shapeOrder({ id: 'ln' + i, customerId: 'c2', date: todayStr(), status: 'In Progress', roNo: 5000 + i, estimateNo: 5000 + i, labor: [], parts: [] }), at = JSON.stringify(o); try { setStatus(o, 'Invoiced', ''); db.orders[o.id] = o; made++; } catch (e){ said = e.message; window.__same = at === JSON.stringify(o); } } save(); return { had, made, said, same: window.__same, toast: document.getElementById('toasts').innerText, problems: problems().length }; });
      check('with no numbers left and no hub, it says so and leaves the ticket as it was', r.had >= 50 && r.made === r.had && /used up the ticket numbers/.test(r.said) && r.same && r.toast.includes(r.said) && !r.problems, r);
      await H.evaluate(() => { for (let i = 0; i < 20; i++){ const o = shapeOrder({ id: 'hm' + i, customerId: 'c1', date: todayStr(), status: 'In Progress', roNo: 6000 + i, estimateNo: 6000 + i, labor: [], parts: [] }); setStatus(o, 'Invoiced', ''); db.orders[o.id] = o; } save(); });
      await S.away(false); ok = await S.settle(); r = await H.evaluate(() => { const c = {}; vals(db.orders).forEach(o => { if (o.invoiceNo) c[o.invoiceNo] = (c[o.invoiceNo] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
      check('no number was given out twice while the computers were apart', ok && !r.length, [ok, r]);
      await H.evaluate(() => { const a = db.orders.hm1, b = db.orders.hm2; b.invoiceNo = a.invoiceNo; const from = { id: 'x9', ticket: 'RO-5' }; db.orders.hm3.importedFrom = from; db.orders.hm4.importedFrom = Object.assign({}, from); save(); }); await S.settle(); await L.evaluate(() => syncRefresh());
      r = await L.evaluate(() => { const t = document.getElementById('notices').innerText, b = [...document.querySelectorAll('#notices .sync-note')].find(x => /share a number/.test(x.innerText)); if (b) [...b.querySelectorAll('button')].pop().click(); return [t, document.getElementById('notices').innerText, db.orders.hm1.invoiceNo === db.orders.hm2.invoiceNo]; });
      check('numbers that are already on two tickets, and a ticket brought in twice, are pointed out and not changed', /share a number/.test(r[0]) && /INV-/.test(r[0]) && /Brought in twice/.test(r[0]) && !/share a number/.test(r[1]) && r[2], r);

      /* ---- the main computer's disk ---- */
      const words = q => q.evaluate(() => document.getElementById('notices').innerText), red = async (q, re) => { for (let i = 0; i < 80; i++){ if (re.test(await words(q))) return true; await wait(250); } return words(q); };
      await S.ctl(0, 'sync_debug_disk_full', { hub: true }); await L.evaluate(() => { db.customers.c1.phone = '509-555-7777'; save(); });
      r = [await red(L, /main computer cannot write to its disk/), await red(H, /This computer cannot write to its disk/)]; check('a full disk on the main computer is said on both', r.every(x => x === true), r);
      await S.ctl(0, 'sync_debug_disk_full', { hub: false }); ok = await H.waitForFunction(() => db.customers.c1.phone === '509-555-7777', null, { timeout: 40000 }).then(() => true, () => false); check('once there is room, the change arrives without a restart', ok);
      r = await Promise.all([L, H].map(q => q.waitForFunction(() => !/cannot write to its disk/.test(document.getElementById('notices').innerText), null, { timeout: 60000 }).then(() => true, () => false))); check('and the notice goes away by itself', r.every(Boolean), r);
      await S.ctl(1, 'sync_debug_disk_full', { own: true }); await L.evaluate(() => { db.customers.c1.phone = '509-555-8888'; save(); }); ok = await L.waitForFunction(() => saveFailed, null, { timeout: 20000 }).then(() => true, () => false);
      await S.ctl(1, 'sync_debug_disk_full', {}); await L.evaluate(async () => { for (let i = 0; i < 40 && !await persistNowAsync(); i++) await new Promise(r => setTimeout(r, 250)); }); r = await S.settle(); check('a full disk on the laptop: the save is refused out loud, then works', ok && r && await H.evaluate(() => db.customers.c1.phone) === '509-555-8888', [ok, r]);

      /* ---- the daily backup, and a photo that cannot be read ---- */
      const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='; const put = await S.ctl(1, 'att_save', { ext: 'png', dataB64: png }); const hubPhoto = path.join(S.dirs[0], 'shophub', 'hub', 'attachments', put.file);
      for (let i = 0; i < 80 && !((await S.ctl(0, 'sync_status')).hub.photosStored); i++) await wait(250); fs.writeFileSync(hubPhoto, 'broken');
      r = await S.ctl(0, 'sync_backup_now'); await H.evaluate(() => syncRefresh()); check('a photo that cannot be read does not stop the backup, and is counted on screen', r.backup.missing === 1 && r.verify.verified && /1 photo could not be read/.test(await words(H)), [r, await words(H)]);
      r = await L.evaluate(() => { syncStatus.client.hubBackup = 'no space'; drawNotices(); return document.getElementById('notices').innerText; }); check('a daily backup that fails is said on every computer', /daily backup is not being made on the main computer/.test(r), r);
      r = await H.evaluate(() => { syncStatus.hub.backupError = 'no space'; drawNotices(); return document.getElementById('notices').innerText; }); check('with the last good one named', /daily backup is not being made/.test(r) && /Last good one: [A-Z]/.test(r), r);
    } catch (e) { check('the two-computer part ran', false, String(e.stack || e)); }
    finally { if (S) S.close(); }

    /* ---- beside a computer that was not updated ---- */
    let old; try { old = path.join(tmp, 'v2123.html'); fs.writeFileSync(old, execSync('git show 9d03965:index.html', { cwd: __dirname, maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] })); } catch (e) { return console.log('SKIPPED: the older version (no git history here)'); }
    S = null; try {
      S = await pair('b', [48936, 48937], 48938, 'file://' + old.replace(/\\/g, '/')); const { H, L } = S;
      check('the other computer really is the older version', await L.evaluate(() => JZD_VERSION) === '2.12.3');
      await S.away(true);
      await H.evaluate(() => { editOrder('o1'); setStatus(cur, 'Invoiced', ''); woStore(); closeWO(); }); const total = await H.evaluate(() => orderTotals(db.orders.o1).total);
      await L.evaluate(() => { const o = db.orders.o1; o.labor[0].hours = '5'; o.notes = 'from the old one'; save(); }); await S.away(false); const ok = await S.settle(); const r = await Promise.all([H, L].map(q => q.evaluate(() => { const o = db.orders.o1; return [orderTotals(o).total, o.status, o.notes]; })));
      check('a finished invoice holds against the older version too, and nothing else is lost', ok && r.every(x => JSON.stringify(x) === JSON.stringify([total, 'Invoiced', 'from the old one'])), [ok, total, r]);
      await S.ctl(0, 'sync_debug_disk_full', { hub: true }); await L.evaluate(() => { db.customers.c2.phone = '509-555-1234'; save(); }); await H.waitForFunction(() => /cannot write to its disk/.test(document.getElementById('notices').innerText), null, { timeout: 30000 }); await S.ctl(0, 'sync_debug_disk_full', {});
      check('its changes wait out a full disk as well', await H.waitForFunction(() => db.customers.c2.phone === '509-555-1234', null, { timeout: 40000 }).then(() => true, () => false));
    } catch (e) { check('the older-version part ran', false, String(e.stack || e)); }
    finally { if (S) S.close(); }
  }
})().catch(e => { console.error('stopped: ' + (e.stack || e)); process.exit(1); });

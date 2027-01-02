/* What the customer is handed, and what is sent to them.

   The documents are rendered to real Letter PDFs as well as read as HTML,
   because a split row, a missing page or white text on white paper only exists
   on the page. Nothing here touches the network and no message leaves: the
   link that would open the texting or mail app is caught instead. */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const APP = 'file://' + process.cwd().split(String.fromCharCode(92)).join('/') + '/index.html';

const at = '2026-12-10T18:30:00.000Z';
const line = (id, desc, hours) => ({ id, type: 'manual-labor', desc, hours, rate: 100, bill: 'H', rateSource: 'manual' });
const mk = (id, no, extra) => Object.assign({ id, customerId: 'c1', vehicleId: 'v1', date: '2026-12-10', status: 'Estimate', estimateNo: no, complaint: 'Squeal when braking', mileageIn: '81000',
  labor: [line('l' + id, 'Front brakes', '2')], parts: [{ id: 'p' + id, type: 'part', desc: 'Pad set', partNo: 'PN-77', qty: '1', cost: '41.37', markup: 65, price: '100', intNote: 'SECRETNOTE', vendor: 'SECRETVENDOR' }],
  extras: [], payments: [], history: [], notes: '', internalNotes: 'SECRETINTERNAL' }, extra || {});
const locked = { at, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, laborRate: 100 };
const BOOK = {
  settings: { shopName: 'Werksform', tagline: 'Auto repair', addr: '1 Test St, Spokane Valley WA', phone: '509-555-0199', laborRate: 100, taxRate: 9, taxLabor: true, taxParts: true, taxFees: true, nextInvoice: 1001, terms: 'Thank you.', legalLine: 'TEST LLC' },
  customers: { c1: { id: 'c1', name: 'Sample Customer', phone: '(509) 555-0101', email: 'sample@example.com', address: '2 Sample Rd' }, bare: { id: 'bare', name: 'Pat' },
    odd: { id: 'odd', name: '<b>O\'Neil & "Sons"</b> 🚗', phone: '' } },
  vehicles: { v1: { id: 'v1', customerId: 'c1', year: '2008', make: 'BMW', model: 'M3', vin: 'WBSWL93568P330962', plate: 'ABC1234' }, v2: { id: 'v2', customerId: 'bare', year: '1999', make: 'Ford', model: 'Ranger' } },
  orders: {
    e1: mk('e1', 1), bare: mk('bare', 2, { customerId: 'bare', vehicleId: 'v2', mileageIn: '', auth: { state: 'Not Requested', entries: [] } }),
    opt: mk('opt', 3, { payments: [{ id: 'd1', at, amount: 50, method: 'Card' }, { id: 'd2', at, amount: 25, method: 'Cash' }],
      options: [{ id: 'x1', title: 'Fluid flush', labor: [line('xl', 'Flush brake fluid', '1')], parts: [], state: 'Offered' }, { id: 'x2', title: 'Old offer', labor: [line('xm', 'No', '1')], parts: [], state: 'Declined' }] }),
    over: mk('over', 4, { status: 'Paid / Closed', invoiceNo: 900, finalized: locked, payments: [{ id: 'o1', at, amount: 328.09, method: 'Card' }], options: [{ id: 'x3', title: 'NEVERONINVOICE', labor: [line('xn', 'n', '1')], parts: [] }] }),
    odd: mk('odd', 5, { customerId: 'odd', complaint: '<script>window.HACK=1</script><img src=x onerror="window.HACK=1"> & "quoted" ' + 'X'.repeat(500), custNotes: 'A long note line\n'.repeat(150) }),
    big: mk('big', 6, { labor: Array.from({ length: 20 }, (_, i) => line('b' + i, 'JOBROW' + i + ' ' + 'long words '.repeat(i % 5 * 5), '1')), parts: Array.from({ length: 40 }, (_, i) => ({ id: 'q' + i, type: 'part', desc: 'PARTROW' + i, qty: '1', price: '10' })) }),
    used: mk('used', 7)
  }, catalog: { labor: {}, parts: {}, overrides: {}, disabled: {} }, vinCache: {}, audit: []
};
BOOK.orders.used.parts[0].condition = 'Rebuilt';
BOOK.orders.used.labor[0].workPerformed = 'Fitted pads and bedded them in';

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 900))); };
const text = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wfdocs-'));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const errs = [], dialogs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
  await p.addInitScript(() => { window.printed = []; window.print = () => window.printed.push({ title: document.title, html: document.getElementById('printArea').innerHTML }); });
  /* seeded once by hand: an init script runs again on reload and would write this book over the saved one */
  await p.goto(APP); await p.evaluate(t => localStorage.setItem('jzd.shop.db', t), JSON.stringify(BOOK)); await p.evaluate(() => { dirty = false; clearTimeout(saveTimer); }); await p.reload(); await p.waitForFunction(() => db.orders.big);
  const print = (id, kind) => p.evaluate(async ([id, kind]) => { closeWO(); editOrder(id); await printDoc(kind); return window.printed[window.printed.length - 1]; }, [id, kind]);
  /* pdftotext ships with the pdftoppm the shop's build machine already has */
  const pdf = async (name, bg) => { const f = path.join(dir, name + '.pdf'); await p.pdf({ path: f, preferCSSPageSize: true, printBackground: bg !== false });
    const t = execFileSync('pdftotext', ['-layout', f, '-']).toString().split('\f'); t.pop(); return { pages: t, size: execFileSync('pdfinfo', [f]).toString().match(/Page size:\s+(.*)/)[1] }; };

  /* 1 fields */
  const bare = await print('bare', 'Estimate'), bt = text(bare.html);
  check('1a. an estimate says nothing about authorization nobody asked for, and prints no empty field', !/Not Requested|undefined|null|NaN/.test(bt) && !/VIN|Plate|Mileage|Phone\b|: —/.test(bt), bt);
  check('1b. it tells the person at the screen what the estimate is missing', /Not on this estimate: .*customer phone.*plate or VIN.*mileage/.test(await p.evaluate(() => document.getElementById('toasts').innerText)));
  const over = await print('over', 'Invoice'), ot = text(over.html);
  check('1c. an overpaid invoice says credit, never a negative balance due', /Credit to customer \$1\.09/.test(ot) && !/-\$|\$-|Balance due/.test(ot), ot);

  /* 2 title */
  const e1 = await print('e1', 'Estimate');
  check('2a. the PDF is named for the job', e1.title === 'Werksform Estimate EST-1 2008 BMW M3 Sample Customer', e1.title);
  check('2b. and the window gets its own title back', await p.evaluate(() => { window.dispatchEvent(new Event('afterprint')); return !/EST-1/.test(document.title) && document.title.length > 0; }));
  const odd = await print('odd', 'Estimate');
  check('2c. a name full of symbols still makes a legal file name', !/[\\\/:*?"<>|]/.test(odd.title) && /O'Neil & Sons/.test(odd.title), odd.title);

  /* 3 the statute's items */
  const u = await p.evaluate(async () => { closeWO(); editOrder('used'); const run = printDoc('Invoice'); await new Promise(r => setTimeout(r, 60)); const asked = document.querySelector('.askform').innerText, before = { n: cur.invoiceNo || null, saved: canonStatus(db.orders.used.status) };
    document.querySelector('.askform .afcancel').click(); await run; const cancelled = { n: cur.invoiceNo || null, status: canonStatus(db.orders.used.status), prints: printed.filter(x => /Invoice INV/.test(x.title)).length, next: db.settings.nextInvoice };
    const again = printDoc('Invoice'); await new Promise(r => setTimeout(r, 60)); printDoc('Invoice'); await new Promise(r => setTimeout(r, 60)); const forms = document.querySelectorAll('.askform').length;
    document.querySelector('.askform .afok').click(); await again; return { asked, before, cancelled, forms, n: cur.invoiceNo, next: db.settings.nextInvoice, stored: db.orders.used.finalized, html: printed[printed.length - 1].html }; });
  const it = text(u.html);
  check('3a. printing an invoice asks first, and cancelling changes nothing', /\$327\.00/.test(u.asked) && /invoice number/.test(u.asked) && !u.cancelled.n && u.cancelled.status === 'Estimate' && u.cancelled.prints === 1 && u.cancelled.next === 1001, u);
  check('3b. a double click asks once and spends one number', u.forms === 1 && u.n === 1001 && u.next === 1002 && !!u.stored, u);
  check('3c. the invoice describes the work, names the part, its number and that it is rebuilt, and totals parts, labor and all', /Fitted pads and bedded them in/.test(it) && /Pad set P\/N PN-77 REBUILT/.test(it) && /Total labor \$200\.00/.test(it) && /Total parts \$100\.00/.test(it) && /\$327\.00/.test(it), it);
  const et = text(e1.html);
  check('3d. the estimate carries shop and customer contact, plate, VIN, mileage, date and the request', ['1 Test St', '509-555-0199', '(509) 555-0101', '2 Sample Rd', '2008 BMW M3', 'ABC1234', 'WBSWL93568P330962', '81,000', '12/10/2026', 'Squeal when braking'].every(x => et.includes(x)), et);
  const NOTICE = 'YOU ARE ENTITLED TO A WRITTEN PRICE ESTIMATE FOR THE REPAIRS YOU HAVE AUTHORIZED. YOU ARE ALSO ENTITLED TO REQUIRE THE REPAIR FACILITY TO OBTAIN YOUR ORAL OR WRITTEN AUTHORIZATION TO EXCEED THE WRITTEN PRICE ESTIMATE. YOUR SIGNATURE OR INITIALS WILL INDICATE YOUR SELECTION.';
  check('3e. the notice prints word for word, with nothing ticked until a choice is recorded', et.includes(NOTICE) && /1\. I request an estimate in writing before you begin repairs\. Contact me if the price will exceed this estimate by more than ten percent\./.test(et) &&
    /2\. Proceed with repairs but contact me if the price will exceed \$/.test(et) && /3\. I do not want a written estimate\./.test(et) && !/✕/.test(et) && !/complian/i.test(et), et);
  const ch = await p.evaluate(() => { const o = JSON.parse(JSON.stringify(db.orders.e1)); o.estChoice = { choice: 'limit', limit: 500, returnParts: true, at: '2026-12-10T18:30:00Z', by: 'Sample' }; const h = docEstimate(o); db.settings.waEstimateNotice = false; const off = docEstimate(o); db.settings.waEstimateNotice = true; return { h, off }; });
  check('3f. a recorded choice is marked with its limit; the setting turns the section off', (ch.h.match(/✕/g) || []).length === 2 && /✕<\/span>2\./.test(ch.h) && /500\.00/.test(ch.h) && !/ENTITLED/.test(ch.off), text(ch.h).slice(-900));
  check('3g. an invoice carries no estimate choice', !/ENTITLED/.test(it));
  await p.evaluate(() => { closeWO(); go('settings'); document.getElementById('s_waNotice').checked = false; saveSettings(); });
  const setOff = await p.evaluate(() => { const v = db.settings.waEstimateNotice; go('settings'); const c = document.getElementById('s_waNotice').checked; db.settings.waEstimateNotice = true; return [v, c]; });
  check('3h. the setting is saved from Settings', setOff[0] === false && setOff[1] === false, setOff);

  /* 4, 5 options, money already paid */
  const op = await print('opt', 'Estimate'), opt = text(op.html);
  check('4a. optional work is offered with its price, tax included, and stays out of the total', /Fluid flush/.test(opt) && /\+ \$109\.00/.test(opt) && /Estimate total \$327\.00/.test(opt) && !/Old offer/.test(opt), opt);
  check('4b. and never appears on an invoice', !/NEVERONINVOICE|Optional work/.test(ot));
  check('5a. a deposit shows on the estimate with what remains', /Paid \$75\.00/.test(opt) && /Remaining \$252\.00/.test(opt), opt);
  const roT = text((await print('opt', 'RepairOrder')).html);
  check('5b. and on the repair order', /Paid: \$75\.00, remaining \$252\.00/.test(roT), roT);
  const rc = await p.evaluate(async () => { closeWO(); editOrder('opt'); const run = printReceipt(); await new Promise(r => setTimeout(r, 60)); document.querySelector('.askform .afok').click(); await run; const one = printed[printed.length - 1]; return { one, all: docReceipt(cur, '') }; });
  check('5c. a receipt prints for one payment or for all of them', /Received \$25\.00/.test(text(rc.one.html)) && !/\$50\.00/.test(text(rc.one.html)) && /Remaining \$252\.00/.test(text(rc.one.html)) && /Received \$75\.00/.test(text(rc.all)) && /Werksform Receipt RO-/.test(rc.one.title), [text(rc.one.html), rc.one.title]);

  /* 7 unsaved edits */
  const un = await p.evaluate(async () => { closeWO(); editOrder('e1'); document.getElementById('o_complaint').value = 'TYPED NOT SAVED'; document.getElementById('o_internalNotes').value = 'typed too'; await printDoc('Estimate');
    const s = db.orders.e1, r = { paper: /TYPED NOT SAVED/.test(printed[printed.length - 1].html), stored: s.complaint, other: s.internalNotes, screen: document.getElementById('o_complaint').value, status: s.status };
    closeWO(); const n = Object.keys(db.orders).length, est = db.settings.nextEstimate; editOrder(null); document.getElementById('o_complaint').value = 'nobody'; await printDoc('Estimate'); r.half = Object.keys(db.orders).length - n; r.spent = db.settings.nextEstimate - est; r.kept = document.getElementById('o_complaint').value; closeWO(); return r; });
  check('7a. what was typed is on the paper, on the screen and in the book', un.paper && un.stored === 'TYPED NOT SAVED' && un.other === 'typed too' && un.screen === 'TYPED NOT SAVED' && un.status === 'Estimate', un);
  check('7b. a ticket with no customer is refused, spends no number, stores nothing and loses nothing', un.half === 0 && un.spent === 0 && un.kept === 'nobody' && /Choose a customer/.test(await p.innerText('#toasts')) && !dialogs.length, un);

  /* 8 hostile text */
  await p.evaluate(h => { document.getElementById('printArea').innerHTML = h; }, odd.html); await p.waitForTimeout(80);
  const oddPdf = await pdf('odd');
  check('8. symbols, quotes, a 500 letter word and a 150 line note print whole and run nothing', !(await p.evaluate(() => window.HACK)) && /<script>window\.HACK=1<\/script>/.test(oddPdf.pages[0]) &&
    (oddPdf.pages.join('').match(/A long note line/g) || []).length === 150 && (oddPdf.pages.join('').match(/X/g) || []).length >= 500, oddPdf.pages[0]);

  /* paper */
  await print('big', 'Estimate');
  const fit = await p.evaluate(() => getComputedStyle(document.querySelector('.inv tr')).breakInside);
  const big = await pdf('big'), all = big.pages.join('\n');
  check('9a. sixty lines run over Letter pages: every line once, headings repeated, pages numbered', big.size.startsWith('612 x 792') && big.pages.length >= 3 && Array.from({ length: 40 }, (_, i) => (all.match(new RegExp('PARTROW' + i + '\\b', 'g')) || []).length).every(n => n === 1) &&
    big.pages.filter(t => /PARTROW|JOBROW/.test(t)).every(t => /DESCRIPTION/.test(t)) && big.pages.every((t, i) => t.includes('PAGE ' + (i + 1) + ' OF ' + big.pages.length)) && fit === 'avoid', [big.size, big.pages.length, fit]);
  const totPage = big.pages.findIndex(t => /Sales tax/.test(t)), sigPage = big.pages.findIndex(t => /CUSTOMER AUTHORIZATION/.test(t));
  check('9b. the totals stay in one piece, and so does everything the customer signs', totPage >= 0 && /Total labor/.test(big.pages[totPage]) && /\$2,616\.00/.test(big.pages[totPage]) && /ENTITLED TO A WRITTEN/.test(big.pages[sigPage]) && /EST-6, \$2,616\.00/.test(big.pages[sigPage]), [totPage, sigPage]);
  /* With backgrounds off the total must still be there to see: light text on a dark shape, not on nothing. */
  await print('e1', 'Estimate'); await pdf('nobg', false);
  execFileSync('pdftoppm', ['-r', '60', '-gray', '-f', '1', '-l', '1', path.join(dir, 'nobg.pdf'), path.join(dir, 'nobg')]);
  const pgm = fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(f => /^nobg.*\.pgm$/.test(f)))), head = pgm.subarray(0, 20).toString('latin1').match(/^P5\s+(\d+)\s+(\d+)\s+255\s/), w = +head[1], px = pgm.subarray(head[0].length);
  check('9c. with background printing off the black header is still black behind its white text', [[200, 15], [250, 65], [w - 20, 50]].every(([x, y]) => px[y * w + x] < 60), [w, px[15 * w + 200]]);

  /* 6 sending */
  const box = () => p.evaluate(() => ({ to: document.getElementById('sendTo').value, msg: document.getElementById('sendMsg').value }));
  await p.evaluate(() => { closeWO(); window.opened = []; window.__sendTestOpen = u => { window.opened.push(u); }; editOrder('opt'); });
  await p.click('#woSheet button:has-text("Send…")'); const sms = await box();
  check('6a. the text names the customer, the car, the total and what to do next', /^Hi Sample, this is Werksform\./.test(sms.msg) && /2008 BMW M3/.test(sms.msg) && /\$327\.00 including tax/.test(sms.msg) && /1 optional job/.test(sms.msg) && /approve it/.test(sms.msg) && /509-555-0199/.test(sms.msg) && sms.to === '(509) 555-0101', sms);
  check('6b. nothing internal is in it', !/SECRET|41\.37|markup|vendor/i.test(sms.msg));
  await p.fill('#sendMsg', 'Edited & ready?\n🚗 "yes"'); await p.click('#sendGo');
  let url = await p.evaluate(() => opened.pop());
  check('6c. what was edited is what opens, in a link the desktop shell accepts', url.startsWith('sms:+15095550101?body=') && decodeURIComponent(url.split('body=')[1]) === 'Edited & ready?\n🚗 "yes"' && /^[A-Za-z0-9%+._~:?=-]+$/.test(url), url);
  check('6d. opening the app records nothing by itself', await p.evaluate(() => db.orders.opt.history.length === 0 && db.orders.opt.status === 'Estimate'));
  await p.uncheck('#sendMove'); await p.click('#sendYes');
  let h = await p.evaluate(() => ({ h: db.orders.opt.history, s: db.orders.opt.status, open: !!document.getElementById('sendOv') }));
  check('6e. saying it went notes it and leaves the status alone', h.h.length === 1 && h.h[0].note === 'estimate sent by text' && h.h[0].from === 'Estimate' && h.h[0].to === 'Estimate' && h.s === 'Estimate' && !h.open, h);
  await p.click('#woSheet button:has-text("Send…")'); await p.click('[data-how=email]'); const mail = await box(); await p.click('#sendGo'); url = await p.evaluate(() => opened.pop());
  check('6f. email carries a subject and a proper letter', url.startsWith('mailto:sample@example.com?subject=Estimate%20EST-3') && /^Hello Sample,\n\n/.test(mail.msg) && /attached as a PDF/.test(mail.msg) && /Thank you,\nWerksform/.test(mail.msg), [url, mail.msg]);
  await p.click('#sendYes'); h = await p.evaluate(() => ({ s: db.orders.opt.status, n: db.orders.opt.history.length, last: db.orders.opt.history.slice(-1)[0], auth: db.orders.opt.auth.state }));
  check('6g. and can move the estimate to Awaiting Approval, once', h.s === 'Awaiting Approval' && h.n === 2 && h.last.note === 'estimate sent by email', h);
  await p.evaluate(() => { closeWO(); editOrder('odd'); }); await p.click('#woSheet button:has-text("Send…")'); await p.click('#sendGo');
  const noNum = await p.evaluate(() => ({ err: document.querySelector('#sendOv .aferr').innerText, n: opened.length }));
  await p.fill('#sendTo', '509 555 0111'); await p.fill('#sendMsg', 'é'.repeat(900)); await p.evaluate(() => { window.copyText = async t => { window.copied = t; return true; }; }); await p.click('#sendGo');
  const long = await p.evaluate(() => ({ u: opened.pop(), c: (window.copied || '').length }));
  check('6h. no number is explained in place; a message too long for a link is copied instead', /mobile number/.test(noNum.err) && noNum.n === 0 && long.u === 'sms:+15095550111?body=' && long.c === 900, [noNum, long]);
  await p.keyboard.press('Escape');
  check('6i. Escape closes only the message', await p.evaluate(() => !document.getElementById('sendOv') && document.getElementById('woOverlay').classList.contains('on')));
  const inv = await p.evaluate(async () => { closeWO(); return [sendMessage('Invoice', db.orders.over, null, 'text').text, (() => { const o = JSON.parse(JSON.stringify(db.orders.over)); o.payments = []; return sendMessage('Invoice', o, null, 'text').text; })()]; });
  check('6j. an invoice message says what is due, or that there is a credit', /credit of \$1\.09/.test(inv[0]) && /balance due is \$327\.00/.test(inv[1]), inv);
  const ins = await p.evaluate(async () => { openInspection('e1'); const i = Object.values(db.inspections)[0]; const k = inspItemKey(i.template.groups[0], i.template.groups[0].items[0], 'LF'); i.items[k] = Object.assign(i.items[k] || {}, { state: 'Urgent', meas: {}, flags: [], note: 'SECRETNOTE', custNote: 'Cords showing' }); await sendDoc('Inspection', i.id); const m = document.getElementById('sendMsg').value; document.getElementById('sendClose').click(); return m; });
  check('6k. an inspection message counts what needs attention', /1 item needs attention, 1 of them urgent/.test(ins) && !/SECRET/.test(ins), ins);

  await p.waitForFunction(() => !dirty && !saving, null, { timeout: 15000 });
  check('10. it is all still there after a reload, and nothing threw', await p.reload().then(() => p.waitForFunction(() => db.orders.opt && db.orders.opt.status === 'Awaiting Approval' && db.orders.used.invoiceNo === 1001, null, { timeout: 15000 })).then(() => true, () => false) && !errs.length, errs);
  await b.close(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(failed ? failed + ' FAILED' : 'ALL PASS'); process.exit(failed ? 1 : 0);
})().catch(e => { console.log('FAIL stopped: ' + e.stack); process.exit(1); });

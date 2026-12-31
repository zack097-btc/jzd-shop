/* The real program in a real Windows window: the X closes it.

   Every other suite drives the page in a browser, where there is no window to
   close. This one starts the built .exe, sets up a situation, lets go of it,
   then sends the same message the X sends and watches the process.

     node desktop/testwindow.cjs <path to jzd-shop.exe>

   It writes to this computer's own shop book, so it only runs on a build
   machine (CI set), never on a shop's computer. */
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const path = require('path');

if (process.platform !== 'win32' || !process.env.CI){ console.log('This runs on the Windows build machine only: it would write to this computer\'s shop book.'); process.exit(2); }
const EXE = path.resolve(process.argv[2]), PORT = 9333, failures = [];
/* the build machine runs as administrator, where WebView2 takes this from the
   machine's policy and not from the environment */
execFileSync('reg', ['add', 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments', '/v', path.basename(EXE), '/t', 'REG_SZ', '/d', '--remote-debugging-port=' + PORT, '/f']);
const wait = ms => new Promise(r => setTimeout(r, ms));
function check(name, ok, detail){
  const line = (ok ? ' PASS   ' : ' FAIL   ') + name + (detail ? ' (' + detail + ')' : '');
  console.log(line); console.log(`::${ok ? 'notice' : 'error'} title=testwindow::${line.trim().replace(/::/g, ': :')}`);
  if (!ok) failures.push(name);
}
const pressX = pid => { const sent = execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${pid}).CloseMainWindow()`]).toString().trim(); if (sent !== 'True') console.log('::notice title=testwindow::the X was not delivered: ' + sent); return sent; };
const showWindow = (pid, how) => execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -Name W -Namespace N -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);'; [N.W]::ShowWindow((Get-Process -Id ${pid}).MainWindowHandle, ${how})`]);

async function attach(){
  for (let i = 0; ; i++){
    try {
      const b = await chromium.connectOverCDP('http://127.0.0.1:' + PORT);
      const p = b.contexts()[0].pages()[0];
      if (p){ await p.waitForFunction(() => document.getElementById('app') && document.getElementById('app').children.length > 0, null, { timeout: 15000 }); return { b, p }; }
      await b.close();
    } catch (e){ if (i > 40) throw e; }
    await wait(500);
  }
}
async function start(){
  const c = spawn(EXE, [], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=' + PORT }, stdio: ['ignore', 'pipe', 'pipe'] });
  c.said = ''; c.stdout.on('data', d => c.said += d); c.stderr.on('data', d => c.said += d);
  c.gone = false; c.on('exit', () => c.gone = true);
  c.closed = async ms => { const t = Date.now(); while (!c.gone && Date.now() - t < ms) await wait(100); return c.gone ? ((Date.now() - t) / 1000).toFixed(1) + ' s' : ''; };
  return c;
}
/* set something up in the page, let go of it, press the X */
async function run(name, setUp, after, ownX){
  const c = await start();
  try {
    const { b, p } = await attach();
    await p.evaluate(() => { window.__heard = 0; window.__TAURI__.event.listen('closing', () => window.__heard++); });
    await p.evaluate(setUp); await wait(400);
    await b.close(); await wait(1500);
    if (c.gone) return check(name, false, 'it closed before anybody pressed the X');
    if (!ownX) pressX(c.pid);
    await after(c);
  } catch (e){
    check(name, false, String(e && e.message || e).split('\n')[0]);
    try { console.log(execFileSync('powershell', ['-NoProfile', '-Command', `Get-Process -Id ${c.pid} | Format-List Id,MainWindowTitle,Responding; Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Select-Object -First 1 -ExpandProperty CommandLine`]).toString()); } catch (x){ console.log('the program is not running'); }
  }
  finally { if (!c.gone){ c.kill(); await c.closed(5000); } await wait(1000); }
}
const closes = name => async c => { const t = await c.closed(12000); check(name, !!t, t || 'still open after 12 s'); if (!t) await why(c); };
/* a window that would not close: what the window and the page each say */
async function why(c){
  const say = x => console.log('::notice title=testwindow why::' + String(x).replace(/\s+/g, ' ').slice(0, 600));
  const cdb = 'C:\\Program Files (x86)\\Windows Kits\\10\\Debuggers\\x64\\cdb.exe';
  try { console.log(execFileSync(cdb, ['-p', String(c.pid), '-y', path.dirname(EXE), '-c', '.lines; ~0 kn 90; qd'], { timeout: 60000 }).toString().slice(-14000)); } catch (e){ console.log('no stack: ' + String(e.message).slice(0, 200)); }
  console.log('what the program said: ' + c.said.slice(-3000));
  try {
    say(execFileSync('powershell', ['-NoProfile', '-Command', `$p = Get-Process -Id ${c.pid}; "$($p.MainWindowHandle) '$($p.MainWindowTitle)' responding $($p.Responding)"`]));
    const { b, p } = await attach();
    say(JSON.stringify(await p.evaluate(() => ({ dirty, saving, failed: !!saveFailed, hidden: document.hidden, typed: typedNotSaved(), asked: [...document.querySelectorAll('.askform')].map(x => x.innerText), heard: window.__heard }))));
    say('X again from the page side: ' + JSON.stringify(await p.evaluate(() => Promise.race([window.__TAURI__.core.invoke('close_answer', { answer: 'close', quit: false }).then(() => 'answered'), new Promise(r => setTimeout(() => r('no answer in 4 s'), 4000))])).catch(e => String(e))));
    await b.close().catch(() => {}); say('after that: ' + (await c.closed(4000) || 'still open'));
    if (!c.gone){ showWindow(c.pid, 9); say('after restoring the window: ' + (await c.closed(4000) || 'still open')); }
    if (!c.gone){ pressX(c.pid); say('after X on the restored window: ' + (await c.closed(6000) || 'still open')); }
  } catch (e){ say(e && e.message || e); }
}

(async () => {
  const A = '1. the X closes the program';
  await run(A, () => {}, closes(A));
  /* the steps before the window that would not close, 31 December 2026 */
  const B = '2. after saving Settings, then opening and closing a ticket';
  const steps = async () => {
    saveCustomer({ id: 'cw', first: 'Dale' }); db.orders.ow = shapeOrder({ id: 'ow', roNo: 1, customerId: 'cw', vehicleId: '', date: '2026-12-31', status: 'In Progress', complaint: 'No heat' }); save();
    go('settings');
    const set = (id, v) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = v; else el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    set('s_laborRate', '125'); set('s_taxRate', '9'); set('s_taxLabor', !document.getElementById('s_taxLabor').checked); await saveAllSettings();
    editOrder('ow'); await new Promise(r => setTimeout(r, 300)); await askCloseWO();
  };
  await run(B, steps, closes(B));
  const M = '2b. the same, minimized';
  await run(M, steps, async c => { showWindow(c.pid, 6); await wait(1500); pressX(c.pid); await closes(M)(c); }, true);
  const N = '2c. only minimized';
  await run(N, () => {}, async c => { showWindow(c.pid, 6); await wait(1500); pressX(c.pid); await closes(N)(c); }, true);
  const W = '2d. only left alone for a while';
  await run(W, steps, async c => { await wait(5000); pressX(c.pid); await closes(W)(c); }, true);
  const C = '3. with a message box open';
  await run(C, () => { setTimeout(() => alert('A message'), 1000); }, closes(C));
  const D = '4. with a setting changed and not saved, it asks and does not close';
  await run(D, () => { go('settings'); document.getElementById('s_shopName').value = 'Half typed'; }, async c => {
    check(D, !await c.closed(5000));
    if (c.gone) return;
    pressX(c.pid); await wait(1000);
    const { b, p } = await attach();
    const asked = await p.locator('.askform').allInnerTexts();
    check('5. a second X leaves the one question on screen', asked.length === 1 && /Close without saving\?/.test(asked[0]), JSON.stringify(asked).slice(0, 200));
    await p.click('.askform .afcancel'); await wait(500);
    check('6. Cancel keeps the program open and what was typed', !c.gone && await p.inputValue('#s_shopName') === 'Half typed');
    await b.close(); await wait(300); pressX(c.pid); await wait(1500);
    const again = await attach();
    check('7. the X asks again after a Cancel', await again.p.locator('.askform').count() === 1);
    again.p.click('.askform .afok').catch(() => {});
    const t = await c.closed(12000); check('8. Close without saving closes it', !!t, t || 'still open after 12 s');
    await again.b.close().catch(() => {});
  });
  if (failures.length){ console.log('\nFAILURES:\n - ' + failures.join('\n - ')); process.exit(1); }
  console.log('\nALL WINDOW CHECKS PASSED'); process.exit(0);
})();

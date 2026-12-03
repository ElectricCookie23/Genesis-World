// A first visit, as a new player sees it: the page from the first second, with the interface, at a laptop's size.
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('[error]', m.text().slice(0, 240)); });
  const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
  await p.goto('http://localhost:5207/?webgl&noadapt&dsize=128&esize=128&eiter=40', { timeout: 120000 });
  const shot = async (name) => { await p.screenshot({ path: `${out}/fv-${name}.png`, timeout: 240000 }).catch(() => {}); const text = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 400)).catch(() => ''); console.log(at(), name, '|', text); };
  await wait(4000); await shot('01-loading');
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet, null, { timeout: 300000 });
  await wait(8000); await shot('02-opening');
  await wait(25000); await shot('03-after-opening');
  await p.mouse.move(640, 380); await wait(1500); await shot('04-ui-shown');
  await wait(30000); await p.mouse.move(600, 360); await wait(1000); await shot('05-one-minute');
  await b.close().catch(() => {});
})();

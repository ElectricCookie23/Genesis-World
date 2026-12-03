const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', (e) => console.log('[pe]', String(e).slice(0, 200)));
  await p.addInitScript(() => { try { localStorage.setItem('genesis:welcomed', '1'); } catch {} setInterval(() => { try { window.__genesis.scene.renderer.setSize(320, 190, false); } catch (e) {} }, 200); });
  await p.goto('http://localhost:5207/?age=engines&webgl&noadapt', { timeout: 120000 });
  await p.waitForFunction(() => { const s = window.__genesis?.state; return s && !s.opening && s.stats?.simYear > 1e7 && s.realms.length > 0; }, null, { timeout: 300000 });
  await wait(4000);
  await p.evaluate(() => { __genesis.setSpeed(0); __genesis.scene.cam.setImmediate(0.6, 0.3, 2.5); setInterval(() => __genesis.update({ uiHidden: false }), 300); });
  await p.addStyleTag({ content: '[class*=hidden]{opacity:1 !important} [class*=hidden] *{pointer-events:auto !important}' });
  await p.keyboard.press('g'); await wait(1500);
  const dir = process.argv[2];
  await p.screenshot({ path: `${dir}/exp1.png`, clip: { x: 640, y: 0, width: 640, height: 800 }, timeout: 120000 });
  await p.evaluate(() => { [...document.querySelectorAll('[role=tab]')].find((b) => b.textContent.includes('Climate')).click(); setTimeout(() => [...document.querySelectorAll('[class*=tool]')].find((b) => b.textContent.includes('Wildfire'))?.click(), 200); }); await wait(600);
  await p.screenshot({ path: `${dir}/exp2.png`, clip: { x: 640, y: 0, width: 640, height: 800 }, timeout: 120000 });
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

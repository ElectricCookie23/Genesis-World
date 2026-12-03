const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', (e) => console.log('[pe]', String(e).slice(0, 200)));
  await p.addInitScript(() => { try { localStorage.setItem('genesis:welcomed', '1'); } catch {} setInterval(() => { try { window.__genesis.scene.renderer.setSize(320, 190, false); } catch (e) {} }, 200); });
  await p.goto('http://localhost:5207/?age=animals&webgl&noadapt', { timeout: 120000 });
  await p.waitForFunction(() => { const s = window.__genesis?.state; return s && !s.opening && s.stats?.simYear > 1e6 && s.cosmos; }, null, { timeout: 300000 });
  await wait(4000);
  await p.evaluate(() => { __genesis.scene.cam.setImmediate(0.6, 0.3, 2.5); setInterval(() => __genesis.update({ uiHidden: false }), 300); });
  await p.addStyleTag({ content: '[class*=hidden]{opacity:1 !important} [class*=hidden] *{pointer-events:auto !important}' });
  const dir = process.argv[2];
  // make the cosmos strange, the way a player would: through the tools
  for (const t of ['flare', 'orbit', 'core', 'companion']) { await p.evaluate((t) => __genesis.send({ type: 'tool', tool: t, cell: 100, power: 0.8 }), t); await wait(600); }
  await wait(4000);
  await p.keyboard.press('g'); await wait(800);
  await p.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((b) => b.textContent.includes('Cosmos')).click()); await wait(800);
  await p.screenshot({ path: `${dir}/cosmos-tab.png`, clip: { x: 640, y: 0, width: 640, height: 800 }, timeout: 120000 });
  await p.keyboard.press('s'); await wait(2500);
  await p.evaluate(() => { const sc = [...document.querySelectorAll('[class*=scroll]')].pop(); sc.scrollTop = 260; }); await wait(600);
  await p.screenshot({ path: `${dir}/cosmos-system.png`, clip: { x: 640, y: 0, width: 640, height: 800 }, timeout: 120000 });
  console.log(await p.evaluate(() => JSON.stringify({ e: __genesis.state.stats.eccentricity, f: __genesis.state.stats.flaring, c: __genesis.state.stats.coreDead, b: __genesis.state.stats.binary })));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

// Countries on the map by default, and the climate tracker, in a world with a history (node scripts/checks/countries.cjs <outdir> [age])
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 860 } });
  p.on('pageerror', (e) => console.log('[pe]', String(e).slice(0, 200)));
  await p.addInitScript(() => { setInterval(() => { try { window.__genesis.scene.renderer.setSize(720, 430, false); } catch (e) {} }, 200); });
  const age = process.argv[3] || 'countries';
  await p.goto(`http://localhost:5207/?seed=amber-reef-101&age=${age}&webgl&noadapt`, { timeout: 120000 });
  await p.waitForFunction(() => { const s = window.__genesis?.state; return s && !s.opening && s.stats?.settlements > 5; }, null, { timeout: 300000 });
  await p.evaluate(() => __genesis.actions.setMode('play'));
  await p.evaluate(() => __genesis.setSpeed(0));
  await wait(4000);
  const dir = process.argv[2];
  await p.screenshot({ path: `${dir}/countries-${age}-near.png`, timeout: 120000 });
  await p.evaluate(() => { const c = __genesis.scene.cam; c.setImmediate(c.lon, 0.5, 3.4); });
  await wait(5000);
  await p.screenshot({ path: `${dir}/countries-${age}.png`, timeout: 120000 });
  console.log(await p.evaluate(() => JSON.stringify({ nations: __genesis.state.nations.length, show: __genesis.state.showCountries, woes: __genesis.state.stats.woes, night: __genesis.scene.diagnose?.().uniforms?.uNightMap })));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

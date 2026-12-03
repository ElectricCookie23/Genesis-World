// A moon being broken, in the page: the shaking, the break and what the pieces do (node scripts/checks/moonbreak.cjs <outdir> [seed])
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  p.on('pageerror', (e) => console.log('[pe]', String(e).slice(0, 200)));
  await p.addInitScript(() => { setInterval(() => { try { window.__genesis.scene.renderer.setSize(640, 380, false); } catch (e) {} }, 200); });
  const seed = process.argv[3] ? `&seed=${process.argv[3]}` : '';
  await p.goto(`http://localhost:5207/?age=animals&webgl&noadapt${seed}`, { timeout: 120000 });
  await p.waitForFunction(() => { const s = window.__genesis?.state; return s && !s.opening && s.stats?.simYear > 1e6; }, null, { timeout: 300000 });
  await p.evaluate(() => __genesis.actions.setMode('experiment'));
  await wait(1500);
  await p.evaluate(() => { __genesis.update({ panel: null }); __genesis.scene.cam.setImmediate(0.3, 0.75, 16); });
  await wait(1500);
  const dir = process.argv[2];
  const sky = () => p.evaluate(() => JSON.stringify(__genesis.state.stats.sky));
  console.log('before', await sky());
  await p.screenshot({ path: `${dir}/moon-0.png`, timeout: 120000 });
  await p.evaluate(() => __genesis.update({ panel: 'tools' }));
  await wait(800);
  await p.evaluate(() => { const find = () => [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Break up the moon'));
    if (!find()) [...document.querySelectorAll('button')].find((x) => /Astronomical/.test(x.textContent))?.click();
    find().click(); });
  await wait(400);
  await p.mouse.click(640, 380);
  const t0 = Date.now();
  for (const at of [900, 3000, 6500, 12000, 22000]) {
    await wait(Math.max(0, at - (Date.now() - t0)));
    await p.screenshot({ path: `${dir}/moon-${at}.png`, timeout: 120000 });
  }
  console.log('after', await sky());
  console.log(await p.evaluate(() => JSON.stringify(__genesis.state.events.filter(Boolean).filter((e) => /moon|ring|tide/.test(e.type)).map((e) => [e.type, e.title]))));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

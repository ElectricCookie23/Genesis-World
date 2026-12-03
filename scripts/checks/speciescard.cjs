const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.addInitScript(() => { try { localStorage.setItem('genesis:welcomed', '1'); } catch {} setInterval(() => { try { window.__genesis.scene.renderer.setSize(320, 190, false); } catch (e) {} }, 200); });
  await p.goto('http://localhost:5207/?age=animals&webgl&noadapt', { timeout: 120000 });
  await p.waitForFunction(() => { const s = window.__genesis?.state; return s && !s.opening && s.species.size > 3; }, null, { timeout: 300000 });
  await wait(6000);
  await p.evaluate(() => { __genesis.update({ speedIndex: 0 }); __genesis.scene.cam.setImmediate(0.6, 0.3, 2.5); setInterval(() => __genesis.update({ uiHidden: false }), 300); });
  await p.addStyleTag({ content: '[class*=hidden]{opacity:1 !important} [class*=hidden] *{pointer-events:auto !important}' });
  await p.evaluate(() => { const live = [...__genesis.state.species.values()].filter((s) => s.extinctYear < 0).sort((a, b) => b.pop - a.pop); __genesis.update({ selectedSpecies: live[0].id }); });
  await wait(1500);
  await p.screenshot({ path: `${process.argv[2]}/speciescard.png`, clip: { x: 0, y: 0, width: 640, height: 800 }, timeout: 120000 });
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

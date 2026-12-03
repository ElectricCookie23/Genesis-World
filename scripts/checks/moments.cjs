const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.addInitScript(() => { setInterval(() => { try { window.__genesis.scene.renderer.setSize(320, 190, false); } catch (e) {} }, 200); });
  await p.goto('http://localhost:5207/?seed=amber-reef-101&skip&webgl&noadapt', { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.state.stats && !window.__genesis.state.opening, null, { timeout: 300000 });
  await wait(4000);
  await p.screenshot({ path: `${process.argv[2]}/welcome2.png`, timeout: 120000 });
  await p.evaluate(() => { __genesis.actions.dismissWelcome(); __genesis.setSpeed(1); setInterval(() => __genesis.update({ uiHidden: false }), 300); });
  await p.addStyleTag({ content: '[class*=hidden]{opacity:1 !important}' });
  await p.evaluate(() => __genesis.toast({ id: 99999, simYear: 412000000, type: 'first-land', title: 'Life comes ashore', description: 'Something with fins that can hold its weight crawls up out of the shallows, and does not go back.', causes: [], causeWeights: [], effects: [], cellId: -1, importance: 3 }));
  await wait(2600);
  await p.screenshot({ path: `${process.argv[2]}/milestone.png`, timeout: 120000 });
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

// The first visit with the guided tour, the "Now" card, and an experiment run through predict, observe, explain.
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 860 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  await p.goto('http://localhost:5207/?webgl&noadapt&dsize=128&esize=128&eiter=40', { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet, null, { timeout: 300000 });
  const shot = async (name) => { await p.screenshot({ path: `${out}/${name}.png`, timeout: 240000 }).catch(() => {}); console.log(name); };
  for (let i = 0; i < 60; i++) { const sk = await p.$('button:has-text("SKIP")'); if (sk) { await sk.click().catch(() => {}); break; } await wait(1000); }
  await p.waitForSelector('text=How do you want to explore', { timeout: 120000 });
  await wait(2500); await shot('00-modes');
  await p.click('text=Experiment mode');
  await p.waitForSelector('text=GUIDED TOUR', { timeout: 30000 });
  for (let i = 0; i < 7; i++) { await wait(1400); await shot(`tour-${i + 1}`); await p.keyboard.press('ArrowRight'); }
  await wait(1500);
  console.log('tour after end', await p.evaluate(() => window.__genesis.state.tour));
  await p.evaluate(() => window.__genesis.update({ panel: 'none' })); await wait(1500); await shot('10-now');
  await p.evaluate(() => window.__genesis.update({ panel: 'tools', tool: 'carbon' })); await wait(1500); await shot('11-predict');
  await p.click('text=▲ rises'); await wait(500);
  await p.mouse.click(720, 430); await wait(1500);
  console.log('trials', await p.evaluate(() => window.__genesis.state.trials.map((t) => [t.tool, t.predicted])));
  await p.evaluate(() => window.__genesis.setSpeed(4)); await wait(20000); await shot('12-trial');
  await b.close().catch(() => {});
})();

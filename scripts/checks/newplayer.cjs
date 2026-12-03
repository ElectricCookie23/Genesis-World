// A new player's first minute after the change of 2026-12-03: the welcome card, the bar, the two menus open, and each
// "Go to" choice. node scripts/checks/newplayer.cjs <outdir>  (built game with worlds/ beside it; PORT=... or 5204)
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('[error]', m.text().slice(0, 240)); });
  // the ready-made Age of Sails world, opened as a first visit would be (the welcome is shown when no age is asked
  // for, so it is asked for afterwards)
  await p.goto(`http://localhost:${process.env.PORT || 5204}/?seed=amber-reef-101&skip&webgl&noadapt&dsize=128&esize=128&eiter=40`, { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats, null, { timeout: 300000 });
  await wait(5000);
  await p.evaluate(() => __genesis.scene.renderer.setSize(640, 380, false));
  const shot = async (name) => { await wait(2500); await p.screenshot({ path: `${out}/np-${name}.png`, timeout: 240000 }).catch(() => {}); console.log(name, await p.evaluate(() => JSON.stringify({ welcome: __genesis.state.welcome, panel: __genesis.state.panel, speed: __genesis.state.speedIndex, notice: __genesis.state.notice, dist: +__genesis.scene.cam.dist.toFixed(3) }))); };
  await shot('01-welcome');
  // "Begin in an age" from the welcome
  await p.getByRole('button', { name: /Begin in an age/ }).click();
  await shot('02-ages');
  await p.getByRole('button', { name: 'begin here' }).nth(4).click();
  await p.waitForFunction(() => (__genesis.state.settlements || []).length > 0, null, { timeout: 240000 }).catch(() => console.log('no towns came'));
  await wait(6000);
  // (the 3D picture is kept small: down among buildings the software renderer is very slow)
  await p.evaluate(() => { window.__keep = setInterval(() => { __genesis.update({ uiHidden: false }); __genesis.scene.renderer.setSize(480, 285, false); }, 300); });
  await wait(12000);
  await shot('03-arrived-at-the-city');
  await p.getByRole('button', { name: /Go to/ }).click({ timeout: 120000 });
  await shot('04-goto-menu');
  await p.getByRole('menuitem', { name: /greatest city/ }).click({ timeout: 120000 });
  await wait(9000);
  await shot('05-greatest-city');
  await p.getByRole('button', { name: /More/ }).click({ timeout: 120000 });
  await shot('06-more-menu');
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: /Go to/ }).click({ timeout: 120000 });
  await p.getByRole('menuitem', { name: /herd/ }).click({ timeout: 120000 });
  await wait(9000);
  await shot('07-herd');
  await b.close().catch(() => {});
})();
